import { useEffect, useMemo, useState } from 'react';
import { Lock, Plus, Search, Share2, Trash2, X } from 'lucide-react';
import type {
  ActivityType,
  CleanupDrive,
  DriveFilters,
  DriveStatus,
  OrganizerProfile,
  PortalMetrics,
} from '../types/civic';
import {
  ACTIVITY_TYPES,
  DRIVE_STATUSES,
  extractLocalities,
  filterAndSortDrives,
  formatCivicDate,
  formatWeightKg,
} from '../utils/civicLogic';

interface DrivesSectionProps {
  drives: CleanupDrive[];
  metrics: PortalMetrics;
  organizer: OrganizerProfile | null;
  onOpenCreateDrive: () => void;
  onRegisterForDrive: (driveId: string) => void;
  onSelectDriveDetail: (drive: CleanupDrive) => void;
  onRecordImpactForDrive: (driveId: string) => void;
  onShareDrive: (drive: CleanupDrive) => void;
  onRequireOrganizerAuth: (reason: string) => void;
  onUpdateDriveStatus: (driveId: string, status: DriveStatus) => Promise<void>;
  onDeleteDrive: (driveId: string) => Promise<void>;
  initialLocalityFilter?: string | null;
  onClearInitialLocalityFilter?: () => void;
}

const DEFAULT_FILTERS: DriveFilters = {
  search: '',
  locality: 'All',
  activityType: 'All',
  status: 'All',
  sortBy: 'active-first',
};

function getStatusTextClass(status: DriveStatus): string {
  switch (status) {
    case 'Upcoming':
      return 'text-[#166534] font-semibold';
    case 'In Progress':
      return 'text-[#92400E] font-semibold';
    case 'Completed':
      return 'text-[#0F2B46] font-semibold';
    case 'Cancelled':
      return 'text-[#991B1B] font-semibold';
  }
}

