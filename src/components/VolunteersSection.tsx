import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Download, Lock, Phone, Search, Share2, ShieldAlert, Trash2, Utensils } from 'lucide-react';
import type {
  ActivityType,
  AttendanceStatus,
  CleanupDrive,
  CreateVolunteerInput,
  OrganizerProfile,
  PortalMetrics,
  ValidationErrors,
  VolunteerRegistration,
  VolunteerRole,
} from '../types/civic';
import {
  ACTIVITY_TYPES,
  ATTENDANCE_STATUSES,
  VOLUNTEER_ROLES,
  buildVolunteersCsv,
  formatCivicDate,
  validateVolunteerInput,
} from '../utils/civicLogic';
import { ApiError, fetchMyContributionsApi } from '../api/civicApi';
import { VolunteerRewardsPanel } from './VolunteerRewardsPanel';
import { WeatherAdvisoryCard } from './WeatherAdvisoryCard';
import type { VolunteerRewardSummary } from '../types/civic';

interface VolunteersSectionProps {
  drives: CleanupDrive[];
  volunteers: VolunteerRegistration[];
  metrics: PortalMetrics;
  organizer: OrganizerProfile | null;
  authToken?: string | null;
  preselectedDriveId: string | null;
  onClearPreselectedDrive: () => void;
  onShareDrive: (drive: CleanupDrive) => void;
  onRequireOrganizerAuth: (reason: string) => void;
  onRegisterVolunteer: (payload: CreateVolunteerInput) => Promise<VolunteerRegistration>;
  onUpdateVolunteerStatus: (id: string, status: AttendanceStatus) => Promise<void>;
  onRemoveVolunteer: (id: string) => Promise<void>;
}

