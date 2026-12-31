import type {
  AccountRegisterInput,
  AccountStatus,
  AdminOverviewAnalytics,
  AdminStatusResponse,
  AiHotspotForecast,
  AttendanceStatus,
  CleanupDrive,
  CreateDriveInput,
  CreateImpactInput,
  CreateVolunteerInput,
  DriveApprovalStatus,
  DriveStatus,
  DriveWeatherAnalysis,
  ImpactReport,
  OrganizerAnalytics,
  OrganizerApprovalStatus,
  OrganizerLoginInput,
  OrganizerProfile,
  OrganizerRegisterInput,
  PollutionHotspot,
  PortalMetrics,
  QrCheckInResult,
  RewardPerk,
  UserProfile,
  VerificationStatus,
  VolunteerRegistration,
  VolunteerRewardSummary,
} from '../types/civic';

export interface PortalSnapshot {
  drives: CleanupDrive[];
  volunteers: VolunteerRegistration[];
  impactReports: ImpactReport[];
  metrics: PortalMetrics;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
  organizer: OrganizerProfile;
}

export interface DriveQrPass {
  driveId: string;
  refCode: string;
  title: string;
  qrCheckInEnabled: boolean;
  qrToken: string;
}

export interface VolunteerContributionsResponse {
  email: string;
  registrations: VolunteerRegistration[];
  summary: VolunteerRewardSummary | null;
  perks: RewardPerk[];
}

export class ApiError extends Error {
  fieldErrors?: Record<string, string>;
  status: number;

  constructor(message: string, status: number, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

function authHeaders(token?: string | null): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function parseResponse<T>(res: Response): Promise<T> {
  const isJson = res.headers.get('content-type')?.includes('application/json');
  const body = isJson ? await res.json() : null;
  if (!res.ok) {
    throw new ApiError(
      body?.error || `Request failed (${res.status})`,
      res.status,
      body?.fieldErrors,
    );
  }
  return body as T;
}

export async function fetchAdminStatusApi(): Promise<AdminStatusResponse> {
  const res = await fetch('/api/auth/admin/status', {
    headers: { Accept: 'application/json' },
  });
  return parseResponse<AdminStatusResponse>(res);
}

export async function bootstrapAdminApi(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await fetch('/api/auth/admin/bootstrap', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseResponse<AuthResponse>(res);
}

export async function loginAdminApi(payload: {
  email?: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await fetch('/api/auth/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseResponse<AuthResponse>(res);
}

export async function registerAccountApi(payload: AccountRegisterInput): Promise<AuthResponse> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseResponse<AuthResponse>(res);
}

export async function registerOrganizerApi(
  payload: OrganizerRegisterInput,
): Promise<AuthResponse> {
  return registerAccountApi({ ...payload, role: 'organizer' });
}

export async function loginOrganizerApi(payload: OrganizerLoginInput): Promise<AuthResponse> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseResponse<AuthResponse>(res);
}

export async function logoutOrganizerApi(token: string): Promise<void> {
  await fetch('/api/auth/logout', {
    method: 'POST',
    headers: authHeaders(token),
  });
}

export async function fetchPortalSnapshot(token?: string | null): Promise<PortalSnapshot> {
  const res = await fetch('/api/portal', { headers: authHeaders(token) });
  return parseResponse<PortalSnapshot>(res);
}

export async function fetchMyContributionsApi(
  token: string,
): Promise<VolunteerContributionsResponse> {
  const res = await fetch('/api/volunteer/contributions', {
    headers: authHeaders(token),
  });
  return parseResponse<VolunteerContributionsResponse>(res);
}

export async function fetchWeatherApi(
  locality: string,
  date: string,
): Promise<DriveWeatherAnalysis> {
  const params = new URLSearchParams({ locality, date });
  const res = await fetch(`/api/weather?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  });
  return parseResponse<DriveWeatherAnalysis>(res);
}

export async function fetchRewardsLeaderboardApi(): Promise<{
  leaderboard: VolunteerRewardSummary[];
  perks: RewardPerk[];
}> {
  const res = await fetch('/api/rewards/leaderboard', {
    headers: { Accept: 'application/json' },
  });
  return parseResponse(res);
}

export async function lookupVolunteerRewardsApi(query: string): Promise<{
  summary: VolunteerRewardSummary;
  perks: RewardPerk[];
}> {
  const params = new URLSearchParams({ query });
  const res = await fetch(`/api/rewards/lookup?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  });
  return parseResponse(res);
}

export async function fetchOrganizerAnalyticsApi(token: string): Promise<OrganizerAnalytics> {
  const res = await fetch('/api/organizer/analytics', {
    headers: authHeaders(token),
  });
  return parseResponse<OrganizerAnalytics>(res);
}

export async function fetchDriveQrApi(driveId: string, token: string): Promise<DriveQrPass> {
  const res = await fetch(`/api/drives/${encodeURIComponent(driveId)}/qr`, {
    headers: authHeaders(token),
  });
  return parseResponse<DriveQrPass>(res);
}

export async function rotateDriveQrApi(driveId: string, token: string): Promise<DriveQrPass> {
  const res = await fetch(`/api/drives/${encodeURIComponent(driveId)}/qr/rotate`, {
    method: 'POST',
    headers: authHeaders(token),
  });
  return parseResponse<DriveQrPass>(res);
}

export async function qrCheckInApi(payload: {
  refCode: string;
  qrToken: string;
  identifier: string;
}): Promise<QrCheckInResult> {
  const res = await fetch('/api/attendance/qr-checkin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseResponse<QrCheckInResult>(res);
}

export async function uploadProofImageApi(
  dataUrl: string,
  token: string,
): Promise<{ url: string }> {
  const res = await fetch('/api/uploads/proof', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify({ dataUrl }),
  });
  return parseResponse<{ url: string }>(res);
}

export async function uploadAuthorizationDocApi(
  dataUrl: string,
  fileName: string,
): Promise<{ url: string; fileName: string; mimeType: string }> {
  const res = await fetch('/api/uploads/authorization', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ dataUrl, fileName }),
  });
  return parseResponse<{ url: string; fileName: string; mimeType: string }>(res);
}

