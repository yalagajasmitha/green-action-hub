import { ArrowRight, MapPin } from 'lucide-react';
import type {
  ActiveView,
  CleanupDrive,
  ImpactReport,
  PortalMetrics,
} from '../types/civic';
import { formatCivicDate, formatWeightKg } from '../utils/civicLogic';
import { computePollutionHotspots } from '../utils/hotspotLogic';
import { CivicQuoteStrip } from './CivicQuoteStrip';
import { SafeImage } from './SafeImage';

const HERO_PHOTO = '/src/assets/images/hero_civic_cleanup_1798690793447.jpg';

interface OverviewSectionProps {
  drives: CleanupDrive[];
  impactReports: ImpactReport[];
  metrics: PortalMetrics;
  onNavigate: (view: ActiveView) => void;
  onOpenCreateDrive: () => void;
  onRegisterForDrive: (driveId: string) => void;
  onSelectDriveDetail: (drive: CleanupDrive) => void;
  onShareDrive: (drive: CleanupDrive) => void;
  onSelectImpactDetail: (report: ImpactReport) => void;
}

export function OverviewSection({
  drives,
  impactReports,
  metrics,
  onNavigate,
  onOpenCreateDrive,
  onRegisterForDrive,
  onSelectDriveDetail,
  onSelectImpactDetail,
}: OverviewSectionProps) {
  const upcomingDrives = drives
    .filter((d) => d.status === 'Upcoming' || d.status === 'In Progress')
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);

  const recentReports = [...impactReports]
    .sort((a, b) => b.completedDate.localeCompare(a.completedDate))
    .slice(0, 2);

  const topHotspot = computePollutionHotspots(drives, impactReports)[0] ?? null;

  const maxCategoryWaste = Math.max(
    1,
    ...metrics.byCategory.map((c) => c.totalWasteKg),
  );

  return (
    <div>
      {/* Authoritative Institutional Hero Split */}
      <section className="bg-[#0F2B46] text-white">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch gap-8 lg:gap-10 py-10 lg:py-14">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium text-[#CBD5E1] tracking-wide mb-3">
                Visakhapatnam, Andhra Pradesh · Public Environmental Stewardship Directory
              </p>
              <h1 className="font-serif text-[clamp(2rem,3.6vw,3.1rem)] font-bold leading-[1.15] tracking-tight text-white">
                Coordinating cleanup drives across Visakhapatnam beaches, parks, and campuses
              </h1>
              <p className="mt-4 text-base text-[#E2E8F0] leading-relaxed max-w-xl">
                Schedule neighborhood, NGO, and college green-club restoration events across GVMC
                zones, verify QR volunteer attendance, and publish weighed waste recovery records.
              </p>
              <div className="mt-7 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('drives')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-[3px] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Browse Upcoming Drives
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('hotspots')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white border border-[#64748B] hover:bg-[#1B3F63] rounded-[3px] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                  Hotspot Map
                </button>
              </div>
              <p className="mt-6 text-xs text-[#CBD5E1]">
                Need to lead a cleanup?{' '}
                <button
                  type="button"
                  onClick={onOpenCreateDrive}
                  className="underline text-white hover:text-[#CBD5E1] cursor-pointer"
                >
                  Submit a drive proposal
                </button>
                .
              </p>
            </div>

            <div className="lg:col-span-6 flex flex-col">
              <div className="relative flex-1 min-h-[260px] lg:min-h-[340px] border border-[#2B4E70] overflow-hidden bg-[#1B3F63]">
                <SafeImage
                  src={HERO_PHOTO}
                  alt="Civic volunteers wearing green high-visibility vests collecting shoreline litter into reusable canvas sacks"
                  fallbackTitle="Coastal Park Cleanup Initiative"
                  fallbackSubtitle="Civic Environmental Stewardship Program"
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <p className="mt-2 text-xs text-[#CBD5E1] font-serif italic">
                Field photograph — Morning volunteer coordination along a public coastal walkway.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column Key Public Metrics Strip */}
      <section aria-label="Portal summary metrics" className="bg-white border-b border-[#D5DCE4]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0]">
            <div className="py-6 pr-4 lg:pr-6">
              <p className="text-xs font-medium text-[#475569]">Active Drives</p>
              <p
                data-testid="kpi-active-drives"
                className="mt-1 font-mono text-3xl font-semibold text-[#0F2B46] tabular-nums"
              >
                {metrics.upcomingDrives + metrics.inProgressDrives}
              </p>
              <p className="mt-1 text-xs text-[#475569]">
                {metrics.completedDrives} completed this cycle
              </p>
            </div>

            <div className="py-6 pl-4 lg:px-6">
              <p className="text-xs font-medium text-[#475569]">Active Volunteers</p>
              <p
                data-testid="kpi-volunteers"
                className="mt-1 font-mono text-3xl font-semibold text-[#0F2B46] tabular-nums"
              >
                {metrics.activeRegistered}
              </p>
              <p className="mt-1 text-xs text-[#475569]">
                {metrics.totalVolunteerHours} verified hours logged
              </p>
            </div>

            <div className="py-6 pr-4 lg:px-6">
              <p className="text-xs font-medium text-[#475569]">Attendance Completion</p>
              <p
                data-testid="kpi-attendance-rate"
                className="mt-1 font-mono text-3xl font-semibold text-[#166534] tabular-nums"
              >
                {metrics.attendanceRate}%
              </p>
              <p className="mt-1 text-xs text-[#475569]">
                {metrics.completedAttendance} completed check-outs
              </p>
            </div>

            <div className="py-6 pl-4 lg:pl-6">
              <p className="text-xs font-medium text-[#475569]">Waste Diverted</p>
              <p
                data-testid="kpi-waste-total"
                className="mt-1 font-mono text-3xl font-semibold text-[#0F2B46] tabular-nums"
              >
                {formatWeightKg(metrics.totalWasteKg)}
              </p>
              <p className="mt-1 text-xs text-[#475569]">
                {metrics.recyclableRate}% recycled across {metrics.totalBagsCollected} bags
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-12">
        <CivicQuoteStrip variant="overview" />

        {/* Clean Predictive Hotspot Recommendation Strip */}
        {topHotspot && (
          <section className="bg-white border border-[#D5DCE4] p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1 max-w-2xl">
              <p className="text-xs font-semibold text-[#9A3412]">
                Priority Hotspot Alert · Priority Score {topHotspot.priorityScore}/100 · {topHotspot.rePollutionProbability}% Recurrence Risk
              </p>
              <h2 className="font-serif text-xl font-bold text-[#0F2B46]">
                Recommended next cleanup: {topHotspot.locality}
              </h2>
              <p className="text-sm text-[#475569] leading-relaxed">
                {topHotspot.summaryReason}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('hotspots')}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0F2B46] border border-[#94A3B8] hover:bg-[#F1F5F9] rounded-[3px] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Hotspot Predictor
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </section>
        )}

        {/* Scheduled Upcoming Drives Ledger */}
        <section>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#CBD5E1]">
            <div>
              <h2 className="font-serif text-2xl font-bold text-[#0F2B46]">
                Next Scheduled Cleanup Drives
              </h2>
              <p className="mt-1 text-sm text-[#475569]">
                Open volunteer rosters across municipal beaches, parks, and university grounds.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('drives')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#166534] hover:text-[#14532D] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              View all {metrics.totalDrives} drives
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="divide-y divide-[#D5DCE4] bg-white border-b border-x border-[#D5DCE4]">
            {upcomingDrives.map((drive) => {
              const activeCount = metrics.driveVolunteerCounts[drive._id]?.active ?? 0;
              const openSeats = Math.max(0, drive.capacity - activeCount);
              return (
                <article
                  key={drive._id}
                  className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 hover:bg-[#F8FAFC] transition-colors"
                >
                  <div className="min-w-0 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                      <span className="font-mono text-[#0F2B46] font-medium">
                        {drive.refCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{drive.activityType}</span>
                      <span aria-hidden="true">·</span>
                      <span>{drive.locality}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          drive.status === 'In Progress'
                            ? 'text-[#92400E] font-semibold'
                            : 'text-[#166534] font-semibold'
                        }
                      >
                        {drive.status}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-serif text-lg font-semibold text-[#0F2B46]">
                      <button
                        type="button"
                        onClick={() => onSelectDriveDetail(drive)}
                        className="text-left hover:underline cursor-pointer"
                      >
                        {drive.title}
                      </button>
                    </h3>
                    <p className="mt-1 text-sm text-[#475569]">
                      {formatCivicDate(drive.date)} · {drive.startTime}–{drive.endTime} ·{' '}
                      {drive.meetingPoint}
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-4 shrink-0">
                    <div className="text-left sm:text-right">
                      <p className="font-mono text-sm font-semibold text-[#0F2B46] tabular-nums">
                        {activeCount} / {drive.capacity} signed up
                      </p>
                      <p className="text-xs text-[#475569]">
                        {openSeats > 0 ? `${openSeats} seats open` : 'Roster full'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectDriveDetail(drive)}
                        className="px-3.5 py-2 text-sm font-medium text-[#0F2B46] border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] rounded-[3px] whitespace-nowrap cursor-pointer"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        disabled={openSeats === 0}
                        onClick={() => onRegisterForDrive(drive._id)}
                        className="px-4 py-2 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] disabled:bg-[#94A3B8] disabled:cursor-not-allowed rounded-[3px] whitespace-nowrap cursor-pointer"
                      >
                        Sign Up
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
            {upcomingDrives.length === 0 && (
              <div className="p-8 text-center text-sm text-[#475569]">
                No upcoming drives are currently scheduled. Use &ldquo;Create Cleanup Drive&rdquo; to
                publish a new event.
              </div>
            )}
          </div>
        </section>

        {/* Program Performance Comparison Table (Beach vs Park vs Campus) */}
        <section>
          <div className="pb-4 border-b border-[#CBD5E1]">
            <h2 className="font-serif text-2xl font-bold text-[#0F2B46]">
              Activity Sector Comparison
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              Cumulative comparison of cleanup volume, volunteer attendance completion, and
              recycling diversion by public site type.
            </p>
          </div>

          <div className="bg-white border-x border-b border-[#D5DCE4] overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-xs font-semibold text-[#334155]">
                  <th scope="col" className="py-3 px-5">Activity Sector</th>
                  <th scope="col" className="py-3 px-4 text-right">Drives</th>
                  <th scope="col" className="py-3 px-4 text-right">Completed</th>
                  <th scope="col" className="py-3 px-4 text-right">Active Volunteers</th>
                  <th scope="col" className="py-3 px-4 text-right">Attendance</th>
                  <th scope="col" className="py-3 px-4 text-right">Recyclables</th>
                  <th scope="col" className="py-3 px-5 text-right min-w-[200px]">Waste Collected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {metrics.byCategory.map((row) => {
                  const pct = Math.round((row.totalWasteKg / maxCategoryWaste) * 100);
                  return (
                    <tr key={row.activityType} className="hover:bg-[#F8FAFC]">
                      <th scope="row" className="py-4 px-5 font-semibold text-[#0F2B46]">
                        {row.activityType} Drives
                      </th>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-[#1E293B]">
                        {row.totalDrives}
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-[#1E293B]">
                        {row.completedDrives}
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-[#1E293B]">
                        {row.registeredVolunteers}
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-[#166534] font-medium">
                        {row.attendanceRate}%
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-[#1E293B]">
                        {row.recyclableRate}%
                      </td>
                      <td className="py-4 px-5 text-right">
                        <div className="flex flex-col items-end gap-1.5">
                          <span className="font-mono font-semibold tabular-nums text-[#0F2B46]">
                            {formatWeightKg(row.totalWasteKg)}
                          </span>
                          <div className="w-full max-w-[160px] h-2 bg-[#E2E8F0] overflow-hidden">
                            <div
                              className="h-full bg-[#166534]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Recent Verified Field Impact Preview */}
        <section>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#CBD5E1]">
            <div>
              <h2 className="font-serif text-2xl font-bold text-[#0F2B46]">
                Recent Verified Impact Reports
              </h2>
              <p className="mt-1 text-sm text-[#475569]">
                Documented cleanup outcomes with waste sorting totals and field photographs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('impact')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#166534] hover:text-[#14532D] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Impact Gallery
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            {recentReports.map((report) => (
              <article
                key={report._id}
                className="bg-white border border-[#D5DCE4] flex flex-col"
              >
                <div className="aspect-[16/9] bg-[#E8EEF3] overflow-hidden border-b border-[#E2E8F0]">
                  <SafeImage
                    src={report.imageUrl}
                    alt={`${report.driveTitle} completed site condition`}
                    fallbackTitle={report.driveTitle}
                    fallbackSubtitle={`${report.activityType} · ${report.locality}`}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-6 flex flex-col flex-1">
                  <p className="text-xs text-[#475569]">
                    <span className="font-mono text-[#0F2B46] font-medium">
                      {report.reportCode}
                    </span>{' '}
                    · {report.activityType} · {report.locality} ·{' '}
                    {formatCivicDate(report.completedDate)}
                  </p>
                  <h3 className="mt-2 font-serif text-xl font-bold text-[#0F2B46]">
                    {report.driveTitle}
                  </h3>
                  <p className="mt-2 text-sm text-[#475569] leading-relaxed flex-1">
                    {report.outcomeSummary}
                  </p>
                  <div className="mt-5 pt-4 border-t border-[#E2E8F0] flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4 text-xs text-[#475569]">
                      <span>
                        <strong className="font-mono text-sm text-[#0F2B46] tabular-nums">
                          {formatWeightKg(report.totalWasteKg)}
                        </strong>{' '}
                        collected
                      </span>
                      <span>
                        <strong className="font-mono text-sm text-[#0F2B46] tabular-nums">
                          {report.volunteersParticipated}
                        </strong>{' '}
                        volunteers
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectImpactDetail(report)}
                      className="text-sm font-semibold text-[#166534] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Read Report
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
