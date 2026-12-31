import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { CleanupDrive, ImpactReport, VolunteerRegistration } from '../src/types/civic.ts';
import { INITIAL_SEED_DATA, type DatabaseSchema, type OrganizerAccountRecord } from './seedData.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'green-action-db.json');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

function ensureConfinement(targetPath: string, baseDir: string): void {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new Error('Invalid storage path.');
  }
}

export function generateObjectId(): string {
  const timestamp = Math.floor(Date.now() / 1000)
    .toString(16)
    .padStart(8, '0');
  const random = crypto.randomBytes(8).toString('hex');
  return timestamp + random;
}

export function generateQrToken(): string {
  return crypto.randomBytes(12).toString('hex');
}

export function ensureUploadsDir(): void {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function resolveSafeUploadPath(filename: string): string | null {
  if (!/^[a-f0-9-]{8,64}\.(jpg|jpeg|png|webp|pdf)$/i.test(filename)) {
    return null;
  }
  const candidate = path.resolve(UPLOADS_DIR, filename);
  try {
    ensureConfinement(candidate, UPLOADS_DIR);
    return candidate;
  } catch {
    return null;
  }
}

/** Strips private organizer QR tokens before returning drives to public endpoints. */
export function sanitizePublicDrive(drive: CleanupDrive): CleanupDrive {
  const { qrToken: _omitted, ...publicDrive } = drive;
  return publicDrive;
}

function normalizeDrive(drive: Partial<CleanupDrive>): CleanupDrive {
  const seededMatch = INITIAL_SEED_DATA.drives.find((d) => d._id === drive._id);
  return {
    ...(seededMatch ?? {}),
    ...(drive as CleanupDrive),
    organizerId: drive.organizerId ?? null,
    organizerOwnerName: drive.organizerOwnerName ?? seededMatch?.organizerOwnerName ?? null,
    medicalEmergencyContact:
      drive.medicalEmergencyContact ||
      seededMatch?.medicalEmergencyContact ||
      'Visakhapatnam Emergency Services',
    medicalEmergencyPhone:
      drive.medicalEmergencyPhone || seededMatch?.medicalEmergencyPhone || '112 / 108',
    nearestMedicalFacility:
      drive.nearestMedicalFacility ||
      seededMatch?.nearestMedicalFacility ||
      'Nearest GVMC urban health post or hospital',
    firstAidAvailable:
      typeof drive.firstAidAvailable === 'boolean'
        ? drive.firstAidAvailable
        : (seededMatch?.firstAidAvailable ?? true),
    foodProvided: drive.foodProvided ?? seededMatch?.foodProvided ?? 'Water Only',
    foodDetails:
      typeof drive.foodDetails === 'string'
        ? drive.foodDetails
        : (seededMatch?.foodDetails ?? 'Please bring personal snacks and a refillable bottle.'),
    qrCheckInEnabled:
      typeof drive.qrCheckInEnabled === 'boolean' ? drive.qrCheckInEnabled : true,
    qrToken:
      typeof drive.qrToken === 'string' && drive.qrToken.length >= 16
        ? drive.qrToken
        : generateQrToken(),
    approvalStatus: drive.approvalStatus ?? 'approved',
    approvalNote: drive.approvalNote ?? '',
    reviewedBy: drive.reviewedBy ?? null,
    reviewedAt: drive.reviewedAt ?? null,
    verificationStatus: drive.verificationStatus ?? 'verified',
    suspiciousFlagReason: drive.suspiciousFlagReason ?? '',
    flaggedAt: drive.flaggedAt ?? null,
  };
}

function normalizeAccount(record: Partial<OrganizerAccountRecord>): OrganizerAccountRecord {
  return {
    ...(record as OrganizerAccountRecord),
    role: record.role ?? 'organizer',
    approvalStatus: record.approvalStatus ?? 'approved',
    accountStatus: record.accountStatus ?? 'active',
    applicationNote: record.applicationNote ?? '',
    organizerVerification: record.organizerVerification ?? null,
    reviewNote: record.reviewNote ?? '',
    reviewedAt: record.reviewedAt ?? null,
  };
}

function normalizeVolunteer(vol: Partial<VolunteerRegistration>): VolunteerRegistration {
  const seededMatch = INITIAL_SEED_DATA.volunteers.find((v) => v._id === vol._id);
  return {
    ...(seededMatch ?? {}),
    ...(vol as VolunteerRegistration),
    checkedInVia: vol.checkedInVia ?? seededMatch?.checkedInVia ?? null,
    checkedInAt: vol.checkedInAt ?? seededMatch?.checkedInAt ?? null,
    checkedOutAt: vol.checkedOutAt ?? seededMatch?.checkedOutAt ?? null,
  };
}

function normalizeImpactReport(report: Partial<ImpactReport>): ImpactReport {
  const seededMatch = INITIAL_SEED_DATA.impactReports.find((r) => r._id === report._id);
  return {
    ...(seededMatch ?? {}),
    ...(report as ImpactReport),
    beforeImageUrl: report.beforeImageUrl ?? seededMatch?.beforeImageUrl,
    beforeImageCaption: report.beforeImageCaption ?? seededMatch?.beforeImageCaption,
    proofVerified:
      typeof report.proofVerified === 'boolean'
        ? report.proofVerified
        : (seededMatch?.proofVerified ?? Boolean(report.imageUrl)),
    proofSubmittedAt: report.proofSubmittedAt ?? seededMatch?.proofSubmittedAt,
    verificationStatus: report.verificationStatus ?? 'verified',
    verificationNote: report.verificationNote ?? '',
  };
}

export function readDatabase(): DatabaseSchema {
  ensureConfinement(DB_FILE, DATA_DIR);
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const seeded = structuredClone(INITIAL_SEED_DATA);
    seeded.drives = seeded.drives.map(normalizeDrive);
    writeDatabase(seeded);
    return seeded;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const nowIso = new Date().toISOString();
    const activeSessions = Array.isArray(parsed.sessions)
      ? parsed.sessions.filter((s) => s && typeof s.expiresAt === 'string' && s.expiresAt > nowIso)
      : [];

    const rawDrives = Array.isArray(parsed.drives)
      ? parsed.drives
      : structuredClone(INITIAL_SEED_DATA.drives);
    const needsTokenPersist = rawDrives.some(
      (d) => !d || typeof d.qrToken !== 'string' || d.qrToken.length < 16,
    );

    const db: DatabaseSchema = {
      drives: rawDrives.map(normalizeDrive),
      volunteers: Array.isArray(parsed.volunteers)
        ? parsed.volunteers.map(normalizeVolunteer)
        : structuredClone(INITIAL_SEED_DATA.volunteers),
      impactReports: Array.isArray(parsed.impactReports)
        ? parsed.impactReports.map(normalizeImpactReport)
        : structuredClone(INITIAL_SEED_DATA.impactReports),
      organizers: Array.isArray(parsed.organizers)
        ? parsed.organizers.map(normalizeAccount)
        : [],
      sessions: activeSessions,
    };

    if (needsTokenPersist) {
      writeDatabase(db);
    }

    return db;
  } catch {
    const seeded = structuredClone(INITIAL_SEED_DATA);
    seeded.drives = seeded.drives.map(normalizeDrive);
    writeDatabase(seeded);
    return seeded;
  }
}

export function writeDatabase(data: DatabaseSchema): void {
  ensureConfinement(DB_FILE, DATA_DIR);
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = path.resolve(
    DATA_DIR,
    `green-action-db.${crypto.randomBytes(6).toString('hex')}.tmp`,
  );
  ensureConfinement(tmpFile, DATA_DIR);
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function nextRefCode(prefix: string, year: number, existingCodes: string[]): string {
  const pattern = new RegExp(`^${prefix}-${year}-(\\d{3,})$`);
  let maxNum = 0;
  for (const code of existingCodes) {
    const match = pattern.exec(code);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${year}-${String(maxNum + 1).padStart(3, '0')}`;
}
