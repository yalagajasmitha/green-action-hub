export type UserRole = 'volunteer' | 'organizer' | 'admin';

export type OrganizerApprovalStatus = 'pending' | 'approved' | 'rejected';

export type AccountStatus = 'active' | 'suspended';

export type DriveApprovalStatus = 'pending' | 'approved' | 'rejected';

export type VerificationStatus = 'unverified' | 'verified' | 'flagged';

export type ActivityType = 'Beach' | 'Park' | 'Campus';

export type DriveStatus = 'Upcoming' | 'In Progress' | 'Completed' | 'Cancelled';

export type AttendanceStatus = 'Registered' | 'Checked In' | 'Completed' | 'No-Show' | 'Cancelled';

export type VolunteerRole = 'General Collector' | 'Sorting Lead' | 'Safety Monitor' | 'Data Weigher';

export type FoodProvision = 'Provided' | 'Water Only' | 'Not Provided';

export type WeatherSuitability = 'Favorable' | 'Caution' | 'Postpone Advised';

export type VolunteerTier =
  | 'Civic Steward'
  | 'Green Advocate'
  | 'Eco Champion'
  | 'Urban Guardian';

export type OrganizationType =
  | 'Student Club'
  | 'College NSS/NCC Unit'
  | 'NGO / Non-Profit'
  | 'Neighborhood Association'
  | 'Civic Group';

export type OrganizerIdentityDocType =
  | 'College / Student ID'
  | 'Institutional / NGO ID'
  | 'Voter / Civic ID (Last 4)'
  | 'Driving License (Last 4)';

export type SitePermissionStatus =
  | 'Not Required'
  | 'Permission Required'
  | 'Permission Obtained';

export interface OrganizerVerificationBundle {
  identity: {
    phone: string;
    idType: OrganizerIdentityDocType;
    idReference: string;
    ageConfirmed18Plus: boolean;
  };
  organizationDetails: {
    organizationType: OrganizationType;
    socialOrWebsiteUrl: string;
    authorizationDocUrl: string;
    authorizationDocName: string;
  };
  locationAuthenticity: {
    operatingLocality: string;
    proposedSites: string;
    localConnectionNote: string;
    permissionStatus: SitePermissionStatus;
    permissionNote: string;
  };
  experience: {
    isFirstTimeOrganizer: boolean;
    pastDrivesCount: number;
    pastDrivesSummary: string;
    pastActivityUrl: string;
    pastVolunteersCount: number;
    referenceContact: string;
  };
}

export interface UserProfile {
  _id: string;
  name: string;
  email: string;
  organization: string;
  role: UserRole;
  approvalStatus: OrganizerApprovalStatus;
  accountStatus: AccountStatus;
  applicationNote?: string;
  organizerVerification?: OrganizerVerificationBundle | null;
  reviewNote?: string;
  reviewedAt?: string | null;
  createdAt: string;
}

/** Backwards-compatible alias used across existing organizer components. */
export type OrganizerProfile = UserProfile;

export interface CleanupDrive {
  _id: string;
  refCode: string;
  title: string;
  locality: string;
  activityType: ActivityType;
  status: DriveStatus;
  meetingPoint: string;
  organizer: string;
  organizerId?: string | null;
  organizerOwnerName?: string | null;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  capacity: number;
  wasteTargetKg: number;
  wasteCollectedKg: number;
  equipmentProvided: string;
  safetyBrief: string;
  medicalEmergencyContact: string;
  medicalEmergencyPhone: string;
  nearestMedicalFacility: string;
  firstAidAvailable: boolean;
  foodProvided: FoodProvision;
  foodDetails: string;
  description: string;
  approvalStatus?: DriveApprovalStatus;
  approvalNote?: string;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  verificationStatus?: VerificationStatus;
  suspiciousFlagReason?: string;
  flaggedAt?: string | null;
  qrCheckInEnabled?: boolean;
  qrToken?: string; // Only returned on authenticated owner/admin endpoints
  createdAt: string;
  updatedAt: string;
}

