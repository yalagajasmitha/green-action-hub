import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import {
  ATTENDANCE_STATUSES,
  DRIVE_STATUSES,
  REWARD_PERKS,
  buildSeasonalWeatherBaseline,
  computeAdminAnalytics,
  computeOrganizerAnalytics,
  computePortalMetrics,
  computeRegistrationPoints,
  computeVolunteerLeaderboard,
  evaluateWeatherSuitability,
  filterAndSortDrives,
  isSafeImageUrl,
  validateAccountRegisterInput,
  validateDriveInput,
  validateImpactInput,
  validateOrganizerLoginInput,
  validateVolunteerInput,
} from './src/utils/civicLogic.ts';
import { computePollutionHotspots } from './src/utils/hotspotLogic.ts';
import type {
  AccountStatus,
  ActivityType,
  AiHotspotForecast,
  AttendanceStatus,
  CleanupDrive,
  DriveApprovalStatus,
  DriveStatus,
  DriveWeatherAnalysis,
  FoodProvision,
  ImpactReport,
  OrganizationType,
  OrganizerApprovalStatus,
  OrganizerIdentityDocType,
  OrganizerProfile,
  OrganizerVerificationBundle,
  SitePermissionStatus,
  VerificationStatus,
  VolunteerRegistration,
} from './src/types/civic.ts';
import {
  ensureUploadsDir,
  generateObjectId,
  generateQrToken,
  nextRefCode,
  readDatabase,
  resolveSafeUploadPath,
  sanitizePublicDrive,
  writeDatabase,
} from './server/documentStore.ts';
import type { OrganizerAccountRecord } from './server/seedData.ts';

const PORT = Number(process.env.PORT) || 3000;
const OBJECT_ID_RE = /^[a-fA-F0-9]{12,32}$/;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB
const WEATHER_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

const LOCALITY_COORDS: Record<string, { lat: number; lon: number }> = {
  'rk beach (beach road)': { lat: 17.7143, lon: 83.3237 },
  'rushikonda beach': { lat: 17.7816, lon: 83.3853 },
  'bheemili shoreline': { lat: 17.8903, lon: 83.4552 },
  'kailasagiri hill park': { lat: 17.7492, lon: 83.3422 },
  'tenneti park & mvp colony': { lat: 17.7478, lon: 83.3501 },
  'mudasarlova park': { lat: 17.7662, lon: 83.2966 },
  'kailasagiri foothill trail': { lat: 17.7465, lon: 83.3324 },
  'anits campus (sangivalasa)': { lat: 17.9219, lon: 83.4257 },
  'andhra university north campus': { lat: 17.7318, lon: 83.3216 },
  'gajuwaka civic corridor': { lat: 17.6881, lon: 83.2185 },
};

const weatherCache = new Map<string, { expiresAt: number; data: DriveWeatherAnalysis }>();

interface AuthenticatedRequest extends Request {
  organizer?: OrganizerProfile;
  sessionTokenHash?: string;
}

function isSafeString(value: unknown): value is string {
  return typeof value === 'string';
}

function asPlainObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function sanitizeId(id: string | undefined): string | null {
  if (!id || !OBJECT_ID_RE.test(id)) return null;
  return id;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, keyBuf.length);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const head = local.slice(0, 2);
  return `${head}***@${domain}`;
}

function toOrganizerProfile(record: OrganizerAccountRecord): OrganizerProfile {
  return {
    _id: record._id,
    name: record.name,
    email: record.email,
    organization: record.organization,
    role: record.role ?? 'organizer',
    approvalStatus: record.approvalStatus ?? 'approved',
    accountStatus: record.accountStatus ?? 'active',
    applicationNote: record.applicationNote ?? '',
    organizerVerification: record.organizerVerification ?? null,
    reviewNote: record.reviewNote ?? '',
    reviewedAt: record.reviewedAt ?? null,
    createdAt: record.createdAt,
  };
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length >= 32 && token.length <= 200 ? token : null;
}

function resolveSessionUser(req: Request): {
  user: OrganizerProfile;
  tokenHash: string;
} | null {
  const rawToken = getBearerToken(req);
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken);
  const db = readDatabase();
  const nowIso = new Date().toISOString();
  const session = db.sessions.find((s) => s.tokenHash === tokenHash && s.expiresAt > nowIso);
  if (!session) return null;
  const account = db.organizers.find((o) => o._id === session.organizerId);
  if (!account) return null;
  if ((account.accountStatus ?? 'active') === 'suspended') return null;
  return { user: toOrganizerProfile(account), tokenHash };
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const resolved = resolveSessionUser(req);
  if (!resolved) {
    res.status(401).json({ error: 'Account sign-in required for this action.' });
    return;
  }
  req.organizer = resolved.user;
  req.sessionTokenHash = resolved.tokenHash;
  next();
}

function requireOrganizer(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const resolved = resolveSessionUser(req);
  if (!resolved) {
    res.status(401).json({ error: 'Organizer sign-in required for this action.' });
    return;
  }
  const user = resolved.user;
  if (user.role === 'admin') {
    req.organizer = user;
    req.sessionTokenHash = resolved.tokenHash;
    next();
    return;
  }
  if (user.role !== 'organizer') {
    res.status(403).json({ error: 'A Community Organizer or Administrator account is required.' });
    return;
  }
  if (user.approvalStatus !== 'approved') {
    res.status(403).json({
      error:
        user.approvalStatus === 'rejected'
          ? 'Your organizer application was rejected by the administrator.'
          : 'Your organizer application is pending Main Administrator approval.',
    });
    return;
  }
  req.organizer = user;
  req.sessionTokenHash = resolved.tokenHash;
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const resolved = resolveSessionUser(req);
  if (!resolved) {
    res.status(401).json({ error: 'Main Administrator sign-in required.' });
    return;
  }
  if (resolved.user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges are required for this action.' });
    return;
  }
  req.organizer = resolved.user;
  req.sessionTokenHash = resolved.tokenHash;
  next();
}

function assertDriveOwnership(
  drive: CleanupDrive,
  organizer: OrganizerProfile,
  res: Response,
): boolean {
  if (organizer.role === 'admin') {
    return true;
  }
  if (!drive.organizerId) {
    res.status(403).json({
      error:
        'This is a seeded public archive drive (read-only). Submit your own drive proposal to manage changes.',
    });
    return false;
  }
  if (drive.organizerId !== organizer._id) {
    res.status(403).json({
      error: 'Only the drive organizer who created this drive or the Main Administrator can modify it.',
    });
    return false;
  }
  return true;
}

function canViewerSeeDrive(drive: CleanupDrive, viewer: OrganizerProfile | null): boolean {
  if (viewer?.role === 'admin') return true;
  if (viewer && drive.organizerId && drive.organizerId === viewer._id) return true;
  return (drive.approvalStatus ?? 'approved') === 'approved';
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE ?? '').trim();
}

function describeWmoCode(code: number): string {
  if (code === 0) return 'Clear skies';
  if (code <= 3) return 'Partly cloudy';
  if (code <= 48) return 'Fog or mist';
  if (code <= 57) return 'Light drizzle';
  if (code <= 67) return 'Rain showers';
  if (code <= 77) return 'Snow or sleet';
  if (code <= 82) return 'Passing rain showers';
  if (code <= 99) return 'Thunderstorm risk';
  return 'Variable conditions';
}

function parseImageMagicType(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return { ext: '.png', mime: 'image/png' };
  }
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: '.webp', mime: 'image/webp' };
  }
  return null;
}

function parseDocumentMagicType(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { ext: '.pdf', mime: 'application/pdf' };
  }
  return parseImageMagicType(buf);
}

function parseOrganizerVerificationPayload(raw: unknown): OrganizerVerificationBundle | undefined {
  const obj = asPlainObject(raw);
  if (!obj) return undefined;
  const idObj = asPlainObject(obj.identity);
  const orgObj = asPlainObject(obj.organizationDetails);
  const locObj = asPlainObject(obj.locationAuthenticity);
  const expObj = asPlainObject(obj.experience);
  if (!idObj || !orgObj || !locObj) return undefined;

  const isFirstTime = Boolean(expObj?.isFirstTimeOrganizer);
  const parsedPastDrives = Math.max(0, Math.round(Number(expObj?.pastDrivesCount ?? 0) || 0));
  const parsedPastVolunteers = Math.max(0, Math.round(Number(expObj?.pastVolunteersCount ?? 0) || 0));

  return {
    identity: {
      phone: isSafeString(idObj.phone) ? idObj.phone.trim() : '',
      idType: (isSafeString(idObj.idType) ? idObj.idType.trim() : 'College / Student ID') as OrganizerIdentityDocType,
      idReference: isSafeString(idObj.idReference) ? idObj.idReference.trim() : '',
      ageConfirmed18Plus: idObj.ageConfirmed18Plus === true,
    },
    organizationDetails: {
      organizationType: (isSafeString(orgObj.organizationType)
        ? orgObj.organizationType.trim()
        : 'Student Club') as OrganizationType,
      socialOrWebsiteUrl: isSafeString(orgObj.socialOrWebsiteUrl) ? orgObj.socialOrWebsiteUrl.trim() : '',
      authorizationDocUrl: isSafeString(orgObj.authorizationDocUrl) ? orgObj.authorizationDocUrl.trim() : '',
      authorizationDocName: isSafeString(orgObj.authorizationDocName)
        ? orgObj.authorizationDocName.trim().slice(0, 120)
        : 'Authorization Document',
    },
    locationAuthenticity: {
      operatingLocality: isSafeString(locObj.operatingLocality) ? locObj.operatingLocality.trim() : '',
      proposedSites: isSafeString(locObj.proposedSites) ? locObj.proposedSites.trim() : '',
      localConnectionNote: isSafeString(locObj.localConnectionNote) ? locObj.localConnectionNote.trim() : '',
      permissionStatus: (isSafeString(locObj.permissionStatus)
        ? locObj.permissionStatus.trim()
        : 'Not Required') as SitePermissionStatus,
      permissionNote: isSafeString(locObj.permissionNote) ? locObj.permissionNote.trim() : '',
    },
    experience: {
      isFirstTimeOrganizer: isFirstTime,
      pastDrivesCount: isFirstTime ? 0 : parsedPastDrives,
      pastDrivesSummary: isSafeString(expObj?.pastDrivesSummary)
        ? expObj.pastDrivesSummary.trim().slice(0, 400)
        : '',
      pastActivityUrl: isSafeString(expObj?.pastActivityUrl) ? expObj.pastActivityUrl.trim() : '',
      pastVolunteersCount: isFirstTime ? 0 : parsedPastVolunteers,
      referenceContact: isSafeString(expObj?.referenceContact)
        ? expObj.referenceContact.trim().slice(0, 160)
        : '',
    },
  };
}

