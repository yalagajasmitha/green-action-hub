import { useEffect, useState, type FormEvent } from 'react';
import { Award, CheckCircle2, QrCode, X } from 'lucide-react';
import { qrCheckInApi } from '../api/civicApi';
import type { QrCheckInResult } from '../types/civic';

interface QrCheckInModalProps {
  open: boolean;
  refCode: string;
  qrToken: string;
  driveTitle?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function QrCheckInModal({
  open,
  refCode,
  qrToken,
  driveTitle,
  onClose,
  onSuccess,
}: QrCheckInModalProps) {
  const [identifier, setIdentifier] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<QrCheckInResult | null>(null);

  useEffect(() => {
    if (open) {
      setError(null);
      setResult(null);
      setIdentifier('');
    }
  }, [open, refCode, qrToken]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = identifier.trim();
    if (!trimmed) {
      setError('Enter your registration ID (e.g. VOL-2027-001) or registered email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await qrCheckInApi({ refCode, qrToken, identifier: trimmed });
      setResult(res);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process QR check-in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#091D30]/60 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-checkin-title"
    >
      <div className="bg-white border border-[#94A3B8] w-full max-w-md">
        <div className="bg-[#0F2B46] text-white px-6 py-4 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <QrCode className="w-5 h-5 text-[#86EFAC] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-mono text-xs text-[#CBD5E1]">{refCode} · Attendance Pass</p>
              <h2 id="qr-checkin-title" className="font-serif text-lg font-bold mt-0.5">
                QR Volunteer Check-In / Out
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR check-in dialog"
            className="p-1.5 text-[#CBD5E1] hover:text-white hover:bg-[#1B3F63] rounded-[3px] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {driveTitle && (
            <div className="pb-3 border-b border-[#E2E8F0]">
              <p className="text-xs text-[#64748B]">Cleanup Drive</p>
              <p className="text-sm font-semibold text-[#0F2B46] mt-0.5">{driveTitle}</p>
            </div>
          )}

          {result ? (
            <div className="space-y-4">
              <div
                role="status"
                className="p-4 bg-[#EEF5F0] border border-[#86EFAC] space-y-2"
              >
                <div className="flex items-center gap-2 text-[#14532D] font-semibold text-sm">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {result.action === 'check-in' ? 'Checked In Successfully' : 'Check-Out Complete'}
                  </span>
                </div>
                <p className="text-xs text-[#166534] leading-relaxed">{result.message}</p>
              </div>

              <dl className="grid grid-cols-2 gap-4 py-3 border-y border-[#E2E8F0] text-xs">
                <div>
                  <dt className="text-[#64748B]">Volunteer</dt>
                  <dd className="font-semibold text-[#0F2B46] mt-0.5">
                    {result.volunteer.fullName}
                  </dd>
                  <dd className="font-mono text-[11px] text-[#475569]">
                    {result.volunteer.regNumber}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Attendance Status</dt>
                  <dd className="font-semibold text-[#166534] mt-0.5">
                    {result.volunteer.attendanceStatus}
                  </dd>
                  <dd className="font-mono text-[11px] text-[#475569] tabular-nums">
                    {result.volunteer.hoursLogged.toFixed(1)} hrs logged
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Points Earned</dt>
                  <dd className="font-mono text-base font-semibold text-[#166534] tabular-nums mt-0.5">
                    +{result.pointsEarnedThisAction} pts
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Total Standing</dt>
                  <dd className="font-mono text-base font-semibold text-[#0F2B46] tabular-nums mt-0.5">
                    {result.totalVolunteerPoints} pts
                  </dd>
                  <dd className="text-[11px] font-medium text-[#475569] flex items-center gap-1">
                    <Award className="w-3 h-3 text-[#166534]" aria-hidden="true" />
                    {result.tier}
                  </dd>
                </div>
              </dl>

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    setIdentifier('');
                  }}
                  className="px-4 py-2 text-xs font-semibold text-[#0F2B46] border border-[#94A3B8] hover:bg-[#F1F5F9] rounded-[3px] cursor-pointer"
                >
                  Check In Another Volunteer
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-[3px] cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <p className="text-xs text-[#475569] leading-relaxed">
                Enter your volunteer registration ID or email to record verified QR attendance.
                Scanning once checks you in; scanning again at completion logs your hours and
                awards volunteer reward points.
              </p>

              {error && (
                <div
                  role="alert"
                  className="p-3 bg-[#FEF2F2] border border-[#FCA5A5] text-xs text-[#991B1B]"
                >
                  {error}
                </div>
              )}

              <div>
                <label
                  htmlFor="qr-identifier"
                  className="block text-xs font-semibold text-[#334155] mb-1"
                >
                  Registration ID or Email <span className="text-[#991B1B]">*</span>
                </label>
                <input
                  id="qr-identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="VOL-2027-001 or name@civic-demo.org"
                  autoComplete="off"
                  className="w-full h-10 px-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-semibold text-[#334155] border border-[#94A3B8] hover:bg-[#F1F5F9] rounded-[3px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] disabled:bg-[#94A3B8] rounded-[3px] cursor-pointer"
                >
                  {submitting ? 'Verifying…' : 'Verify QR Attendance'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
