import { useEffect } from 'react';
import { Phone, QrCode, Share2, ShieldAlert, Utensils, X } from 'lucide-react';
import type { CleanupDrive, OrganizerProfile, VolunteerRegistration } from '../types/civic';
import { formatCivicDate, formatWeightKg } from '../utils/civicLogic';
import { WeatherAdvisoryCard } from './WeatherAdvisoryCard';

interface DriveDetailModalProps {
  drive: CleanupDrive | null;
  volunteers: VolunteerRegistration[];
  organizer: OrganizerProfile | null;
  onClose: () => void;
  onRegisterForDrive: (driveId: string) => void;
  onRecordImpactForDrive: (driveId: string) => void;
  onShareDrive: (drive: CleanupDrive) => void;
  onOpenDriveQr?: (drive: CleanupDrive) => void;
}

export function DriveDetailModal({
  drive,
  volunteers,
  organizer,
  onClose,
  onRegisterForDrive,
  onRecordImpactForDrive,
  onShareDrive,
  onOpenDriveQr,
}: DriveDetailModalProps) {
  useEffect(() => {
    if (!drive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drive, onClose]);

  if (!drive) return null;

  const roster = volunteers.filter((v) => v.driveId === drive._id);
  const activeCount = roster.filter((v) => v.attendanceStatus !== 'Cancelled').length;
  const openSeats = Math.max(0, drive.capacity - activeCount);
  const isApproved = !drive.approvalStatus || drive.approvalStatus === 'approved';
  const isFlagged = drive.verificationStatus === 'flagged';
  const canRegister =
    (drive.status === 'Upcoming' || drive.status === 'In Progress') &&
    openSeats > 0 &&
    isApproved &&
    !isFlagged;
  const isAdmin = organizer?.role === 'admin';
  const isOwner = Boolean(
    isAdmin || (organizer && drive.organizerId && drive.organizerId === organizer._id),
  );
  const isSeededArchive = !drive.organizerId;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#091D30]/60 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drive-detail-title"
    >
      <div className="bg-white border border-[#94A3B8] w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-[#0F2B46] text-white px-6 py-4 flex items-start justify-between gap-4 z-10">
          <div>
            <p className="font-mono text-xs text-[#CBD5E1]">
              {drive.refCode} · {drive.activityType} · {drive.status}
            </p>
            <h2 id="drive-detail-title" className="font-serif text-xl font-bold mt-1">
              {drive.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drive details"
            className="p-1.5 text-[#CBD5E1] hover:text-white hover:bg-[#1B3F63] rounded-[3px] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {(!isApproved || isFlagged) && (
            <div
              className={`p-3.5 text-xs border ${
                drive.approvalStatus === 'rejected' || isFlagged
                  ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                  : 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]'
              }`}
            >
              <p className="font-semibold">
                {drive.approvalStatus === 'pending' && 'Pending Main Administrator Approval'}
                {drive.approvalStatus === 'rejected' && 'Drive Proposal Rejected'}
                {isApproved && isFlagged && 'Event Under Audit Review (QR Check-In Paused)'}
              </p>
              {(drive.approvalNote || drive.suspiciousFlagReason) && (
                <p className="mt-1">
                  {drive.approvalStatus === 'rejected'
                    ? drive.approvalNote
                    : drive.suspiciousFlagReason || drive.approvalNote}
                </p>
              )}
            </div>
          )}

          <p className="text-sm text-[#334155] leading-relaxed">{drive.description}</p>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 py-4 border-y border-[#E2E8F0] text-sm">
            <div>
              <dt className="text-xs text-[#64748B]">Locality / Ward</dt>
              <dd className="font-semibold text-[#0F2B46] mt-0.5">{drive.locality}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#64748B]">Date &amp; Hours</dt>
              <dd className="font-semibold text-[#0F2B46] mt-0.5">
                {formatCivicDate(drive.date)} · {drive.startTime}–{drive.endTime}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#64748B]">Meeting Point</dt>
              <dd className="font-semibold text-[#0F2B46] mt-0.5">{drive.meetingPoint}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#64748B]">Organizer</dt>
              <dd className="font-semibold text-[#0F2B46] mt-0.5">{drive.organizer}</dd>
              <dd className="text-xs text-[#64748B] mt-0.5">
                {isAdmin
                  ? 'Administrator oversight enabled'
                  : isOwner
                    ? 'Managed by your organizer account'
                    : isSeededArchive
                      ? 'Public civic archive (read-only)'
                      : `Owner: ${drive.organizerOwnerName || 'Verified Organizer'} (read-only)`}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#64748B]">Volunteer Roster</dt>
              <dd className="font-mono font-semibold text-[#0F2B46] tabular-nums mt-0.5">
                {activeCount} / {drive.capacity} ({openSeats} open)
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#64748B]">Waste Target / Collected</dt>
              <dd className="font-mono font-semibold text-[#0F2B46] tabular-nums mt-0.5">
                {formatWeightKg(drive.wasteTargetKg)} / {formatWeightKg(drive.wasteCollectedKg)}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-[#64748B]">Equipment Provided</dt>
              <dd className="text-[#1E293B] mt-0.5">{drive.equipmentProvided}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-[#64748B]">Safety Briefing</dt>
              <dd className="text-[#1E293B] mt-0.5">{drive.safetyBrief}</dd>
            </div>
          </dl>

          {/* Medical Emergency Information */}
          <section
            aria-labelledby="medical-emergency-heading"
            className="bg-[#F8FAFC] border border-[#CBD5E1] p-4 space-y-3"
          >
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#991B1B]" aria-hidden="true" />
              <h3
                id="medical-emergency-heading"
                className="font-serif text-base font-bold text-[#0F2B46]"
              >
                Medical Emergency Information
              </h3>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div>
                <dt className="text-xs text-[#64748B]">Emergency Contact / Unit</dt>
                <dd className="font-semibold text-[#0F2B46] mt-0.5">
                  {drive.medicalEmergencyContact}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B]">Emergency Phone</dt>
                <dd className="mt-0.5">
                  <a
                    href={`tel:${drive.medicalEmergencyPhone.replace(/[^+\d]/g, '')}`}
                    className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#991B1B] hover:underline"
                  >
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    {drive.medicalEmergencyPhone}
                  </a>
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-[#64748B]">Nearest Medical Facility</dt>
                <dd className="font-medium text-[#1E293B] mt-0.5">
                  {drive.nearestMedicalFacility}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-[#64748B]">First-Aid Readiness</dt>
                <dd
                  className={`font-semibold mt-0.5 text-xs ${
                    drive.firstAidAvailable ? 'text-[#166534]' : 'text-[#92400E]'
                  }`}
                >
                  {drive.firstAidAvailable
                    ? 'On-site first-aid kit available at check-in desk'
                    : 'No dedicated station — personal first-aid kit advised'}
                </dd>
              </div>
            </dl>
          </section>

          {/* Food & Refreshments Provision */}
          <section
            aria-labelledby="food-provision-heading"
            className="bg-[#F8FAFC] border border-[#CBD5E1] p-4 space-y-2"
          >
            <div className="flex items-center gap-2">
              <Utensils className="w-4 h-4 text-[#0F2B46]" aria-hidden="true" />
              <h3
                id="food-provision-heading"
                className="font-serif text-base font-bold text-[#0F2B46]"
              >
                Food &amp; Refreshments
              </h3>
            </div>
            <p
              className={`text-sm font-semibold ${
                drive.foodProvided === 'Provided'
                  ? 'text-[#166534]'
                  : drive.foodProvided === 'Water Only'
                    ? 'text-[#0F2B46]'
                    : 'text-[#475569]'
              }`}
            >
              Status: {drive.foodProvided}
            </p>
            <p className="text-sm text-[#334155]">
              {drive.foodDetails ||
                (drive.foodProvided === 'Not Provided'
                  ? 'Volunteers should bring their own drinking water and snacks.'
                  : 'Drinking water refill station available on-site.')}
            </p>
          </section>

          {/* Weather Analysis */}
          <WeatherAdvisoryCard locality={drive.locality} date={drive.date} />

          <div>
            <h3 className="font-serif text-lg font-bold text-[#0F2B46]">
              Assigned Volunteers ({roster.length})
            </h3>
            {roster.length === 0 ? (
              <p className="mt-2 text-sm text-[#475569]">No volunteers registered for this drive yet.</p>
            ) : (
              <div className="mt-3 border border-[#D5DCE4] overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#334155]">
                    <tr>
                      <th className="py-2 px-3">ID</th>
                      <th className="py-2 px-3">Name</th>
                      <th className="py-2 px-3">Role</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {roster.map((v) => (
                      <tr key={v._id}>
                        <td className="py-2 px-3 font-mono text-[#475569]">{v.regNumber}</td>
                        <td className="py-2 px-3 font-medium text-[#0F2B46]">{v.fullName}</td>
                        <td className="py-2 px-3 text-[#475569]">{v.rolePreference}</td>
                        <td className="py-2 px-3 font-medium text-[#166534]">{v.attendanceStatus}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onShareDrive(drive)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-[#0F2B46] border border-[#94A3B8] hover:bg-[#F1F5F9] rounded-[3px] cursor-pointer"
            >
              <Share2 className="w-4 h-4" aria-hidden="true" />
              Share Drive
            </button>

            <div className="flex flex-wrap items-center justify-end gap-3">
              {isOwner ? (
                <>
                  {onOpenDriveQr && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenDriveQr(drive);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-[#0F2B46] border border-[#94A3B8] hover:bg-[#F1F5F9] rounded-[3px] cursor-pointer"
                    >
                      <QrCode className="w-4 h-4" aria-hidden="true" />
                      QR Poster
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onRecordImpactForDrive(drive._id);
                    }}
                    className="px-4 py-2 text-sm font-semibold text-[#0F2B46] border border-[#94A3B8] hover:bg-[#F1F5F9] rounded-[3px] cursor-pointer"
                  >
                    {drive.status === 'Completed' ? 'Update Impact Report' : 'Log Impact Report'}
                  </button>
                </>
              ) : (
                <span className="text-xs text-[#64748B]">
                  {isSeededArchive ? 'Archive drive (read-only)' : 'Only the owning organizer can edit'}
                </span>
              )}
              <button
                type="button"
                disabled={!canRegister}
                onClick={() => {
                  onClose();
                  onRegisterForDrive(drive._id);
                }}
                className="px-5 py-2 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] disabled:bg-[#94A3B8] disabled:cursor-not-allowed rounded-[3px] cursor-pointer"
              >
                Register Volunteer
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