function computeDriveDefaultHours(drive: CleanupDrive): number {
  const [sh, sm] = drive.startTime.split(':').map(Number);
  const [eh, em] = drive.endTime.split(':').map(Number);
  if ([sh, sm, eh, em].every((n) => Number.isFinite(n))) {
    const mins = eh * 60 + em - (sh * 60 + sm);
    if (mins >= 30 && mins <= 720) {
      return Math.round((mins / 60) * 10) / 10;
    }
  }
  return 3.0;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '512kb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    storageMode: process.env.MONGODB_URI ? 'mongodb-configured' : 'document-store',
  });
});

// ---------------- Multi-Role Authentication (Volunteer / Organizer / Admin) ----------------

app.get('/api/auth/admin/status', (_req: Request, res: Response) => {
  const db = readDatabase();
  const hasAdminAccount = db.organizers.some((o) => o.role === 'admin');
  const envPasscodeConfigured = getEnvAdminPasscode().length > 0;
  res.json({
    hasAdminAccount,
    envPasscodeConfigured,
    canClaimFirstRunAdmin: !envPasscodeConfigured && !hasAdminAccount,
  });
});

app.post('/api/auth/admin/bootstrap', (req: Request, res: Response) => {
  if (getEnvAdminPasscode().length > 0) {
    res.status(403).json({
      error: 'ADMIN_PASSCODE is configured on the server. Use Administrator Sign In instead.',
    });
    return;
  }

  const db = readDatabase();
  if (db.organizers.some((o) => o.role === 'admin')) {
    res.status(409).json({
      error: 'A Main Administrator account has already been claimed.',
    });
    return;
  }

  const body = asPlainObject(req.body);
  if (!body) {
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }

  const name = isSafeString(body.name) ? body.name.trim() : '';
  const email = isSafeString(body.email) ? body.email.trim().toLowerCase() : '';
  const password = isSafeString(body.password) ? body.password : '';

  const fieldErrors: Record<string, string> = {};
  if (name.length < 2 || name.length > 80) {
    fieldErrors.name = 'Enter administrator full name (2 to 80 characters).';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    fieldErrors.email = 'Enter a valid administrator email address.';
  }
  if (password.length < 8 || password.length > 128) {
    fieldErrors.password = 'Administrator password must be at least 8 characters long.';
  }
  if (Object.keys(fieldErrors).length > 0) {
    res.status(400).json({ error: 'Validation failed.', fieldErrors });
    return;
  }
  if (db.organizers.some((o) => o.email === email)) {
    res.status(409).json({
      error: 'That email is already used by another account.',
      fieldErrors: { email: 'Choose a unique administrator email.' },
    });
    return;
  }

  const now = new Date();
  const adminAccount: OrganizerAccountRecord = {
    _id: generateObjectId(),
    name,
    email,
    organization: 'Green Action Hub Central Administration',
    passwordHash: hashPassword(password),
    role: 'admin',
    approvalStatus: 'approved',
    accountStatus: 'active',
    applicationNote: 'Central administrator claimed during first-run setup.',
    reviewNote: 'System bootstrap administrator.',
    reviewedAt: now.toISOString(),
    createdAt: now.toISOString(),
  };

  const rawToken = crypto.randomBytes(32).toString('hex');
  db.organizers.push(adminAccount);
  db.sessions.push({
    tokenHash: hashToken(rawToken),
    organizerId: adminAccount._id,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS).toISOString(),
  });
  writeDatabase(db);

  const profile = toOrganizerProfile(adminAccount);
  res.status(201).json({
    token: rawToken,
    user: profile,
    organizer: profile,
  });
});

app.post('/api/auth/admin/login', (req: Request, res: Response) => {
  const body = asPlainObject(req.body);
  if (!body) {
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }

  const email = isSafeString(body.email) ? body.email.trim().toLowerCase() : '';
  const password = isSafeString(body.password) ? body.password : '';
  const envPasscode = getEnvAdminPasscode();

  if (!password) {
    res.status(400).json({ error: 'Enter your administrator password or passcode.' });
    return;
  }

  const db = readDatabase();
  const now = new Date();

  // Configured server ADMIN_PASSCODE overrides claimed fallback hash
  if (envPasscode.length > 0 && safeEqualStrings(password, envPasscode)) {
    let adminAccount = db.organizers.find((o) => o.role === 'admin');
    if (!adminAccount) {
      adminAccount = {
        _id: generateObjectId(),
        name: 'Main Administrator',
        email: email && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)
          ? email
          : 'admin@greenactionhub.local',
        organization: 'Green Action Hub Central Administration',
        passwordHash: '',
        role: 'admin',
        approvalStatus: 'approved',
        accountStatus: 'active',
        createdAt: now.toISOString(),
      };
      db.organizers.push(adminAccount);
    }
    const rawToken = crypto.randomBytes(32).toString('hex');
    db.sessions.push({
      tokenHash: hashToken(rawToken),
      organizerId: adminAccount._id,
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + SESSION_TTL_MS).toISOString(),
    });
    writeDatabase(db);
    const profile = toOrganizerProfile(adminAccount);
    res.json({ token: rawToken, user: profile, organizer: profile });
    return;
  }

  // Otherwise check claimed database admin account password hash
  const adminAccount = db.organizers.find((o) => o.role === 'admin' && o.email === email);
  if (
    envPasscode.length > 0 ||
    !adminAccount ||
    !adminAccount.passwordHash ||
    !verifyPassword(password, adminAccount.passwordHash)
  ) {
    res.status(401).json({ error: 'Invalid Main Administrator credentials.' });
    return;
  }
  if ((adminAccount.accountStatus ?? 'active') === 'suspended') {
    res.status(403).json({ error: 'This administrator account is suspended.' });
    return;
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  db.sessions.push({
    tokenHash: hashToken(rawToken),
    organizerId: adminAccount._id,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS).toISOString(),
  });
  writeDatabase(db);

  const profile = toOrganizerProfile(adminAccount);
  res.json({ token: rawToken, user: profile, organizer: profile });
});

