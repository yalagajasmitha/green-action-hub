import type {
  AccountRegisterInput,
  ActivityType,
  AdminOverviewAnalytics,
  AttendanceStatus,
  CategorySummary,
  CleanupDrive,
  CreateDriveInput,
  CreateImpactInput,
  CreateVolunteerInput,
  DriveFilters,
  DriveStatus,
  DriveWeatherAnalysis,
  FoodProvision,
  ImpactReport,
  OrganizationType,
  OrganizerAnalytics,
  OrganizerIdentityDocType,
  OrganizerLoginInput,
  OrganizerRegisterInput,
  OrganizerVerificationBundle,
  PortalMetrics,
  RewardPerk,
  SitePermissionStatus,
  UserProfile,
  ValidationErrors,
  ValidationResult,
  VolunteerRegistration,
  VolunteerRewardSummary,
  VolunteerRole,
  VolunteerTier,
  WardAnalyticsRow,
  WeatherSuitability,
} from '../types/civic.ts';

export const ACTIVITY_TYPES: readonly ActivityType[] = ['Beach', 'Park', 'Campus'] as const;

export const DRIVE_STATUSES: readonly DriveStatus[] = [
  'Upcoming',
  'In Progress',
  'Completed',
  'Cancelled',
] as const;

export const ATTENDANCE_STATUSES: readonly AttendanceStatus[] = [
  'Registered',
  'Checked In',
  'Completed',
  'No-Show',
  'Cancelled',
] as const;

export const VOLUNTEER_ROLES: readonly VolunteerRole[] = [
  'General Collector',
  'Sorting Lead',
  'Safety Monitor',
  'Data Weigher',
] as const;

export const FOOD_PROVISION_OPTIONS: readonly FoodProvision[] = [
  'Provided',
  'Water Only',
  'Not Provided',
] as const;

export const ORGANIZATION_TYPE_OPTIONS: readonly OrganizationType[] = [
  'Student Club',
  'College NSS/NCC Unit',
  'NGO / Non-Profit',
  'Neighborhood Association',
  'Civic Group',
] as const;

export const IDENTITY_DOC_TYPE_OPTIONS: readonly OrganizerIdentityDocType[] = [
  'College / Student ID',
  'Institutional / NGO ID',
  'Voter / Civic ID (Last 4)',
  'Driving License (Last 4)',
] as const;

export const SITE_PERMISSION_OPTIONS: readonly SitePermissionStatus[] = [
  'Not Required',
  'Permission Required',
  'Permission Obtained',
] as const;

export const VIZAG_CLEANUP_LOCALITIES: readonly string[] = [
  'RK Beach (Beach Road)',
  'Rushikonda Beach',
  'Kailasagiri Hill Park',
  'ANITS Campus (Sangivalasa)',
  'Tenneti Park & MVP Colony',
  'Mudasarlova Park',
  'Andhra University North Campus',
  'Bheemili Shoreline',
  'Kailasagiri Foothill Trail',
  'Gajuwaka Civic Corridor',
] as const;

export const CIVIC_MOTIVATIONAL_QUOTES: ReadonlyArray<{
  quote: string;
  attribution: string;
  context: string;
}> = [
  {
    quote: 'Clean coastlines begin with one neighborhood morning and the steadiness to show up together.',
    attribution: 'Visakha Coastal Collective',
    context: 'Shoreline Stewardship · Bay of Bengal',
  },
  {
    quote: 'We do not inherit public parks and beaches untouched; we care for them one weighed sack and honest record at a time.',
    attribution: 'Green Action Hub Civic Charter',
    context: 'Visakhapatnam Ward Stewardship',
  },
  {
    quote: 'A first-time volunteer with gloves and a plan changes a street faster than a hundred good intentions.',
    attribution: 'ANITS & Campus NSS Network',
    context: 'Student Civic Leadership',
  },
  {
    quote: 'Every bottle sorted out of a stormwater drain is floodwater kept moving and a reef spared along Rushikonda.',
    attribution: 'Waltair Watershed Volunteers',
    context: 'Watershed & Coastal Care',
  },
  {
    quote: 'Measured impact builds civic trust: show up, weigh what was removed, and leave the ground cleaner than we found it.',
    attribution: 'Andhra Coastal Cleanup Alliance',
    context: 'Verified Field Restoration',
  },
];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+\d][\d\s().\-/]{6,29}$/;

function isValidIsoDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

const UPLOAD_PATH_RE = /^\/api\/uploads\/[a-f0-9-]{8,64}\.(jpg|jpeg|png|webp)$/i;
const UPLOAD_DOC_PATH_RE = /^\/api\/uploads\/[a-f0-9-]{8,64}\.(jpg|jpeg|png|webp|pdf)$/i;

