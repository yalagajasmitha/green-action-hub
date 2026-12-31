import { useCallback, useEffect, useState } from 'react';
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
  Camera,
  Lock,
  Plus,
  QrCode,
  RefreshCw,
} from 'lucide-react';
import { fetchOrganizerAnalyticsApi } from '../api/civicApi';
import type { CleanupDrive, OrganizerAnalytics, OrganizerProfile } from '../types/civic';
import { formatCivicDate, formatWeightKg } from '../utils/civicLogic';
import { WeatherAdvisoryCard } from './WeatherAdvisoryCard';

interface OrganizerDashboardSectionProps {
  organizer: OrganizerProfile | null;
  authToken: string | null;
  ownedDrives: CleanupDrive[];
  refreshSignal: number;
  onOpenOrganizerAuth: (reason: string) => void;
  onOpenCreateDrive: () => void;
  onOpenDriveQr: (drive: CleanupDrive) => void;
  onRecordImpactForDrive: (driveId: string) => void;
  onSelectDriveDetail: (drive: CleanupDrive) => void;
  onRefreshPortal?: () => Promise<void>;
}

export function OrganizerDashboardSection({
  organizer,
  authToken,
  ownedDrives,
  refreshSignal,
  onOpenOrganizerAuth,
  onOpenCreateDrive,
  onOpenDriveQr,
  onRecordImpactForDrive,
  onSelectDriveDetail,
  onRefreshPortal,
}: OrganizerDashboardSectionProps) {
  const [analytics, setAnalytics] = useState<OrganizerAnalytics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchOrganizerAnalyticsApi(authToken);
      setAnalytics(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load organizer analytics.');
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (organizer && authToken && organizer.role !== 'volunteer') {
      void loadAnalytics();
    } else {
      setAnalytics(null);
    }
  }, [organizer, authToken, refreshSignal, loadAnalytics]);

  if (!organizer || !authToken) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="bg-white border border-[#D5DCE4] p-8 sm:p-12 max-w-2xl mx-auto text-center space-y-5">
          <div className="w-12 h-12 mx-auto bg-[#F1F5F9] border border-[#CBD5E1] flex items-center justify-center">
            <Lock className="w-5 h-5 text-[#0F2B46]" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#475569]">
              Green Action Hub · Restricted Coordinator Workspace
            </p>
            <h1 className="font-serif text-3xl font-bold text-[#0F2B46]">
              Community Organizer Hub
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed">
              Apply or sign in as a Community Organizer to submit cleanup drive proposals, manage
              volunteer rosters, record QR attendance, submit Before &amp; After proof reports, and
              review analytics for your drives.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() =>
                onOpenOrganizerAuth(
                  'Sign in or apply as a Community Organizer to access the Organizer Hub.',
                )
              }
              className="px-6 py-2.5 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-[3px] cursor-pointer"
            >
              Organizer Sign In / Apply
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (organizer.role === 'volunteer') {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="bg-white border border-[#D5DCE4] p-8 sm:p-12 max-w-2xl mx-auto text-center space-y-4">
          <h1 className="font-serif text-3xl font-bold text-[#0F2B46]">
            Volunteer Account Signed In
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            You are signed in with a <strong>Volunteer</strong> account. Open{' '}
            <strong>My Drives &amp; Points</strong> from your account menu to track your
            participation, or sign in with an approved Community Organizer account to submit drives.
          </p>
          <button
            type="button"
            onClick={() =>
              onOpenOrganizerAuth('Sign in or apply as a Community Organizer to submit drive proposals.')
            }
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-[3px] cursor-pointer"
          >
            Switch to Organizer Account
          </button>
        </div>
      </div>
    );
  }

  const isPendingOrganizer =
    organizer.role === 'organizer' && organizer.approvalStatus === 'pending';
  const isRejectedOrganizer =
    organizer.role === 'organizer' && organizer.approvalStatus === 'rejected';
  const canProposeDrive = !isPendingOrganizer && !isRejectedOrganizer;

  const activeWeatherDrives = (analytics?.drivePerformance ?? []).filter(
    (d) => d.status === 'Upcoming' || d.status === 'In Progress',
  );

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#CBD5E1]">
        <div>
          <p className="text-xs font-medium text-[#475569] mb-1">
            {organizer.organization} · {organizer.name}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#0F2B46]">
            Organizer Analytics Dashboard
          </h1>
          <p className="mt-2 text-sm text-[#475569] max-w-2xl">
            Real-time operational metrics scoped exclusively to cleanup drives managed by your
            organizer account.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              void loadAnalytics();
              if (onRefreshPortal) void onRefreshPortal();
            }}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-[#0F2B46] bg-white border border-[#94A3B8] hover:bg-[#F1F5F9] rounded-[3px] cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            onClick={onOpenCreateDrive}
            disabled={!canProposeDrive}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] disabled:bg-[#94A3B8] disabled:cursor-not-allowed rounded-[3px] cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {organizer.role === 'admin' ? 'Publish Drive' : 'Submit Drive Proposal'}
          </button>
        </div>
      </div>

      {isPendingOrganizer && (
        <div role="status" className="p-4 bg-[#FFFBEB] border border-[#FCD34D] text-sm text-[#92400E]">
          <strong>Application Pending Administrator Review.</strong> Your Community Organizer
          application for <strong>{organizer.organization}</strong> is awaiting approval from the
          Main Administrator. Once approved, you can submit drive proposals, manage volunteers, and
          record attendance.
        </div>
      )}

      {isRejectedOrganizer && (
        <div role="alert" className="p-4 bg-[#FEF2F2] border border-[#FCA5A5] text-sm text-[#991B1B]">
          <strong>Organizer Application Rejected.</strong>{' '}
          {organizer.reviewNote
            ? `Admin note: ${organizer.reviewNote}`
            : 'Please contact the Main Administrator for more details.'}
        </div>
      )}

      {error && (
        <div role="alert" className="p-4 bg-[#FEF2F2] border border-[#FCA5A5] text-sm text-[#991B1B]">
          {error}
        </div>
      )}

      {loading && !analytics ? (
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-24 bg-[#E2E8F0] animate-pulse" />
          ))}
        </div>
      ) : !analytics || analytics.ownedDrivesCount === 0 ? (
        <div className="bg-white border border-[#D5DCE4] p-10 text-center space-y-4">
          <h2 className="font-serif text-xl font-bold text-[#0F2B46]">
            No Drives Assigned to Your Account Yet
          </h2>
          <p className="text-sm text-[#475569] max-w-lg mx-auto">
            {canProposeDrive
              ? 'Submit your first cleanup drive proposal for Main Administrator approval to unlock live attendance funnels, QR check-in passes, weather risk analysis, and Before & After proof tracking.'
              : 'Once your organizer application is approved by the Main Administrator, you can submit cleanup drive proposals here.'}
          </p>
          {canProposeDrive && (
            <button
              type="button"
              onClick={onOpenCreateDrive}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-[3px] cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {organizer.role === 'admin' ? 'Publish Drive' : 'Submit Drive Proposal'}
            </button>
          )}
        </div>
      ) : (
        <>
          {/* 6-KPI Summary Strip */}
          <section
            aria-label="Organizer key performance indicators"
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 bg-white border border-[#D5DCE4] divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0]"
          >
            <div className="p-4">
              <p className="text-xs text-[#475569]">Owned Drives</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0F2B46] tabular-nums">
                {analytics.ownedDrivesCount}
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                {analytics.upcomingCount} up · {analytics.completedCount} done
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-[#475569]">Seat Fill Rate</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0F2B46] tabular-nums">
                {analytics.seatFillRate}%
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                {analytics.totalActiveRegistrations}/{analytics.totalCapacity} seats
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-[#475569]">Attendance Rate</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#166534] tabular-nums">
                {analytics.attendanceRate}%
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                {analytics.totalVolunteerHours.toFixed(1)} hrs logged
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-[#475569]">QR Adoption</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0F2B46] tabular-nums">
                {analytics.qrAdoptionRate}%
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                {analytics.qrCheckInCount} QR {analytics.qrCheckInCount === 1 ? 'scan' : 'scans'}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-[#475569]">Waste Diverted</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#166534] tabular-nums">
                {formatWeightKg(analytics.totalWasteKg)}
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                {analytics.recyclableRate}% recycled
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-[#475569]">Points Issued</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0F2B46] tabular-nums">
                {analytics.totalPointsIssued.toLocaleString('en-US')}
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                {analytics.proofCompletedCount}{' '}
                {analytics.proofCompletedCount === 1 ? 'proof' : 'proofs'} done
              </p>
            </div>
          </section>

          {/* Charts Row */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Waste Composition Bar Chart */}
            <div className="bg-white border border-[#D5DCE4] p-5">
              <h2 className="font-serif text-lg font-bold text-[#0F2B46]">
                Waste Stream Composition (kg)
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                Aggregate categorized weight from published impact reports.
              </p>
              <div className="mt-4 h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.wasteComposition}
                    margin={{ top: 10, right: 12, left: 0, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#334155' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#334155' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #94A3B8',
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="kg" name="Weight (kg)" radius={[2, 2, 0, 0]}>
                      {analytics.wasteComposition.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Attendance Funnel */}
            <div className="bg-white border border-[#D5DCE4] p-5">
              <h2 className="font-serif text-lg font-bold text-[#0F2B46]">
                Volunteer Attendance Funnel
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                Conversion from active registration through check-in and completion.
              </p>
              <div className="mt-4 h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.attendanceFunnel}
                    margin={{ top: 10, right: 12, left: 0, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#334155' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#334155' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #94A3B8',
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="count" name="Volunteers" fill="#0F2B46" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Drive Performance Grouped Bar Chart */}
            <div className="bg-white border border-[#D5DCE4] p-5 lg:col-span-2">
              <h2 className="font-serif text-lg font-bold text-[#0F2B46]">
                Drive Capacity vs. Participation
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                Compare planned capacity, active registrations, and completed attendance per drive.
              </p>
              <div className="mt-4 h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.drivePerformance}
                    margin={{ top: 10, right: 12, left: 0, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="refCode" tick={{ fontSize: 11, fill: '#334155' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#334155' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #94A3B8',
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="capacity" name="Capacity" fill="#64748B" radius={[2, 2, 0, 0]} />
                    <Bar
                      dataKey="registered"
                      name="Registered"
                      fill="#0F2B46"
                      radius={[2, 2, 0, 0]}
                    />
                    <Bar
                      dataKey="completed"
                      name="Completed"
                      fill="#166534"
                      radius={[2, 2, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Operational Table: Live QR & Before/After Proof Tracker */}
          <section className="bg-white border border-[#D5DCE4]">
            <div className="p-5 border-b border-[#CBD5E1] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-lg font-bold text-[#0F2B46]">
                  Live QR Operations &amp; Proof Verification Tracker
                </h2>
                <p className="text-xs text-[#475569] mt-0.5">
                  Manage attendance QR passes and verify Before &amp; After photographic proof.
                </p>
              </div>
              <span className="font-mono text-xs text-[#475569] tabular-nums">
                {analytics.proofCompletedCount} verified · {analytics.proofPendingCount} pending
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#334155] font-semibold">
                    <th className="py-3 px-4">Drive</th>
                    <th className="py-3 px-3">Date &amp; Status</th>
                    <th className="py-3 px-3 text-right">Attendance</th>
                    <th className="py-3 px-3">QR Station</th>
                    <th className="py-3 px-3">Before / After Proof</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {analytics.drivePerformance.map((row) => {
                    const driveObj = ownedDrives.find((d) => d._id === row.driveId);
                    const hasFullProof = row.hasBeforeProof && row.hasAfterProof;
                    return (
                      <tr key={row.driveId} className="hover:bg-[#F8FAFC] align-middle">
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => driveObj && onSelectDriveDetail(driveObj)}
                            className="font-semibold text-[#0F2B46] hover:text-[#166534] hover:underline text-left cursor-pointer"
                          >
                            {row.title}
                          </button>
                          <p className="font-mono text-[11px] text-[#475569] mt-0.5">
                            {row.refCode} · {row.locality}
                          </p>
                        </td>
                        <td className="py-3 px-3">
                          <p className="text-[#1E293B]">{formatCivicDate(row.date)}</p>
                          <p className="text-[11px] font-medium text-[#475569]">
                            {row.status} ·{' '}
                            <span
                              className={
                                row.approvalStatus === 'approved'
                                  ? 'text-[#166534]'
                                  : row.approvalStatus === 'rejected'
                                    ? 'text-[#991B1B]'
                                    : 'text-[#92400E]'
                              }
                            >
                              {row.approvalStatus === 'pending'
                                ? 'Pending Admin'
                                : row.approvalStatus === 'rejected'
                                  ? 'Rejected'
                                  : 'Approved'}
                            </span>
                          </p>
                          {row.verificationStatus === 'flagged' && (
                            <p className="text-[11px] font-semibold text-[#991B1B]">
                              Flagged Suspicious
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0F2B46]">
                          {row.completed}/{row.registered}{' '}
                          <span className="text-[#64748B]">(cap {row.capacity})</span>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`font-semibold ${
                              row.qrCheckInEnabled ? 'text-[#166534]' : 'text-[#991B1B]'
                            }`}
                          >
                            {row.qrCheckInEnabled ? 'Active' : 'Paused'}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <p
                            className={`font-semibold ${
                              hasFullProof ? 'text-[#166534]' : 'text-[#92400E]'
                            }`}
                          >
                            {hasFullProof ? 'Proof Verified' : 'Incomplete'}
                          </p>
                          <p className="text-[11px] text-[#475569]">
                            Before: {row.hasBeforeProof ? 'Uploaded' : 'Missing'} · After:{' '}
                            {row.hasAfterProof ? 'Uploaded' : 'Missing'}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                          {driveObj && (
                            <button
                              type="button"
                              onClick={() => onOpenDriveQr(driveObj)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#0F2B46] border border-[#94A3B8] hover:bg-[#F1F5F9] rounded-[3px] cursor-pointer"
                            >
                              <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                              QR Poster
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onRecordImpactForDrive(row.driveId)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-[3px] cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                            {hasFullProof ? 'Update Proof' : 'Upload Proof'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Bottom Grid: Weather Risk Matrix + Top Volunteers */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white border border-[#D5DCE4] p-5 space-y-3">
              <div>
                <h2 className="font-serif text-lg font-bold text-[#0F2B46]">
                  Weather Risk Matrix
                </h2>
                <p className="text-xs text-[#475569] mt-0.5">
                  Cleanup suitability advisories for upcoming and active drives.
                </p>
              </div>
              {activeWeatherDrives.length === 0 ? (
                <p className="text-xs text-[#64748B] py-4">
                  No upcoming or in-progress drives require weather monitoring.
                </p>
              ) : (
                <div className="space-y-3">
                  {activeWeatherDrives.map((d) => (
                    <WeatherAdvisoryCard
                      key={d.driveId}
                      locality={d.locality}
                      date={d.date}
                      compact
                      label={`${d.refCode} · ${d.locality} (${formatCivicDate(d.date)})`}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-7 bg-white border border-[#D5DCE4]">
              <div className="p-5 border-b border-[#CBD5E1]">
                <h2 className="font-serif text-lg font-bold text-[#0F2B46]">
                  Top Volunteers on Your Drives
                </h2>
                <p className="text-xs text-[#475569] mt-0.5">
                  Ranked by verified attendance hours, QR check-in bonuses, and leadership roles.
                </p>
              </div>
              {analytics.topVolunteers.length === 0 ? (
                <p className="p-6 text-xs text-[#64748B]">
                  No volunteers have earned points on your drives yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#334155] font-semibold">
                        <th className="py-2.5 px-4">Volunteer</th>
                        <th className="py-2.5 px-3">Tier</th>
                        <th className="py-2.5 px-3 text-right">Hrs</th>
                        <th className="py-2.5 px-3 text-right">QR</th>
                        <th className="py-2.5 px-4 text-right">Points</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {analytics.topVolunteers.map((v) => (
                        <tr key={v.email} className="hover:bg-[#F8FAFC]">
                          <td className="py-2.5 px-4">
                            <p className="font-semibold text-[#0F2B46]">{v.fullName}</p>
                            <p className="text-[11px] text-[#475569]">{v.affiliation}</p>
                          </td>
                          <td className="py-2.5 px-3">
                            <p className="font-medium text-[#166534]">{v.tier}</p>
                            {v.badges.length > 0 && (
                              <p className="text-[11px] text-[#64748B]">
                                {v.badges.slice(0, 2).join(' · ')}
                              </p>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {v.totalHours.toFixed(1)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {v.qrCheckIns}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono font-semibold text-[#0F2B46] tabular-nums">
                            {v.totalPoints}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
