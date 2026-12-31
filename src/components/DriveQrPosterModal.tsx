import { useEffect, useState } from 'react';
import { Check, Copy, Pause, Play, Printer, RefreshCw, X } from 'lucide-react';
import { fetchDriveQrApi, rotateDriveQrApi, updateDriveApi } from '../api/civicApi';
import type { CleanupDrive } from '../types/civic';
import { buildQrCheckInUrl, formatCivicDate } from '../utils/civicLogic';
import { QrCodeCanvas } from './QrCodeCanvas';

interface DriveQrPosterModalProps {
  drive: CleanupDrive | null;
  authToken: string | null;
  onClose: () => void;
  onDriveUpdated: (updated: CleanupDrive) => void;
  onOpenSelfCheckIn?: (refCode: string, qrToken: string, title: string) => void;
}

export function DriveQrPosterModal({
  drive,
  authToken,
  onClose,
  onDriveUpdated,
  onOpenSelfCheckIn,
}: DriveQrPosterModalProps) {
  const [qrToken, setQrToken] = useState<string>('');
  const [enabled, setEnabled] = useState<boolean>(true);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!drive || !authToken) return;
    let active = true;
    setLoading(true);
    setError(null);
    setNotice(null);
    setCopied(false);

    fetchDriveQrApi(drive._id, authToken)
      .then((pass) => {
        if (!active) return;
        setQrToken(pass.qrToken);
        setEnabled(pass.qrCheckInEnabled);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load QR pass.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [drive, authToken]);

  useEffect(() => {
    if (!drive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drive, onClose]);

  if (!drive) return null;

  const checkInUrl =
    qrToken && typeof window !== 'undefined'
      ? buildQrCheckInUrl(window.location.origin, drive.refCode, qrToken)
      : '';

  const handleCopy = async () => {
    if (!checkInUrl) return;
    try {
      await navigator.clipboard.writeText(checkInUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Clipboard access unavailable. Copy the URL manually below.');
    }
  };

  const handleRotate = async () => {
    if (!authToken) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const pass = await rotateDriveQrApi(drive._id, authToken);
      setQrToken(pass.qrToken);
      setEnabled(pass.qrCheckInEnabled);
      setNotice('QR check-in token rotated. Any previously printed poster is now revoked.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to rotate QR code.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleEnabled = async () => {
    if (!authToken) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const nextEnabled = !enabled;
      const updated = await updateDriveApi(drive._id, { qrCheckInEnabled: nextEnabled }, authToken);
      setEnabled(nextEnabled);
      onDriveUpdated(updated);
      setNotice(
        nextEnabled
          ? 'QR check-in resumed for this drive.'
          : 'QR check-in paused. Volunteers cannot check in until resumed.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update QR check-in setting.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#091D30]/60 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-poster-title"
    >
      <div className="bg-white border border-[#94A3B8] w-full max-w-xl max-h-[92vh] overflow-y-auto print:border-0 print:max-h-none print:max-w-none">
        <div className="sticky top-0 bg-[#0F2B46] text-white px-6 py-4 flex items-start justify-between gap-4 print:bg-white print:text-[#0F2B46] print:border-b-2 print:border-[#0F2B46]">
          <div>
            <p className="font-mono text-xs text-[#CBD5E1] print:text-[#475569]">
              {drive.refCode} · Organizer QR Attendance Desk
            </p>
            <h2 id="qr-poster-title" className="font-serif text-xl font-bold mt-0.5">
              {drive.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR attendance poster"
            className="p-1.5 text-[#CBD5E1] hover:text-white hover:bg-[#1B3F63] rounded-[3px] cursor-pointer print:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div
              role="alert"
              className="p-3 bg-[#FEF2F2] border border-[#FCA5A5] text-xs text-[#991B1B] print:hidden"
            >
              {error}
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="p-3 bg-[#EEF5F0] border border-[#86EFAC] text-xs text-[#14532D] print:hidden"
            >
              {notice}
            </div>
          )}

          <div className="bg-[#F8FAFC] border border-[#CBD5E1] p-6 text-center space-y-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold tracking-wide text-[#166534] uppercase">
                Official Volunteer Attendance Station
              </p>
              <p className="text-sm text-[#334155]">
                {formatCivicDate(drive.date)} · {drive.startTime}–{drive.endTime} ·{' '}
                {drive.meetingPoint}
              </p>
              <p className="text-xs font-semibold mt-1">
                Status:{' '}
                <span className={enabled ? 'text-[#166534]' : 'text-[#991B1B]'}>
                  {enabled ? 'QR Check-In Active' : 'QR Check-In Paused'}
                </span>
              </p>
            </div>

            <div className="flex justify-center">
              {loading ? (
                <div className="w-[220px] h-[220px] bg-[#E2E8F0] animate-pulse border border-[#CBD5E1]" />
              ) : qrToken ? (
                <QrCodeCanvas
                  value={checkInUrl}
                  size={220}
                  label={`Attendance QR code for ${drive.refCode}`}
                  downloadFileName={`${drive.refCode}-attendance-qr.png`}
                />
              ) : null}
            </div>

            <ol className="text-xs text-[#334155] text-left max-w-sm mx-auto space-y-1 list-decimal list-inside pt-2 border-t border-[#E2E8F0]">
              <li>Scan this code at the check-in desk with any phone camera.</li>
              <li>Enter your Registration ID or registered email address.</li>
              <li>Scan once on arrival and once on departure to claim points.</li>
            </ol>

            <p className="text-[11px] text-[#475569] pt-2 border-t border-[#E2E8F0]">
              Emergency Contact: <strong>{drive.medicalEmergencyContact}</strong> ·{' '}
              <span className="font-mono font-semibold text-[#991B1B]">
                {drive.medicalEmergencyPhone}
              </span>
            </p>
          </div>

          {checkInUrl && (
            <div className="space-y-1.5 print:hidden">
              <label
                htmlFor="qr-direct-url"
                className="block text-xs font-semibold text-[#334155]"
              >
                Direct Check-In Link (Keep private to on-site signage)
              </label>
              <div className="flex gap-2">
                <input
                  id="qr-direct-url"
                  type="text"
                  readOnly
                  value={checkInUrl}
                  className="flex-1 h-9 px-2.5 text-xs font-mono text-[#1E293B] bg-[#F8FAFC] border border-[#94A3B8] rounded-[3px]"
                />
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1.5 px-3 h-9 text-xs font-semibold text-[#0F2B46] border border-[#94A3B8] hover:bg-[#F1F5F9] rounded-[3px] whitespace-nowrap cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 print:hidden">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy || loading}
                onClick={() => void handleToggleEnabled()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F2B46] border border-[#94A3B8] hover:bg-[#F1F5F9] disabled:opacity-50 rounded-[3px] cursor-pointer"
              >
                {enabled ? (
                  <>
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    Pause QR
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    Resume QR
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={busy || loading}
                onClick={() => void handleRotate()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#92400E] border border-[#FCD34D] bg-[#FFFBEB] hover:bg-[#FEF3C7] disabled:opacity-50 rounded-[3px] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Rotate Token
              </button>
              {onOpenSelfCheckIn && qrToken && (
                <button
                  type="button"
                  onClick={() => onOpenSelfCheckIn(drive.refCode, qrToken, drive.title)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#166534] border border-[#86EFAC] bg-[#EEF5F0] hover:bg-[#DCFCE7] rounded-[3px] cursor-pointer"
                >
                  Open Desk Kiosk
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F2B46] hover:bg-[#1B3F63] rounded-[3px] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print Poster
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