app.post('/api/auth/register', (req: Request, res: Response) => {
  const body = asPlainObject(req.body);
  if (!body) {
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }

  if (body.role === 'admin') {
    res.status(403).json({ error: 'Administrator accounts cannot be created via public sign-up.' });
    return;
  }

  const requestedRole = body.role === 'volunteer' ? 'volunteer' : 'organizer';
  const organizerVerification =
    requestedRole === 'organizer'
      ? parseOrganizerVerificationPayload(body.organizerVerification)
      : undefined;

  const candidate = {
    name: isSafeString(body.name) ? body.name : '',
    email: isSafeString(body.email) ? body.email : '',
    organization: isSafeString(body.organization) ? body.organization : '',
    password: isSafeString(body.password) ? body.password : '',
    role: requestedRole as 'volunteer' | 'organizer',
    applicationNote: isSafeString(body.applicationNote) ? body.applicationNote : '',
    organizerVerification,
  };

  const validation = validateAccountRegisterInput(candidate);
  if (!validation.valid) {
    res.status(400).json({ error: 'Validation failed.', fieldErrors: validation.errors });
    return;
  }

  const email = candidate.email.trim().toLowerCase();
  const db = readDatabase();
  if (db.organizers.some((o) => o.email === email)) {
    res.status(409).json({
      error: 'An account with this email already exists.',
      fieldErrors: { email: 'This email is already registered.' },
    });
    return;
  }

  const now = new Date();
  const newAccount: OrganizerAccountRecord = {
    _id: generateObjectId(),
    name: candidate.name.trim(),
    email,
    organization: candidate.organization.trim() || (requestedRole === 'volunteer' ? 'Independent Volunteer' : ''),
    passwordHash: hashPassword(candidate.password),
    role: requestedRole,
    // Community Organizers always require Main Administrator approval before proposing drives.
    approvalStatus: requestedRole === 'organizer' ? 'pending' : 'approved',
    accountStatus: 'active',
    applicationNote: candidate.applicationNote.trim(),
    organizerVerification: requestedRole === 'organizer' ? organizerVerification ?? null : null,
    reviewNote: '',
    reviewedAt: null,
    createdAt: now.toISOString(),
  };

  const rawToken = crypto.randomBytes(32).toString('hex');
  db.organizers.push(newAccount);
  db.sessions.push({
    tokenHash: hashToken(rawToken),
    organizerId: newAccount._id,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS).toISOString(),
  });
  writeDatabase(db);

  const profile = toOrganizerProfile(newAccount);
  res.status(201).json({
    token: rawToken,
    user: profile,
    organizer: profile,
  });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const body = asPlainObject(req.body);
  if (!body) {
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }

  const candidate = {
    email: isSafeString(body.email) ? body.email : '',
    password: isSafeString(body.password) ? body.password : '',
  };

  const validation = validateOrganizerLoginInput(candidate);
  if (!validation.valid) {
    res.status(400).json({ error: 'Validation failed.', fieldErrors: validation.errors });
    return;
  }

  const email = candidate.email.trim().toLowerCase();
  const db = readDatabase();
  const account = db.organizers.find((o) => o.email === email);
  if (!account || !account.passwordHash || !verifyPassword(candidate.password, account.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if ((account.accountStatus ?? 'active') === 'suspended') {
    res.status(403).json({
      error: 'This account has been suspended by the Main Administrator.',
    });
    return;
  }
  if (account.role === 'admin' && getEnvAdminPasscode().length > 0) {
    res.status(401).json({
      error: 'Please use the Administrator tab with the configured server passcode.',
    });
    return;
  }

  const now = new Date();
  const rawToken = crypto.randomBytes(32).toString('hex');
  db.sessions.push({
    tokenHash: hashToken(rawToken),
    organizerId: account._id,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS).toISOString(),
  });
  writeDatabase(db);

  const profile = toOrganizerProfile(account);
  res.json({
    token: rawToken,
    user: profile,
    organizer: profile,
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  res.json({ user: req.organizer, organizer: req.organizer });
});

app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const db = readDatabase();
  db.sessions = db.sessions.filter((s) => s.tokenHash !== req.sessionTokenHash);
  writeDatabase(db);
  res.json({ ok: true });
});

// Signed-in volunteer's personal contribution & points dashboard
app.get('/api/volunteer/contributions', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const db = readDatabase();
  const email = req.organizer!.email.trim().toLowerCase();
  const myRegs = db.volunteers.filter((v) => v.email.trim().toLowerCase() === email);
  const summary = computeVolunteerLeaderboard(db.volunteers).find((s) => s.email === email) ?? null;
  res.json({
    email,
    registrations: myRegs,
    summary,
    perks: REWARD_PERKS,
  });
});

// ---------------- Public Read Snapshot ----------------

app.get('/api/portal', (req: Request, res: Response) => {
  const viewer = resolveSessionUser(req)?.user ?? null;
  const db = readDatabase();
  const visibleDrives = db.drives.filter((d) => canViewerSeeDrive(d, viewer));
  const approvedDrives = db.drives.filter((d) => (d.approvalStatus ?? 'approved') === 'approved');
  const approvedDriveIds = new Set(approvedDrives.map((d) => d._id));
  const publicVolunteers = viewer?.role === 'admin'
    ? db.volunteers
    : db.volunteers.filter((v) => approvedDriveIds.has(v.driveId) || visibleDrives.some((d) => d._id === v.driveId));
  const publicReports = db.impactReports.filter(
    (r) => viewer?.role === 'admin' || approvedDriveIds.has(r.driveId),
  );
  const metrics = computePortalMetrics(approvedDrives, db.volunteers.filter((v) => approvedDriveIds.has(v.driveId)), publicReports);
  res.json({
    drives: visibleDrives.map(sanitizePublicDrive),
    volunteers: publicVolunteers,
    impactReports: publicReports,
    metrics,
  });
});

app.get('/api/metrics', (_req: Request, res: Response) => {
  const db = readDatabase();
  const approvedDrives = db.drives.filter((d) => (d.approvalStatus ?? 'approved') === 'approved');
  const approvedIds = new Set(approvedDrives.map((d) => d._id));
  res.json(
    computePortalMetrics(
      approvedDrives,
      db.volunteers.filter((v) => approvedIds.has(v.driveId)),
      db.impactReports.filter((r) => approvedIds.has(r.driveId)),
    ),
  );
});

app.get('/api/drives', (req: Request, res: Response) => {
  const viewer = resolveSessionUser(req)?.user ?? null;
  const db = readDatabase();
  const visibleDrives = db.drives.filter((d) => canViewerSeeDrive(d, viewer));
  const metrics = computePortalMetrics(visibleDrives, db.volunteers, db.impactReports);

  const search = isSafeString(req.query.search) ? req.query.search : '';
  const locality = isSafeString(req.query.locality) ? req.query.locality : 'All';
  const rawType = isSafeString(req.query.activityType) ? req.query.activityType : 'All';
  const activityType = (['All', 'Beach', 'Park', 'Campus'].includes(rawType)
    ? rawType
    : 'All') as 'All' | ActivityType;
  const rawStatus = isSafeString(req.query.status) ? req.query.status : 'All';
  const status = (['All', ...DRIVE_STATUSES].includes(rawStatus)
    ? rawStatus
    : 'All') as 'All' | DriveStatus;
  const rawSort = isSafeString(req.query.sortBy) ? req.query.sortBy : 'active-first';
  const sortBy = (
    ['active-first', 'date-asc', 'date-desc', 'capacity-open', 'waste-target'].includes(rawSort)
      ? rawSort
      : 'active-first'
  ) as 'active-first' | 'date-asc' | 'date-desc' | 'capacity-open' | 'waste-target';

  const result = filterAndSortDrives(
    visibleDrives,
    { search, locality, activityType, status, sortBy },
    metrics.driveVolunteerCounts,
  );
  res.json(result.map(sanitizePublicDrive));
});

// ---------------- Weather Analysis Proxy ----------------

app.get('/api/weather', async (req: Request, res: Response) => {
  const locality = (
    isSafeString(req.query.locality) ? req.query.locality : 'RK Beach (Beach Road)'
  ).trim();
  const date = (isSafeString(req.query.date) ? req.query.date : new Date().toISOString().slice(0, 10)).trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    res.status(400).json({ error: 'Invalid date format (expected YYYY-MM-DD).' });
    return;
  }

  const cacheKey = `${locality.toLowerCase()}::${date}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.json(cached.data);
    return;
  }

  const todayMs = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`).getTime();
  const targetMs = new Date(`${date}T00:00:00Z`).getTime();
  const diffDays = Math.round((targetMs - todayMs) / (24 * 60 * 60 * 1000));

  if (diffDays >= -2 && diffDays <= 14) {
    const coords = LOCALITY_COORDS[locality.toLowerCase()] ?? { lat: 17.732, lon: 83.318 };
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.searchParams.set('latitude', String(coords.lat));
    url.searchParams.set('longitude', String(coords.lon));
    url.searchParams.set(
      'daily',
      'weathercode,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,windspeed_10m_max,uv_index_max',
    );
    url.searchParams.set('timezone', 'auto');
    url.searchParams.set('start_date', date);
    url.searchParams.set('end_date', date);

    try {
      const response = await fetch(url.toString(), {
        signal: AbortSignal.timeout(3500),
      });
      if (response.ok) {
        const json = (await response.json()) as {
          daily?: {
            weathercode?: number[];
            temperature_2m_max?: number[];
            temperature_2m_min?: number[];
            precipitation_sum?: number[];
            precipitation_probability_max?: number[];
            windspeed_10m_max?: number[];
            uv_index_max?: number[];
          };
        };
        const d = json.daily;
        if (d && d.temperature_2m_max && d.temperature_2m_max.length > 0) {
          const tempMaxC = Math.round((d.temperature_2m_max[0] ?? 18) * 10) / 10;
          const tempMinC = Math.round((d.temperature_2m_min?.[0] ?? 12) * 10) / 10;
          const precipitationMm = Math.round((d.precipitation_sum?.[0] ?? 0) * 10) / 10;
          const precipitationChancePct = Math.round(d.precipitation_probability_max?.[0] ?? 0);
          const windSpeedKmh = Math.round(d.windspeed_10m_max?.[0] ?? 10);
          const uvIndex = Math.round((d.uv_index_max?.[0] ?? 3) * 10) / 10;
          const code = d.weathercode?.[0] ?? 1;
          const evalResult = evaluateWeatherSuitability({
            tempMaxC,
            precipitationChancePct,
            precipitationMm,
            windSpeedKmh,
            uvIndex,
          });
          const result: DriveWeatherAnalysis = {
            locality,
            date,
            source: 'open-meteo',
            condition: describeWmoCode(code),
            tempMaxC,
            tempMinC,
            precipitationMm,
            precipitationChancePct,
            windSpeedKmh,
            uvIndex,
            ...evalResult,
          };
          weatherCache.set(cacheKey, { expiresAt: Date.now() + WEATHER_CACHE_TTL_MS, data: result });
          res.json(result);
          return;
        }
      }
    } catch {
      // Fall through gracefully to seasonal baseline if external weather API times out
    }
  }

  const fallback = buildSeasonalWeatherBaseline(locality, date);
  weatherCache.set(cacheKey, { expiresAt: Date.now() + WEATHER_CACHE_TTL_MS, data: fallback });
  res.json(fallback);
});