export interface VolunteerRegistration {
  _id: string;
  regNumber: string;
  driveId: string;
  fullName: string;
  email: string;
  phone: string;
  affiliation: string;
  rolePreference: VolunteerRole;
  preferredActivity: ActivityType;
  attendanceStatus: AttendanceStatus;
  hoursLogged: number;
  safetyAcknowledged: boolean;
  checkedInVia?: 'qr' | 'organizer' | null;
  checkedInAt?: string | null;
  checkedOutAt?: string | null;
  pointsAwarded?: number;
  registeredAt: string;
  updatedAt: string;
}

export interface WasteBreakdown {
  plasticsKg: number;
  glassMetalKg: number;
  generalDebrisKg: number;
  organicKg: number;
}

export interface ImpactReport {
  _id: string;
  reportCode: string;
  driveId: string;
  driveTitle: string;
  locality: string;
  activityType: ActivityType;
  completedDate: string;
  organizer: string;
  leadCoordinator: string;
  volunteersParticipated: number;
  bagsCollected: number;
  totalWasteKg: number;
  recyclablesKg: number;
  wasteBreakdown: WasteBreakdown;
  siteNotes: string;
  outcomeSummary: string;
  beforeImageUrl?: string;
  beforeImageCaption?: string;
  imageUrl?: string; // After-cleanup photo URL
  imageCaption?: string; // After-cleanup photo caption
  proofVerified?: boolean;
  proofSubmittedAt?: string;
  verificationStatus?: VerificationStatus;
  verificationNote?: string;
  verifiedBy: string;
  createdAt: string;
}

export interface DriveWeatherAnalysis {
  locality: string;
  date: string;
  source: 'open-meteo' | 'seasonal-baseline';
  condition: string;
  tempMaxC: number;
  tempMinC: number;
  precipitationMm: number;
  precipitationChancePct: number;
  windSpeedKmh: number;
  uvIndex: number;
  suitability: WeatherSuitability;
  score: number; // 0-100
  advisories: string[];
}

export interface RewardPerk {
  id: string;
  title: string;
  minPoints: number;
  partner: string;
  description: string;
}

export interface VolunteerRewardSummary {
  email: string;
  fullName: string;
  affiliation: string;
  totalPoints: number;
  tier: VolunteerTier;
  nextTier: VolunteerTier | null;
  pointsToNextTier: number;
  progressPct: number;
  completedDrives: number;
  activeRegistrations: number;
  qrCheckIns: number;
  totalHours: number;
  badges: string[];
  unlockedPerks: string[];
  registrations: Array<{
    regNumber: string;
    driveId: string;
    attendanceStatus: AttendanceStatus;
    hoursLogged: number;
    points: number;
    checkedInVia: 'qr' | 'organizer' | null;
    rolePreference: VolunteerRole;
  }>;
}

export interface QrCheckInResult {
  action: 'check-in' | 'check-out';
  message: string;
  volunteer: VolunteerRegistration;
  pointsEarnedThisAction: number;
  totalVolunteerPoints: number;
  tier: VolunteerTier;
  driveRefCode: string;
  driveTitle: string;
}

export interface OrganizerAnalytics {
  ownedDrivesCount: number;
  upcomingCount: number;
  inProgressCount: number;
  completedCount: number;
  pendingApprovalCount: number;
  rejectedCount: number;
  flaggedCount: number;
  totalCapacity: number;
  totalActiveRegistrations: number;
  seatFillRate: number;
  attendanceCounts: Record<AttendanceStatus, number>;
  attendanceRate: number;
  qrCheckInCount: number;
  qrAdoptionRate: number;
  totalVolunteerHours: number;
  totalPointsIssued: number;
  totalWasteKg: number;
  totalRecyclablesKg: number;
  recyclableRate: number;
  totalBagsCollected: number;
  proofCompletedCount: number;
  proofPendingCount: number;
  wasteComposition: Array<{ name: string; kg: number; fill: string }>;
  attendanceFunnel: Array<{ stage: string; count: number }>;
  drivePerformance: Array<{
    driveId: string;
    refCode: string;
    title: string;
    status: DriveStatus;
    approvalStatus: DriveApprovalStatus;
    verificationStatus: VerificationStatus;
    activityType: ActivityType;
    locality: string;
    date: string;
    capacity: number;
    registered: number;
    checkedIn: number;
    completed: number;
    wasteTargetKg: number;
    wasteCollectedKg: number;
    hasBeforeProof: boolean;
    hasAfterProof: boolean;
    qrToken: string;
    qrCheckInEnabled: boolean;
  }>;
  byCategory: CategorySummary[];
  topVolunteers: VolunteerRewardSummary[];
}

