import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, Trash2, X } from 'lucide-react';
import type { CleanupDrive, CreateImpactInput, ImpactReport, ValidationErrors } from '../types/civic';
import { formatWeightKg, validateImpactInput } from '../utils/civicLogic';
import { ApiError, uploadProofImageApi } from '../api/civicApi';

interface RecordImpactModalProps {
  open: boolean;
  drives: CleanupDrive[];
  preselectedDriveId: string | null;
  authToken: string | null;
  onClose: () => void;
  onSubmitImpact: (payload: CreateImpactInput) => Promise<ImpactReport>;
}

export function RecordImpactModal({
  open,
  drives,
  preselectedDriveId,
  authToken,
  onClose,
  onSubmitImpact,
}: RecordImpactModalProps) {
  const [driveId, setDriveId] = useState(preselectedDriveId || drives[0]?._id || '');
  const [completedDate, setCompletedDate] = useState('2026-12-30');
  const [leadCoordinator, setLeadCoordinator] = useState('');
  const [volunteersParticipated, setVolunteersParticipated] = useState(20);
  const [bagsCollected, setBagsCollected] = useState(28);
  const [plasticsKg, setPlasticsKg] = useState(40);
  const [glassMetalKg, setGlassMetalKg] = useState(25);
  const [generalDebrisKg, setGeneralDebrisKg] = useState(50);
  const [organicKg, setOrganicKg] = useState(15);
  const [recyclablesKg, setRecyclablesKg] = useState(60);
  const [siteNotes, setSiteNotes] = useState('');
  const [outcomeSummary, setOutcomeSummary] = useState('');
  const [beforeImageUrl, setBeforeImageUrl] = useState('');
  const [beforeImageCaption, setBeforeImageCaption] = useState('');
  const [afterImageUrl, setAfterImageUrl] = useState('');
  const [afterImageCaption, setAfterImageCaption] = useState('');
  const [uploadingSlot, setUploadingSlot] = useState<'before' | 'after' | null>(null);

  const [errors, setErrors] = useState<ValidationErrors<keyof CreateImpactInput>>({});
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setErrors({});
      setBannerError(null);
      if (preselectedDriveId) {
        setDriveId(preselectedDriveId);
      } else if (drives.length > 0) {
        setDriveId((current) => current || drives[0]._id);
      }
    }
  }, [open, preselectedDriveId, drives]);

  const handleProofUpload = async (
    slot: 'before' | 'after',
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!authToken) {
      setBannerError('Please sign in as the drive organizer before uploading proof photos.');
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setBannerError('Only JPEG, PNG, or WebP images are accepted for proof documentation.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setBannerError('Proof image must be 4 MB or smaller.');
      return;
    }

    setBannerError(null);
    setUploadingSlot(slot);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      const uploaded = await uploadProofImageApi(dataUrl, authToken);
      if (slot === 'before') {
        setBeforeImageUrl(uploaded.url);
      } else {
        setAfterImageUrl(uploaded.url);
      }
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to upload proof image.');
    } finally {
      setUploadingSlot(null);
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const totalPreviewKg =
    Number(plasticsKg || 0) +
    Number(glassMetalKg || 0) +
    Number(generalDebrisKg || 0) +
    Number(organicKg || 0);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBannerError(null);

    const payload: CreateImpactInput = {
      driveId,
      completedDate,
      leadCoordinator,
      volunteersParticipated: Number(volunteersParticipated),
      bagsCollected: Number(bagsCollected),
      plasticsKg: Number(plasticsKg),
      glassMetalKg: Number(glassMetalKg),
      generalDebrisKg: Number(generalDebrisKg),
      organicKg: Number(organicKg),
      recyclablesKg: Number(recyclablesKg),
      siteNotes,
      outcomeSummary,
      ...(beforeImageUrl ? { beforeImageUrl, beforeImageCaption } : {}),
      ...(afterImageUrl ? { afterImageUrl, afterImageCaption } : {}),
    };

    const check = validateImpactInput(payload);
    if (!check.valid) {
      setErrors(check.errors);
      setBannerError('Please correct the highlighted metrics before submitting.');
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await onSubmitImpact(payload);
      setLeadCoordinator('');
      setSiteNotes('');
      setOutcomeSummary('');
      setBeforeImageUrl('');
      setBeforeImageCaption('');
      setAfterImageUrl('');
      setAfterImageCaption('');
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setErrors(err.fieldErrors as ValidationErrors<keyof CreateImpactInput>);
      }
      setBannerError(err instanceof Error ? err.message : 'Unable to save impact report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#091D30]/60 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-impact-title"
    >
      <div className="bg-white border border-[#94A3B8] w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-[#0F2B46] text-white px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <h2 id="record-impact-title" className="font-serif text-xl font-bold">
              Submit Completed Impact Report
            </h2>
            <p className="text-xs text-[#CBD5E1] mt-0.5">
              Submitting marks the selected drive as Completed and updates portal waste totals.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close impact report dialog"
            className="p-1.5 text-[#CBD5E1] hover:text-white hover:bg-[#1B3F63] rounded-[3px] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          {bannerError && (
            <div role="alert" className="p-3 bg-[#FEF2F2] border border-[#FCA5A5] text-sm text-[#991B1B]">
              {bannerError}
            </div>
          )}

          {drives.length === 0 ? (
            <div role="status" className="p-3 bg-[#F8FAFC] border border-[#CBD5E1] text-sm text-[#334155]">
              You do not own any cleanup drives yet. Create a drive under your organizer account
              first to submit an impact report.
            </div>
          ) : (
            <div>
              <label htmlFor="impact-drive" className="block text-xs font-semibold text-[#334155] mb-1">
                Cleanup Drive (Owned by You) <span className="text-[#991B1B]">*</span>
              </label>
              <select
                id="impact-drive"
                value={driveId}
                onChange={(e) => setDriveId(e.target.value)}
                className="w-full h-10 px-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
              >
                <option value="">Choose a drive…</option>
                {drives.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.refCode} — {d.title} ({d.status})
                  </option>
                ))}
              </select>
              {errors.driveId && <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.driveId}</p>}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="impact-date" className="block text-xs font-semibold text-[#334155] mb-1">
                Completion Date <span className="text-[#991B1B]">*</span>
              </label>
              <input
                id="impact-date"
                type="date"
                value={completedDate}
                onChange={(e) => setCompletedDate(e.target.value)}
                className="w-full h-10 px-3 text-sm text-[#1E293B] border border-[#94A3B8] rounded-[3px]"
              />
              {errors.completedDate && (
                <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.completedDate}</p>
              )}
            </div>

            <div>
              <label htmlFor="impact-coordinator" className="block text-xs font-semibold text-[#334155] mb-1">
                Lead Coordinator <span className="text-[#991B1B]">*</span>
              </label>
              <input
                id="impact-coordinator"
                type="text"
                value={leadCoordinator}
                onChange={(e) => setLeadCoordinator(e.target.value)}
                placeholder="e.g. Samuel Ortiz"
                className="w-full h-10 px-3 text-sm text-[#1E293B] border border-[#94A3B8] rounded-[3px]"
              />
              {errors.leadCoordinator && (
                <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.leadCoordinator}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="impact-turnout" className="block text-xs font-semibold text-[#334155] mb-1">
                Volunteer Turnout <span className="text-[#991B1B]">*</span>
              </label>
              <input
                id="impact-turnout"
                type="number"
                min={1}
                value={volunteersParticipated}
                onChange={(e) => setVolunteersParticipated(Number(e.target.value))}
                className="w-full h-10 px-3 text-sm font-mono border border-[#94A3B8] rounded-[3px]"
              />
              {errors.volunteersParticipated && (
                <p className="mt-1 text-xs text-[#991B1B] font-medium">
                  {errors.volunteersParticipated}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="impact-bags" className="block text-xs font-semibold text-[#334155] mb-1">
                Bags Filled <span className="text-[#991B1B]">*</span>
              </label>
              <input
                id="impact-bags"
                type="number"
                min={1}
                value={bagsCollected}
                onChange={(e) => setBagsCollected(Number(e.target.value))}
                className="w-full h-10 px-3 text-sm font-mono border border-[#94A3B8] rounded-[3px]"
              />
              {errors.bagsCollected && (
                <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.bagsCollected}</p>
              )}
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label htmlFor="impact-recyclables" className="block text-xs font-semibold text-[#334155] mb-1">
                Recyclables (kg) <span className="text-[#991B1B]">*</span>
              </label>
              <input
                id="impact-recyclables"
                type="number"
                min={0}
                step="0.1"
                value={recyclablesKg}
                onChange={(e) => setRecyclablesKg(Number(e.target.value))}
                className="w-full h-10 px-3 text-sm font-mono border border-[#94A3B8] rounded-[3px]"
              />
              {errors.recyclablesKg && (
                <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.recyclablesKg}</p>
              )}
            </div>
          </div>

          <fieldset className="bg-[#F8FAFC] border border-[#CBD5E1] p-4">
            <legend className="text-xs font-semibold text-[#0F2B46] px-1">
              Material Weight Breakdown (Total: {formatWeightKg(totalPreviewKg)})
            </legend>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-2">
              <div>
                <label htmlFor="impact-plastics" className="block text-xs text-[#334155] mb-1">
                  Plastics (kg)
                </label>
                <input
                  id="impact-plastics"
                  type="number"
                  min={0}
                  step="0.1"
                  value={plasticsKg}
                  onChange={(e) => setPlasticsKg(Number(e.target.value))}
                  className="w-full h-9 px-2.5 text-sm font-mono bg-white border border-[#94A3B8] rounded-[3px]"
                />
              </div>
              <div>
                <label htmlFor="impact-glass" className="block text-xs text-[#334155] mb-1">
                  Glass &amp; Metal
                </label>
                <input
                  id="impact-glass"
                  type="number"
                  min={0}
                  step="0.1"
                  value={glassMetalKg}
                  onChange={(e) => setGlassMetalKg(Number(e.target.value))}
                  className="w-full h-9 px-2.5 text-sm font-mono bg-white border border-[#94A3B8] rounded-[3px]"
                />
              </div>
              <div>
                <label htmlFor="impact-debris" className="block text-xs text-[#334155] mb-1">
                  General Debris
                </label>
                <input
                  id="impact-debris"
                  type="number"
                  min={0}
                  step="0.1"
                  value={generalDebrisKg}
                  onChange={(e) => setGeneralDebrisKg(Number(e.target.value))}
                  className="w-full h-9 px-2.5 text-sm font-mono bg-white border border-[#94A3B8] rounded-[3px]"
                />
              </div>
              <div>
                <label htmlFor="impact-organic" className="block text-xs text-[#334155] mb-1">
                  Organic (kg)
                </label>
                <input
                  id="impact-organic"
                  type="number"
                  min={0}
                  step="0.1"
                  value={organicKg}
                  onChange={(e) => setOrganicKg(Number(e.target.value))}
                  className="w-full h-9 px-2.5 text-sm font-mono bg-white border border-[#94A3B8] rounded-[3px]"
                />
              </div>
            </div>
            {errors.generalDebrisKg && (
              <p className="mt-2 text-xs text-[#991B1B] font-medium">{errors.generalDebrisKg}</p>
            )}
          </fieldset>

          <div>
            <label htmlFor="impact-notes" className="block text-xs font-semibold text-[#334155] mb-1">
              Site Condition Notes <span className="text-[#991B1B]">*</span>
            </label>
            <textarea
              id="impact-notes"
              rows={2}
              value={siteNotes}
              onChange={(e) => setSiteNotes(e.target.value)}
              placeholder="Document condition of footpaths, storm drains, or shorelines after cleanup..."
              className="w-full px-3 py-2 text-sm border border-[#94A3B8] rounded-[3px]"
            />
            {errors.siteNotes && (
              <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.siteNotes}</p>
            )}
          </div>

          <div>
            <label htmlFor="impact-summary" className="block text-xs font-semibold text-[#334155] mb-1">
              Public Outcome Summary <span className="text-[#991B1B]">*</span>
            </label>
            <textarea
              id="impact-summary"
              rows={3}
              value={outcomeSummary}
              onChange={(e) => setOutcomeSummary(e.target.value)}
              placeholder="Concise summary for the public impact gallery..."
              className="w-full px-3 py-2 text-sm border border-[#94A3B8] rounded-[3px]"
            />
            {errors.outcomeSummary && (
              <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.outcomeSummary}</p>
            )}
          </div>

          {/* Before & After Proof System */}
          <fieldset className="bg-[#F8FAFC] border border-[#CBD5E1] p-4 space-y-4">
            <legend className="text-xs font-semibold text-[#0F2B46] px-1 inline-flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />
              Before &amp; After Photographic Proof (JPEG / PNG / WebP, max 4 MB)
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Before slot */}
              <div className="space-y-2">
                <label htmlFor="impact-before-file" className="block text-xs font-semibold text-[#334155]">
                  Before Cleanup Photo
                </label>
                {beforeImageUrl ? (
                  <div className="relative border border-[#94A3B8] bg-white">
                    <img
                      src={beforeImageUrl}
                      alt="Before cleanup proof preview"
                      className="w-full h-28 object-cover block"
                    />
                    <button
                      type="button"
                      onClick={() => setBeforeImageUrl('')}
                      aria-label="Remove before photo"
                      className="absolute top-1.5 right-1.5 p-1 bg-white/95 border border-[#94A3B8] text-[#991B1B] rounded-[2px] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <input
                    id="impact-before-file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploadingSlot !== null}
                    onChange={(e) => void handleProofUpload('before', e)}
                    className="block w-full text-xs text-[#334155] file:mr-2 file:py-1.5 file:px-2.5 file:border file:border-[#94A3B8] file:bg-white file:text-xs file:font-semibold file:text-[#0F2B46] file:rounded-[2px] cursor-pointer"
                  />
                )}
                {uploadingSlot === 'before' && (
                  <p className="text-[11px] text-[#475569]">Uploading before photo…</p>
                )}
                <input
                  type="text"
                  value={beforeImageCaption}
                  onChange={(e) => setBeforeImageCaption(e.target.value)}
                  placeholder="Caption (e.g. Before — litter along north path)"
                  className="w-full h-8 px-2 text-xs bg-white border border-[#94A3B8] rounded-[3px]"
                />
              </div>

              {/* After slot */}
              <div className="space-y-2">
                <label htmlFor="impact-after-file" className="block text-xs font-semibold text-[#334155]">
                  After Cleanup Photo
                </label>
                {afterImageUrl ? (
                  <div className="relative border border-[#94A3B8] bg-white">
                    <img
                      src={afterImageUrl}
                      alt="After cleanup proof preview"
                      className="w-full h-28 object-cover block"
                    />
                    <button
                      type="button"
                      onClick={() => setAfterImageUrl('')}
                      aria-label="Remove after photo"
                      className="absolute top-1.5 right-1.5 p-1 bg-white/95 border border-[#94A3B8] text-[#991B1B] rounded-[2px] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <input
                    id="impact-after-file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploadingSlot !== null}
                    onChange={(e) => void handleProofUpload('after', e)}
                    className="block w-full text-xs text-[#334155] file:mr-2 file:py-1.5 file:px-2.5 file:border file:border-[#94A3B8] file:bg-white file:text-xs file:font-semibold file:text-[#0F2B46] file:rounded-[2px] cursor-pointer"
                  />
                )}
                {uploadingSlot === 'after' && (
                  <p className="text-[11px] text-[#475569]">Uploading after photo…</p>
                )}
                <input
                  type="text"
                  value={afterImageCaption}
                  onChange={(e) => setAfterImageCaption(e.target.value)}
                  placeholder="Caption (e.g. After — cleared and swept zone)"
                  className="w-full h-8 px-2 text-xs bg-white border border-[#94A3B8] rounded-[3px]"
                />
              </div>
            </div>
          </fieldset>

          <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-[#334155] bg-white border border-[#94A3B8] hover:bg-[#F1F5F9] rounded-[3px] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || uploadingSlot !== null || drives.length === 0}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] disabled:bg-[#94A3B8] disabled:cursor-not-allowed rounded-[3px] cursor-pointer"
            >
              {submitting ? 'Saving Report…' : 'Publish Impact Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