// ---------------- Proof Photo Uploads (Before / After) ----------------

app.post(
  '/api/uploads/proof',
  express.json({ limit: '6mb' }),
  requireOrganizer,
  (req: AuthenticatedRequest, res: Response) => {
    const body = asPlainObject(req.body);
    if (!body || !isSafeString(body.dataUrl)) {
      res.status(400).json({ error: 'Provide a valid image upload payload.' });
      return;
    }

    const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i.exec(
      body.dataUrl.trim(),
    );
    if (!match) {
      res.status(400).json({ error: 'Only JPEG, PNG, or WebP images are supported.' });
      return;
    }

    const buf = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
    if (buf.length === 0 || buf.length > MAX_UPLOAD_BYTES) {
      res.status(400).json({ error: 'Image size must be between 1 byte and 4 MB.' });
      return;
    }

    const magic = parseImageMagicType(buf);
    if (!magic) {
      res.status(400).json({ error: 'Uploaded file content does not match a valid image.' });
      return;
    }

    ensureUploadsDir();
    const filename = `${crypto.randomUUID()}${magic.ext}`;
    const targetPath = resolveSafeUploadPath(filename);
    if (!targetPath) {
      res.status(500).json({ error: 'Unable to store uploaded proof image.' });
      return;
    }

    fs.writeFileSync(targetPath, buf);
    res.status(201).json({ url: `/api/uploads/${filename}` });
  },
);

app.post(
  '/api/uploads/authorization',
  express.json({ limit: '6mb' }),
  (req: Request, res: Response) => {
    const body = asPlainObject(req.body);
    if (!body || !isSafeString(body.dataUrl)) {
      res.status(400).json({ error: 'Provide a valid authorization document upload payload.' });
      return;
    }

    const match =
      /^data:(image\/(?:jpeg|jpg|png|webp)|application\/pdf);base64,([A-Za-z0-9+/=\s]+)$/i.exec(
        body.dataUrl.trim(),
      );
    if (!match) {
      res
        .status(400)
        .json({ error: 'Only PDF, JPEG, PNG, or WebP authorization documents are supported.' });
      return;
    }

    const buf = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
    if (buf.length === 0 || buf.length > MAX_UPLOAD_BYTES) {
      res.status(400).json({ error: 'Document size must be between 1 byte and 4 MB.' });
      return;
    }

    const magic = parseDocumentMagicType(buf);
    if (!magic) {
      res
        .status(400)
        .json({ error: 'Uploaded file content does not match a valid PDF, JPEG, PNG, or WebP document.' });
      return;
    }

    ensureUploadsDir();
    const filename = `${crypto.randomUUID()}${magic.ext}`;
    const targetPath = resolveSafeUploadPath(filename);
    if (!targetPath) {
      res.status(500).json({ error: 'Unable to store uploaded authorization document.' });
      return;
    }

    const originalName = isSafeString(body.fileName)
      ? path.basename(body.fileName).replace(/[^\w.\- ]+/g, '').slice(0, 100) || `authorization${magic.ext}`
      : `authorization${magic.ext}`;

    fs.writeFileSync(targetPath, buf);
    res.status(201).json({
      url: `/api/uploads/${filename}`,
      fileName: originalName,
      mimeType: magic.mime,
    });
  },
);

app.get('/api/uploads/:filename', (req: Request, res: Response) => {
  const filename = req.params.filename;
  const targetPath = resolveSafeUploadPath(filename);
  if (!targetPath || !fs.existsSync(targetPath)) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }

  const ext = path.extname(filename).toLowerCase();
  const mime =
    ext === '.pdf'
      ? 'application/pdf'
      : ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : 'image/jpeg';

  res.setHeader('Content-Type', mime);
  if (ext === '.pdf') {
    res.setHeader('Content-Disposition', 'inline');
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  fs.createReadStream(targetPath).pipe(res);
});

// ---------------- Rewards & Leaderboard Endpoints ----------------

app.get('/api/rewards/leaderboard', (_req: Request, res: Response) => {
  const db = readDatabase();
  const leaderboard = computeVolunteerLeaderboard(db.volunteers).map((entry) => ({
    ...entry,
    email: maskEmail(entry.email),
  }));
  res.json({ leaderboard, perks: REWARD_PERKS });
});

app.get('/api/rewards/lookup', (req: Request, res: Response) => {
  const q = isSafeString(req.query.query) ? req.query.query.trim().toLowerCase() : '';
  if (q.length < 3) {
    res.status(400).json({ error: 'Enter your registration ID (e.g. VOL-2027-001) or email.' });
    return;
  }

  const db = readDatabase();
  const matchedVol = db.volunteers.find(
    (v) => v.regNumber.toLowerCase() === q || v.email.trim().toLowerCase() === q,
  );
  if (!matchedVol) {
    res.status(404).json({ error: 'No volunteer record matched that ID or email address.' });
    return;
  }

  const allSummaries = computeVolunteerLeaderboard(db.volunteers);
  const summary = allSummaries.find(
    (s) => s.email === matchedVol.email.trim().toLowerCase(),
  );
  if (!summary) {
    res.status(404).json({ error: 'Unable to compute rewards summary.' });
    return;
  }

  res.json({
    summary: { ...summary, email: maskEmail(summary.email) },
    perks: REWARD_PERKS,
  });
});

// ---------------- Protected Organizer Drive Mutations ----------------

app.get('/api/organizer/analytics', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  if (req.organizer!.role === 'volunteer') {
    res.status(403).json({ error: 'Organizer or Administrator access required.' });
    return;
  }
  const db = readDatabase();
  const ownedDrives =
    req.organizer!.role === 'admin'
      ? db.drives
      : db.drives.filter((d) => d.organizerId === req.organizer!._id);
  const analytics = computeOrganizerAnalytics(ownedDrives, db.volunteers, db.impactReports);
  res.json(analytics);
});

app.post('/api/drives', requireOrganizer, (req: AuthenticatedRequest, res: Response) => {
  const body = asPlainObject(req.body);
  if (!body) {
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }

  const candidate = {
    title: isSafeString(body.title) ? body.title : '',
    locality: isSafeString(body.locality) ? body.locality : '',
    activityType: body.activityType as ActivityType,
    meetingPoint: isSafeString(body.meetingPoint) ? body.meetingPoint : '',
    organizer: isSafeString(body.organizer) ? body.organizer : '',
    date: isSafeString(body.date) ? body.date : '',
    startTime: isSafeString(body.startTime) ? body.startTime : '',
    endTime: isSafeString(body.endTime) ? body.endTime : '',
    capacity: Number(body.capacity),
    wasteTargetKg: Number(body.wasteTargetKg),
    equipmentProvided: isSafeString(body.equipmentProvided) ? body.equipmentProvided : '',
    safetyBrief: isSafeString(body.safetyBrief) ? body.safetyBrief : '',
    medicalEmergencyContact: isSafeString(body.medicalEmergencyContact)
      ? body.medicalEmergencyContact
      : '',
    medicalEmergencyPhone: isSafeString(body.medicalEmergencyPhone)
      ? body.medicalEmergencyPhone
      : '',
    nearestMedicalFacility: isSafeString(body.nearestMedicalFacility)
      ? body.nearestMedicalFacility
      : '',
    firstAidAvailable: body.firstAidAvailable === true,
    foodProvided: body.foodProvided as FoodProvision,
    foodDetails: isSafeString(body.foodDetails) ? body.foodDetails : '',
    description: isSafeString(body.description) ? body.description : '',
  };

  const validation = validateDriveInput(candidate);
  if (!validation.valid) {
    res.status(400).json({ error: 'Validation failed.', fieldErrors: validation.errors });
    return;
  }

  const db = readDatabase();
  const year = Number.parseInt(candidate.date.slice(0, 4), 10) || new Date().getFullYear();
  const now = new Date().toISOString();
  const isAdmin = req.organizer!.role === 'admin';

  const newDrive: CleanupDrive = {
    _id: generateObjectId(),
    refCode: nextRefCode(
      'GAH',
      year,
      db.drives.map((d) => d.refCode),
    ),
    title: candidate.title.trim(),
    locality: candidate.locality.trim(),
    activityType: candidate.activityType,
    status: 'Upcoming',
    meetingPoint: candidate.meetingPoint.trim(),
    organizer: candidate.organizer.trim(),
    organizerId: req.organizer!._id,
    organizerOwnerName: req.organizer!.name,
    date: candidate.date.trim(),
    startTime: candidate.startTime.trim(),
    endTime: candidate.endTime.trim(),
    capacity: Math.round(candidate.capacity),
    wasteTargetKg: Math.round(candidate.wasteTargetKg * 10) / 10,
    wasteCollectedKg: 0,
    equipmentProvided: candidate.equipmentProvided.trim(),
    safetyBrief: candidate.safetyBrief.trim(),
    medicalEmergencyContact: candidate.medicalEmergencyContact.trim(),
    medicalEmergencyPhone: candidate.medicalEmergencyPhone.trim(),
    nearestMedicalFacility: candidate.nearestMedicalFacility.trim(),
    firstAidAvailable: candidate.firstAidAvailable,
    foodProvided: candidate.foodProvided,
    foodDetails: candidate.foodDetails.trim(),
    description: candidate.description.trim(),
    approvalStatus: isAdmin ? 'approved' : 'pending',
    approvalNote: isAdmin ? 'Approved on creation by Main Administrator.' : '',
    reviewedBy: isAdmin ? req.organizer!.name : null,
    reviewedAt: isAdmin ? now : null,
    verificationStatus: isAdmin ? 'verified' : 'unverified',
    suspiciousFlagReason: '',
    flaggedAt: null,
    qrCheckInEnabled: isAdmin,
    qrToken: generateQrToken(),
    createdAt: now,
    updatedAt: now,
  };

  db.drives.unshift(newDrive);
  writeDatabase(db);
  res.status(201).json(newDrive);
});