export function VolunteersSection({
  drives,
  volunteers,
  metrics,
  organizer,
  authToken,
  preselectedDriveId,
  onClearPreselectedDrive,
  onShareDrive,
  onRequireOrganizerAuth,
  onRegisterVolunteer,
  onUpdateVolunteerStatus,
  onRemoveVolunteer,
}: VolunteersSectionProps) {
  const openDrives = useMemo(
    () =>
      drives.filter(
        (d) =>
          (d.approvalStatus ?? 'approved') === 'approved' &&
          d.verificationStatus !== 'flagged' &&
          (d.status === 'Upcoming' || d.status === 'In Progress'),
      ),
    [drives],
  );

  const drivesById = useMemo(() => new Map(drives.map((d) => [d._id, d])), [drives]);
  const [mySummary, setMySummary] = useState<VolunteerRewardSummary | null>(null);
  const [myRegs, setMyRegs] = useState<VolunteerRegistration[]>([]);

  useEffect(() => {
    if (!authToken || !organizer) {
      setMySummary(null);
      setMyRegs([]);
      return;
    }
    let active = true;
    fetchMyContributionsApi(authToken)
      .then((res) => {
        if (!active) return;
        setMySummary(res.summary);
        setMyRegs(res.registrations);
      })
      .catch(() => {
        if (active) {
          setMySummary(null);
          setMyRegs([]);
        }
      });
    return () => {
      active = false;
    };
  }, [authToken, organizer, volunteers.length]);

  // Registration Form State
  const [driveId, setDriveId] = useState<string>(preselectedDriveId || openDrives[0]?._id || '');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [affiliation, setAffiliation] = useState('');
  const [rolePreference, setRolePreference] = useState<VolunteerRole>('General Collector');
  const [preferredActivity, setPreferredActivity] = useState<ActivityType>('Beach');
  const [safetyAcknowledged, setSafetyAcknowledged] = useState(false);

  const [formErrors, setFormErrors] = useState<ValidationErrors<keyof CreateVolunteerInput>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Sub-tab state
  const [subTab, setSubTab] = useState<'roster' | 'rewards'>('roster');

  // Roster Filter State
  const [rosterSearch, setRosterSearch] = useState('');
  const [rosterDriveFilter, setRosterDriveFilter] = useState('All');
  const [rosterStatusFilter, setRosterStatusFilter] = useState<'All' | AttendanceStatus>('All');
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [busyVolId, setBusyVolId] = useState<string | null>(null);
  const [rosterFeedback, setRosterFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedDriveId) {
      setDriveId(preselectedDriveId);
      const selected = drivesById.get(preselectedDriveId);
      if (selected) setPreferredActivity(selected.activityType);
      onClearPreselectedDrive();
    }
  }, [preselectedDriveId, drivesById, onClearPreselectedDrive]);

  useEffect(() => {
    if (!driveId && openDrives.length > 0) {
      setDriveId(openDrives[0]._id);
    }
  }, [driveId, openDrives]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSuccessNotice(null);

    const payload: CreateVolunteerInput = {
      driveId,
      fullName,
      email,
      phone,
      affiliation,
      rolePreference,
      preferredActivity,
      safetyAcknowledged,
    };

    const targetDrive = drivesById.get(driveId);
    const check = validateVolunteerInput(payload, targetDrive, volunteers);
    if (!check.valid) {
      setFormErrors(check.errors);
      setSubmitError('Please review the highlighted fields before submitting registration.');
      return;
    }

    setFormErrors({});
    setSubmitting(true);
    try {
      const created = await onRegisterVolunteer(payload);
      setSuccessNotice(
        `Registration confirmed for ${created.fullName}. Reference ID: ${created.regNumber}.`,
      );
      setFullName('');
      setEmail('');
      setPhone('');
      setAffiliation('');
      setRolePreference('General Collector');
      setSafetyAcknowledged(false);
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setFormErrors(err.fieldErrors as ValidationErrors<keyof CreateVolunteerInput>);
      }
      setSubmitError(err instanceof Error ? err.message : 'Unable to register volunteer.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredRoster = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    return volunteers.filter((v) => {
      if (rosterDriveFilter !== 'All' && v.driveId !== rosterDriveFilter) return false;
      if (rosterStatusFilter !== 'All' && v.attendanceStatus !== rosterStatusFilter) return false;
      if (q) {
        const drive = drivesById.get(v.driveId);
        const hay = `${v.fullName} ${v.email} ${v.regNumber} ${v.affiliation} ${v.rolePreference} ${drive?.title ?? ''} ${drive?.refCode ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [volunteers, rosterSearch, rosterDriveFilter, rosterStatusFilter, drivesById]);

  const handleStatusUpdate = async (vol: VolunteerRegistration, nextStatus: AttendanceStatus) => {
    setBusyVolId(vol._id);
    setRosterFeedback(null);
    try {
      await onUpdateVolunteerStatus(vol._id, nextStatus);
      setRosterFeedback(`Updated attendance for ${vol.fullName} to "${nextStatus}".`);
    } catch (err) {
      setRosterFeedback(err instanceof Error ? err.message : 'Could not update attendance.');
    } finally {
      setBusyVolId(null);
    }
  };

  const handleConfirmRemove = async (vol: VolunteerRegistration) => {
    setBusyVolId(vol._id);
    setRosterFeedback(null);
    try {
      await onRemoveVolunteer(vol._id);
      setConfirmRemoveId(null);
      setRosterFeedback(`Removed ${vol.fullName} (${vol.regNumber}) from the roster.`);
    } catch (err) {
      setRosterFeedback(err instanceof Error ? err.message : 'Could not remove volunteer.');
    } finally {
      setBusyVolId(null);
    }
  };

  const handleExportCsv = () => {
    const csv = buildVolunteersCsv(filteredRoster, drivesById);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `green-action-volunteers-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const attendanceCounts = useMemo(() => {
    const map: Record<AttendanceStatus, number> = {
      Registered: 0,
      'Checked In': 0,
      Completed: 0,
      'No-Show': 0,
      Cancelled: 0,
    };
    for (const v of volunteers) {
      map[v.attendanceStatus] += 1;
    }
    return map;
  }, [volunteers]);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#CBD5E1]">
        <div>
          <p className="text-xs font-medium text-[#475569] mb-1">
            Green Action Hub · Participation &amp; Roster
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#0F2B46]">
            Volunteer Sign-up &amp; Attendance Management
          </h1>
          <p className="mt-2 text-sm text-[#475569] max-w-2xl">
            Register student or neighborhood volunteers for upcoming drives, check participants in
            on-site, and record verified completion hours.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredRoster.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0F2B46] bg-white border border-[#94A3B8] hover:bg-[#F1F5F9] disabled:opacity-50 rounded-[3px] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Export Roster CSV
        </button>
      </div>

      {/* Attendance Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 bg-white border border-[#D5DCE4] divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0]">
        <div className="p-4">
          <p className="text-xs text-[#475569]">Registered</p>
          <p className="mt-0.5 font-mono text-2xl font-semibold text-[#0F2B46] tabular-nums">
            {attendanceCounts.Registered}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-[#475569]">Checked In</p>
          <p className="mt-0.5 font-mono text-2xl font-semibold text-[#92400E] tabular-nums">
            {attendanceCounts['Checked In']}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-[#475569]">Completed</p>
          <p className="mt-0.5 font-mono text-2xl font-semibold text-[#166534] tabular-nums">
            {attendanceCounts.Completed}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-[#475569]">No-Show</p>
          <p className="mt-0.5 font-mono text-2xl font-semibold text-[#475569] tabular-nums">
            {attendanceCounts['No-Show']}
          </p>
        </div>
        <div className="p-4 col-span-2 sm:col-span-1">
          <p className="text-xs text-[#475569]">Completion Rate</p>
          <p className="mt-0.5 font-mono text-2xl font-semibold text-[#166534] tabular-nums">
            {metrics.attendanceRate}%
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div
          role="tablist"
          aria-label="Volunteer Registry views"
          className="inline-flex bg-[#F1F5F9] p-0.5 border border-[#CBD5E1] rounded-[3px]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'roster'}
            onClick={() => setSubTab('roster')}
            className={`px-4 py-2 text-xs font-semibold rounded-[2px] cursor-pointer ${
              subTab === 'roster' ? 'bg-[#0F2B46] text-white' : 'text-[#334155] hover:bg-white'
            }`}
          >
            Registration &amp; Roster
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'rewards'}
            onClick={() => setSubTab('rewards')}
            className={`px-4 py-2 text-xs font-semibold rounded-[2px] cursor-pointer ${
              subTab === 'rewards' ? 'bg-[#0F2B46] text-white' : 'text-[#334155] hover:bg-white'
            }`}
          >
            Points, Rewards &amp; Leaderboard
          </button>
        </div>
      </div>

      {organizer?.role === 'volunteer' && (
        <section
          aria-label="My Volunteer Contributions"
          className="bg-white border border-[#0F2B46] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <p className="text-xs font-medium text-[#166534]">Signed in as Volunteer · {organizer.name}</p>
            <h2 className="font-serif text-lg font-bold text-[#0F2B46] mt-0.5">
              My Participation &amp; Points
            </h2>
            <p className="text-xs text-[#475569] mt-1">
              {mySummary
                ? `${mySummary.totalPoints} points · Tier: ${mySummary.tier} · ${mySummary.completedDrives} completed ${mySummary.completedDrives === 1 ? 'drive' : 'drives'} · ${mySummary.totalHours.toFixed(1)} hrs logged`
                : `No registrations matched ${organizer.email} yet. Register below using this email to track your points automatically.`}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0 font-mono text-xs tabular-nums">
            <span className="text-[#0F2B46] font-semibold">
              {myRegs.length} {myRegs.length === 1 ? 'Drive' : 'Drives'}
            </span>
            <button
              type="button"
              onClick={() => setSubTab('rewards')}
              className="px-3.5 py-2 font-sans font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-[3px] cursor-pointer"
            >
              View Rewards
            </button>
          </div>
        </section>
      )}

      {subTab === 'rewards' ? (
        <VolunteerRewardsPanel />
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Validated Volunteer Registration Form */}
        <section
          aria-labelledby="vol-form-heading"
          className="lg:col-span-5 bg-white border border-[#D5DCE4] p-5"
        >
          <h2 id="vol-form-heading" className="font-serif text-xl font-bold text-[#0F2B46]">
            Volunteer Registration Form
          </h2>
          <p className="mt-1 text-xs text-[#475569]">
            Use fictional/demo contact details. Duplicate emails for the same drive are blocked.
          </p>

          {successNotice && (
            <div
              role="status"
              className="mt-3 p-3 bg-[#EEF5F0] border border-[#86EFAC] text-sm text-[#14532D]"
            >
              {successNotice}
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="mt-3 p-3 bg-[#FEF2F2] border border-[#FCA5A5] text-sm text-[#991B1B]"
            >
              {submitError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3">
            <div>
              <label htmlFor="vol-drive" className="block text-xs font-semibold text-[#334155] mb-1">
                Select Cleanup Drive <span className="text-[#991B1B]">*</span>
              </label>
              <select
                id="vol-drive"
                value={driveId}
                onChange={(e) => {
                  setDriveId(e.target.value);
                  const d = drivesById.get(e.target.value);
                  if (d) setPreferredActivity(d.activityType);
                }}
                className="w-full h-10 px-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
              >
                <option value="">Choose an active drive…</option>
                {openDrives.map((d) => {
                  const active = metrics.driveVolunteerCounts[d._id]?.active ?? 0;
                  const open = Math.max(0, d.capacity - active);
                  return (
                    <option key={d._id} value={d._id}>
                      {d.refCode} — {d.title} ({open} open)
                    </option>
                  );
                })}
              </select>
              {formErrors.driveId && (
                <p className="mt-1 text-xs text-[#991B1B] font-medium">{formErrors.driveId}</p>
              )}
            </div>

            {/* Selected Drive Safety, Food & Share Preview */}
            {(() => {
              const selectedDrive = drivesById.get(driveId);
              if (!selectedDrive) return null;
              return (
                <div className="bg-[#F8FAFC] border border-[#CBD5E1] p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <p className="font-semibold text-[#0F2B46] flex items-center gap-1.5">
                        <ShieldAlert className="w-3.5 h-3.5 text-[#991B1B] shrink-0" aria-hidden="true" />
                        Emergency: {selectedDrive.medicalEmergencyContact}
                      </p>
                      <p className="text-[#334155]">
                        <a
                          href={`tel:${selectedDrive.medicalEmergencyPhone.replace(/[^+\d]/g, '')}`}
                          className="inline-flex items-center gap-1 font-mono font-semibold text-[#991B1B] hover:underline"
                        >
                          <Phone className="w-3 h-3" aria-hidden="true" />
                          {selectedDrive.medicalEmergencyPhone}
                        </a>
                        <span className="mx-1.5 text-[#94A3B8]">·</span>
                        {selectedDrive.firstAidAvailable ? 'First aid on-site' : 'Personal kit advised'}
                      </p>
                      <p className="text-[#475569]">{selectedDrive.nearestMedicalFacility}</p>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between gap-2">
                    <p className="text-[#334155] flex items-center gap-1.5">
                      <Utensils className="w-3.5 h-3.5 text-[#0F2B46] shrink-0" aria-hidden="true" />
                      <span>
                        Food: <strong className="text-[#0F2B46]">{selectedDrive.foodProvided}</strong>
                        {selectedDrive.foodDetails ? ` — ${selectedDrive.foodDetails}` : ''}
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() => onShareDrive(selectedDrive)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#0F2B46] bg-white border border-[#94A3B8] hover:bg-[#F1F5F9] rounded-[3px] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Share2 className="w-3 h-3" aria-hidden="true" />
                      Share Form
                    </button>
                  </div>
                  <div className="pt-2 border-t border-[#E2E8F0]">
                    <WeatherAdvisoryCard
                      locality={selectedDrive.locality}
                      date={selectedDrive.date}
                      compact
                      label={`Weather · ${formatCivicDate(selectedDrive.date)}`}
                    />
                  </div>
                </div>
              );
            })()}

            <div>
              <label htmlFor="vol-name" className="block text-xs font-semibold text-[#334155] mb-1">
                Full Name <span className="text-[#991B1B]">*</span>
              </label>
              <input
                id="vol-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Sai Kiran Reddy"
                className="w-full h-10 px-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
              />
              {formErrors.fullName && (
                <p className="mt-1 text-xs text-[#991B1B] font-medium">{formErrors.fullName}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="vol-email" className="block text-xs font-semibold text-[#334155] mb-1">
                  Email Address <span className="text-[#991B1B]">*</span>
                </label>
                <input
                  id="vol-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@vizag-civic-demo.org"
                  className="w-full h-10 px-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                />
                {formErrors.email && (
                  <p className="mt-1 text-xs text-[#991B1B] font-medium">{formErrors.email}</p>
                )}
              </div>

              <div>
                <label htmlFor="vol-phone" className="block text-xs font-semibold text-[#334155] mb-1">
                  Contact Number <span className="text-[#991B1B]">*</span>
                </label>
                <input
                  id="vol-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98480 12345"
                  className="w-full h-10 px-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                />
                {formErrors.phone && (
                  <p className="mt-1 text-xs text-[#991B1B] font-medium">{formErrors.phone}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="vol-affiliation" className="block text-xs font-semibold text-[#334155] mb-1">
                Club / Neighborhood Group <span className="text-[#991B1B]">*</span>
              </label>
              <input
                id="vol-affiliation"
                type="text"
                value={affiliation}
                onChange={(e) => setAffiliation(e.target.value)}
                placeholder="e.g. ANITS Green Club, NSS Unit, or Independent"
                className="w-full h-10 px-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
              />
              {formErrors.affiliation && (
                <p className="mt-1 text-xs text-[#991B1B] font-medium">{formErrors.affiliation}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="vol-role" className="block text-xs font-semibold text-[#334155] mb-1">
                  Role Preference
                </label>
                <select
                  id="vol-role"
                  value={rolePreference}
                  onChange={(e) => setRolePreference(e.target.value as VolunteerRole)}
                  className="w-full h-10 px-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                >
                  {VOLUNTEER_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="vol-activity" className="block text-xs font-semibold text-[#334155] mb-1">
                  Preferred Sector
                </label>
                <select
                  id="vol-activity"
                  value={preferredActivity}
                  onChange={(e) => setPreferredActivity(e.target.value as ActivityType)}
                  className="w-full h-10 px-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                >
                  {ACTIVITY_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pt-2">
              <label className="flex items-start gap-2.5 text-xs text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={safetyAcknowledged}
                  onChange={(e) => setSafetyAcknowledged(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#166534]"
                />
                <span>
                  I acknowledge the field safety brief, agree to wear closed-toe footwear, and will
                  flag hazardous items to site supervisors.
                </span>
              </label>
              {formErrors.safetyAcknowledged && (
                <p className="mt-1 text-xs text-[#991B1B] font-medium">
                  {formErrors.safetyAcknowledged}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] disabled:bg-[#94A3B8] rounded-[3px] transition-colors cursor-pointer"
            >
              {submitting ? 'Submitting Registration…' : 'Submit Volunteer Registration'}
            </button>
          </form>
        </section>

        {/* Right: Roster & Attendance Table */}
        <section
          aria-labelledby="roster-heading"
          className="lg:col-span-7 bg-white border border-[#D5DCE4]"
        >
          <div className="p-5 border-b border-[#CBD5E1] space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 id="roster-heading" className="font-serif text-xl font-bold text-[#0F2B46]">
                Registered Volunteer Roster
              </h2>
              <span className="font-mono text-xs text-[#475569] tabular-nums">
                {filteredRoster.length} records
              </span>
            </div>

            {!organizer && (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC] border border-[#CBD5E1] px-3 py-2 text-xs text-[#334155]">
                <span className="flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#0F2B46] shrink-0" aria-hidden="true" />
                  Organizer sign-in is required to update attendance or remove volunteers on drives
                  you own.
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onRequireOrganizerAuth(
                      'Sign in as the owning organizer to manage volunteer attendance and roster entries.',
                    )
                  }
                  className="font-semibold text-[#166534] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Organizer Login
                </button>
              </div>
            )}

            {rosterFeedback && (
              <div role="status" className="text-xs text-[#14532D] bg-[#EEF5F0] border border-[#BBF7D0] px-3 py-2">
                {rosterFeedback}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="relative">
                <label htmlFor="roster-search" className="sr-only">
                  Search volunteer roster
                </label>
                <Search className="w-4 h-4 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="roster-search"
                  type="search"
                  value={rosterSearch}
                  onChange={(e) => setRosterSearch(e.target.value)}
                  placeholder="Search name, ID, club..."
                  className="w-full h-9 pl-8 pr-2.5 text-xs text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                />
              </div>

              <div>
                <label htmlFor="roster-drive-filter" className="sr-only">
                  Filter roster by drive
                </label>
                <select
                  id="roster-drive-filter"
                  value={rosterDriveFilter}
                  onChange={(e) => setRosterDriveFilter(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                >
                  <option value="All">All Drives</option>
                  {drives.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.refCode} · {d.locality}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="roster-status-filter" className="sr-only">
                  Filter roster by attendance status
                </label>
                <select
                  id="roster-status-filter"
                  value={rosterStatusFilter}
                  onChange={(e) =>
                    setRosterStatusFilter(e.target.value as 'All' | AttendanceStatus)
                  }
                  className="w-full h-9 px-2.5 text-xs text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                >
                  <option value="All">All Attendance</option>
                  {ATTENDANCE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#334155] font-semibold">
                  <th scope="col" className="py-3 px-4">Volunteer</th>
                  <th scope="col" className="py-3 px-3">Drive &amp; Role</th>
                  <th scope="col" className="py-3 px-3 text-right">Hrs</th>
                  <th scope="col" className="py-3 px-3">Attendance</th>
                  <th scope="col" className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filteredRoster.map((vol) => {
                  const drive = drivesById.get(vol.driveId);
                  const isDriveOwner = Boolean(
                    organizer &&
                      (organizer.role === 'admin' ||
                        (drive?.organizerId && drive.organizerId === organizer._id)),
                  );
                  return (
                    <tr key={vol._id} className="hover:bg-[#F8FAFC] align-top">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#0F2B46]">{vol.fullName}</div>
                        <div className="font-mono text-[11px] text-[#475569] mt-0.5">
                          {vol.regNumber} · {formatCivicDate(vol.registeredAt.slice(0, 10))}
                        </div>
                        <div className="text-[11px] text-[#475569] mt-0.5 truncate max-w-[190px]">
                          {vol.affiliation}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-[#1E293B]">
                          {drive ? `${drive.refCode} · ${drive.locality}` : 'Unassigned'}
                        </div>
                        <div className="text-[11px] text-[#475569] mt-0.5">
                          {vol.rolePreference}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0F2B46] font-medium">
                        {vol.hoursLogged.toFixed(1)}
                      </td>
                      <td className="py-3 px-3">
                        {isDriveOwner ? (
                          <>
                            <label htmlFor={`att-${vol._id}`} className="sr-only">
                              Attendance status for {vol.fullName}
                            </label>
                            <select
                              id={`att-${vol._id}`}
                              value={vol.attendanceStatus}
                              disabled={busyVolId === vol._id}
                              onChange={(e) =>
                                handleStatusUpdate(vol, e.target.value as AttendanceStatus)
                              }
                              className="h-8 px-2 text-xs font-medium bg-white border border-[#94A3B8] rounded-[3px] text-[#0F2B46]"
                            >
                              {ATTENDANCE_STATUSES.map((status) => (
                                <option key={status} value={status}>
                                  {status}
                                </option>
                              ))}
                            </select>
                          </>
                        ) : (
                          <span className="text-xs font-medium text-[#334155]">
                            {vol.attendanceStatus}
                            {vol.checkedInVia === 'qr' && (
                              <span className="text-[11px] text-[#166534] font-semibold"> · QR</span>
                            )}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {isDriveOwner ? (
                          confirmRemoveId === vol._id ? (
                            <div className="inline-flex flex-col items-end gap-1">
                              <button
                                type="button"
                                disabled={busyVolId === vol._id}
                                onClick={() => handleConfirmRemove(vol)}
                                className="px-2 py-1 text-[11px] font-semibold text-white bg-[#991B1B] hover:bg-[#7F1D1D] rounded-[2px] cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveId(null)}
                                className="text-[11px] text-[#475569] hover:text-[#0F2B46] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveId(vol._id)}
                              aria-label={`Remove ${vol.fullName} from roster`}
                              className="p-1.5 text-[#64748B] hover:text-[#991B1B] hover:bg-[#FEF2F2] rounded-[3px] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        ) : (
                          <span className="text-[11px] text-[#64748B] whitespace-nowrap">Read-only</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredRoster.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 px-4 text-center text-sm text-[#475569]">
                      No volunteer registrations match the current filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      )}
    </div>
  );
}
