import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  X,
  XCircle,
} from 'lucide-react';
import {
  deleteAdminUserApi,
  fetchAdminAnalyticsApi,
  fetchAdminDrivesApi,
  fetchAdminOrganizersApi,
  fetchAdminUsersApi,
  reviewDriveProposalApi,
  reviewOrganizerApplicationApi,
  updateAdminUserStatusApi,
  verifyDriveEventApi,
  verifyImpactReportApi,
} from '../api/civicApi';
import type {
  AdminOverviewAnalytics,
  CleanupDrive,
  ImpactReport,
  UserProfile,
  UserRole,
} from '../types/civic';
import { formatCivicDate, formatWeightKg } from '../utils/civicLogic';

type AdminTab = 'analytics' | 'organizers' | 'proposals' | 'verification' | 'users';

interface AdminDashboardSectionProps {
  currentUser: UserProfile | null;
  authToken: string | null;
  impactReports: ImpactReport[];
  refreshSignal: number;
  onOpenRoleAuth: (role: UserRole, reason?: string) => void;
  onSelectDriveDetail: (drive: CleanupDrive) => void;
  onRefreshPortal: () => Promise<void>;
}

export function AdminDashboardSection({
  currentUser,
  authToken,
  impactReports,
  refreshSignal,
  onOpenRoleAuth,
  onSelectDriveDetail,
  onRefreshPortal,
}: AdminDashboardSectionProps) {
  const [tab, setTab] = useState<AdminTab>('analytics');
  const [analytics, setAnalytics] = useState<AdminOverviewAnalytics | null>(null);
  const [organizers, setOrganizers] = useState<UserProfile[]>([]);
  const [allDrives, setAllDrives] = useState<CleanupDrive[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | UserRole>('all');
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [inspectDoc, setInspectDoc] = useState<{
    url: string;
    name: string;
    org: string;
    applicant: string;
  } | null>(null);

  const isAdmin = Boolean(currentUser && authToken && currentUser.role === 'admin');

  const loadAll = useCallback(async () => {
    if (!authToken || currentUser?.role !== 'admin') return;
    setLoading(true);
    setError(null);
    try {
      const [stats, orgs, drives, userList] = await Promise.all([
        fetchAdminAnalyticsApi(authToken),
        fetchAdminOrganizersApi(authToken),
        fetchAdminDrivesApi(authToken),
        fetchAdminUsersApi(authToken),
      ]);
      setAnalytics(stats);
      setOrganizers(orgs);
      setAllDrives(drives);
      setUsers(userList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load administrator console data.');
    } finally {
      setLoading(false);
    }
  }, [authToken, currentUser]);

  useEffect(() => {
    if (isAdmin) {
      void loadAll();
    } else {
      setAnalytics(null);
      setOrganizers([]);
      setAllDrives([]);
      setUsers([]);
    }
  }, [isAdmin, refreshSignal, loadAll]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (q) {
        const hay = `${u.name} ${u.email} ${u.organization} ${u.role}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, userSearch, userRoleFilter]);

  const pendingDrives = useMemo(
    () => allDrives.filter((d) => (d.approvalStatus ?? 'approved') === 'pending'),
    [allDrives],
  );
  const reviewedDrives = useMemo(
    () => allDrives.filter((d) => (d.approvalStatus ?? 'approved') !== 'pending'),
    [allDrives],
  );

  if (!isAdmin) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="bg-white border border-[#D5DCE4] p-8 sm:p-12 max-w-2xl mx-auto text-center space-y-5">
          <div className="w-12 h-12 mx-auto bg-[#F1F5F9] border border-[#CBD5E1] flex items-center justify-center">
            <Lock className="w-5 h-5 text-[#0F2B46]" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#475569]">
              Green Action Hub · Restricted Governance Area
            </p>
            <h1 className="font-serif text-3xl font-bold text-[#0F2B46]">
              Main Administrator Console
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed">
              Sign in as the central Main Administrator to approve or reject organizer applications,
              review proposed cleanup drives, verify suspicious events, monitor all platform
              activity, manage user accounts, and view platform-wide analytics.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onOpenRoleAuth(
                'admin',
                'Sign in with Main Administrator credentials (or complete first-run setup) to open the Admin Console.',
              )
            }
            className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0F2B46] hover:bg-[#1B3F63] rounded-[3px] cursor-pointer"
          >
            Administrator Sign In
          </button>
        </div>
      </div>
    );
  }

  const runAction = async (id: string, fn: () => Promise<void>, successMessage: string) => {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      await fn();
      await Promise.all([loadAll(), onRefreshPortal()]);
      setNotice(successMessage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#CBD5E1]">
        <div>
          <p className="text-xs font-medium text-[#475569] mb-1 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />
            Central Governance · {currentUser!.name}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#0F2B46]">
            Main Administrator Console
          </h1>
          <p className="mt-2 text-sm text-[#475569] max-w-2xl">
            Oversee organizer applications, approve proposed cleanup drives, audit flagged events,
            manage user accounts, and monitor platform-wide environmental impact.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void loadAll();
            void onRefreshPortal();
          }}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-[#0F2B46] bg-white border border-[#94A3B8] hover:bg-[#F1F5F9] rounded-[3px] cursor-pointer self-start md:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Refresh Console
        </button>
      </div>

      {notice && (
        <div role="status" className="p-3.5 bg-[#EEF5F0] border border-[#86EFAC] text-sm text-[#14532D]">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="p-3.5 bg-[#FEF2F2] border border-[#FCA5A5] text-sm text-[#991B1B]">
          {error}
        </div>
      )}

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Administrator console sections"
        className="flex flex-wrap gap-1 bg-[#F1F5F9] p-1 border border-[#CBD5E1] rounded-[3px]"
      >
        {(
          [
            { id: 'analytics', label: 'Platform Analytics' },
            {
              id: 'organizers',
              label: `Organizer Applications (${analytics?.pendingOrganizers ?? 0} pending)`,
            },
            {
              id: 'proposals',
              label: `Drive Proposals (${analytics?.pendingDriveProposals ?? 0} pending)`,
            },
            {
              id: 'verification',
              label: `Event Verification (${(analytics?.flaggedDrives ?? 0) + (analytics?.flaggedReports ?? 0)} flagged)`,
            },
            { id: 'users', label: `User Management (${users.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`px-4 py-2 text-xs font-semibold rounded-[2px] whitespace-nowrap cursor-pointer transition-colors ${
              tab === item.id ? 'bg-[#0F2B46] text-white' : 'text-[#334155] hover:bg-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Platform-Wide Analytics & Monitor */}
      {tab === 'analytics' && analytics && (
        <div className="space-y-8">
          <section
            aria-label="Platform-wide key metrics"
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 bg-white border border-[#D5DCE4] divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0]"
          >
            <div className="p-4">
              <p className="text-xs text-[#475569]">Approved Drives</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0F2B46] tabular-nums">
                {analytics.approvedDrives}
              </p>
              <p className="text-[11px] text-[#92400E] mt-0.5 tabular-nums">
                {analytics.pendingDriveProposals} pending · {analytics.rejectedDrives} rejected
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-[#475569]">Approved Organizers</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0F2B46] tabular-nums">
                {analytics.approvedOrganizers}
              </p>
              <p className="text-[11px] text-[#92400E] mt-0.5 tabular-nums">
                {analytics.pendingOrganizers} pending · {analytics.totalOrganizers} total
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-[#475569]">Active Volunteers</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#166534] tabular-nums">
                {analytics.uniqueVolunteerParticipants}
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                {analytics.totalVolunteerHours.toFixed(1)} hrs logged
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-[#475569]">Waste Diverted</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#166534] tabular-nums">
                {formatWeightKg(analytics.totalWasteKg)}
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                {analytics.recyclableRate}% recycled (approved)
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-[#475569]">Flagged Items</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#991B1B] tabular-nums">
                {analytics.flaggedDrives + analytics.flaggedReports}
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                {analytics.suspiciousQueue.length} in audit queue
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-[#475569]">QR Scans &amp; Points</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0F2B46] tabular-nums">
                {analytics.totalPointsIssued.toLocaleString('en-US')}
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                {analytics.qrCheckInCount} QR check-ins
              </p>
            </div>
          </section>

          {/* Conversion & Governance Pipeline Rates */}
          <section aria-label="Conversion and approval rates" className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2 className="font-serif text-lg font-bold text-[#0F2B46]">
                  Conversion &amp; Governance Pipeline Rates
                </h2>
                <p className="text-xs text-[#475569]">
                  Operational metrics isolate approved Visakhapatnam drives so pending or rejected proposals do not skew totals.
                </p>
              </div>
              <span className="font-mono text-xs text-[#166534] font-semibold">
                {analytics.proofVerifiedReports}/{analytics.totalReports} reports with Before/After proof
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 bg-white border border-[#D5DCE4] divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0]">
              <div className="p-4">
                <p className="text-xs text-[#475569]">Volunteer Show-Up</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-[#0F2B46] tabular-nums">
                  {analytics.conversionMetrics.volunteerShowUpRate}%
                </p>
                <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                  {analytics.conversionMetrics.attendedVolunteers} of{' '}
                  {analytics.conversionMetrics.activeRegistered} signed up
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs text-[#475569]">Shift Completion</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-[#166534] tabular-nums">
                  {analytics.conversionMetrics.shiftCompletionRate}%
                </p>
                <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                  {analytics.conversionMetrics.completedVolunteers} completed check-out
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs text-[#475569]">QR Check-In Adoption</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-[#0F2B46] tabular-nums">
                  {analytics.conversionMetrics.qrAdoptionRate}%
                </p>
                <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                  {analytics.qrCheckInCount} QR-verified attendees
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs text-[#475569]">Organizer Approval</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-[#0F2B46] tabular-nums">
                  {analytics.conversionMetrics.organizerApprovalRate}%
                </p>
                <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                  {analytics.conversionMetrics.firstTimeOrganizerCount} first-time applicant
                  {analytics.conversionMetrics.firstTimeOrganizerCount === 1 ? '' : 's'}
                </p>
              </div>
              <div className="p-4 col-span-2 sm:col-span-1">
                <p className="text-xs text-[#475569]">Drive Proposal Approval</p>
                <p className="mt-1 font-mono text-2xl font-semibold text-[#166534] tabular-nums">
                  {analytics.conversionMetrics.driveApprovalRate}%
                </p>
                <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                  {analytics.approvedDrives} approved of{' '}
                  {analytics.approvedDrives + analytics.rejectedDrives} reviewed
                </p>
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#D5DCE4] p-5">
              <h2 className="font-serif text-lg font-bold text-[#0F2B46]">
                Waste &amp; Recyclables by Sector (kg)
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                Cumulative recovery across approved Beach, Park, and Campus drives.
              </p>
              <div className="mt-4 h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.wasteBySector} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="sector" tick={{ fontSize: 11, fill: '#334155' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#334155' }} />
                    <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', border: '1px solid #94A3B8', fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="wasteKg" name="Total Waste (kg)" fill="#0F2B46" radius={[2, 2, 0, 0]} />
                    <Bar dataKey="recyclablesKg" name="Recyclables (kg)" fill="#166534" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-[#D5DCE4] p-5">
              <h2 className="font-serif text-lg font-bold text-[#0F2B46]">
                Drives by Governance Status
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                Distribution of approved, pending review, rejected, and flagged cleanup drives.
              </p>
              <div className="mt-4 h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.drivesByApproval} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#334155' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#334155' }} />
                    <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', border: '1px solid #94A3B8', fontSize: 12 }} />
                    <Bar dataKey="count" name="Drives" radius={[2, 2, 0, 0]}>
                      {analytics.drivesByApproval.map((entry) => (
                        <Cell key={entry.status} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-[#D5DCE4] p-5 lg:col-span-2">
              <h2 className="font-serif text-lg font-bold text-[#0F2B46]">
                Platform-Wide Volunteer Attendance Funnel
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                Participation conversion across every approved drive in Visakhapatnam.
              </p>
              <div className="mt-4 h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.attendanceFunnel} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#334155' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#334155' }} />
                    <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', border: '1px solid #94A3B8', fontSize: 12 }} />
                    <Bar dataKey="count" name="Volunteers" fill="#166534" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Visakhapatnam Ward-by-Ward Breakdown */}
          <section className="bg-white border border-[#D5DCE4]">
            <div className="p-5 border-b border-[#CBD5E1]">
              <h2 className="font-serif text-lg font-bold text-[#0F2B46]">
                Visakhapatnam Ward-by-Ward Performance Breakdown
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                Zone-level comparison of waste recovered, recycling diversion, volunteer attendance, and last verified cleanup date.
              </p>
            </div>

            {analytics.wardBreakdown.length > 0 && (
              <div className="p-5 border-b border-[#E2E8F0]">
                <div className="h-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={analytics.wardBreakdown}
                      margin={{ top: 10, right: 12, left: 0, bottom: 32 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis
                        dataKey="locality"
                        tick={{ fontSize: 10, fill: '#334155' }}
                        interval={0}
                        angle={-15}
                        textAnchor="end"
                        height={54}
                      />
                      <YAxis tick={{ fontSize: 11, fill: '#334155' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          border: '1px solid #94A3B8',
                          fontSize: 12,
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar
                        dataKey="wasteCollectedKg"
                        name="Waste Collected (kg)"
                        fill="#0F2B46"
                        radius={[2, 2, 0, 0]}
                      />
                      <Bar
                        dataKey="recyclablesKg"
                        name="Recyclables (kg)"
                        fill="#166534"
                        radius={[2, 2, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#334155] font-semibold">
                    <th scope="col" className="py-3 px-4">Ward / Zone</th>
                    <th scope="col" className="py-3 px-3">Sector</th>
                    <th scope="col" className="py-3 px-3 text-right">Drives</th>
                    <th scope="col" className="py-3 px-3 text-right">Completed</th>
                    <th scope="col" className="py-3 px-3 text-right">Volunteers</th>
                    <th scope="col" className="py-3 px-3 text-right">Completion</th>
                    <th scope="col" className="py-3 px-3 text-right">Waste</th>
                    <th scope="col" className="py-3 px-3 text-right">Recycled</th>
                    <th scope="col" className="py-3 px-4">Last Cleanup</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {analytics.wardBreakdown.map((ward) => (
                    <tr key={ward.locality} className="hover:bg-[#F8FAFC]">
                      <th scope="row" className="py-3 px-4 font-semibold text-[#0F2B46]">
                        {ward.locality}
                      </th>
                      <td className="py-3 px-3 text-[#475569]">{ward.activityType}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0F2B46]">
                        {ward.drivesCount}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#334155]">
                        {ward.completedCount}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#334155]">
                        {ward.activeVolunteers}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-[#166534]">
                        {ward.attendanceRate}%
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#0F2B46]">
                        {formatWeightKg(ward.wasteCollectedKg)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#166534]">
                        {ward.recyclableRate}%
                      </td>
                      <td className="py-3 px-4 text-[#475569]">
                        {ward.lastCleanupDate ? formatCivicDate(ward.lastCleanupDate) : 'Pending'}
                      </td>
                    </tr>
                  ))}
                  {analytics.wardBreakdown.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-8 px-4 text-center text-[#64748B]">
                        No approved ward activity recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* All Activity Monitor */}
          <section className="bg-white border border-[#D5DCE4]">
            <div className="p-5 border-b border-[#CBD5E1]">
              <h2 className="font-serif text-lg font-bold text-[#0F2B46]">
                All Cleanup Activity Monitor
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                Complete live ledger of all municipal and community cleanup drives across every status.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#334155] font-semibold">
                    <th className="py-3 px-4">Drive</th>
                    <th className="py-3 px-3">Organizer</th>
                    <th className="py-3 px-3">Approval</th>
                    <th className="py-3 px-3">Verification</th>
                    <th className="py-3 px-3">Operational</th>
                    <th className="py-3 px-4 text-right">Waste</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {allDrives.map((d) => (
                    <tr key={d._id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onSelectDriveDetail(d)}
                          className="font-semibold text-[#0F2B46] hover:underline text-left cursor-pointer"
                        >
                          {d.title}
                        </button>
                        <p className="font-mono text-[11px] text-[#475569]">
                          {d.refCode} · {d.locality} · {formatCivicDate(d.date)}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-[#334155]">{d.organizer}</td>
                      <td className="py-3 px-3 font-semibold capitalize">
                        <span
                          className={
                            (d.approvalStatus ?? 'approved') === 'approved'
                              ? 'text-[#166534]'
                              : (d.approvalStatus ?? 'approved') === 'rejected'
                                ? 'text-[#991B1B]'
                                : 'text-[#92400E]'
                          }
                        >
                          {d.approvalStatus ?? 'approved'}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-semibold capitalize">
                        <span
                          className={
                            d.verificationStatus === 'flagged'
                              ? 'text-[#991B1B]'
                              : d.verificationStatus === 'verified'
                                ? 'text-[#166534]'
                                : 'text-[#64748B]'
                          }
                        >
                          {d.verificationStatus ?? 'verified'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[#334155]">{d.status}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0F2B46]">
                        {formatWeightKg(d.wasteCollectedKg)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Organizer Applications */}
      {tab === 'organizers' && (
        <section className="bg-white border border-[#D5DCE4]">
          <div className="p-5 border-b border-[#CBD5E1] space-y-1.5">
            <h2 className="font-serif text-xl font-bold text-[#0F2B46]">
              Community Organizer Applications (4-Pillar Verification)
            </h2>
            <p className="text-xs text-[#475569]">
              Verify identity (18+), club authorization document, and Visakhapatnam locality
              authenticity. First-time organizers with zero prior drives must never be rejected
              solely for lack of previous experience.
            </p>
          </div>
          {organizers.length === 0 ? (
            <p className="p-8 text-sm text-[#475569] text-center">
              No community organizer applications have been submitted yet.
            </p>
          ) : (
            <div className="divide-y divide-[#CBD5E1]">
              {organizers.map((org) => {
                const v = org.organizerVerification;
                return (
                  <div key={org._id} className="p-5 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-base text-[#0F2B46]">{org.name}</span>
                          <span className="text-[#64748B]">·</span>
                          <span className="font-medium text-[#334155]">{org.organization}</span>
                          <span className="text-[#64748B]">·</span>
                          <span
                            className={`font-semibold capitalize ${
                              org.approvalStatus === 'approved'
                                ? 'text-[#166534]'
                                : org.approvalStatus === 'rejected'
                                  ? 'text-[#991B1B]'
                                  : 'text-[#92400E]'
                            }`}
                          >
                            {org.approvalStatus}
                          </span>
                        </div>
                        <p className="font-mono text-xs text-[#475569]">
                          {org.email} · Applied {formatCivicDate(org.createdAt.slice(0, 10))}
                        </p>
                      </div>

                      <div className="w-full lg:w-80 space-y-2 shrink-0">
                        <label htmlFor={`org-note-${org._id}`} className="sr-only">
                          Review note for {org.name}
                        </label>
                        <input
                          id={`org-note-${org._id}`}
                          type="text"
                          value={reviewNotes[org._id] ?? ''}
                          onChange={(e) =>
                            setReviewNotes((prev) => ({ ...prev, [org._id]: e.target.value }))
                          }
                          placeholder="Optional approval/rejection note..."
                          className="w-full h-9 px-3 text-xs border border-[#94A3B8] rounded-[3px]"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busyId === org._id || org.approvalStatus === 'approved'}
                            onClick={() =>
                              runAction(
                                org._id,
                                async () => {
                                  await reviewOrganizerApplicationApi(
                                    org._id,
                                    'approved',
                                    reviewNotes[org._id] ?? '',
                                    authToken!,
                                  );
                                },
                                `Approved organizer application for ${org.name}.`,
                              )
                            }
                            className="flex-1 inline-flex items-center justify-center gap-1 py-2 text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] disabled:bg-[#94A3B8] rounded-[3px] cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={busyId === org._id || org.approvalStatus === 'rejected'}
                            onClick={() =>
                              runAction(
                                org._id,
                                async () => {
                                  await reviewOrganizerApplicationApi(
                                    org._id,
                                    'rejected',
                                    reviewNotes[org._id] ?? '',
                                    authToken!,
                                  );
                                },
                                `Rejected organizer application for ${org.name}.`,
                              )
                            }
                            className="flex-1 inline-flex items-center justify-center gap-1 py-2 text-xs font-semibold text-white bg-[#991B1B] hover:bg-[#7F1D1D] disabled:bg-[#94A3B8] rounded-[3px] cursor-pointer"
                          >
                            <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                            Reject
                          </button>
                        </div>
                      </div>
                    </div>

                    {v ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        {/* Pillar 1: Identity */}
                        <div className="bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1.5">
                          <p className="font-semibold text-[#0F2B46]">1. Identity Verification</p>
                          <p className="text-[#334155]">
                            Phone: <span className="font-mono">{v.identity.phone}</span>
                          </p>
                          <p className="text-[#334155]">
                            {v.identity.idType}:{' '}
                            <span className="font-mono font-semibold text-[#0F2B46]">
                              {v.identity.idReference}
                            </span>
                          </p>
                          <p
                            className={`font-semibold ${
                              v.identity.ageConfirmed18Plus ? 'text-[#166534]' : 'text-[#991B1B]'
                            }`}
                          >
                            {v.identity.ageConfirmed18Plus
                              ? '18+ Eligibility Confirmed'
                              : '18+ Confirmation Missing'}
                          </p>
                        </div>

                        {/* Pillar 2: Organization & Authorization Document */}
                        <div className="bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1.5">
                          <p className="font-semibold text-[#0F2B46]">2. Organization Verification</p>
                          <p className="text-[#334155]">
                            Type: <strong className="text-[#0F2B46]">{v.organizationDetails.organizationType}</strong>
                          </p>
                          {v.organizationDetails.socialOrWebsiteUrl && (
                            <p className="truncate">
                              Page:{' '}
                              <a
                                href={v.organizationDetails.socialOrWebsiteUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#166534] hover:underline"
                              >
                                {v.organizationDetails.socialOrWebsiteUrl}
                                <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                              </a>
                            </p>
                          )}
                          {v.organizationDetails.authorizationDocUrl && (
                            <div className="pt-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setInspectDoc({
                                    url: v.organizationDetails.authorizationDocUrl,
                                    name:
                                      v.organizationDetails.authorizationDocName ||
                                      'Authorization Document',
                                    org: org.organization,
                                    applicant: org.name,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#0F2B46] bg-white border border-[#94A3B8] hover:bg-[#F1F5F9] rounded-[3px] cursor-pointer"
                              >
                                <FileText className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />
                                Inspect Authorization Document (
                                {v.organizationDetails.authorizationDocName})
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Pillar 3: Location Authenticity */}
                        <div className="bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1.5">
                          <p className="font-semibold text-[#0F2B46]">3. Location Authenticity</p>
                          <p className="text-[#334155]">
                            Operating Ward:{' '}
                            <strong className="text-[#0F2B46]">
                              {v.locationAuthenticity.operatingLocality}
                            </strong>
                          </p>
                          <p className="text-[#334155]">
                            Proposed Sites: {v.locationAuthenticity.proposedSites}
                          </p>
                          <p className="text-[#475569]">
                            Local Connection: {v.locationAuthenticity.localConnectionNote}
                          </p>
                          <p className="text-[#334155]">
                            Permission:{' '}
                            <strong className="text-[#0F2B46]">
                              {v.locationAuthenticity.permissionStatus}
                            </strong>
                            {v.locationAuthenticity.permissionNote
                              ? ` — ${v.locationAuthenticity.permissionNote}`
                              : ''}
                          </p>
                        </div>

                        {/* Pillar 4: Previous Experience (First-Time Friendly) */}
                        <div className="bg-[#EEF5F0]/60 border border-[#BBF7D0] p-3.5 space-y-1.5">
                          <p className="font-semibold text-[#166534]">4. Previous Experience</p>
                          {v.experience.isFirstTimeOrganizer || v.experience.pastDrivesCount === 0 ? (
                            <p className="text-[#14532D] leading-relaxed">
                              <strong>First-Time Organizer (0 prior drives)</strong> — Evaluate
                              fairly on Identity, Club Authorization, and Visakhapatnam Locality
                              Authenticity. Do not reject for lack of prior experience.
                            </p>
                          ) : (
                            <>
                              <p className="text-[#14532D] font-mono tabular-nums">
                                {v.experience.pastDrivesCount} prior drives ·{' '}
                                {v.experience.pastVolunteersCount} volunteers mobilized
                              </p>
                              {v.experience.pastDrivesSummary && (
                                <p className="text-[#334155]">{v.experience.pastDrivesSummary}</p>
                              )}
                              {v.experience.pastActivityUrl && (
                                <p className="truncate">
                                  Past Report:{' '}
                                  <a
                                    href={v.experience.pastActivityUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[#166534] hover:underline"
                                  >
                                    {v.experience.pastActivityUrl}
                                    <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  </a>
                                </p>
                              )}
                            </>
                          )}
                          {v.experience.referenceContact && (
                            <p className="text-[#334155]">
                              Reference: {v.experience.referenceContact}
                            </p>
                          )}
                        </div>
                      </div>
                    ) : (
                      org.applicationNote && (
                        <p className="text-xs text-[#334155] bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
                          {org.applicationNote}
                        </p>
                      )
                    )}

                    {(org.applicationNote && v) || org.reviewNote ? (
                      <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#64748B]">
                        {v && org.applicationNote && <span>Applicant note: {org.applicationNote}</span>}
                        {org.reviewNote && <span>Last review note: {org.reviewNote}</span>}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: Drive Proposals */}
      {tab === 'proposals' && (
        <div className="space-y-6">
          <section className="bg-white border border-[#D5DCE4]">
            <div className="p-5 border-b border-[#CBD5E1]">
              <h2 className="font-serif text-xl font-bold text-[#0F2B46]">
                Pending Drive Proposals ({pendingDrives.length})
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                Proposed drives remain hidden from public volunteer registration until approved here.
              </p>
            </div>
            {pendingDrives.length === 0 ? (
              <p className="p-8 text-sm text-[#475569] text-center">
                All submitted drive proposals have been reviewed.
              </p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {pendingDrives.map((d) => (
                  <div key={d._id} className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-1.5 flex-1">
                      <p className="font-mono text-xs text-[#0F2B46]">
                        {d.refCode} · {d.activityType} · {d.locality}
                      </p>
                      <h3 className="font-serif text-lg font-bold text-[#0F2B46]">{d.title}</h3>
                      <p className="text-xs text-[#334155]">
                        {formatCivicDate(d.date)} · {d.startTime}–{d.endTime} · {d.meetingPoint}
                      </p>
                      <p className="text-xs text-[#475569]">
                        Organizer: <strong className="text-[#0F2B46]">{d.organizer}</strong> · Capacity: {d.capacity} · Target: {formatWeightKg(d.wasteTargetKg)} · Food: {d.foodProvided}
                      </p>
                      <p className="text-xs text-[#475569]">{d.description}</p>
                    </div>
                    <div className="w-full lg:w-80 space-y-2 shrink-0">
                      <input
                        type="text"
                        aria-label={`Review note for ${d.title}`}
                        value={reviewNotes[d._id] ?? ''}
                        onChange={(e) =>
                          setReviewNotes((prev) => ({ ...prev, [d._id]: e.target.value }))
                        }
                        placeholder="Optional approval or revision note..."
                        className="w-full h-9 px-3 text-xs border border-[#94A3B8] rounded-[3px]"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectDriveDetail(d)}
                          className="px-3 py-2 text-xs font-semibold text-[#0F2B46] border border-[#94A3B8] hover:bg-[#F1F5F9] rounded-[3px] cursor-pointer"
                          aria-label={`Inspect ${d.title}`}
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === d._id}
                          onClick={() =>
                            runAction(
                              d._id,
                              async () => {
                                await reviewDriveProposalApi(
                                  d._id,
                                  'approved',
                                  reviewNotes[d._id] ?? '',
                                  authToken!,
                                );
                              },
                              `Approved and published "${d.title}".`,
                            )
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1 py-2 text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-[3px] cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyId === d._id}
                          onClick={() =>
                            runAction(
                              d._id,
                              async () => {
                                await reviewDriveProposalApi(
                                  d._id,
                                  'rejected',
                                  reviewNotes[d._id] ?? '',
                                  authToken!,
                                );
                              },
                              `Rejected proposal "${d.title}".`,
                            )
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1 py-2 text-xs font-semibold text-white bg-[#991B1B] hover:bg-[#7F1D1D] rounded-[3px] cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Reject
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white border border-[#D5DCE4]">
            <div className="p-5 border-b border-[#CBD5E1]">
              <h2 className="font-serif text-lg font-bold text-[#0F2B46]">
                Reviewed Drives ({reviewedDrives.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#334155] font-semibold">
                    <th className="py-2.5 px-4">Drive</th>
                    <th className="py-2.5 px-3">Organizer</th>
                    <th className="py-2.5 px-3">Decision</th>
                    <th className="py-2.5 px-4 text-right">Override</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {reviewedDrives.map((d) => (
                    <tr key={d._id}>
                      <td className="py-2.5 px-4">
                        <span className="font-semibold text-[#0F2B46]">{d.title}</span>
                        <span className="block font-mono text-[11px] text-[#64748B]">
                          {d.refCode} · {d.locality}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[#334155]">{d.organizer}</td>
                      <td className="py-2.5 px-3 capitalize font-semibold">
                        <span
                          className={
                            (d.approvalStatus ?? 'approved') === 'approved'
                              ? 'text-[#166534]'
                              : 'text-[#991B1B]'
                          }
                        >
                          {d.approvalStatus ?? 'approved'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                        {(d.approvalStatus ?? 'approved') !== 'approved' ? (
                          <button
                            type="button"
                            disabled={busyId === d._id}
                            onClick={() =>
                              runAction(
                                d._id,
                                async () => {
                                  await reviewDriveProposalApi(d._id, 'approved', 'Re-approved by admin', authToken!);
                                },
                                `Re-approved "${d.title}".`,
                              )
                            }
                            className="text-xs font-semibold text-[#166534] hover:underline cursor-pointer"
                          >
                            Approve
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === d._id}
                            onClick={() =>
                              runAction(
                                d._id,
                                async () => {
                                  await reviewDriveProposalApi(d._id, 'rejected', 'Unpublished by admin', authToken!);
                                },
                                `Moved "${d.title}" to rejected.`,
                              )
                            }
                            className="text-xs font-semibold text-[#991B1B] hover:underline cursor-pointer"
                          >
                            Reject
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: Suspicious Event Verification */}
      {tab === 'verification' && (
        <div className="space-y-6">
          <section className="bg-white border border-[#D5DCE4]">
            <div className="p-5 border-b border-[#CBD5E1]">
              <h2 className="font-serif text-xl font-bold text-[#0F2B46]">
                Suspicious Events &amp; Anomaly Queue
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                Flag suspicious events (automatically pauses QR check-ins) or verify cleared drives and impact proof.
              </p>
            </div>
            {(analytics?.suspiciousQueue.length ?? 0) === 0 ? (
              <p className="p-8 text-sm text-[#166534] text-center">
                No suspicious events or proof anomalies detected right now.
              </p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {analytics!.suspiciousQueue.map((item) => (
                  <div key={`${item.kind}-${item.id}`} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs font-mono text-[#991B1B] flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        {item.kind.toUpperCase()} · {item.refCode} · {item.verificationStatus}
                      </p>
                      <h3 className="font-serif text-base font-bold text-[#0F2B46]">{item.title}</h3>
                      <p className="text-xs text-[#475569]">
                        {item.organizer} · {item.locality} · {formatCivicDate(item.date)}
                      </p>
                      <p className="text-xs text-[#991B1B]">{item.reason}</p>
                      {item.anomalyHints.length > 0 && (
                        <p className="text-[11px] text-[#64748B]">
                          Checks: {item.anomalyHints.join(' · ')}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() =>
                          runAction(
                            item.id,
                            async () => {
                              if (item.kind === 'drive') {
                                await verifyDriveEventApi(item.id, 'verified', '', authToken!);
                              } else {
                                await verifyImpactReportApi(item.id, 'verified', 'Verified by admin', authToken!);
                              }
                            },
                            `Verified ${item.refCode}.`,
                          )
                        }
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-[3px] cursor-pointer"
                      >
                        Mark Verified
                      </button>
                      {item.verificationStatus !== 'flagged' && (
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() =>
                            runAction(
                              item.id,
                              async () => {
                                if (item.kind === 'drive') {
                                  await verifyDriveEventApi(item.id, 'flagged', item.reason, authToken!);
                                } else {
                                  await verifyImpactReportApi(item.id, 'flagged', item.reason, authToken!);
                                }
                              },
                              `Flagged ${item.refCode} as suspicious.`,
                            )
                          }
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-[#991B1B] hover:bg-[#7F1D1D] rounded-[3px] cursor-pointer"
                        >
                          Flag Suspicious
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white border border-[#D5DCE4]">
            <div className="p-5 border-b border-[#CBD5E1]">
              <h2 className="font-serif text-lg font-bold text-[#0F2B46]">
                All Drives &amp; Impact Reports Audit Controls
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#334155] font-semibold">
                    <th className="py-2.5 px-4">Type</th>
                    <th className="py-2.5 px-3">Record</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-4 text-right">Audit Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {allDrives.map((d) => (
                    <tr key={`drv-${d._id}`}>
                      <td className="py-2.5 px-4 font-mono text-[#475569]">Drive</td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-[#0F2B46]">{d.title}</span>
                        <span className="block text-[11px] text-[#64748B]">{d.refCode} · {d.organizer}</span>
                      </td>
                      <td className="py-2.5 px-3 capitalize font-semibold">
                        <span className={d.verificationStatus === 'flagged' ? 'text-[#991B1B]' : 'text-[#166534]'}>
                          {d.verificationStatus ?? 'verified'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          disabled={busyId === d._id}
                          onClick={() =>
                            runAction(
                              d._id,
                              async () => {
                                await verifyDriveEventApi(
                                  d._id,
                                  d.verificationStatus === 'flagged' ? 'verified' : 'flagged',
                                  d.verificationStatus === 'flagged'
                                    ? ''
                                    : 'Manually flagged by administrator for audit.',
                                  authToken!,
                                );
                              },
                              d.verificationStatus === 'flagged'
                                ? `Cleared flag on ${d.refCode}.`
                                : `Flagged ${d.refCode} as suspicious.`,
                            )
                          }
                          className={`text-xs font-semibold hover:underline cursor-pointer ${
                            d.verificationStatus === 'flagged' ? 'text-[#166534]' : 'text-[#991B1B]'
                          }`}
                        >
                          {d.verificationStatus === 'flagged' ? 'Verify & Clear' : 'Flag Suspicious'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {impactReports.map((r) => (
                    <tr key={`rep-${r._id}`}>
                      <td className="py-2.5 px-4 font-mono text-[#475569]">Impact</td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-[#0F2B46]">{r.driveTitle}</span>
                        <span className="block text-[11px] text-[#64748B]">{r.reportCode} · {formatWeightKg(r.totalWasteKg)}</span>
                      </td>
                      <td className="py-2.5 px-3 capitalize font-semibold">
                        <span className={r.verificationStatus === 'flagged' ? 'text-[#991B1B]' : 'text-[#166534]'}>
                          {r.verificationStatus ?? 'verified'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={busyId === r._id}
                          onClick={() =>
                            runAction(
                              r._id,
                              async () => {
                                await verifyImpactReportApi(
                                  r._id,
                                  r.verificationStatus === 'flagged' ? 'verified' : 'flagged',
                                  r.verificationStatus === 'flagged'
                                    ? 'Verified by Main Administrator'
                                    : 'Proof under administrative verification.',
                                  authToken!,
                                );
                              },
                              r.verificationStatus === 'flagged'
                                ? `Verified ${r.reportCode}.`
                                : `Flagged ${r.reportCode} for audit.`,
                            )
                          }
                          className={`text-xs font-semibold hover:underline cursor-pointer ${
                            r.verificationStatus === 'flagged' ? 'text-[#166534]' : 'text-[#991B1B]'
                          }`}
                        >
                          {r.verificationStatus === 'flagged' ? 'Verify & Clear' : 'Flag Suspicious'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: User Management */}
      {tab === 'users' && (
        <section className="bg-white border border-[#D5DCE4]">
          <div className="p-5 border-b border-[#CBD5E1] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl font-bold text-[#0F2B46]">
                Registered Accounts &amp; Role Management
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                Monitor, suspend, reactivate, or remove Volunteer and Community Organizer accounts.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="search"
                aria-label="Search users"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name, email..."
                className="h-9 px-3 text-xs border border-[#94A3B8] rounded-[3px]"
              />
              <select
                aria-label="Filter by role"
                value={userRoleFilter}
                onChange={(e) => setUserRoleFilter(e.target.value as 'all' | UserRole)}
                className="h-9 px-2.5 text-xs border border-[#94A3B8] rounded-[3px] bg-white"
              >
                <option value="all">All Roles</option>
                <option value="volunteer">Volunteer</option>
                <option value="organizer">Organizer</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#334155] font-semibold">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-3">Role</th>
                  <th className="py-3 px-3">Approval</th>
                  <th className="py-3 px-3">Account</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filteredUsers.map((u) => {
                  const isSelf = u._id === currentUser!._id;
                  return (
                    <tr key={u._id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#0F2B46]">{u.name}</p>
                        <p className="font-mono text-[11px] text-[#475569]">{u.email}</p>
                        <p className="text-[11px] text-[#64748B]">{u.organization}</p>
                      </td>
                      <td className="py-3 px-3 capitalize font-medium text-[#0F2B46]">
                        {u.role === 'admin' ? 'Main Admin' : u.role}
                      </td>
                      <td className="py-3 px-3 capitalize text-[#334155]">{u.approvalStatus}</td>
                      <td className="py-3 px-3 capitalize font-semibold">
                        <span className={u.accountStatus === 'suspended' ? 'text-[#991B1B]' : 'text-[#166534]'}>
                          {u.accountStatus}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        {u.role === 'admin' || isSelf ? (
                          <span className="text-[11px] text-[#64748B]">Protected</span>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={busyId === u._id}
                              onClick={() =>
                                runAction(
                                  u._id,
                                  async () => {
                                    await updateAdminUserStatusApi(
                                      u._id,
                                      u.accountStatus === 'suspended' ? 'active' : 'suspended',
                                      authToken!,
                                    );
                                  },
                                  u.accountStatus === 'suspended'
                                    ? `Reactivated ${u.name}.`
                                    : `Suspended ${u.name}.`,
                                )
                              }
                              className={`text-xs font-semibold hover:underline cursor-pointer ${
                                u.accountStatus === 'suspended' ? 'text-[#166534]' : 'text-[#92400E]'
                              }`}
                            >
                              {u.accountStatus === 'suspended' ? 'Reactivate' : 'Suspend'}
                            </button>
                            {confirmDeleteUserId === u._id ? (
                              <>
                                <button
                                  type="button"
                                  disabled={busyId === u._id}
                                  onClick={() =>
                                    runAction(
                                      u._id,
                                      async () => {
                                        await deleteAdminUserApi(u._id, authToken!);
                                        setConfirmDeleteUserId(null);
                                      },
                                      `Deleted account ${u.name}.`,
                                    )
                                  }
                                  className="px-2 py-1 text-[11px] font-semibold text-white bg-[#991B1B] rounded-[2px] cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserId(null)}
                                  className="text-[11px] text-[#64748B] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteUserId(u._id)}
                                aria-label={`Delete ${u.name}`}
                                className="p-1 text-[#64748B] hover:text-[#991B1B] cursor-pointer align-middle"
                              >
                                <Trash2 className="w-3.5 h-3.5 inline" aria-hidden="true" />
                              </button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 px-4 text-center text-xs text-[#64748B]">
                      No accounts match the selected filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Inline Authorization Document Inspection Modal */}
      {inspectDoc && (
        <div
          className="fixed inset-0 z-50 bg-[#091D30]/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-doc-title"
        >
          <div className="bg-white border border-[#94A3B8] w-full max-w-3xl max-h-[90vh] flex flex-col">
            <div className="bg-[#0F2B46] text-white px-5 py-3.5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-[#CBD5E1]">
                  {inspectDoc.applicant} · {inspectDoc.org}
                </p>
                <h2 id="inspect-doc-title" className="font-serif text-lg font-bold truncate">
                  {inspectDoc.name}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={inspectDoc.url}
                  download={inspectDoc.name}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F2B46] bg-white hover:bg-[#F1F5F9] rounded-[3px]"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Download
                </a>
                <button
                  type="button"
                  onClick={() => setInspectDoc(null)}
                  aria-label="Close document preview"
                  className="p-1.5 text-[#CBD5E1] hover:text-white hover:bg-[#1B3F63] rounded-[3px] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-4 bg-[#F8FAFC] overflow-auto flex-1">
              {inspectDoc.url.toLowerCase().endsWith('.pdf') ? (
                <iframe
                  title={inspectDoc.name}
                  src={inspectDoc.url}
                  className="w-full h-[65vh] border border-[#CBD5E1] bg-white"
                />
              ) : (
                <img
                  src={inspectDoc.url}
                  alt={inspectDoc.name}
                  className="max-h-[65vh] mx-auto border border-[#CBD5E1] object-contain bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