app.get('/api/drives/:id/qr', requireOrganizer, (req: AuthenticatedRequest, res: Response) => {
  const driveId = sanitizeId(req.params.id);
  if (!driveId) {
    res.status(400).json({ error: 'Invalid drive identifier.' });
    return;
  }

  const db = readDatabase();
  const drive = db.drives.find((d) => d._id === driveId);
  if (!drive) {
    res.status(404).json({ error: 'Cleanup drive not found.' });
    return;
  }
  if (!assertDriveOwnership(drive, req.organizer!, res)) return;

  res.json({
    driveId: drive._id,
    refCode: drive.refCode,
    title: drive.title,
    qrCheckInEnabled: drive.qrCheckInEnabled !== false,
    qrToken: drive.qrToken,
  });
});

app.post(
  '/api/drives/:id/qr/rotate',
  requireOrganizer,
  (req: AuthenticatedRequest, res: Response) => {
    const driveId = sanitizeId(req.params.id);
    if (!driveId) {
      res.status(400).json({ error: 'Invalid drive identifier.' });
      return;
    }

    const db = readDatabase();
    const idx = db.drives.findIndex((d) => d._id === driveId);
    if (idx === -1) {
      res.status(404).json({ error: 'Cleanup drive not found.' });
      return;
    }
    const existing = db.drives[idx];
    if (!assertDriveOwnership(existing, req.organizer!, res)) return;

    const updated: CleanupDrive = {
      ...existing,
      qrToken: generateQrToken(),
      qrCheckInEnabled: true,
      updatedAt: new Date().toISOString(),
    };
    db.drives[idx] = updated;
    writeDatabase(db);

    res.json({
      driveId: updated._id,
      refCode: updated.refCode,
      title: updated.title,
      qrCheckInEnabled: updated.qrCheckInEnabled,
      qrToken: updated.qrToken,
    });
  },
);

app.patch('/api/drives/:id', requireOrganizer, (req: AuthenticatedRequest, res: Response) => {
  const driveId = sanitizeId(req.params.id);
  if (!driveId) {
    res.status(400).json({ error: 'Invalid drive identifier.' });
    return;
  }

  const body = asPlainObject(req.body);
  if (!body) {
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }

  const db = readDatabase();
  const idx = db.drives.findIndex((d) => d._id === driveId);
  if (idx === -1) {
    res.status(404).json({ error: 'Cleanup drive not found.' });
    return;
  }

  const existing = db.drives[idx];
  if (!assertDriveOwnership(existing, req.organizer!, res)) return;

  const nextStatus =
    isSafeString(body.status) && DRIVE_STATUSES.includes(body.status as DriveStatus)
      ? (body.status as DriveStatus)
      : existing.status;

  if (body.status !== undefined && !DRIVE_STATUSES.includes(body.status as DriveStatus)) {
    res.status(400).json({ error: 'Invalid drive status value.' });
    return;
  }

  let nextWaste = existing.wasteCollectedKg;
  if (body.wasteCollectedKg !== undefined) {
    const parsedWaste = Number(body.wasteCollectedKg);
    if (!Number.isFinite(parsedWaste) || parsedWaste < 0 || parsedWaste > 50000) {
      res.status(400).json({ error: 'Waste collected must be between 0 and 50,000 kg.' });
      return;
    }
    nextWaste = Math.round(parsedWaste * 10) / 10;
  }

  const nextQrEnabled =
    typeof body.qrCheckInEnabled === 'boolean'
      ? body.qrCheckInEnabled
      : existing.qrCheckInEnabled !== false;

  const updated: CleanupDrive = {
    ...existing,
    status: nextStatus,
    wasteCollectedKg: nextWaste,
    qrCheckInEnabled: nextQrEnabled,
    updatedAt: new Date().toISOString(),
  };

  db.drives[idx] = updated;
  writeDatabase(db);
  res.json(updated);
});

app.delete('/api/drives/:id', requireOrganizer, (req: AuthenticatedRequest, res: Response) => {
  const driveId = sanitizeId(req.params.id);
  if (!driveId) {
    res.status(400).json({ error: 'Invalid drive identifier.' });
    return;
  }

  const db = readDatabase();
  const target = db.drives.find((d) => d._id === driveId);
  if (!target) {
    res.status(404).json({ error: 'Cleanup drive not found.' });
    return;
  }

  if (!assertDriveOwnership(target, req.organizer!, res)) return;

  db.drives = db.drives.filter((d) => d._id !== driveId);
  db.volunteers = db.volunteers.filter((v) => v.driveId !== driveId);
  db.impactReports = db.impactReports.filter((r) => r.driveId !== driveId);
  writeDatabase(db);
  res.json({ deleted: true, _id: driveId });
});

// ---------------- Volunteer & QR Check-In Endpoints ----------------

app.get('/api/volunteers', (req: Request, res: Response) => {
  const db = readDatabase();
  const driveId = isSafeString(req.query.driveId) ? req.query.driveId : '';
  const status = isSafeString(req.query.attendanceStatus) ? req.query.attendanceStatus : 'All';

  let list = db.volunteers;
  if (driveId && driveId !== 'All') {
    list = list.filter((v) => v.driveId === driveId);
  }
  if (status && status !== 'All' && ATTENDANCE_STATUSES.includes(status as AttendanceStatus)) {
    list = list.filter((v) => v.attendanceStatus === status);
  }
  res.json(list);
});

// Public volunteer self-registration (no organizer login required)
app.post('/api/volunteers', (req: Request, res: Response) => {
  const body = asPlainObject(req.body);
  if (!body) {
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }

  const candidate = {
    driveId: isSafeString(body.driveId) ? body.driveId : '',
    fullName: isSafeString(body.fullName) ? body.fullName : '',
    email: isSafeString(body.email) ? body.email : '',
    phone: isSafeString(body.phone) ? body.phone : '',
    affiliation: isSafeString(body.affiliation) ? body.affiliation : '',
    rolePreference: body.rolePreference as VolunteerRegistration['rolePreference'],
    preferredActivity: body.preferredActivity as ActivityType,
    safetyAcknowledged: body.safetyAcknowledged === true,
  };

  const db = readDatabase();
  const targetDrive = db.drives.find((d) => d._id === candidate.driveId);
  if (targetDrive && (targetDrive.approvalStatus ?? 'approved') !== 'approved') {
    res.status(403).json({
      error: 'Registration is unavailable until this drive proposal is approved by the Main Administrator.',
    });
    return;
  }
  const validation = validateVolunteerInput(candidate, targetDrive, db.volunteers);
  if (!validation.valid) {
    res.status(400).json({ error: 'Validation failed.', fieldErrors: validation.errors });
    return;
  }

  const now = new Date().toISOString();
  const year = new Date().getFullYear();
  const newVolunteer: VolunteerRegistration = {
    _id: generateObjectId(),
    regNumber: nextRefCode(
      'VOL',
      year,
      db.volunteers.map((v) => v.regNumber),
    ),
    driveId: candidate.driveId,
    fullName: candidate.fullName.trim(),
    email: candidate.email.trim().toLowerCase(),
    phone: candidate.phone.trim(),
    affiliation: candidate.affiliation.trim(),
    rolePreference: candidate.rolePreference,
    preferredActivity: candidate.preferredActivity,
    attendanceStatus: 'Registered',
    hoursLogged: 0,
    safetyAcknowledged: true,
    checkedInVia: null,
    checkedInAt: null,
    checkedOutAt: null,
    registeredAt: now,
    updatedAt: now,
  };

  db.volunteers.unshift(newVolunteer);
  writeDatabase(db);
  res.status(201).json(newVolunteer);
});