export function isSafeImageUrl(url: string | undefined): boolean {
  if (!url) return false;
  if (url.startsWith('/src/assets/images/')) return true;
  if (UPLOAD_PATH_RE.test(url)) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeAuthorizationDocUrl(url: string | undefined): boolean {
  if (!url) return false;
  return UPLOAD_DOC_PATH_RE.test(url.trim());
}

function isOptionalHttpUrl(url: string): boolean {
  if (!url.trim()) return true;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateOrganizerVerificationBundle(
  bundle: Partial<OrganizerVerificationBundle> | undefined,
): ValidationErrors<string> {
  const errors: ValidationErrors<string> = {};
  if (!bundle) {
    errors.identityPhone = 'Complete identity, organization, and location verification details.';
    return errors;
  }

  // Pillar 1: Identity verification (strict 18+ confirmation + valid phone + non-sensitive ID ref)
  const phone = typeof bundle.identity?.phone === 'string' ? bundle.identity.phone.trim() : '';
  if (!PHONE_RE.test(phone)) {
    errors.identityPhone = 'Enter a valid phone number (e.g. +91 98480 12345).';
  }

  const idType = bundle.identity?.idType;
  if (!idType || !IDENTITY_DOC_TYPE_OPTIONS.includes(idType)) {
    errors.idType = 'Select an identity confirmation type.';
  }

  const idReference =
    typeof bundle.identity?.idReference === 'string' ? bundle.identity.idReference.trim() : '';
  if (idReference.length < 3 || idReference.length > 40) {
    errors.idReference = 'Enter a short college, institutional, or last-4 ID reference (3–40 chars).';
  } else if (/^\d{12}$/.test(idReference.replace(/\s+/g, ''))) {
    errors.idReference = 'Do not enter a full 12-digit Aadhaar number — provide only last 4 digits or a college/club ID.';
  }

  if (bundle.identity?.ageConfirmed18Plus !== true) {
    errors.ageConfirmed18Plus = 'You must confirm you are 18 years or older to apply as an organizer.';
  }

  // Pillar 2: Organization verification (type + uploaded authorization document + optional social/website)
  const orgType = bundle.organizationDetails?.organizationType;
  if (!orgType || !ORGANIZATION_TYPE_OPTIONS.includes(orgType)) {
    errors.organizationType = 'Select your organization or club type.';
  }

  const socialUrl =
    typeof bundle.organizationDetails?.socialOrWebsiteUrl === 'string'
      ? bundle.organizationDetails.socialOrWebsiteUrl.trim()
      : '';
  if (socialUrl && !isOptionalHttpUrl(socialUrl)) {
    errors.socialOrWebsiteUrl = 'Enter a valid website or social media URL starting with https:// or http://.';
  }

  const authDocUrl =
    typeof bundle.organizationDetails?.authorizationDocUrl === 'string'
      ? bundle.organizationDetails.authorizationDocUrl.trim()
      : '';
  if (!isSafeAuthorizationDocUrl(authDocUrl)) {
    errors.authorizationDocUrl =
      'Upload a valid authorization letter or club endorsement document (JPG, PNG, WebP, or PDF).';
  }

  // Pillar 3: Location authenticity (Visakhapatnam operating locality, sites, connection, site permission)
  const operatingLocality =
    typeof bundle.locationAuthenticity?.operatingLocality === 'string'
      ? bundle.locationAuthenticity.operatingLocality.trim()
      : '';
  if (operatingLocality.length < 3 || operatingLocality.length > 80) {
    errors.operatingLocality = 'Specify your proposed Visakhapatnam operating ward or zone.';
  }

  const proposedSites =
    typeof bundle.locationAuthenticity?.proposedSites === 'string'
      ? bundle.locationAuthenticity.proposedSites.trim()
      : '';
  if (proposedSites.length < 5 || proposedSites.length > 220) {
    errors.proposedSites = 'List at least one proposed cleanup site (5 to 220 characters).';
  }

  const localConnectionNote =
    typeof bundle.locationAuthenticity?.localConnectionNote === 'string'
      ? bundle.locationAuthenticity.localConnectionNote.trim()
      : '';
  if (localConnectionNote.length < 10 || localConnectionNote.length > 320) {
    errors.localConnectionNote =
      'Explain your connection to this locality (e.g., student, resident, NGO chapter; min 10 chars).';
  }

  const permissionStatus = bundle.locationAuthenticity?.permissionStatus;
  if (!permissionStatus || !SITE_PERMISSION_OPTIONS.includes(permissionStatus)) {
    errors.permissionStatus = 'Specify whether municipal or site permission is required.';
  }

  const permissionNote =
    typeof bundle.locationAuthenticity?.permissionNote === 'string'
      ? bundle.locationAuthenticity.permissionNote.trim()
      : '';
  if (permissionNote.length > 220) {
    errors.permissionNote = 'Permission note must be 220 characters or fewer.';
  }

  // Pillar 4: Previous experience (strictly optional — first-time organizers are NEVER blocked)
  const pastActivityUrl =
    typeof bundle.experience?.pastActivityUrl === 'string'
      ? bundle.experience.pastActivityUrl.trim()
      : '';
  if (pastActivityUrl && !isOptionalHttpUrl(pastActivityUrl)) {
    errors.pastActivityUrl = 'Past report/photo link must start with https:// or http://.';
  }

  const pastDrivesCount = Number(bundle.experience?.pastDrivesCount ?? 0);
  if (!Number.isFinite(pastDrivesCount) || pastDrivesCount < 0 || pastDrivesCount > 500) {
    errors.pastDrivesCount = 'Enter 0 or a valid number of previous cleanup drives.';
  }

  const pastVolunteersCount = Number(bundle.experience?.pastVolunteersCount ?? 0);
  if (!Number.isFinite(pastVolunteersCount) || pastVolunteersCount < 0 || pastVolunteersCount > 50000) {
    errors.pastVolunteersCount = 'Enter 0 or a valid number of past volunteer participants.';
  }

  return errors;
}

export function validateOrganizerRegisterInput(
  input: Partial<OrganizerRegisterInput>,
): ValidationResult<keyof OrganizerRegisterInput> {
  const errors: ValidationErrors<keyof OrganizerRegisterInput> = {};

  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length < 2 || name.length > 80) {
    errors.name = 'Enter your full name (2 to 80 characters).';
  }

  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  if (!EMAIL_RE.test(email) || email.length > 120) {
    errors.email = 'Enter a valid email address.';
  }

  const organization = typeof input.organization === 'string' ? input.organization.trim() : '';
  if (organization.length < 2 || organization.length > 100) {
    errors.organization = 'Enter your college, NGO, club, or community group name.';
  }

  const password = typeof input.password === 'string' ? input.password : '';
  if (password.length < 8 || password.length > 128) {
    errors.password = 'Password must be at least 8 characters long.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateAccountRegisterInput(
  input: Partial<AccountRegisterInput>,
): ValidationResult<string> {
  const errors: ValidationErrors<string> = {};

  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length < 2 || name.length > 80) {
    errors.name = 'Enter your full name (2 to 80 characters).';
  }

  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  if (!EMAIL_RE.test(email) || email.length > 120) {
    errors.email = 'Enter a valid email address.';
  }

  const role = input.role;
  if (role !== 'volunteer' && role !== 'organizer') {
    errors.role = 'Choose Volunteer or Community Organizer.';
  }

  const organization = typeof input.organization === 'string' ? input.organization.trim() : '';
  if (role === 'organizer' && (organization.length < 2 || organization.length > 100)) {
    errors.organization = 'Enter your college, NGO, student club, or community group name.';
  } else if (role === 'volunteer' && organization.length > 100) {
    errors.organization = 'Affiliation must be 100 characters or fewer.';
  }

  const password = typeof input.password === 'string' ? input.password : '';
  if (password.length < 8 || password.length > 128) {
    errors.password = 'Password must be at least 8 characters long.';
  }

  const applicationNote =
    typeof input.applicationNote === 'string' ? input.applicationNote.trim() : '';
  if (role === 'organizer' && applicationNote.length > 400) {
    errors.applicationNote = 'Application note must be 400 characters or fewer.';
  }

  if (role === 'organizer') {
    const verificationErrors = validateOrganizerVerificationBundle(input.organizerVerification);
    Object.assign(errors, verificationErrors);
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateOrganizerLoginInput(
  input: Partial<OrganizerLoginInput>,
): ValidationResult<keyof OrganizerLoginInput> {
  const errors: ValidationErrors<keyof OrganizerLoginInput> = {};

  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  if (!EMAIL_RE.test(email)) {
    errors.email = 'Enter your registered organizer email.';
  }

  const password = typeof input.password === 'string' ? input.password : '';
  if (!password) {
    errors.password = 'Enter your password.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateDriveInput(
  input: Partial<CreateDriveInput>,
): ValidationResult<keyof CreateDriveInput> {
  const errors: ValidationErrors<keyof CreateDriveInput> = {};

  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (title.length < 5 || title.length > 120) {
    errors.title = 'Enter a drive title between 5 and 120 characters.';
  }

  const locality = typeof input.locality === 'string' ? input.locality.trim() : '';
  if (locality.length < 3 || locality.length > 80) {
    errors.locality = 'Enter a locality or ward name (3 to 80 characters).';
  }

  if (!input.activityType || !ACTIVITY_TYPES.includes(input.activityType)) {
    errors.activityType = 'Select a valid activity type (Beach, Park, or Campus).';
  }

  const meetingPoint = typeof input.meetingPoint === 'string' ? input.meetingPoint.trim() : '';
  if (meetingPoint.length < 5 || meetingPoint.length > 140) {
    errors.meetingPoint = 'Specify a clear meeting point (5 to 140 characters).';
  }

  const organizer = typeof input.organizer === 'string' ? input.organizer.trim() : '';
  if (organizer.length < 3 || organizer.length > 100) {
    errors.organizer = 'Enter the organizing club or civic group name.';
  }

  const date = typeof input.date === 'string' ? input.date.trim() : '';
  if (!isValidIsoDate(date)) {
    errors.date = 'Choose a valid calendar date (YYYY-MM-DD).';
  }

  const startTime = typeof input.startTime === 'string' ? input.startTime.trim() : '';
  const endTime = typeof input.endTime === 'string' ? input.endTime.trim() : '';
  if (!TIME_RE.test(startTime)) {
    errors.startTime = 'Enter a valid start time (HH:MM).';
  }
  if (!TIME_RE.test(endTime)) {
    errors.endTime = 'Enter a valid end time (HH:MM).';
  }
  if (TIME_RE.test(startTime) && TIME_RE.test(endTime) && endTime <= startTime) {
    errors.endTime = 'End time must be later than start time.';
  }

  const capacity = Number(input.capacity);
  if (!Number.isInteger(capacity) || capacity < 5 || capacity > 500) {
    errors.capacity = 'Volunteer capacity must be a whole number between 5 and 500.';
  }

  const wasteTargetKg = Number(input.wasteTargetKg);
  if (!Number.isFinite(wasteTargetKg) || wasteTargetKg < 10 || wasteTargetKg > 10000) {
    errors.wasteTargetKg = 'Waste target must be between 10 kg and 10,000 kg.';
  }

  const equipmentProvided =
    typeof input.equipmentProvided === 'string' ? input.equipmentProvided.trim() : '';
  if (equipmentProvided.length < 3 || equipmentProvided.length > 200) {
    errors.equipmentProvided = 'List provided supplies (gloves, bags, grabbers, etc.).';
  }

  const safetyBrief = typeof input.safetyBrief === 'string' ? input.safetyBrief.trim() : '';
  if (safetyBrief.length < 10 || safetyBrief.length > 350) {
    errors.safetyBrief = 'Provide brief safety instructions (at least 10 characters).';
  }

  const medicalEmergencyContact =
    typeof input.medicalEmergencyContact === 'string'
      ? input.medicalEmergencyContact.trim()
      : '';
  if (medicalEmergencyContact.length < 3 || medicalEmergencyContact.length > 100) {
    errors.medicalEmergencyContact =
      'Provide the on-site medical or emergency contact name/unit.';
  }

  const medicalEmergencyPhone =
    typeof input.medicalEmergencyPhone === 'string' ? input.medicalEmergencyPhone.trim() : '';
  if (!PHONE_RE.test(medicalEmergencyPhone)) {
    errors.medicalEmergencyPhone =
      'Enter a valid emergency phone number (e.g. 911 or 555-0199).';
  }

  const nearestMedicalFacility =
    typeof input.nearestMedicalFacility === 'string' ? input.nearestMedicalFacility.trim() : '';
  if (nearestMedicalFacility.length < 4 || nearestMedicalFacility.length > 140) {
    errors.nearestMedicalFacility = 'Specify the nearest hospital, clinic, or first-aid post.';
  }

  if (!input.foodProvided || !FOOD_PROVISION_OPTIONS.includes(input.foodProvided)) {
    errors.foodProvided = 'Specify whether food or refreshments are provided.';
  }

  const foodDetails = typeof input.foodDetails === 'string' ? input.foodDetails.trim() : '';
  if (foodDetails.length > 240) {
    errors.foodDetails = 'Food and refreshment notes must be 240 characters or fewer.';
  } else if (input.foodProvided === 'Provided' && foodDetails.length < 5) {
    errors.foodDetails = 'Briefly describe the food or refreshments provided.';
  }

  const description = typeof input.description === 'string' ? input.description.trim() : '';
  if (description.length < 15 || description.length > 600) {
    errors.description = 'Enter a concise drive description (15 to 600 characters).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateVolunteerInput(
  input: Partial<CreateVolunteerInput>,
  targetDrive?: CleanupDrive,
  existingVolunteers: VolunteerRegistration[] = [],
): ValidationResult<keyof CreateVolunteerInput> {
  const errors: ValidationErrors<keyof CreateVolunteerInput> = {};

  if (!input.driveId || typeof input.driveId !== 'string') {
    errors.driveId = 'Select a cleanup drive to register for.';
  } else if (!targetDrive) {
    errors.driveId = 'Selected cleanup drive could not be found.';
  } else if (targetDrive.status === 'Completed' || targetDrive.status === 'Cancelled') {
    errors.driveId = `Registration is closed because this drive is ${targetDrive.status}.`;
  } else {
    const activeCount = existingVolunteers.filter(
      (v) => v.driveId === targetDrive._id && v.attendanceStatus !== 'Cancelled',
    ).length;
    if (activeCount >= targetDrive.capacity) {
      errors.driveId = 'This drive has reached its maximum volunteer capacity.';
    }
  }

  const fullName = typeof input.fullName === 'string' ? input.fullName.trim() : '';
  if (fullName.length < 2 || fullName.length > 80) {
    errors.fullName = 'Enter the volunteer full name (2 to 80 characters).';
  }

  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  if (!EMAIL_RE.test(email) || email.length > 120) {
    errors.email = 'Enter a valid email address (e.g. name@example.org).';
  } else if (
    targetDrive &&
    existingVolunteers.some(
      (v) =>
        v.driveId === targetDrive._id &&
        v.email.trim().toLowerCase() === email &&
        v.attendanceStatus !== 'Cancelled',
    )
  ) {
    errors.email = 'This email is already registered for the selected drive.';
  }

  const phone = typeof input.phone === 'string' ? input.phone.trim() : '';
  if (!PHONE_RE.test(phone)) {
    errors.phone = 'Enter a valid contact number (digits, spaces, +, -, or parentheses).';
  }

  const affiliation = typeof input.affiliation === 'string' ? input.affiliation.trim() : '';
  if (affiliation.length < 2 || affiliation.length > 100) {
    errors.affiliation = 'Enter a student club, neighborhood group, or "Independent".';
  }

  if (!input.rolePreference || !VOLUNTEER_ROLES.includes(input.rolePreference)) {
    errors.rolePreference = 'Select a valid volunteer role.';
  }

  if (!input.preferredActivity || !ACTIVITY_TYPES.includes(input.preferredActivity)) {
    errors.preferredActivity = 'Select a preferred activity type.';
  }

  if (input.safetyAcknowledged !== true) {
    errors.safetyAcknowledged = 'Confirm acknowledgment of the civic safety guidelines.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateImpactInput(
  input: Partial<CreateImpactInput>,
): ValidationResult<keyof CreateImpactInput> {
  const errors: ValidationErrors<keyof CreateImpactInput> = {};

  if (!input.driveId || typeof input.driveId !== 'string') {
    errors.driveId = 'Select the cleanup drive for this report.';
  }

  const completedDate = typeof input.completedDate === 'string' ? input.completedDate.trim() : '';
  if (!isValidIsoDate(completedDate)) {
    errors.completedDate = 'Enter a valid completion date (YYYY-MM-DD).';
  }

  const leadCoordinator =
    typeof input.leadCoordinator === 'string' ? input.leadCoordinator.trim() : '';
  if (leadCoordinator.length < 2 || leadCoordinator.length > 80) {
    errors.leadCoordinator = 'Enter the lead coordinator name.';
  }

  const volunteersParticipated = Number(input.volunteersParticipated);
  if (
    !Number.isInteger(volunteersParticipated) ||
    volunteersParticipated < 1 ||
    volunteersParticipated > 1000
  ) {
    errors.volunteersParticipated = 'Enter actual volunteer turnout (1 to 1,000).';
  }

  const bagsCollected = Number(input.bagsCollected);
  if (!Number.isInteger(bagsCollected) || bagsCollected < 1 || bagsCollected > 5000) {
    errors.bagsCollected = 'Enter total bags filled (whole number, 1 to 5,000).';
  }

  const plasticsKg = Number(input.plasticsKg);
  const glassMetalKg = Number(input.glassMetalKg);
  const generalDebrisKg = Number(input.generalDebrisKg);
  const organicKg = Number(input.organicKg);
  const recyclablesKg = Number(input.recyclablesKg);

  for (const [key, val] of [
    ['plasticsKg', plasticsKg],
    ['glassMetalKg', glassMetalKg],
    ['generalDebrisKg', generalDebrisKg],
    ['organicKg', organicKg],
    ['recyclablesKg', recyclablesKg],
  ] as const) {
    if (!Number.isFinite(val) || val < 0 || val > 20000) {
      errors[key] = 'Weight must be a number between 0 and 20,000 kg.';
    }
  }

  const totalBreakdown = plasticsKg + glassMetalKg + generalDebrisKg + organicKg;
  if (
    Number.isFinite(totalBreakdown) &&
    totalBreakdown <= 0 &&
    !errors.plasticsKg &&
    !errors.generalDebrisKg
  ) {
    errors.generalDebrisKg = 'Total waste collected must be greater than 0 kg.';
  }

  if (
    Number.isFinite(recyclablesKg) &&
    Number.isFinite(totalBreakdown) &&
    totalBreakdown > 0 &&
    recyclablesKg > totalBreakdown
  ) {
    errors.recyclablesKg = 'Recyclables weight cannot exceed total waste collected.';
  }

  const siteNotes = typeof input.siteNotes === 'string' ? input.siteNotes.trim() : '';
  if (siteNotes.length < 10 || siteNotes.length > 400) {
    errors.siteNotes = 'Provide site condition notes (10 to 400 characters).';
  }

  const outcomeSummary =
    typeof input.outcomeSummary === 'string' ? input.outcomeSummary.trim() : '';
  if (outcomeSummary.length < 15 || outcomeSummary.length > 600) {
    errors.outcomeSummary = 'Provide a verified outcome summary (15 to 600 characters).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function extractLocalities(drives: CleanupDrive[]): string[] {
  const unique = new Set<string>();
  for (const drive of drives) {
    if (drive.locality.trim()) unique.add(drive.locality.trim());
  }
  return Array.from(unique).sort((a, b) => a.localeCompare(b));
}

export function filterAndSortDrives(
  drives: CleanupDrive[],
  filters: DriveFilters,
  volunteerCounts: Record<string, { active: number }> = {},
): CleanupDrive[] {
  const q = filters.search.trim().toLowerCase();

  const filtered = drives.filter((drive) => {
    if (filters.activityType !== 'All' && drive.activityType !== filters.activityType) {
      return false;
    }
    if (filters.locality !== 'All' && drive.locality !== filters.locality) {
      return false;
    }
    if (filters.status !== 'All' && drive.status !== filters.status) {
      return false;
    }
    if (q) {
      const haystack = `${drive.title} ${drive.locality} ${drive.organizer} ${drive.refCode} ${drive.meetingPoint} ${drive.activityType} ${drive.foodProvided}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const statusRank: Record<DriveStatus, number> = {
    'In Progress': 0,
    Upcoming: 1,
    Completed: 2,
    Cancelled: 3,
  };

  return [...filtered].sort((a, b) => {
    switch (filters.sortBy) {
      case 'date-asc':
        return a.date.localeCompare(b.date);
      case 'date-desc':
        return b.date.localeCompare(a.date);
      case 'capacity-open': {
        const openA = Math.max(0, a.capacity - (volunteerCounts[a._id]?.active ?? 0));
        const openB = Math.max(0, b.capacity - (volunteerCounts[b._id]?.active ?? 0));
        return openB - openA;
      }
      case 'waste-target':
        return b.wasteTargetKg - a.wasteTargetKg;
      case 'active-first':
      default: {
        const rankDiff = statusRank[a.status] - statusRank[b.status];
        if (rankDiff !== 0) return rankDiff;
        if (a.status === 'Completed' || a.status === 'Cancelled') {
          return b.date.localeCompare(a.date);
        }
        return a.date.localeCompare(b.date);
      }
    }
  });
}

export function computePortalMetrics(
  drives: CleanupDrive[],
  volunteers: VolunteerRegistration[],
  impactReports: ImpactReport[],
): PortalMetrics {
  const driveVolunteerCounts: Record<
    string,
    { registered: number; active: number; completed: number }
  > = {};

  for (const drive of drives) {
    driveVolunteerCounts[drive._id] = { registered: 0, active: 0, completed: 0 };
  }

  let activeRegistered = 0;
  let completedAttendance = 0;
  let finalizableAttendance = 0;
  let totalVolunteerHours = 0;

  for (const v of volunteers) {
    if (!driveVolunteerCounts[v.driveId]) {
      driveVolunteerCounts[v.driveId] = { registered: 0, active: 0, completed: 0 };
    }
    driveVolunteerCounts[v.driveId].registered += 1;

    if (v.attendanceStatus !== 'Cancelled') {
      driveVolunteerCounts[v.driveId].active += 1;
      activeRegistered += 1;
    }
    if (v.attendanceStatus === 'Completed') {
      driveVolunteerCounts[v.driveId].completed += 1;
      completedAttendance += 1;
      finalizableAttendance += 1;
      totalVolunteerHours += Number.isFinite(v.hoursLogged) ? v.hoursLogged : 0;
    } else if (v.attendanceStatus === 'No-Show') {
      finalizableAttendance += 1;
    } else if (v.attendanceStatus === 'Checked In') {
      totalVolunteerHours += Number.isFinite(v.hoursLogged) ? v.hoursLogged : 0;
    }
  }

  const attendanceRate =
    finalizableAttendance > 0 ? Math.round((completedAttendance / finalizableAttendance) * 100) : 0;

  const reportByDrive = new Map<string, ImpactReport>();
  let totalRecyclablesKg = 0;
  let totalBagsCollected = 0;

  for (const report of impactReports) {
    reportByDrive.set(report.driveId, report);
    totalRecyclablesKg += report.recyclablesKg;
    totalBagsCollected += report.bagsCollected;
  }

  let totalWasteKg = 0;
  for (const drive of drives) {
    const rep = reportByDrive.get(drive._id);
    totalWasteKg += rep ? rep.totalWasteKg : drive.wasteCollectedKg;
  }
  for (const report of impactReports) {
    if (!drives.some((d) => d._id === report.driveId)) {
      totalWasteKg += report.totalWasteKg;
    }
  }

  const recyclableRate =
    totalWasteKg > 0 ? Math.round((totalRecyclablesKg / totalWasteKg) * 100) : 0;

  const byCategory: CategorySummary[] = ACTIVITY_TYPES.map((activityType) => {
    const catDrives = drives.filter((d) => d.activityType === activityType);
    const catDriveIds = new Set(catDrives.map((d) => d._id));
    const catVolunteers = volunteers.filter((v) => catDriveIds.has(v.driveId));
    const catReports = impactReports.filter((r) => r.activityType === activityType);

    const catCompleted = catDrives.filter((d) => d.status === 'Completed').length;
    const catUpcoming = catDrives.filter(
      (d) => d.status === 'Upcoming' || d.status === 'In Progress',
    ).length;

    const catActiveVol = catVolunteers.filter((v) => v.attendanceStatus !== 'Cancelled').length;
    const catDoneVol = catVolunteers.filter((v) => v.attendanceStatus === 'Completed').length;
    const catFinal = catVolunteers.filter(
      (v) => v.attendanceStatus === 'Completed' || v.attendanceStatus === 'No-Show',
    ).length;

    const catWaste = catDrives.reduce((sum, d) => {
      const rep = reportByDrive.get(d._id);
      return sum + (rep ? rep.totalWasteKg : d.wasteCollectedKg);
    }, 0);
    const catRecyc = catReports.reduce((sum, r) => sum + r.recyclablesKg, 0);

    return {
      activityType,
      totalDrives: catDrives.length,
      completedDrives: catCompleted,
      upcomingDrives: catUpcoming,
      registeredVolunteers: catActiveVol,
      completedAttendance: catDoneVol,
      attendanceRate: catFinal > 0 ? Math.round((catDoneVol / catFinal) * 100) : 0,
      totalWasteKg: Math.round(catWaste * 10) / 10,
      recyclablesKg: Math.round(catRecyc * 10) / 10,
      recyclableRate: catWaste > 0 ? Math.round((catRecyc / catWaste) * 100) : 0,
      avgWastePerCompletedDrive:
        catCompleted > 0 ? Math.round((catWaste / catCompleted) * 10) / 10 : 0,
    };
  });

  return {
    totalDrives: drives.length,
    upcomingDrives: drives.filter((d) => d.status === 'Upcoming').length,
    inProgressDrives: drives.filter((d) => d.status === 'In Progress').length,
    completedDrives: drives.filter((d) => d.status === 'Completed').length,
    totalCapacity: drives.reduce((sum, d) => sum + d.capacity, 0),
    totalRegistered: volunteers.length,
    activeRegistered,
    completedAttendance,
    attendanceRate,
    totalVolunteerHours: Math.round(totalVolunteerHours * 10) / 10,
    totalWasteKg: Math.round(totalWasteKg * 10) / 10,
    totalRecyclablesKg: Math.round(totalRecyclablesKg * 10) / 10,
    recyclableRate,
    totalBagsCollected,
    byCategory,
    driveVolunteerCounts,
  };
}

export function buildDriveShareUrl(
  origin: string,
  refCode: string,
  mode: 'details' | 'register' = 'register',
): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const params = new URLSearchParams({ drive: refCode });
  if (mode === 'register') {
    params.set('action', 'register');
  }
  return `${cleanOrigin}/?${params.toString()}`;
}

export function buildDriveShareCaption(drive: CleanupDrive, shareUrl: string): string {
  const foodLine =
    drive.foodProvided === 'Provided'
      ? `Refreshments: Provided (${drive.foodDetails || 'details on form'})`
      : drive.foodProvided === 'Water Only'
        ? `Refreshments: Water refill only — bring personal snacks`
        : `Refreshments: Not provided — please bring water & snacks`;

  const medLine = `Medical / First Aid: ${
    drive.firstAidAvailable ? 'On-site first-aid available' : 'Carry personal kit'
  } · Emergency: ${drive.medicalEmergencyPhone}`;

  return [
    `Join "${drive.title}" (${drive.refCode})`,
    `Location: ${drive.meetingPoint}, ${drive.locality}`,
    `Date: ${formatCivicDate(drive.date)} · ${drive.startTime}–${drive.endTime}`,
    `Organizer: ${drive.organizer}`,
    foodLine,
    medLine,
    `Register here: ${shareUrl}`,
  ].join('\n');
}

export function formatCivicDate(isoDate: string): string {
  if (!isValidIsoDate(isoDate)) return isoDate;
  const parsed = new Date(`${isoDate}T12:00:00Z`);
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmed = raw.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  if (/[",]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildVolunteersCsv(
  volunteers: VolunteerRegistration[],
  drivesById: Map<string, CleanupDrive>,
): string {
  const header = [
    'Registration ID',
    'Full Name',
    'Email',
    'Phone',
    'Affiliation',
    'Drive Reference',
    'Drive Title',
    'Locality',
    'Role',
    'Attendance Status',
    'Hours Logged',
    'Registered Date',
  ];
  const rows = volunteers.map((v) => {
    const drive = drivesById.get(v.driveId);
    return [
      v.regNumber,
      v.fullName,
      v.email,
      v.phone,
      v.affiliation,
      drive?.refCode ?? 'N/A',
      drive?.title ?? 'Unknown Drive',
      drive?.locality ?? 'N/A',
      v.rolePreference,
      v.attendanceStatus,
      v.hoursLogged,
      v.registeredAt.slice(0, 10),
    ]
      .map(escapeCsvCell)
      .join(',');
  });
  return [header.map(escapeCsvCell).join(','), ...rows].join('\n');
}

export function formatWeightKg(value: number): string {
  return `${value.toLocaleString('en-US', {
    maximumFractionDigits: 1,
  })} kg`;
}

// ---------------- QR Attendance Link Builder ----------------

export function buildQrCheckInUrl(origin: string, refCode: string, qrToken: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const params = new URLSearchParams({ drive: refCode, qr: qrToken });
  return `${cleanOrigin}/?${params.toString()}`;
}

// ---------------- Volunteer Points & Rewards Engine ----------------

export const REWARD_PERKS: readonly RewardPerk[] = [
  {
    id: 'perk-kit',
    title: 'Reusable Civic Cleanup Kit',
    minPoints: 100,
    partner: 'GVMC Sanitation & Swachh Wing',
    description: 'Canvas tote, reflective vest badge, and stainless steel reusable bottle.',
  },
  {
    id: 'perk-tree',
    title: 'Native Coastal Sapling Credit',
    minPoints: 200,
    partner: 'Visakha Urban Forestry & VMRDA',
    description: 'One native coastal or park sapling planted in your name along Kailasagiri or Mudasarlova.',
  },
  {
    id: 'perk-transit',
    title: 'Visakhapatnam City Bus Day Pass',
    minPoints: 350,
    partner: 'APSRTC Visakhapatnam Urban Division',
    description: 'Complimentary round-trip city bus pass for participating coastal and campus stewards.',
  },
  {
    id: 'perk-certificate',
    title: 'Andhra Civic Stewardship Citation',
    minPoints: 500,
    partner: 'Visakhapatnam Environmental Forum',
    description: 'Verified civic service letter recognizing sustained cleanup hours across GVMC zones.',
  },
] as const;

export const ROLE_BONUS_POINTS: Record<VolunteerRole, number> = {
  'General Collector': 0,
  'Data Weigher': 20,
  'Sorting Lead': 30,
  'Safety Monitor': 30,
};

export function computeRegistrationPoints(vol: VolunteerRegistration): number {
  if (vol.attendanceStatus === 'Cancelled' || vol.attendanceStatus === 'No-Show') {
    return 0;
  }
  const hours = Number.isFinite(vol.hoursLogged) ? Math.max(0, vol.hoursLogged) : 0;
  const qrBonus = vol.checkedInVia === 'qr' ? 20 : 0;

  if (vol.attendanceStatus === 'Checked In') {
    return Math.round(qrBonus + hours * 15);
  }
  if (vol.attendanceStatus === 'Completed') {
    const baseCompletion = 100;
    const hoursPoints = Math.round(hours * 25);
    const roleBonus = ROLE_BONUS_POINTS[vol.rolePreference] ?? 0;
    return baseCompletion + hoursPoints + roleBonus + qrBonus;
  }
  // Registered but not yet checked in
  return 0;
}

export function computeVolunteerTier(points: number): {
  tier: VolunteerTier;
  nextTier: VolunteerTier | null;
  pointsToNextTier: number;
  progressPct: number;
} {
  if (points >= 800) {
    return { tier: 'Urban Guardian', nextTier: null, pointsToNextTier: 0, progressPct: 100 };
  }
  if (points >= 450) {
    return {
      tier: 'Eco Champion',
      nextTier: 'Urban Guardian',
      pointsToNextTier: 800 - points,
      progressPct: Math.round(((points - 450) / 350) * 100),
    };
  }
  if (points >= 200) {
    return {
      tier: 'Green Advocate',
      nextTier: 'Eco Champion',
      pointsToNextTier: 450 - points,
      progressPct: Math.round(((points - 200) / 250) * 100),
    };
  }
  return {
    tier: 'Civic Steward',
    nextTier: 'Green Advocate',
    pointsToNextTier: 200 - points,
    progressPct: Math.round((points / 200) * 100),
  };
}

export function computeVolunteerLeaderboard(
  volunteers: VolunteerRegistration[],
): VolunteerRewardSummary[] {
  const byEmail = new Map<
    string,
    {
      email: string;
      fullName: string;
      affiliation: string;
      regs: VolunteerRegistration[];
    }
  >();

  for (const v of volunteers) {
    const key = v.email.trim().toLowerCase();
    const existing = byEmail.get(key);
    if (existing) {
      existing.regs.push(v);
    } else {
      byEmail.set(key, {
        email: key,
        fullName: v.fullName,
        affiliation: v.affiliation,
        regs: [v],
      });
    }
  }

  const summaries: VolunteerRewardSummary[] = [];
  for (const entry of byEmail.values()) {
    let completedDrives = 0;
    let activeRegistrations = 0;
    let qrCheckIns = 0;
    let totalHours = 0;
    let rawPoints = 0;
    const roleSet = new Set<VolunteerRole>();

    const registrations = entry.regs.map((r) => {
      const points = computeRegistrationPoints(r);
      rawPoints += points;
      if (r.attendanceStatus === 'Completed') {
        completedDrives += 1;
        roleSet.add(r.rolePreference);
      }
      if (r.attendanceStatus !== 'Cancelled') {
        activeRegistrations += 1;
      }
      if (r.checkedInVia === 'qr') {
        qrCheckIns += 1;
      }
      if (r.attendanceStatus === 'Completed' || r.attendanceStatus === 'Checked In') {
        totalHours += Number.isFinite(r.hoursLogged) ? r.hoursLogged : 0;
      }
      return {
        regNumber: r.regNumber,
        driveId: r.driveId,
        attendanceStatus: r.attendanceStatus,
        hoursLogged: r.hoursLogged,
        points,
        checkedInVia: r.checkedInVia ?? null,
        rolePreference: r.rolePreference,
      };
    });

    // Multi-drive streak bonus
    const streakBonus = completedDrives > 1 ? (completedDrives - 1) * 50 : 0;
    const totalPoints = rawPoints + streakBonus;
    const tierInfo = computeVolunteerTier(totalPoints);

    const badges: string[] = [];
    if (completedDrives >= 1) badges.push('First Cleanup');
    if (completedDrives >= 2) badges.push('Repeat Steward');
    if (totalHours >= 3) badges.push('3+ Verified Hours');
    if (qrCheckIns >= 1) badges.push('QR Verified');
    if (roleSet.has('Safety Monitor')) badges.push('Safety Lead');
    if (roleSet.has('Sorting Lead')) badges.push('Sorting Specialist');
    if (roleSet.has('Data Weigher')) badges.push('Data Auditor');

    const unlockedPerks = REWARD_PERKS.filter((p) => totalPoints >= p.minPoints).map((p) => p.title);

    summaries.push({
      email: entry.email,
      fullName: entry.fullName,
      affiliation: entry.affiliation,
      totalPoints,
      tier: tierInfo.tier,
      nextTier: tierInfo.nextTier,
      pointsToNextTier: tierInfo.pointsToNextTier,
      progressPct: tierInfo.progressPct,
      completedDrives,
      activeRegistrations,
      qrCheckIns,
      totalHours: Math.round(totalHours * 10) / 10,
      badges,
      unlockedPerks,
      registrations,
    });
  }

  return summaries.sort(
    (a, b) =>
      b.totalPoints - a.totalPoints ||
      b.totalHours - a.totalHours ||
      a.fullName.localeCompare(b.fullName),
  );
}

// ---------------- Weather Suitability Evaluation ----------------

export function evaluateWeatherSuitability(metrics: {
  tempMaxC: number;
  precipitationChancePct: number;
  precipitationMm: number;
  windSpeedKmh: number;
  uvIndex: number;
}): { suitability: WeatherSuitability; score: number; advisories: string[] } {
  let score = 100;
  const advisories: string[] = [];

  if (metrics.precipitationChancePct >= 75 || metrics.precipitationMm >= 12) {
    score -= 50;
    advisories.push('Heavy rain likely — consider postponing or issuing full rain gear.');
  } else if (metrics.precipitationChancePct >= 40 || metrics.precipitationMm >= 3) {
    score -= 22;
    advisories.push('Chance of showers — advise waterproof jackets and covered sorting tables.');
  }

  if (metrics.windSpeedKmh >= 40) {
    score -= 40;
    advisories.push('Strong gusts — secure collection sacks and avoid exposed dune/jetty zones.');
  } else if (metrics.windSpeedKmh >= 24) {
    score -= 18;
    advisories.push('Breezy conditions — weigh down empty sacks and clip tally sheets.');
  }

  if (metrics.tempMaxC >= 35) {
    score -= 35;
    advisories.push('Extreme heat risk — shorten shifts, mandate shade breaks, and double water supply.');
  } else if (metrics.tempMaxC >= 30) {
    score -= 15;
    advisories.push('Warm temperatures — remind volunteers to hydrate and bring sun protection.');
  } else if (metrics.tempMaxC <= 5) {
    score -= 20;
    advisories.push('Cold conditions — recommend layered outerwear and insulated work gloves.');
  }

  if (metrics.uvIndex >= 8) {
    score -= 10;
    advisories.push('Very high UV index — provide SPF 30+ sunscreen and shaded rest breaks.');
  } else if (metrics.uvIndex >= 6) {
    advisories.push('Moderate-to-high UV — hats and sunscreen recommended.');
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  let suitability: WeatherSuitability = 'Favorable';
  if (score < 45) {
    suitability = 'Postpone Advised';
  } else if (score < 75) {
    suitability = 'Caution';
  }

  if (advisories.length === 0) {
    advisories.push('Clear working conditions expected — standard footwear, gloves, and water recommended.');
  }

  return { suitability, score, advisories };
}

export function buildSeasonalWeatherBaseline(
  locality: string,
  date: string,
): DriveWeatherAnalysis {
  const month = Number.parseInt(date.slice(5, 7), 10) || 1;
  // Deterministic Visakhapatnam Bay of Bengal coastal climate baseline indexed by month
  const coastal = /beach|rushikonda|bheemili|coast|shore/i.test(locality);
  const tempsByMonth = [28, 30, 32, 34, 36, 34, 32, 32, 32, 31, 29, 28];
  const rainByMonth = [8, 10, 12, 18, 28, 52, 68, 65, 62, 70, 42, 12];
  const baseMax = tempsByMonth[(month - 1) % 12] + (coastal ? -1 : 1);
  const baseMin = baseMax - 6;
  const precipChance = rainByMonth[(month - 1) % 12] + (coastal ? 4 : 0);
  const precipMm = precipChance >= 55 ? 6.5 : precipChance >= 35 ? 1.8 : 0.0;
  const windKmh = coastal ? 20 : 13;
  const uvIndex = [6, 7, 8, 9, 9, 8, 7, 7, 7, 6, 6, 5][(month - 1) % 12];
  const evalResult = evaluateWeatherSuitability({
    tempMaxC: baseMax,
    precipitationChancePct: precipChance,
    precipitationMm: precipMm,
    windSpeedKmh: windKmh,
    uvIndex,
  });

  const condition =
    precipChance >= 55
      ? 'Monsoon showers likely along Visakhapatnam coast'
      : precipChance >= 30
        ? 'Warm, humid with coastal sea breeze'
        : 'Clear morning Bay of Bengal breeze';

  return {
    locality,
    date,
    source: 'seasonal-baseline',
    condition,
    tempMaxC: baseMax,
    tempMinC: baseMin,
    precipitationMm: precipMm,
    precipitationChancePct: precipChance,
    windSpeedKmh: windKmh,
    uvIndex,
    ...evalResult,
  };
}

// ---------------- Complete Organizer Analytics ----------------

export function computeOrganizerAnalytics(
  ownedDrives: CleanupDrive[],
  allVolunteers: VolunteerRegistration[],
  allReports: ImpactReport[],
): OrganizerAnalytics {
  const driveIds = new Set(ownedDrives.map((d) => d._id));
  const scopedVolunteers = allVolunteers.filter((v) => driveIds.has(v.driveId));
  const scopedReports = allReports.filter((r) => driveIds.has(r.driveId));
  const reportByDrive = new Map(scopedReports.map((r) => [r.driveId, r]));

  const metrics = computePortalMetrics(ownedDrives, scopedVolunteers, scopedReports);

  const attendanceCounts: Record<AttendanceStatus, number> = {
    Registered: 0,
    'Checked In': 0,
    Completed: 0,
    'No-Show': 0,
    Cancelled: 0,
  };
  let qrCheckInCount = 0;
  let totalPointsIssued = 0;

  for (const v of scopedVolunteers) {
    attendanceCounts[v.attendanceStatus] += 1;
    if (v.checkedInVia === 'qr') qrCheckInCount += 1;
    totalPointsIssued += computeRegistrationPoints(v);
  }

  let plasticsKg = 0;
  let glassMetalKg = 0;
  let generalDebrisKg = 0;
  let organicKg = 0;
  for (const r of scopedReports) {
    plasticsKg += r.wasteBreakdown.plasticsKg;
    glassMetalKg += r.wasteBreakdown.glassMetalKg;
    generalDebrisKg += r.wasteBreakdown.generalDebrisKg;
    organicKg += r.wasteBreakdown.organicKg;
  }

  const drivePerformance = ownedDrives.map((d) => {
    const dVols = scopedVolunteers.filter((v) => v.driveId === d._id);
    const rep = reportByDrive.get(d._id);
    return {
      driveId: d._id,
      refCode: d.refCode,
      title: d.title,
      status: d.status,
      approvalStatus: d.approvalStatus ?? 'approved',
      verificationStatus: d.verificationStatus ?? 'verified',
      activityType: d.activityType,
      locality: d.locality,
      date: d.date,
      capacity: d.capacity,
      registered: dVols.filter((v) => v.attendanceStatus !== 'Cancelled').length,
      checkedIn: dVols.filter(
        (v) => v.attendanceStatus === 'Checked In' || v.attendanceStatus === 'Completed',
      ).length,
      completed: dVols.filter((v) => v.attendanceStatus === 'Completed').length,
      wasteTargetKg: d.wasteTargetKg,
      wasteCollectedKg: rep ? rep.totalWasteKg : d.wasteCollectedKg,
      hasBeforeProof: Boolean(rep?.beforeImageUrl),
      hasAfterProof: Boolean(rep?.imageUrl),
      qrToken: d.qrToken ?? '',
      qrCheckInEnabled: d.qrCheckInEnabled !== false,
    };
  });

  const proofCompletedCount = drivePerformance.filter(
    (d) => d.hasBeforeProof && d.hasAfterProof,
  ).length;
  const proofPendingCount = ownedDrives.filter((d) => {
    const perf = drivePerformance.find((p) => p.driveId === d._id);
    return !perf?.hasBeforeProof || !perf?.hasAfterProof;
  }).length;

  const totalCheckedInOrDone = attendanceCounts['Checked In'] + attendanceCounts.Completed;
  const topVolunteers = computeVolunteerLeaderboard(scopedVolunteers).slice(0, 10);

  return {
    ownedDrivesCount: ownedDrives.length,
    upcomingCount: metrics.upcomingDrives,
    inProgressCount: metrics.inProgressDrives,
    completedCount: metrics.completedDrives,
    pendingApprovalCount: ownedDrives.filter((d) => (d.approvalStatus ?? 'approved') === 'pending').length,
    rejectedCount: ownedDrives.filter((d) => (d.approvalStatus ?? 'approved') === 'rejected').length,
    flaggedCount: ownedDrives.filter((d) => d.verificationStatus === 'flagged').length,
    totalCapacity: metrics.totalCapacity,
    totalActiveRegistrations: metrics.activeRegistered,
    seatFillRate:
      metrics.totalCapacity > 0
        ? Math.min(100, Math.round((metrics.activeRegistered / metrics.totalCapacity) * 100))
        : 0,
    attendanceCounts,
    attendanceRate: metrics.attendanceRate,
    qrCheckInCount,
    qrAdoptionRate:
      totalCheckedInOrDone > 0 ? Math.round((qrCheckInCount / totalCheckedInOrDone) * 100) : 0,
    totalVolunteerHours: metrics.totalVolunteerHours,
    totalPointsIssued,
    totalWasteKg: metrics.totalWasteKg,
    totalRecyclablesKg: metrics.totalRecyclablesKg,
    recyclableRate: metrics.recyclableRate,
    totalBagsCollected: metrics.totalBagsCollected,
    proofCompletedCount,
    proofPendingCount,
    wasteComposition: [
      { name: 'Plastics', kg: Math.round(plasticsKg * 10) / 10, fill: '#0F2B46' },
      { name: 'Glass & Metal', kg: Math.round(glassMetalKg * 10) / 10, fill: '#166534' },
      { name: 'General Debris', kg: Math.round(generalDebrisKg * 10) / 10, fill: '#64748B' },
      { name: 'Organic & Yard', kg: Math.round(organicKg * 10) / 10, fill: '#B45309' },
    ],
    attendanceFunnel: [
      { stage: 'Registered', count: metrics.activeRegistered },
      { stage: 'Checked In', count: attendanceCounts['Checked In'] + attendanceCounts.Completed },
      { stage: 'Completed', count: attendanceCounts.Completed },
      { stage: 'No-Show', count: attendanceCounts['No-Show'] },
    ],
    drivePerformance,
    byCategory: metrics.byCategory,
    topVolunteers,
  };
}

// ---------------- Admin Verification & Platform-Wide Analytics ----------------

export function detectDriveAnomalyHints(
  drive: CleanupDrive,
  driveVolunteers: VolunteerRegistration[],
  report?: ImpactReport,
): string[] {
  const hints: string[] = [];
  if (drive.wasteTargetKg > 0 && drive.wasteCollectedKg > drive.wasteTargetKg * 3) {
    hints.push('Collected waste exceeds 3x the planned target.');
  }
  if (drive.status === 'Completed' && !report) {
    hints.push('Marked completed without an impact report.');
  }
  if (report) {
    if (!report.beforeImageUrl || !report.imageUrl) {
      hints.push('Impact report is missing Before or After photo proof.');
    }
    if (report.volunteersParticipated > 0 && report.totalWasteKg / report.volunteersParticipated > 45) {
      hints.push('Unusually high waste per volunteer (>45 kg/person).');
    }
    const completedVols = driveVolunteers.filter((v) => v.attendanceStatus === 'Completed').length;
    if (report.volunteersParticipated >= 20 && completedVols === 0 && driveVolunteers.length > 0) {
      hints.push('Large claimed turnout with zero verified roster check-outs.');
    }
  }
  return hints;
}

export function computeAdminAnalytics(
  users: UserProfile[],
  allDrives: CleanupDrive[],
  allVolunteers: VolunteerRegistration[],
  allReports: ImpactReport[],
): AdminOverviewAnalytics {
  // Operational totals are strictly scoped to approved drives so pending/rejected proposals do not skew metrics
  const operationalDrives = allDrives.filter(
    (d) => (d.approvalStatus ?? 'approved') === 'approved',
  );
  const operationalDriveIds = new Set(operationalDrives.map((d) => d._id));
  const operationalVolunteers = allVolunteers.filter((v) => operationalDriveIds.has(v.driveId));
  const operationalReports = allReports.filter((r) => operationalDriveIds.has(r.driveId));
  const metrics = computePortalMetrics(operationalDrives, operationalVolunteers, operationalReports);
  const reportByDrive = new Map(allReports.map((r) => [r.driveId, r]));

  const organizerAccounts = users.filter((u) => u.role === 'organizer');
  const volunteerAccounts = users.filter((u) => u.role === 'volunteer');
  const pendingOrganizers = organizerAccounts.filter((u) => u.approvalStatus === 'pending').length;
  const approvedOrganizers = organizerAccounts.filter((u) => u.approvalStatus === 'approved').length;
  const rejectedOrganizers = organizerAccounts.filter((u) => u.approvalStatus === 'rejected').length;
  const suspendedUsers = users.filter((u) => u.accountStatus === 'suspended').length;
  const firstTimeOrganizerCount = organizerAccounts.filter(
    (u) =>
      u.organizerVerification?.experience.isFirstTimeOrganizer === true ||
      (u.organizerVerification?.experience.pastDrivesCount ?? 0) === 0,
  ).length;

  const pendingDriveProposals = allDrives.filter(
    (d) => (d.approvalStatus ?? 'approved') === 'pending',
  ).length;
  const approvedDrives = operationalDrives.length;
  const rejectedDrives = allDrives.filter(
    (d) => (d.approvalStatus ?? 'approved') === 'rejected',
  ).length;
  const flaggedDrives = allDrives.filter((d) => d.verificationStatus === 'flagged').length;
  const flaggedReports = allReports.filter((r) => r.verificationStatus === 'flagged').length;

  let qrCheckInCount = 0;
  let totalPointsIssued = 0;
  let checkedInCount = 0;
  let completedCount = 0;
  let noShowCount = 0;
  const uniqueEmails = new Set<string>();

  for (const v of operationalVolunteers) {
    uniqueEmails.add(v.email.trim().toLowerCase());
    if (v.checkedInVia === 'qr') qrCheckInCount += 1;
    totalPointsIssued += computeRegistrationPoints(v);
    if (v.attendanceStatus === 'Checked In') checkedInCount += 1;
    if (v.attendanceStatus === 'Completed') completedCount += 1;
    if (v.attendanceStatus === 'No-Show') noShowCount += 1;
  }

  const attendedVolunteers = checkedInCount + completedCount;
  const volunteerShowUpRate =
    metrics.activeRegistered > 0
      ? Math.round((attendedVolunteers / metrics.activeRegistered) * 100)
      : 0;
  const shiftCompletionRate =
    attendedVolunteers > 0 ? Math.round((completedCount / attendedVolunteers) * 100) : 0;
  const qrAdoptionRate =
    attendedVolunteers > 0 ? Math.round((qrCheckInCount / attendedVolunteers) * 100) : 0;
  const reviewedOrganizers = approvedOrganizers + rejectedOrganizers;
  const organizerApprovalRate =
    reviewedOrganizers > 0 ? Math.round((approvedOrganizers / reviewedOrganizers) * 100) : 0;
  const reviewedDrives = approvedDrives + rejectedDrives;
  const driveApprovalRate =
    reviewedDrives > 0 ? Math.round((approvedDrives / reviewedDrives) * 100) : 0;

  // Ward-by-ward aggregation across operational Visakhapatnam zones
  const wardMap = new Map<
    string,
    {
      locality: string;
      activityType: ActivityType;
      drivesCount: number;
      completedCount: number;
      activeVolunteers: number;
      completedVolunteers: number;
      finalizableVolunteers: number;
      wasteCollectedKg: number;
      recyclablesKg: number;
      lastCleanupDate: string | null;
    }
  >();

  for (const d of operationalDrives) {
    const key = d.locality.trim().toLowerCase();
    const existing = wardMap.get(key) ?? {
      locality: d.locality.trim(),
      activityType: d.activityType,
      drivesCount: 0,
      completedCount: 0,
      activeVolunteers: 0,
      completedVolunteers: 0,
      finalizableVolunteers: 0,
      wasteCollectedKg: 0,
      recyclablesKg: 0,
      lastCleanupDate: null,
    };

    const rep = reportByDrive.get(d._id);
    const dVols = operationalVolunteers.filter((v) => v.driveId === d._id);
    const activeVol = dVols.filter((v) => v.attendanceStatus !== 'Cancelled').length;
    const compVol = dVols.filter((v) => v.attendanceStatus === 'Completed').length;
    const finalVol = dVols.filter(
      (v) => v.attendanceStatus === 'Completed' || v.attendanceStatus === 'No-Show',
    ).length;

    existing.drivesCount += 1;
    if (d.status === 'Completed') existing.completedCount += 1;
    existing.activeVolunteers += activeVol;
    existing.completedVolunteers += compVol;
    existing.finalizableVolunteers += finalVol;
    existing.wasteCollectedKg += rep ? rep.totalWasteKg : d.wasteCollectedKg;
    existing.recyclablesKg += rep ? rep.recyclablesKg : 0;

    const cleanupDate = rep ? rep.completedDate : d.status === 'Completed' ? d.date : null;
    if (cleanupDate && (!existing.lastCleanupDate || cleanupDate > existing.lastCleanupDate)) {
      existing.lastCleanupDate = cleanupDate;
    }
    wardMap.set(key, existing);
  }

  const wardBreakdown: WardAnalyticsRow[] = Array.from(wardMap.values())
    .map((w) => ({
      locality: w.locality,
      activityType: w.activityType,
      drivesCount: w.drivesCount,
      completedCount: w.completedCount,
      activeVolunteers: w.activeVolunteers,
      completedVolunteers: w.completedVolunteers,
      attendanceRate:
        w.finalizableVolunteers > 0
          ? Math.round((w.completedVolunteers / w.finalizableVolunteers) * 100)
          : 0,
      wasteCollectedKg: Math.round(w.wasteCollectedKg * 10) / 10,
      recyclablesKg: Math.round(w.recyclablesKg * 10) / 10,
      recyclableRate:
        w.wasteCollectedKg > 0 ? Math.round((w.recyclablesKg / w.wasteCollectedKg) * 100) : 0,
      lastCleanupDate: w.lastCleanupDate,
    }))
    .sort((a, b) => b.wasteCollectedKg - a.wasteCollectedKg || b.drivesCount - a.drivesCount);

  const proofVerifiedReports = operationalReports.filter(
    (r) => Boolean(r.beforeImageUrl && r.imageUrl) && r.verificationStatus !== 'flagged',
  ).length;

  const suspiciousQueue: AdminOverviewAnalytics['suspiciousQueue'] = [];
  for (const d of allDrives) {
    const dVols = allVolunteers.filter((v) => v.driveId === d._id);
    const rep = reportByDrive.get(d._id);
    const hints = detectDriveAnomalyHints(d, dVols, rep);
    const isFlagged = d.verificationStatus === 'flagged';
    if (isFlagged || hints.length > 0) {
      suspiciousQueue.push({
        kind: 'drive',
        id: d._id,
        refCode: d.refCode,
        title: d.title,
        organizer: d.organizer,
        locality: d.locality,
        date: d.date,
        verificationStatus: d.verificationStatus ?? (hints.length > 0 ? 'unverified' : 'verified'),
        reason: d.suspiciousFlagReason || (hints[0] ?? 'Flagged for administrative review.'),
        anomalyHints: hints,
      });
    }
  }
  for (const r of allReports) {
    if (r.verificationStatus === 'flagged') {
      suspiciousQueue.push({
        kind: 'impact',
        id: r._id,
        refCode: r.reportCode,
        title: r.driveTitle,
        organizer: r.organizer,
        locality: r.locality,
        date: r.completedDate,
        verificationStatus: 'flagged',
        reason: r.verificationNote || 'Impact report flagged for manual proof verification.',
        anomalyHints: [],
      });
    }
  }

  return {
    totalUsers: users.length,
    totalVolunteersCount: volunteerAccounts.length,
    uniqueVolunteerParticipants: uniqueEmails.size,
    totalOrganizers: organizerAccounts.length,
    pendingOrganizers,
    approvedOrganizers,
    rejectedOrganizers,
    suspendedUsers,
    totalDrives: allDrives.length,
    pendingDriveProposals,
    approvedDrives,
    rejectedDrives,
    flaggedDrives,
    flaggedReports,
    totalWasteKg: metrics.totalWasteKg,
    totalRecyclablesKg: metrics.totalRecyclablesKg,
    recyclableRate: metrics.recyclableRate,
    totalVolunteerHours: metrics.totalVolunteerHours,
    attendanceRate: metrics.attendanceRate,
    totalPointsIssued,
    qrCheckInCount,
    proofVerifiedReports,
    totalReports: operationalReports.length,
    conversionMetrics: {
      activeRegistered: metrics.activeRegistered,
      attendedVolunteers,
      completedVolunteers: completedCount,
      noShowVolunteers: noShowCount,
      volunteerShowUpRate,
      shiftCompletionRate,
      qrAdoptionRate,
      organizerApprovalRate,
      driveApprovalRate,
      firstTimeOrganizerCount,
    },
    wardBreakdown,
    drivesByApproval: [
      { status: 'Approved', count: approvedDrives, fill: '#166534' },
      { status: 'Pending', count: pendingDriveProposals, fill: '#B45309' },
      { status: 'Rejected', count: rejectedDrives, fill: '#991B1B' },
      { status: 'Flagged', count: flaggedDrives, fill: '#0F2B46' },
    ],
    wasteBySector: metrics.byCategory.map((c) => ({
      sector: c.activityType,
      wasteKg: c.totalWasteKg,
      recyclablesKg: c.recyclablesKg,
    })),
    attendanceFunnel: [
      { stage: 'Registered', count: metrics.activeRegistered },
      { stage: 'Checked In', count: attendedVolunteers },
      { stage: 'Completed', count: completedCount },
      { stage: 'No-Show', count: noShowCount },
    ],
    suspiciousQueue,
    topVolunteers: computeVolunteerLeaderboard(operationalVolunteers).slice(0, 10),
  };
}