export function DrivesSection({
  drives,
  metrics,
  organizer,
  onOpenCreateDrive,
  onRegisterForDrive,
  onSelectDriveDetail,
  onRecordImpactForDrive,
  onShareDrive,
  onRequireOrganizerAuth,
  onUpdateDriveStatus,
  onDeleteDrive,
  initialLocalityFilter,
  onClearInitialLocalityFilter,
}: DrivesSectionProps) {
  const [filters, setFilters] = useState<DriveFilters>(DEFAULT_FILTERS);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!initialLocalityFilter) return;
    setFilters((prev) => ({ ...prev, locality: initialLocalityFilter, status: 'All', activityType: 'All', search: '' }));
    onClearInitialLocalityFilter?.();
  }, [initialLocalityFilter, onClearInitialLocalityFilter]);

  const localities = useMemo(() => extractLocalities(drives), [drives]);

  const filteredDrives = useMemo(
    () => filterAndSortDrives(drives, filters, metrics.driveVolunteerCounts),
    [drives, filters, metrics.driveVolunteerCounts],
  );

  const comparedDrives = useMemo(
    () =>
      compareIds
        .map((id) => drives.find((d) => d._id === id))
        .filter((d): d is CleanupDrive => Boolean(d)),
    [compareIds, drives],
  );

  const hasActiveFilter =
    filters.search.trim() !== '' ||
    filters.locality !== 'All' ||
    filters.activityType !== 'All' ||
    filters.status !== 'All';

  const toggleCompare = (driveId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(driveId)) {
        return prev.filter((id) => id !== driveId);
      }
      if (prev.length >= 3) {
        setFeedback('You can compare up to 3 cleanup drives side by side.');
        return prev;
      }
      setFeedback(null);
      return [...prev, driveId];
    });
  };

  const handleStatusChange = async (driveId: string, status: DriveStatus) => {
    setBusyId(driveId);
    setFeedback(null);
    try {
      await onUpdateDriveStatus(driveId, status);
      setFeedback(`Drive status updated to ${status}.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to update drive status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async (driveId: string, title: string) => {
    setBusyId(driveId);
    setFeedback(null);
    try {
      await onDeleteDrive(driveId);
      setCompareIds((prev) => prev.filter((id) => id !== driveId));
      setConfirmDeleteId(null);
      setFeedback(`Removed "${title}" from the directory.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to remove drive.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#CBD5E1]">
        <div>
          <p className="text-xs font-medium text-[#475569] mb-1">
            Green Action Hub · Cleanup Directory
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#0F2B46]">
            Upcoming &amp; Scheduled Cleanup Drives
          </h1>
          <p className="mt-2 text-sm text-[#475569] max-w-2xl">
            Search, filter by locality or activity type, compare up to three drives side by side,
            and manage volunteer rosters or completion statuses.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCreateDrive}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-[3px] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {organizer?.role === 'admin' ? 'Publish Cleanup Drive' : 'Submit Drive Proposal'}
        </button>
      </div>

      {/* Ownership & Organizer Login Notice */}
      {!organizer && (
        <div className="bg-[#F8FAFC] border border-[#CBD5E1] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#334155]">
          <p className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-[#0F2B46] shrink-0" aria-hidden="true" />
            Volunteers can browse, compare, share, and register freely. Sign in as an organizer to
            publish drives and edit status, impact reports, or deletion on drives you own.
          </p>
          <button
            type="button"
            onClick={() =>
              onRequireOrganizerAuth(
                'Sign in or create an organizer account to create and manage your own cleanup drives.',
              )
            }
            className="font-semibold text-[#166534] hover:underline whitespace-nowrap self-start sm:self-auto cursor-pointer"
          >
            Organizer Login
          </button>
        </div>
      )}

      {/* Feedback Notice */}
      {feedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-4 bg-[#EEF5F0] border border-[#BBF7D0] px-4 py-3 text-sm text-[#14532D]"
        >
          <span>{feedback}</span>
          <button
            type="button"
            aria-label="Dismiss notice"
            onClick={() => setFeedback(null)}
            className="p-1 text-[#14532D] hover:bg-[#DCFCE7] rounded-[3px] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Filter Control Panel */}
      <section aria-label="Search and filter cleanup drives" className="bg-white border border-[#D5DCE4] p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end gap-4">
          <div className="flex-1 min-w-0">
            <label htmlFor="drive-search" className="block text-xs font-semibold text-[#334155] mb-1.5">
              Search drives
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="drive-search"
                type="search"
                value={filters.search}
                onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
                placeholder="Search title, ward, club, meeting point, or reference code..."
                className="w-full h-10 pl-9 pr-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px] placeholder:text-[#64748B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 lg:w-[520px] shrink-0">
            <div>
              <label htmlFor="filter-locality" className="block text-xs font-semibold text-[#334155] mb-1.5">
                Locality / Ward
              </label>
              <select
                id="filter-locality"
                value={filters.locality}
                onChange={(e) => setFilters((prev) => ({ ...prev, locality: e.target.value }))}
                className="w-full h-10 px-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
              >
                <option value="All">All Localities</option>
                {localities.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-status" className="block text-xs font-semibold text-[#334155] mb-1.5">
                Status
              </label>
              <select
                id="filter-status"
                value={filters.status}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    status: e.target.value as 'All' | DriveStatus,
                  }))
                }
                className="w-full h-10 px-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
              >
                <option value="All">All Statuses</option>
                {DRIVE_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-sort" className="block text-xs font-semibold text-[#334155] mb-1.5">
                Sort by
              </label>
              <select
                id="filter-sort"
                value={filters.sortBy}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    sortBy: e.target.value as DriveFilters['sortBy'],
                  }))
                }
                className="w-full h-10 px-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
              >
                <option value="active-first">Active &amp; Upcoming First</option>
                <option value="date-asc">Soonest Date</option>
                <option value="date-desc">Latest Date</option>
                <option value="capacity-open">Most Open Seats</option>
                <option value="waste-target">Highest Waste Target</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-[#E2E8F0]">
          {/* Interactive Activity Type segmented filter */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-[#334155] mr-1">Activity Type:</span>
            <div role="group" aria-label="Filter by activity type" className="inline-flex bg-[#F1F5F9] p-0.5 border border-[#CBD5E1] rounded-[3px]">
              {(['All', ...ACTIVITY_TYPES] as Array<'All' | ActivityType>).map((type) => {
                const active = filters.activityType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilters((prev) => ({ ...prev, activityType: type }))}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-[2px] whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0F2B46] text-white'
                        : 'text-[#334155] hover:bg-white'
                    }`}
                  >
                    {type}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-[#475569]">
            <span className="font-mono tabular-nums">
              Showing {filteredDrives.length} of {drives.length} drives
            </span>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => setFilters(DEFAULT_FILTERS)}
                className="font-semibold text-[#166534] hover:underline whitespace-nowrap cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Side-by-Side Comparison Matrix */}
      {comparedDrives.length > 0 && (
        <section aria-label="Drive comparison matrix" className="bg-white border border-[#0F2B46]">
          <div className="px-5 py-3.5 bg-[#0F2B46] text-white flex items-center justify-between gap-4">
            <h2 className="text-sm font-semibold">
              Side-by-Side Drive Comparison ({comparedDrives.length} selected)
            </h2>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-medium text-[#E2E8F0] hover:text-white underline whitespace-nowrap cursor-pointer"
            >
              Clear comparison
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#CBD5E1]">
                  <th scope="col" className="py-3 px-4 text-xs font-semibold text-[#475569] w-44">
                    Criterion
                  </th>
                  {comparedDrives.map((drive) => (
                    <th key={drive._id} scope="col" className="py-3 px-4 font-serif font-bold text-[#0F2B46] min-w-[200px]">
                      <div className="flex items-start justify-between gap-2">
                        <span>{drive.title}</span>
                        <button
                          type="button"
                          onClick={() => toggleCompare(drive._id)}
                          aria-label={`Remove ${drive.title} from comparison`}
                          className="text-[#64748B] hover:text-[#0F2B46] p-0.5 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <span className="block font-mono text-xs font-normal text-[#475569] mt-0.5">
                        {drive.refCode}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                <tr>
                  <th scope="row" className="py-2.5 px-4 text-xs font-semibold text-[#475569]">Activity &amp; Locality</th>
                  {comparedDrives.map((d) => (
                    <td key={d._id} className="py-2.5 px-4 text-[#1E293B]">{d.activityType} · {d.locality}</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="py-2.5 px-4 text-xs font-semibold text-[#475569]">Schedule</th>
                  {comparedDrives.map((d) => (
                    <td key={d._id} className="py-2.5 px-4 text-[#1E293B]">{formatCivicDate(d.date)} · {d.startTime}–{d.endTime}</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="py-2.5 px-4 text-xs font-semibold text-[#475569]">Status</th>
                  {comparedDrives.map((d) => (
                    <td key={d._id} className={`py-2.5 px-4 ${getStatusTextClass(d.status)}`}>{d.status}</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="py-2.5 px-4 text-xs font-semibold text-[#475569]">Volunteer Capacity</th>
                  {comparedDrives.map((d) => {
                    const active = metrics.driveVolunteerCounts[d._id]?.active ?? 0;
                    const open = Math.max(0, d.capacity - active);
                    return (
                      <td key={d._id} className="py-2.5 px-4 font-mono tabular-nums text-[#1E293B]">
                        {active} / {d.capacity} ({open} open)
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <th scope="row" className="py-2.5 px-4 text-xs font-semibold text-[#475569]">Waste Target / Collected</th>
                  {comparedDrives.map((d) => (
                    <td key={d._id} className="py-2.5 px-4 font-mono tabular-nums text-[#1E293B]">
                      {formatWeightKg(d.wasteTargetKg)} / {formatWeightKg(d.wasteCollectedKg)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="py-2.5 px-4 text-xs font-semibold text-[#475569]">Organizer</th>
                  {comparedDrives.map((d) => (
                    <td key={d._id} className="py-2.5 px-4 text-[#1E293B]">{d.organizer}</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="py-2.5 px-4 text-xs font-semibold text-[#475569]">Supplies Provided</th>
                  {comparedDrives.map((d) => (
                    <td key={d._id} className="py-2.5 px-4 text-xs text-[#475569]">{d.equipmentProvided}</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="py-2.5 px-4 text-xs font-semibold text-[#475569]">Food &amp; Refreshments</th>
                  {comparedDrives.map((d) => (
                    <td key={d._id} className="py-2.5 px-4 text-xs text-[#334155]">
                      <strong className="font-semibold text-[#0F2B46]">{d.foodProvided}</strong>
                      {d.foodDetails ? <span className="block text-[#475569] mt-0.5">{d.foodDetails}</span> : null}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="py-2.5 px-4 text-xs font-semibold text-[#475569]">Medical Emergency</th>
                  {comparedDrives.map((d) => (
                    <td key={d._id} className="py-2.5 px-4 text-xs text-[#334155]">
                      <strong className="font-semibold text-[#0F2B46]">{d.medicalEmergencyContact}</strong>
                      <span className="block font-mono text-[#991B1B] mt-0.5">{d.medicalEmergencyPhone}</span>
                      <span className="block text-[#475569] mt-0.5">
                        {d.firstAidAvailable ? 'First aid on-site' : 'Personal kit advised'} · {d.nearestMedicalFacility}
                      </span>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Drive Records List */}
      <section aria-label="Cleanup drive records" className="space-y-4">
        {filteredDrives.map((drive) => {
          const counts = metrics.driveVolunteerCounts[drive._id] ?? {
            registered: 0,
            active: 0,
            completed: 0,
          };
          const openSeats = Math.max(0, drive.capacity - counts.active);
          const pctFilled = Math.min(100, Math.round((counts.active / Math.max(1, drive.capacity)) * 100));
          const isCompared = compareIds.includes(drive._id);
          const registrationOpen =
            (drive.approvalStatus ?? 'approved') === 'approved' &&
            drive.verificationStatus !== 'flagged' &&
            (drive.status === 'Upcoming' || drive.status === 'In Progress') &&
            openSeats > 0;
          const isOwner = Boolean(
            organizer &&
              (organizer.role === 'admin' ||
                (drive.organizerId && drive.organizerId === organizer._id)),
          );
          const isSeededArchive = !drive.organizerId;

          return (
            <article
              key={drive._id}
              data-testid={`drive-card-${drive.refCode}`}
              className={`bg-white border transition-colors ${
                isCompared ? 'border-[#0F2B46]' : 'border-[#D5DCE4]'
              }`}
            >
              <div className="p-5 sm:p-6">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                  {/* Left: Primary Editorial Record */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                      <span className="font-mono font-medium text-[#0F2B46]">{drive.refCode}</span>
                      <span aria-hidden="true">·</span>
                      <span>{drive.activityType}</span>
                      <span aria-hidden="true">·</span>
                      <span>{drive.locality}</span>
                      <span aria-hidden="true">·</span>
                      <span className={getStatusTextClass(drive.status)}>{drive.status}</span>
                      {(drive.approvalStatus ?? 'approved') !== 'approved' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              drive.approvalStatus === 'rejected'
                                ? 'text-[#991B1B]'
                                : 'text-[#92400E]'
                            }`}
                          >
                            {drive.approvalStatus === 'rejected'
                              ? 'Proposal Rejected'
                              : 'Pending Admin Approval'}
                          </span>
                        </>
                      )}
                      {drive.verificationStatus === 'flagged' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#991B1B]">Under Audit Review</span>
                        </>
                      )}
                    </div>

                    <h2 className="mt-1.5 font-serif text-xl font-bold text-[#0F2B46]">
                      <button
                        type="button"
                        onClick={() => onSelectDriveDetail(drive)}
                        className="text-left hover:underline cursor-pointer"
                      >
                        {drive.title}
                      </button>
                    </h2>

                    <p className="mt-2 text-sm text-[#475569] leading-relaxed max-w-3xl">
                      {drive.description}
                    </p>

                    <dl className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-2 text-xs text-[#334155]">
                      <div>
                        <dt className="text-[#64748B]">Date &amp; Hours</dt>
                        <dd className="font-medium text-[#0F2B46] mt-0.5">
                          {formatCivicDate(drive.date)} · {drive.startTime}–{drive.endTime}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#64748B]">Meeting Point</dt>
                        <dd className="font-medium text-[#0F2B46] mt-0.5">{drive.meetingPoint}</dd>
                      </div>
                      <div>
                        <dt className="text-[#64748B]">Organizer</dt>
                        <dd className="font-medium text-[#0F2B46] mt-0.5">{drive.organizer}</dd>
                      </div>
                    </dl>

                    <p className="mt-3 text-xs text-[#475569] flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>
                        Food: <strong className="font-medium text-[#0F2B46]">{drive.foodProvided}</strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        First Aid:{' '}
                        <strong className={`font-medium ${drive.firstAidAvailable ? 'text-[#166534]' : 'text-[#92400E]'}`}>
                          {drive.firstAidAvailable ? 'On-site' : 'Personal kit'}
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Emergency: <strong className="font-mono font-medium text-[#991B1B]">{drive.medicalEmergencyPhone}</strong>
                      </span>
                    </p>
                  </div>

                  {/* Right: Quantitative Summary */}
                  <div className="lg:w-64 shrink-0 lg:text-right space-y-3">
                    <div>
                      <div className="flex lg:justify-end items-baseline justify-between gap-2 text-xs">
                        <span className="text-[#475569]">Volunteer Roster</span>
                        <span className="font-mono font-semibold text-[#0F2B46] tabular-nums">
                          {counts.active} / {drive.capacity}
                        </span>
                      </div>
                      <div className="mt-1.5 w-full h-2 bg-[#E2E8F0] overflow-hidden">
                        <div
                          className="h-full bg-[#166534]"
                          style={{ width: `${pctFilled}%` }}
                        />
                      </div>
                      <p className="mt-1 text-xs text-[#475569]">
                        {drive.status === 'Completed'
                          ? `${counts.completed} marked attended`
                          : openSeats > 0
                            ? `${openSeats} seats available`
                            : 'Maximum capacity reached'}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#E2E8F0] flex lg:justify-end justify-between gap-4 text-xs">
                      <span className="text-[#475569]">
                        Target:{' '}
                        <strong className="font-mono text-[#0F2B46] tabular-nums">
                          {formatWeightKg(drive.wasteTargetKg)}
                        </strong>
                      </span>
                      {drive.wasteCollectedKg > 0 && (
                        <span className="text-[#166534]">
                          Logged:{' '}
                          <strong className="font-mono tabular-nums">
                            {formatWeightKg(drive.wasteCollectedKg)}
                          </strong>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Bar */}
                <div className="mt-5 pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!registrationOpen}
                      onClick={() => onRegisterForDrive(drive._id)}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] disabled:bg-[#94A3B8] disabled:cursor-not-allowed rounded-[3px] whitespace-nowrap cursor-pointer"
                    >
                      Register Volunteer
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectDriveDetail(drive)}
                      className="px-3.5 py-2 text-xs font-semibold text-[#0F2B46] bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] rounded-[3px] whitespace-nowrap cursor-pointer"
                    >
                      Details &amp; Roster
                    </button>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => onRecordImpactForDrive(drive._id)}
                        className="px-3.5 py-2 text-xs font-semibold text-[#0F2B46] bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] rounded-[3px] whitespace-nowrap cursor-pointer"
                      >
                        {drive.status === 'Completed' ? 'Update Impact' : 'Log Impact'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onShareDrive(drive)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F2B46] bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] rounded-[3px] whitespace-nowrap cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Share
                    </button>
                    <button
                      type="button"
                      aria-pressed={isCompared}
                      onClick={() => toggleCompare(drive._id)}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-[3px] border whitespace-nowrap cursor-pointer ${
                        isCompared
                          ? 'bg-[#0F2B46] text-white border-[#0F2B46]'
                          : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F1F5F9]'
                      }`}
                    >
                      {isCompared ? 'Comparing' : 'Compare'}
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    {isOwner ? (
                      <>
                        <label htmlFor={`status-${drive._id}`} className="sr-only">
                          Status for {drive.title}
                        </label>
                        <select
                          id={`status-${drive._id}`}
                          value={drive.status}
                          disabled={busyId === drive._id}
                          onChange={(e) => handleStatusChange(drive._id, e.target.value as DriveStatus)}
                          className="h-8 px-2.5 text-xs font-medium text-[#1E293B] bg-[#F8FAFC] border border-[#CBD5E1] rounded-[3px]"
                        >
                          {DRIVE_STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>

                        {confirmDeleteId === drive._id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === drive._id}
                              onClick={() => handleConfirmDelete(drive._id, drive.title)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#991B1B] hover:bg-[#7F1D1D] rounded-[3px] cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0F2B46] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(drive._id)}
                            aria-label={`Delete ${drive.title}`}
                            className="p-1.5 text-[#64748B] hover:text-[#991B1B] hover:bg-[#FEF2F2] rounded-[3px] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </>
                    ) : (
                      <span className="text-xs text-[#64748B] whitespace-nowrap">
                        {isSeededArchive ? 'Archive (read-only)' : 'Owner only'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </article>
          );
        })}

        {filteredDrives.length === 0 && (
          <div className="bg-white border border-[#D5DCE4] p-12 text-center">
            <h3 className="font-serif text-xl font-semibold text-[#0F2B46]">
              No matching cleanup drives found
            </h3>
            <p className="mt-2 text-sm text-[#475569]">
              Adjust your search terms or filter selections, or publish a new drive to the directory.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={() => setFilters(DEFAULT_FILTERS)}
                  className="px-4 py-2 text-sm font-semibold text-[#0F2B46] border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] rounded-[3px] cursor-pointer"
                >
                  Clear All Filters
                </button>
              )}
              <button
                type="button"
                onClick={onOpenCreateDrive}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-[3px] cursor-pointer"
              >
                Create Cleanup Drive
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