// Public QR Attendance Check-In / Check-Out (requires valid drive qrToken!)
app.post('/api/attendance/qr-checkin', (req: Request, res: Response) => {
  const body = asPlainObject(req.body);
  if (!body) {
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }

  const refCode = isSafeString(body.refCode) ? body.refCode.trim().toUpperCase() : '';
  const qrToken = isSafeString(body.qrToken) ? body.qrToken.trim() : '';
  const identifier = isSafeString(body.identifier) ? body.identifier.trim().toLowerCase() : '';

  if (!refCode || !qrToken || !identifier) {
    res.status(400).json({
      error: 'Drive reference, QR token, and your registration ID or email are required.',
    });
    return;
  }

  const db = readDatabase();
  const drive = db.drives.find((d) => d.refCode.toUpperCase() === refCode);
  if (!drive) {
    res.status(404).json({ error: 'Cleanup drive not found.' });
    return;
  }

  if (drive.qrCheckInEnabled === false) {
    res.status(403).json({ error: 'QR attendance check-in is currently paused for this drive.' });
    return;
  }

  if (!drive.qrToken || !safeEqualStrings(drive.qrToken, qrToken)) {
    res.status(403).json({
      error: 'Invalid or expired QR attendance pass. Please scan the latest QR poster on-site.',
    });
    return;
  }

  if (drive.status === 'Cancelled') {
    res.status(400).json({ error: 'This cleanup drive has been cancelled.' });
    return;
  }

  const volIdx = db.volunteers.findIndex(
    (v) =>
      v.driveId === drive._id &&
      v.attendanceStatus !== 'Cancelled' &&
      (v.regNumber.toLowerCase() === identifier || v.email.trim().toLowerCase() === identifier),
  );
  if (volIdx === -1) {
    res.status(404).json({
      error: 'No active registration found for this drive with that ID or email address.',
    });
    return;
  }

  const existing = db.volunteers[volIdx];
  const now = new Date();
  const nowIso = now.toISOString();

  if (existing.attendanceStatus === 'Completed') {
    res.status(409).json({
      error: 'You have already checked out and completed attendance for this drive.',
    });
    return;
  }

  if (existing.attendanceStatus === 'No-Show') {
    res.status(409).json({
      error: 'This registration is marked No-Show. Please speak with the site organizer.',
    });
    return;
  }

  const prevPoints = computeRegistrationPoints(existing);
  let updated: VolunteerRegistration;
  let action: 'check-in' | 'check-out';
  let message: string;

  if (existing.attendanceStatus === 'Registered') {
    action = 'check-in';
    updated = {
      ...existing,
      attendanceStatus: 'Checked In',
      checkedInVia: 'qr',
      checkedInAt: nowIso,
      hoursLogged: Math.max(existing.hoursLogged, 0.5),
      updatedAt: nowIso,
    };
    updated.pointsAwarded = computeRegistrationPoints(updated);
    message = `Checked in for ${drive.refCode}! Scan the QR code again when leaving to complete check-out and earn full points.`;
  } else {
    action = 'check-out';
    let computedHours = computeDriveDefaultHours(drive);
    if (existing.checkedInAt) {
      const elapsedHrs = (now.getTime() - new Date(existing.checkedInAt).getTime()) / (60 * 60 * 1000);
      if (Number.isFinite(elapsedHrs) && elapsedHrs >= 0.5) {
        computedHours = Math.min(8, Math.round(elapsedHrs * 2) / 2);
      }
    }
    updated = {
      ...existing,
      attendanceStatus: 'Completed',
      checkedInVia: existing.checkedInVia ?? 'qr',
      checkedInAt: existing.checkedInAt ?? nowIso,
      checkedOutAt: nowIso,
      hoursLogged: computedHours,
      updatedAt: nowIso,
    };
    updated.pointsAwarded = computeRegistrationPoints(updated);
    message = `Check-out complete! ${computedHours} verified hours recorded for ${drive.refCode}.`;
  }

  db.volunteers[volIdx] = updated;
  writeDatabase(db);

  const summary = computeVolunteerLeaderboard(db.volunteers).find(
    (s) => s.email === updated.email.trim().toLowerCase(),
  );
  const newPoints = computeRegistrationPoints(updated);

  res.json({
    action,
    message,
    volunteer: updated,
    pointsEarnedThisAction: Math.max(0, newPoints - prevPoints),
    totalVolunteerPoints: summary?.totalPoints ?? newPoints,
    tier: summary?.tier ?? 'Civic Steward',
    driveRefCode: drive.refCode,
    driveTitle: drive.title,
  });
});

app.patch('/api/volunteers/:id', requireOrganizer, (req: AuthenticatedRequest, res: Response) => {
  const volId = sanitizeId(req.params.id);
  if (!volId) {
    res.status(400).json({ error: 'Invalid volunteer identifier.' });
    return;
  }

  const body = asPlainObject(req.body);
  if (!body) {
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }

  const db = readDatabase();
  const idx = db.volunteers.findIndex((v) => v._id === volId);
  if (idx === -1) {
    res.status(404).json({ error: 'Volunteer registration not found.' });
    return;
  }

  const existing = db.volunteers[idx];
  const drive = db.drives.find((d) => d._id === existing.driveId);
  if (!drive) {
    res.status(404).json({ error: 'Associated drive not found.' });
    return;
  }
  if (!assertDriveOwnership(drive, req.organizer!, res)) return;

  if (
    body.attendanceStatus === undefined ||
    !ATTENDANCE_STATUSES.includes(body.attendanceStatus as AttendanceStatus)
  ) {
    res.status(400).json({ error: 'Invalid attendance status value.' });
    return;
  }

  const nextStatus = body.attendanceStatus as AttendanceStatus;
  let nextHours = existing.hoursLogged;
  if (body.hoursLogged !== undefined) {
    const parsedHours = Number(body.hoursLogged);
    if (!Number.isFinite(parsedHours) || parsedHours < 0 || parsedHours > 24) {
      res.status(400).json({ error: 'Logged hours must be between 0 and 24.' });
      return;
    }
    nextHours = Math.round(parsedHours * 10) / 10;
  } else if (nextStatus === 'Completed' && nextHours === 0) {
    nextHours = computeDriveDefaultHours(drive);
  } else if (nextStatus === 'Checked In' && nextHours === 0) {
    nextHours = 1.5;
  } else if (
    nextStatus === 'Registered' ||
    nextStatus === 'No-Show' ||
    nextStatus === 'Cancelled'
  ) {
    nextHours = 0;
  }

  const updated: VolunteerRegistration = {
    ...existing,
    attendanceStatus: nextStatus,
    hoursLogged: nextHours,
    checkedInVia:
      nextStatus === 'Checked In' || nextStatus === 'Completed'
        ? (existing.checkedInVia ?? 'organizer')
        : null,
    updatedAt: new Date().toISOString(),
  };

  db.volunteers[idx] = updated;
  writeDatabase(db);
  res.json(updated);
});

app.delete('/api/volunteers/:id', requireOrganizer, (req: AuthenticatedRequest, res: Response) => {
  const volId = sanitizeId(req.params.id);
  if (!volId) {
    res.status(400).json({ error: 'Invalid volunteer identifier.' });
    return;
  }

  const db = readDatabase();
  const existing = db.volunteers.find((v) => v._id === volId);
  if (!existing) {
    res.status(404).json({ error: 'Volunteer registration not found.' });
    return;
  }

  const drive = db.drives.find((d) => d._id === existing.driveId);
  if (!drive) {
    res.status(404).json({ error: 'Associated drive not found.' });
    return;
  }
  if (!assertDriveOwnership(drive, req.organizer!, res)) return;

  db.volunteers = db.volunteers.filter((v) => v._id !== volId);
  writeDatabase(db);
  res.json({ deleted: true, _id: volId });
});

// ---------------- Impact Endpoints ----------------

app.get('/api/impact', (_req: Request, res: Response) => {
  const db = readDatabase();
  res.json(db.impactReports);
});