export interface AdminConversionMetrics {
  activeRegistered: number;
  attendedVolunteers: number;
  completedVolunteers: number;
  noShowVolunteers: number;
  volunteerShowUpRate: number;
  shiftCompletionRate: number;
  qrAdoptionRate: number;
  organizerApprovalRate: number;
  driveApprovalRate: number;
  firstTimeOrganizerCount: number;
}

export interface WardAnalyticsRow {
  locality: string;
  activityType: ActivityType;
  drivesCount: number;
  completedCount: number;
  activeVolunteers: number;
  completedVolunteers: number;
  attendanceRate: number;
  wasteCollectedKg: number;
  recyclablesKg: number;
  recyclableRate: number;
  lastCleanupDate: string | null;
}

export interface AdminOverviewAnalytics {
  totalUsers: number;
  totalVolunteersCount: number;
  uniqueVolunteerParticipants: number;
  totalOrganizers: number;
  pendingOrganizers: number;
  approvedOrganizers: number;
  rejectedOrganizers: number;
  suspendedUsers: number;
  totalDrives: number;
  pendingDriveProposals: number;
  approvedDrives: number;
  rejectedDrives: number;
  flaggedDrives: number;
  flaggedReports: number;
  totalWasteKg: number;
  totalRecyclablesKg: number;
  recyclableRate: number;
  totalVolunteerHours: number;
  attendanceRate: number;
  totalPointsIssued: number;
  qrCheckInCount: number;
  proofVerifiedReports: number;
  totalReports: number;
  conversionMetrics: AdminConversionMetrics;
  wardBreakdown: WardAnalyticsRow[];
  drivesByApproval: Array<{ status: string; count: number; fill: string }>;
  wasteBySector: Array<{ sector: string; wasteKg: number; recyclablesKg: number }>;
  attendanceFunnel: Array<{ stage: string; count: number }>;
  suspiciousQueue: Array<{
    kind: 'drive' | 'impact';
    id: string;
    refCode: string;
    title: string;
    organizer: string;
    locality: string;
    date: string;
    verificationStatus: VerificationStatus;
    reason: string;
    anomalyHints: string[];
  }>;
  topVolunteers: VolunteerRewardSummary[];
}

export interface AdminStatusResponse {
  hasAdminAccount: boolean;
  envPasscodeConfigured: boolean;
  canClaimFirstRunAdmin: boolean;
}

export interface DriveFilters {
  search: string;
  locality: string;
  activityType: 'All' | ActivityType;
  status: 'All' | DriveStatus;
  sortBy: 'active-first' | 'date-asc' | 'date-desc' | 'capacity-open' | 'waste-target';
}

export interface CreateDriveInput {
  title: string;
  locality: string;
  activityType: ActivityType;
  meetingPoint: string;
  organizer: string;
  date: string;
  startTime: string;
  endTime: string;
  capacity: number;
  wasteTargetKg: number;
  equipmentProvided: string;
  safetyBrief: string;
  medicalEmergencyContact: string;
  medicalEmergencyPhone: string;
  nearestMedicalFacility: string;
  firstAidAvailable: boolean;
  foodProvided: FoodProvision;
  foodDetails: string;
  description: string;
}

export interface CreateVolunteerInput {
  driveId: string;
  fullName: string;
  email: string;
  phone: string;
  affiliation: string;
  rolePreference: VolunteerRole;
  preferredActivity: ActivityType;
  safetyAcknowledged: boolean;
}