export async function createDriveApi(
  payload: CreateDriveInput,
  token: string,
): Promise<CleanupDrive> {
  const res = await fetch('/api/drives', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify(payload),
  });
  return parseResponse<CleanupDrive>(res);
}

export async function updateDriveApi(
  id: string,
  payload: { status?: DriveStatus; wasteCollectedKg?: number; qrCheckInEnabled?: boolean },
  token: string,
): Promise<CleanupDrive> {
  const res = await fetch(`/api/drives/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify(payload),
  });
  return parseResponse<CleanupDrive>(res);
}

export async function deleteDriveApi(
  id: string,
  token: string,
): Promise<{ deleted: boolean; _id: string }> {
  const res = await fetch(`/api/drives/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseResponse<{ deleted: boolean; _id: string }>(res);
}

export async function registerVolunteerApi(
  payload: CreateVolunteerInput,
): Promise<VolunteerRegistration> {
  const res = await fetch('/api/volunteers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseResponse<VolunteerRegistration>(res);
}

export async function updateVolunteerStatusApi(
  id: string,
  attendanceStatus: AttendanceStatus,
  token: string,
  hoursLogged?: number,
): Promise<VolunteerRegistration> {
  const res = await fetch(`/api/volunteers/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify({
      attendanceStatus,
      ...(hoursLogged !== undefined ? { hoursLogged } : {}),
    }),
  });
  return parseResponse<VolunteerRegistration>(res);
}

export async function removeVolunteerApi(
  id: string,
  token: string,
): Promise<{ deleted: boolean; _id: string }> {
  const res = await fetch(`/api/volunteers/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseResponse<{ deleted: boolean; _id: string }>(res);
}

export async function submitImpactReportApi(
  payload: CreateImpactInput,
  token: string,
): Promise<ImpactReport> {
  const res = await fetch('/api/impact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify(payload),
  });
  return parseResponse<ImpactReport>(res);
}

// ---------------- Main Administrator APIs ----------------

export async function fetchAdminAnalyticsApi(token: string): Promise<AdminOverviewAnalytics> {
  const res = await fetch('/api/admin/analytics', {
    headers: authHeaders(token),
  });
  return parseResponse<AdminOverviewAnalytics>(res);
}

export async function fetchAdminOrganizersApi(token: string): Promise<UserProfile[]> {
  const res = await fetch('/api/admin/organizers', {
    headers: authHeaders(token),
  });
  return parseResponse<UserProfile[]>(res);
}

export async function reviewOrganizerApplicationApi(
  userId: string,
  approvalStatus: OrganizerApprovalStatus,
  reviewNote: string,
  token: string,
): Promise<UserProfile> {
  const res = await fetch(`/api/admin/organizers/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify({ approvalStatus, reviewNote }),
  });
  return parseResponse<UserProfile>(res);
}

export async function fetchAdminDrivesApi(token: string): Promise<CleanupDrive[]> {
  const res = await fetch('/api/admin/drives', {
    headers: authHeaders(token),
  });
  return parseResponse<CleanupDrive[]>(res);
}

export async function reviewDriveProposalApi(
  driveId: string,
  approvalStatus: DriveApprovalStatus,
  approvalNote: string,
  token: string,
): Promise<CleanupDrive> {
  const res = await fetch(`/api/admin/drives/${encodeURIComponent(driveId)}/review`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify({ approvalStatus, approvalNote }),
  });
  return parseResponse<CleanupDrive>(res);
}

export async function verifyDriveEventApi(
  driveId: string,
  verificationStatus: VerificationStatus,
  reason: string,
  token: string,
): Promise<CleanupDrive> {
  const res = await fetch(`/api/admin/drives/${encodeURIComponent(driveId)}/verify`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify({ verificationStatus, reason }),
  });
  return parseResponse<CleanupDrive>(res);
}

export async function verifyImpactReportApi(
  reportId: string,
  verificationStatus: VerificationStatus,
  note: string,
  token: string,
): Promise<ImpactReport> {
  const res = await fetch(`/api/admin/impact/${encodeURIComponent(reportId)}/verify`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify({ verificationStatus, note }),
  });
  return parseResponse<ImpactReport>(res);
}

export async function fetchAdminUsersApi(token: string): Promise<UserProfile[]> {
  const res = await fetch('/api/admin/users', {
    headers: authHeaders(token),
  });
  return parseResponse<UserProfile[]>(res);
}

export async function updateAdminUserStatusApi(
  userId: string,
  accountStatus: AccountStatus,
  token: string,
): Promise<UserProfile> {
  const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify({ accountStatus }),
  });
  return parseResponse<UserProfile>(res);
}

export async function deleteAdminUserApi(
  userId: string,
  token: string,
): Promise<{ deleted: boolean; _id: string }> {
  const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return parseResponse<{ deleted: boolean; _id: string }>(res);
}

export async function fetchHotspotsApi(): Promise<PollutionHotspot[]> {
  const res = await fetch('/api/hotspots');
  return parseResponse<PollutionHotspot[]>(res);
}

export async function predictHotspotsApi(): Promise<{
  hotspots: PollutionHotspot[];
  forecast: AiHotspotForecast;
}> {
  const res = await fetch('/api/hotspots/predict', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  return parseResponse<{ hotspots: PollutionHotspot[]; forecast: AiHotspotForecast }>(res);
}