app.post('/api/impact', requireOrganizer, (req: AuthenticatedRequest, res: Response) => {
  const body = asPlainObject(req.body);
  if (!body) {
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }

  const candidate = {
    driveId: isSafeString(body.driveId) ? body.driveId : '',
    completedDate: isSafeString(body.completedDate) ? body.completedDate : '',
    leadCoordinator: isSafeString(body.leadCoordinator) ? body.leadCoordinator : '',
    volunteersParticipated: Number(body.volunteersParticipated),
    bagsCollected: Number(body.bagsCollected),
    plasticsKg: Number(body.plasticsKg),
    glassMetalKg: Number(body.glassMetalKg),
    generalDebrisKg: Number(body.generalDebrisKg),
    organicKg: Number(body.organicKg),
    recyclablesKg: Number(body.recyclablesKg),
    siteNotes: isSafeString(body.siteNotes) ? body.siteNotes : '',
    outcomeSummary: isSafeString(body.outcomeSummary) ? body.outcomeSummary : '',
    beforeImageUrl: isSafeString(body.beforeImageUrl) ? body.beforeImageUrl.trim() : undefined,
    beforeImageCaption: isSafeString(body.beforeImageCaption)
      ? body.beforeImageCaption.trim().slice(0, 200)
      : undefined,
    afterImageUrl: isSafeString(body.afterImageUrl) ? body.afterImageUrl.trim() : undefined,
    afterImageCaption: isSafeString(body.afterImageCaption)
      ? body.afterImageCaption.trim().slice(0, 200)
      : undefined,
  };

  if (candidate.beforeImageUrl && !isSafeImageUrl(candidate.beforeImageUrl)) {
    res.status(400).json({ error: 'Invalid before-cleanup image URL.' });
    return;
  }
  if (candidate.afterImageUrl && !isSafeImageUrl(candidate.afterImageUrl)) {
    res.status(400).json({ error: 'Invalid after-cleanup image URL.' });
    return;
  }

  const validation = validateImpactInput(candidate);
  if (!validation.valid) {
    res.status(400).json({ error: 'Validation failed.', fieldErrors: validation.errors });
    return;
  }

  const db = readDatabase();
  const driveIdx = db.drives.findIndex((d) => d._id === candidate.driveId);
  if (driveIdx === -1) {
    res.status(404).json({ error: 'Referenced cleanup drive not found.' });
    return;
  }

  const drive = db.drives[driveIdx];
  if (!assertDriveOwnership(drive, req.organizer!, res)) return;

  const totalWasteKg =
    Math.round(
      (candidate.plasticsKg +
        candidate.glassMetalKg +
        candidate.generalDebrisKg +
        candidate.organicKg) *
        10,
    ) / 10;

  const year = Number.parseInt(candidate.completedDate.slice(0, 4), 10) || new Date().getFullYear();
  const now = new Date().toISOString();

  const existingIdx = db.impactReports.findIndex((r) => r.driveId === drive._id);
  const existing = existingIdx !== -1 ? db.impactReports[existingIdx] : undefined;

  const finalBeforeUrl = candidate.beforeImageUrl || existing?.beforeImageUrl;
  const finalAfterUrl = candidate.afterImageUrl || existing?.imageUrl;

  const reportPayload: ImpactReport = {
    _id: existing?._id ?? generateObjectId(),
    reportCode:
      existing?.reportCode ??
      nextRefCode(
        'IMP',
        year,
        db.impactReports.map((r) => r.reportCode),
      ),
    driveId: drive._id,
    driveTitle: drive.title,
    locality: drive.locality,
    activityType: drive.activityType,
    completedDate: candidate.completedDate.trim(),
    organizer: drive.organizer,
    leadCoordinator: candidate.leadCoordinator.trim(),
    volunteersParticipated: Math.round(candidate.volunteersParticipated),
    bagsCollected: Math.round(candidate.bagsCollected),
    totalWasteKg,
    recyclablesKg: Math.round(candidate.recyclablesKg * 10) / 10,
    wasteBreakdown: {
      plasticsKg: Math.round(candidate.plasticsKg * 10) / 10,
      glassMetalKg: Math.round(candidate.glassMetalKg * 10) / 10,
      generalDebrisKg: Math.round(candidate.generalDebrisKg * 10) / 10,
      organicKg: Math.round(candidate.organicKg * 10) / 10,
    },
    siteNotes: candidate.siteNotes.trim(),
    outcomeSummary: candidate.outcomeSummary.trim(),
    beforeImageUrl: finalBeforeUrl,
    beforeImageCaption:
      candidate.beforeImageCaption ||
      existing?.beforeImageCaption ||
      (finalBeforeUrl ? 'Before — Pre-cleanup site condition documented by organizer.' : undefined),
    imageUrl: finalAfterUrl,
    imageCaption:
      candidate.afterImageCaption ||
      existing?.imageCaption ||
      (finalAfterUrl ? 'After — Post-cleanup restored site condition.' : undefined),
    proofVerified: Boolean(finalBeforeUrl && finalAfterUrl),
    proofSubmittedAt: finalBeforeUrl || finalAfterUrl ? now : existing?.proofSubmittedAt,
    verificationStatus: req.organizer!.role === 'admin' ? 'verified' : 'unverified',
    verificationNote: existing?.verificationNote ?? '',
    verifiedBy:
      req.organizer!.role === 'admin'
        ? `Main Administrator: ${req.organizer!.name}`
        : `Organizer: ${req.organizer!.name} (${req.organizer!.organization})`,
    createdAt: existing?.createdAt ?? now,
  };

  if (existingIdx !== -1) {
    db.impactReports[existingIdx] = reportPayload;
  } else {
    db.impactReports.unshift(reportPayload);
  }

  db.drives[driveIdx] = {
    ...drive,
    status: 'Completed',
    wasteCollectedKg: totalWasteKg,
    updatedAt: now,
  };

  writeDatabase(db);
  res.status(201).json(reportPayload);
});

// ---------------- Main Administrator Console Endpoints ----------------

app.get('/api/admin/analytics', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const db = readDatabase();
  const userProfiles = db.organizers.map(toOrganizerProfile);
  res.json(computeAdminAnalytics(userProfiles, db.drives, db.volunteers, db.impactReports));
});

app.get('/api/admin/organizers', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const db = readDatabase();
  const list = db.organizers
    .filter((o) => o.role === 'organizer')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(toOrganizerProfile);
  res.json(list);
});

app.patch('/api/admin/organizers/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const userId = sanitizeId(req.params.id);
  if (!userId) {
    res.status(400).json({ error: 'Invalid account identifier.' });
    return;
  }
  const body = asPlainObject(req.body);
  if (!body) {
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }
  const approvalStatus = body.approvalStatus as OrganizerApprovalStatus;
  if (!['pending', 'approved', 'rejected'].includes(approvalStatus)) {
    res.status(400).json({ error: 'approvalStatus must be pending, approved, or rejected.' });
    return;
  }
  const reviewNote = isSafeString(body.reviewNote) ? body.reviewNote.trim().slice(0, 300) : '';

  const db = readDatabase();
  const idx = db.organizers.findIndex((o) => o._id === userId && o.role === 'organizer');
  if (idx === -1) {
    res.status(404).json({ error: 'Organizer application not found.' });
    return;
  }

  db.organizers[idx] = {
    ...db.organizers[idx],
    approvalStatus,
    reviewNote,
    reviewedAt: new Date().toISOString(),
  };
  writeDatabase(db);
  res.json(toOrganizerProfile(db.organizers[idx]));
});

app.get('/api/admin/drives', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const db = readDatabase();
  res.json(db.drives.map(sanitizePublicDrive));
});

app.patch('/api/admin/drives/:id/review', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const driveId = sanitizeId(req.params.id);
  if (!driveId) {
    res.status(400).json({ error: 'Invalid drive identifier.' });
    return;
  }
  const body = asPlainObject(req.body);
  if (!body) {
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }
  const approvalStatus = body.approvalStatus as DriveApprovalStatus;
  if (!['pending', 'approved', 'rejected'].includes(approvalStatus)) {
    res.status(400).json({ error: 'approvalStatus must be pending, approved, or rejected.' });
    return;
  }
  const approvalNote = isSafeString(body.approvalNote) ? body.approvalNote.trim().slice(0, 300) : '';

  const db = readDatabase();
  const idx = db.drives.findIndex((d) => d._id === driveId);
  if (idx === -1) {
    res.status(404).json({ error: 'Cleanup drive not found.' });
    return;
  }

  const now = new Date().toISOString();
  db.drives[idx] = {
    ...db.drives[idx],
    approvalStatus,
    approvalNote,
    reviewedBy: req.organizer!.name,
    reviewedAt: now,
    qrCheckInEnabled: approvalStatus === 'approved',
    updatedAt: now,
  };
  writeDatabase(db);
  res.json(sanitizePublicDrive(db.drives[idx]));
});

app.patch('/api/admin/drives/:id/verify', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const driveId = sanitizeId(req.params.id);
  if (!driveId) {
    res.status(400).json({ error: 'Invalid drive identifier.' });
    return;
  }
  const body = asPlainObject(req.body);
  if (!body) {
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }
  const verificationStatus = body.verificationStatus as VerificationStatus;
  if (!['verified', 'flagged', 'unverified'].includes(verificationStatus)) {
    res.status(400).json({ error: 'verificationStatus must be verified, flagged, or unverified.' });
    return;
  }
  const reason = isSafeString(body.reason) ? body.reason.trim().slice(0, 300) : '';

  const db = readDatabase();
  const idx = db.drives.findIndex((d) => d._id === driveId);
  if (idx === -1) {
    res.status(404).json({ error: 'Cleanup drive not found.' });
    return;
  }

  const now = new Date().toISOString();
  db.drives[idx] = {
    ...db.drives[idx],
    verificationStatus,
    suspiciousFlagReason: verificationStatus === 'flagged' ? reason || 'Flagged for review by administrator.' : '',
    flaggedAt: verificationStatus === 'flagged' ? now : null,
    qrCheckInEnabled: verificationStatus === 'flagged' ? false : db.drives[idx].qrCheckInEnabled,
    updatedAt: now,
  };
  writeDatabase(db);
  res.json(sanitizePublicDrive(db.drives[idx]));
});

app.patch('/api/admin/impact/:id/verify', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const reportId = sanitizeId(req.params.id);
  if (!reportId) {
    res.status(400).json({ error: 'Invalid impact report identifier.' });
    return;
  }
  const body = asPlainObject(req.body);
  if (!body) {
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }
  const verificationStatus = body.verificationStatus as VerificationStatus;
  if (!['verified', 'flagged', 'unverified'].includes(verificationStatus)) {
    res.status(400).json({ error: 'verificationStatus must be verified, flagged, or unverified.' });
    return;
  }
  const note = isSafeString(body.note) ? body.note.trim().slice(0, 300) : '';

  const db = readDatabase();
  const idx = db.impactReports.findIndex((r) => r._id === reportId);
  if (idx === -1) {
    res.status(404).json({ error: 'Impact report not found.' });
    return;
  }

  db.impactReports[idx] = {
    ...db.impactReports[idx],
    verificationStatus,
    verificationNote: note,
    verifiedBy:
      verificationStatus === 'verified'
        ? `Main Administrator: ${req.organizer!.name}`
        : db.impactReports[idx].verifiedBy,
  };
  writeDatabase(db);
  res.json(db.impactReports[idx]);
});