export interface CreateImpactInput {
  driveId: string;
  completedDate: string;
  leadCoordinator: string;
  volunteersParticipated: number;
  bagsCollected: number;
  plasticsKg: number;
  glassMetalKg: number;
  generalDebrisKg: number;
  organicKg: number;
  recyclablesKg: number;
  siteNotes: string;
  outcomeSummary: string;
  beforeImageUrl?: string;
  beforeImageCaption?: string;
  afterImageUrl?: string;
  afterImageCaption?: string;
}

export interface AccountRegisterInput {
  name: string;
  email: string;
  organization: string;
  password: string;
  role: 'volunteer' | 'organizer';
  applicationNote?: string;
  organizerVerification?: OrganizerVerificationBundle;
}

export interface OrganizerRegisterInput {
  name: string;
  email: string;
  organization: string;
  password: string;
  applicationNote?: string;
  organizerVerification?: OrganizerVerificationBundle;
}

export interface OrganizerLoginInput {
  email: string;
  password: string;
}

export interface CategorySummary {
  activityType: ActivityType;
  totalDrives: number;
  completedDrives: number;
  upcomingDrives: number;
  registeredVolunteers: number;
  completedAttendance: number;
  attendanceRate: number;
  totalWasteKg: number;
  recyclablesKg: number;
  recyclableRate: number;
  avgWastePerCompletedDrive: number;
}

export interface PortalMetrics {
  totalDrives: number;
  upcomingDrives: number;
  inProgressDrives: number;
  completedDrives: number;
  totalCapacity: number;
  totalRegistered: number;
  activeRegistered: number;
  completedAttendance: number;
  attendanceRate: number;
  totalVolunteerHours: number;
  totalWasteKg: number;
  totalRecyclablesKg: number;
  recyclableRate: number;
  totalBagsCollected: number;
  byCategory: CategorySummary[];
  driveVolunteerCounts: Record<string, { registered: number; active: number; completed: number }>;
}

export type ValidationErrors<T extends string = string> = Partial<Record<T, string>>;

export interface ValidationResult<T extends string = string> {
  valid: boolean;
  errors: ValidationErrors<T>;
}

export type HotspotRiskLevel = 'Critical' | 'High' | 'Moderate' | 'Low';

export interface PollutionHotspot {
  id: string;
  locality: string;
  activityType: ActivityType;
  lat: number;
  lng: number;
  priorityScore: number; // 0-100 composite score
  riskLevel: HotspotRiskLevel;
  rePollutionProbability: number; // 0-100% 30-day recurrence likelihood
  rank: number; // 1 = recommended next cleanup
  historicalReportsCount: number;
  completedDrivesCount: number;
  activeOrUpcomingCount: number;
  totalWasteKg: number;
  recyclablesKg: number;
  recyclableRate: number;
  daysSinceLastCleanup: number | null;
  lastCleanupDate: string | null;
  nextScheduledDate: string | null;
  primaryWasteStream: string;
  recommendedWindow: string;
  suggestedCrewSize: number;
  radiusMeters: number;
  summaryReason: string;
  scoreBreakdown: {
    wasteSeverity: number; // max 35
    recencyUrgency: number; // max 35
    reportFrequency: number; // max 15
    sectorExposure: number; // max 15
  };
}

export interface AiHotspotPredictionItem {
  locality: string;
  recurrenceForecast: string;
  recommendedAction: string;
  priorityAdjustment: number; // -10 to +10
  confidence: 'High' | 'Medium' | 'Low';
}

export interface AiHotspotForecast {
  generatedAt: string;
  model: string;
  executiveSummary: string;
  nextCleanupRecommendation: {
    locality: string;
    rationale: string;
    suggestedCrewSize: number;
    focusWasteStream: string;
    targetWindow: string;
  };
  predictions: AiHotspotPredictionItem[];
}

export type ActiveView =
  | 'overview'
  | 'drives'
  | 'hotspots'
  | 'volunteers'
  | 'impact'
  | 'dashboard'
  | 'admin';