app.get('/api/admin/users', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  const db = readDatabase();
  const list = [...db.organizers]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(toOrganizerProfile);
  res.json(list);
});

app.patch('/api/admin/users/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const userId = sanitizeId(req.params.id);
  if (!userId) {
    res.status(400).json({ error: 'Invalid account identifier.' });
    return;
  }
  if (userId === req.organizer!._id) {
    res.status(400).json({ error: 'You cannot suspend your own administrator account.' });
    return;
  }
  const body = asPlainObject(req.body);
  if (!body) {
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }
  const accountStatus = body.accountStatus as AccountStatus;
  if (!['active', 'suspended'].includes(accountStatus)) {
    res.status(400).json({ error: 'accountStatus must be active or suspended.' });
    return;
  }

  const db = readDatabase();
  const idx = db.organizers.findIndex((o) => o._id === userId);
  if (idx === -1) {
    res.status(404).json({ error: 'User account not found.' });
    return;
  }
  if (db.organizers[idx].role === 'admin' && accountStatus === 'suspended') {
    res.status(400).json({ error: 'Administrator accounts cannot be suspended from this panel.' });
    return;
  }

  db.organizers[idx] = {
    ...db.organizers[idx],
    accountStatus,
  };
  if (accountStatus === 'suspended') {
    db.sessions = db.sessions.filter((s) => s.organizerId !== userId);
  }
  writeDatabase(db);
  res.json(toOrganizerProfile(db.organizers[idx]));
});

app.delete('/api/admin/users/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const userId = sanitizeId(req.params.id);
  if (!userId) {
    res.status(400).json({ error: 'Invalid account identifier.' });
    return;
  }
  if (userId === req.organizer!._id) {
    res.status(400).json({ error: 'You cannot delete your own administrator account.' });
    return;
  }

  const db = readDatabase();
  const target = db.organizers.find((o) => o._id === userId);
  if (!target) {
    res.status(404).json({ error: 'User account not found.' });
    return;
  }
  if (target.role === 'admin') {
    res.status(400).json({ error: 'Administrator accounts cannot be deleted.' });
    return;
  }

  db.organizers = db.organizers.filter((o) => o._id !== userId);
  db.sessions = db.sessions.filter((s) => s.organizerId !== userId);
  writeDatabase(db);
  res.json({ deleted: true, _id: userId });
});

// Pollution Hotspot Predictor (deterministic civic rubric + Gemini AI forecast)
const HOTSPOT_FORECAST_SCHEMA = {
  type: 'object',
  properties: {
    executiveSummary: {
      type: 'string',
      description: 'Concise 2-sentence overview of city-wide litter recurrence risk.',
    },
    nextCleanupRecommendation: {
      type: 'object',
      properties: {
        locality: { type: 'string' },
        rationale: { type: 'string' },
        suggestedCrewSize: { type: 'integer' },
        focusWasteStream: { type: 'string' },
        targetWindow: { type: 'string' },
      },
      required: [
        'locality',
        'rationale',
        'suggestedCrewSize',
        'focusWasteStream',
        'targetWindow',
      ],
    },
    predictions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          locality: { type: 'string' },
          recurrenceForecast: { type: 'string' },
          recommendedAction: { type: 'string' },
          priorityAdjustment: { type: 'integer' },
          confidence: { type: 'string', enum: ['High', 'Medium', 'Low'] },
        },
        required: [
          'locality',
          'recurrenceForecast',
          'recommendedAction',
          'priorityAdjustment',
          'confidence',
        ],
      },
    },
  },
  required: ['executiveSummary', 'nextCleanupRecommendation', 'predictions'],
} as const;

app.get('/api/hotspots', (_req: Request, res: Response) => {
  const db = readDatabase();
  const approvedDrives = db.drives.filter(
    (d) => !d.approvalStatus || d.approvalStatus === 'approved',
  );
  const hotspots = computePollutionHotspots(approvedDrives, db.impactReports);
  res.json(hotspots);
});

app.post('/api/hotspots/predict', async (_req: Request, res: Response) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    res.status(503).json({
      error:
        'AI forecast service is unavailable because GEMINI_API_KEY is not configured in Settings > Secrets.',
    });
    return;
  }

  const db = readDatabase();
  const approvedDrives = db.drives.filter(
    (d) => !d.approvalStatus || d.approvalStatus === 'approved',
  );
  const hotspots = computePollutionHotspots(approvedDrives, db.impactReports);

  // Only pass Green Action Hub's own historical civic cleanup summaries (no Maps content)
  const summaries = hotspots.map((h) => ({
    locality: h.locality,
    sector: h.activityType,
    baselinePriorityScore: h.priorityScore,
    riskLevel: h.riskLevel,
    rePollutionProbabilityPct: h.rePollutionProbability,
    historicalImpactReports: h.historicalReportsCount,
    totalWasteKg: h.totalWasteKg,
    recyclableRatePct: h.recyclableRate,
    daysSinceLastCleanup: h.daysSinceLastCleanup,
    nextScheduledDriveDate: h.nextScheduledDate,
    primaryWasteStream: h.primaryWasteStream,
  }));

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'You are a municipal environmental operations analyst for Green Action Hub in Visakhapatnam (GVMC), Andhra Pradesh. Analyze historical cleanup drives, waste collected (kg), report frequency, and days elapsed since each Visakhapatnam locality was last cleaned. Keep every sentence direct, civic, plain-language, and grounded strictly in the provided figures. Do not invent external sensor readings or unrelated locations. Keep priorityAdjustment between -8 and 8.',
      input: `Analyze these Visakhapatnam municipal cleanup locality records and return a structured re-pollution forecast and next-cleanup recommendation:\n${JSON.stringify(summaries, null, 2)}`,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: HOTSPOT_FORECAST_SCHEMA,
      },
    });

    const rawJson = interaction.output_text?.trim();
    if (!rawJson) {
      res.status(502).json({ error: 'The AI forecast returned an empty response.' });
      return;
    }

    const parsed = JSON.parse(rawJson) as {
      executiveSummary: string;
      nextCleanupRecommendation: AiHotspotForecast['nextCleanupRecommendation'];
      predictions: AiHotspotForecast['predictions'];
    };

    const allowedLocalities = new Set(hotspots.map((h) => h.locality.toLowerCase()));
    const safePredictions = Array.isArray(parsed.predictions)
      ? parsed.predictions
          .filter(
            (p) =>
              p &&
              typeof p.locality === 'string' &&
              allowedLocalities.has(p.locality.toLowerCase()),
          )
          .map((p) => ({
            locality: p.locality,
            recurrenceForecast: String(p.recurrenceForecast || '').slice(0, 320),
            recommendedAction: String(p.recommendedAction || '').slice(0, 240),
            priorityAdjustment: Math.max(-8, Math.min(8, Math.round(Number(p.priorityAdjustment) || 0))),
            confidence: (['High', 'Medium', 'Low'].includes(p.confidence)
              ? p.confidence
              : 'Medium') as 'High' | 'Medium' | 'Low',
          }))
      : [];

    const forecast: AiHotspotForecast = {
      generatedAt: new Date().toISOString(),
      model: 'gemini-helium',
      executiveSummary: String(parsed.executiveSummary || '').slice(0, 480),
      nextCleanupRecommendation: {
        locality: String(parsed.nextCleanupRecommendation?.locality || hotspots[0]?.locality || ''),
        rationale: String(parsed.nextCleanupRecommendation?.rationale || '').slice(0, 320),
        suggestedCrewSize: Math.max(
          10,
          Math.min(100, Math.round(Number(parsed.nextCleanupRecommendation?.suggestedCrewSize) || hotspots[0]?.suggestedCrewSize || 24)),
        ),
        focusWasteStream: String(
          parsed.nextCleanupRecommendation?.focusWasteStream ||
            hotspots[0]?.primaryWasteStream ||
            'Mixed debris',
        ).slice(0, 120),
        targetWindow: String(
          parsed.nextCleanupRecommendation?.targetWindow ||
            hotspots[0]?.recommendedWindow ||
            'Within 14 days',
        ).slice(0, 80),
      },
      predictions: safePredictions,
    };

    res.json({ hotspots, forecast });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upstream AI service error.';
    const status = message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
      ? 429
      : message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')
        ? 403
        : 502;
    res.status(status).json({
      error:
        status === 403
          ? 'AI forecast failed authentication. Please verify GEMINI_API_KEY in Settings > Secrets.'
          : status === 429
            ? 'AI forecast rate limit reached. Please try again shortly.'
            : `Unable to generate AI hotspot forecast: ${message}`,
    });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req: Request, res: Response) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'API route not found.' });
          return;
        }
        res.sendFile(path.resolve(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Green Action Hub server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
