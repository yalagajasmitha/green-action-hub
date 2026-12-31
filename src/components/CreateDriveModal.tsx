import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type {
  ActivityType,
  CleanupDrive,
  CreateDriveInput,
  FoodProvision,
  OrganizerProfile,
  ValidationErrors,
} from '../types/civic';
import {
  ACTIVITY_TYPES,
  FOOD_PROVISION_OPTIONS,
  VIZAG_CLEANUP_LOCALITIES,
  validateDriveInput,
} from '../utils/civicLogic';
import { ApiError } from '../api/civicApi';

interface CreateDriveModalProps {
  open: boolean;
  organizer: OrganizerProfile | null;
  onClose: () => void;
  onCreateDrive: (payload: CreateDriveInput) => Promise<CleanupDrive>;
}

const INITIAL_FORM: CreateDriveInput = {
  title: '',
  locality: '',
  activityType: 'Park',
  meetingPoint: '',
  organizer: '',
  date: '2027-02-20',
  startTime: '07:00',
  endTime: '10:00',
  capacity: 30,
  wasteTargetKg: 150,
  equipmentProvided: 'Work gloves, reusable sacks, grabbers, weigh scale',
  safetyBrief: 'Wear closed-toe shoes and flag hazardous debris to supervisors.',
  medicalEmergencyContact: '',
  medicalEmergencyPhone: '112 / 108',
  nearestMedicalFacility: '',
  firstAidAvailable: true,
  foodProvided: 'Water Only',
  foodDetails: 'Drinking water refill station on site. Please bring personal snacks.',
  description: '',
};

export function CreateDriveModal({
  open,
  organizer,
  onClose,
  onCreateDrive,
}: CreateDriveModalProps) {
  const [form, setForm] = useState<CreateDriveInput>(INITIAL_FORM);
  const [errors, setErrors] = useState<ValidationErrors<keyof CreateDriveInput>>({});
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open && organizer) {
      setForm((prev) => ({
        ...prev,
        organizer: prev.organizer || organizer.organization,
      }));
    }
  }, [open, organizer]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const updateField = <K extends keyof CreateDriveInput>(key: K, value: CreateDriveInput[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBannerError(null);

    const check = validateDriveInput(form);
    if (!check.valid) {
      setErrors(check.errors);
      setBannerError('Please correct the highlighted fields before publishing this drive.');
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await onCreateDrive(form);
      setForm(INITIAL_FORM);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setErrors(err.fieldErrors as ValidationErrors<keyof CreateDriveInput>);
      }
      setBannerError(err instanceof Error ? err.message : 'Unable to create cleanup drive.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#091D30]/60 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-drive-title"
    >
      <div className="bg-white border border-[#94A3B8] w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-[#0F2B46] text-white px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <h2 id="create-drive-title" className="font-serif text-xl font-bold">
              {organizer?.role === 'admin' ? 'Publish New Cleanup Drive' : 'Submit Cleanup Drive Proposal'}
            </h2>
            <p className="text-xs text-[#CBD5E1] mt-0.5">
              {organizer?.role === 'admin'
                ? 'Published directly as approved under Main Administrator authority.'
                : `Submitted under ${organizer?.name ?? 'Community Organizer'}. Proposals are reviewed by the Main Administrator before opening publicly for volunteer sign-ups.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close register drive dialog"
            className="p-1.5 text-[#CBD5E1] hover:text-white hover:bg-[#1B3F63] rounded-[3px] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-5">
          {bannerError && (
            <div role="alert" className="p-3 bg-[#FEF2F2] border border-[#FCA5A5] text-sm text-[#991B1B]">
              {bannerError}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label htmlFor="drive-title" className="block text-xs font-semibold text-[#334155] mb-1">
                Drive Title <span className="text-[#991B1B]">*</span>
              </label>
              <input
                id="drive-title"
                type="text"
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
                placeholder="e.g. Riverside Greenway Spring Cleanup"
                className="w-full h-10 px-3 text-sm text-[#1E293B] border border-[#94A3B8] rounded-[3px]"
              />
              {errors.title && <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.title}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="drive-locality" className="block text-xs font-semibold text-[#334155] mb-1">
                  Locality / Ward (Visakhapatnam) <span className="text-[#991B1B]">*</span>
                </label>
                <input
                  id="drive-locality"
                  type="text"
                  list="vizag-drive-localities"
                  value={form.locality}
                  onChange={(e) => updateField('locality', e.target.value)}
                  placeholder="e.g. RK Beach (Beach Road)"
                  className="w-full h-10 px-3 text-sm text-[#1E293B] border border-[#94A3B8] rounded-[3px]"
                />
                <datalist id="vizag-drive-localities">
                  {VIZAG_CLEANUP_LOCALITIES.map((loc) => (
                    <option key={loc} value={loc} />
                  ))}
                </datalist>
                {errors.locality && (
                  <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.locality}</p>
                )}
              </div>

              <div>
                <label htmlFor="drive-type" className="block text-xs font-semibold text-[#334155] mb-1">
                  Activity Type <span className="text-[#991B1B]">*</span>
                </label>
                <select
                  id="drive-type"
                  value={form.activityType}
                  onChange={(e) => updateField('activityType', e.target.value as ActivityType)}
                  className="w-full h-10 px-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                >
                  {ACTIVITY_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
                {errors.activityType && (
                  <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.activityType}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="drive-organizer" className="block text-xs font-semibold text-[#334155] mb-1">
                  Organizing Group / Club <span className="text-[#991B1B]">*</span>
                </label>
                <input
                  id="drive-organizer"
                  type="text"
                  value={form.organizer}
                  onChange={(e) => updateField('organizer', e.target.value)}
                  placeholder="e.g. ANITS Green Club"
                  className="w-full h-10 px-3 text-sm text-[#1E293B] border border-[#94A3B8] rounded-[3px]"
                />
                {errors.organizer && (
                  <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.organizer}</p>
                )}
              </div>

              <div>
                <label htmlFor="drive-meeting" className="block text-xs font-semibold text-[#334155] mb-1">
                  Meeting Point <span className="text-[#991B1B]">*</span>
                </label>
                <input
                  id="drive-meeting"
                  type="text"
                  value={form.meetingPoint}
                  onChange={(e) => updateField('meetingPoint', e.target.value)}
                  placeholder="e.g. Opposite Kali Mata Temple Walkway"
                  className="w-full h-10 px-3 text-sm text-[#1E293B] border border-[#94A3B8] rounded-[3px]"
                />
                {errors.meetingPoint && (
                  <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.meetingPoint}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="drive-date" className="block text-xs font-semibold text-[#334155] mb-1">
                  Date <span className="text-[#991B1B]">*</span>
                </label>
                <input
                  id="drive-date"
                  type="date"
                  value={form.date}
                  onChange={(e) => updateField('date', e.target.value)}
                  className="w-full h-10 px-3 text-sm text-[#1E293B] border border-[#94A3B8] rounded-[3px]"
                />
                {errors.date && <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.date}</p>}
              </div>

              <div>
                <label htmlFor="drive-start" className="block text-xs font-semibold text-[#334155] mb-1">
                  Start Time <span className="text-[#991B1B]">*</span>
                </label>
                <input
                  id="drive-start"
                  type="time"
                  value={form.startTime}
                  onChange={(e) => updateField('startTime', e.target.value)}
                  className="w-full h-10 px-3 text-sm text-[#1E293B] border border-[#94A3B8] rounded-[3px]"
                />
                {errors.startTime && (
                  <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.startTime}</p>
                )}
              </div>

              <div>
                <label htmlFor="drive-end" className="block text-xs font-semibold text-[#334155] mb-1">
                  End Time <span className="text-[#991B1B]">*</span>
                </label>
                <input
                  id="drive-end"
                  type="time"
                  value={form.endTime}
                  onChange={(e) => updateField('endTime', e.target.value)}
                  className="w-full h-10 px-3 text-sm text-[#1E293B] border border-[#94A3B8] rounded-[3px]"
                />
                {errors.endTime && (
                  <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.endTime}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="drive-capacity" className="block text-xs font-semibold text-[#334155] mb-1">
                  Volunteer Capacity <span className="text-[#991B1B]">*</span>
                </label>
                <input
                  id="drive-capacity"
                  type="number"
                  min={5}
                  max={500}
                  value={form.capacity}
                  onChange={(e) => updateField('capacity', Number(e.target.value))}
                  className="w-full h-10 px-3 text-sm font-mono text-[#1E293B] border border-[#94A3B8] rounded-[3px]"
                />
                {errors.capacity && (
                  <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.capacity}</p>
                )}
              </div>

              <div>
                <label htmlFor="drive-waste-target" className="block text-xs font-semibold text-[#334155] mb-1">
                  Waste Recovery Target (kg) <span className="text-[#991B1B]">*</span>
                </label>
                <input
                  id="drive-waste-target"
                  type="number"
                  min={10}
                  max={10000}
                  value={form.wasteTargetKg}
                  onChange={(e) => updateField('wasteTargetKg', Number(e.target.value))}
                  className="w-full h-10 px-3 text-sm font-mono text-[#1E293B] border border-[#94A3B8] rounded-[3px]"
                />
                {errors.wasteTargetKg && (
                  <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.wasteTargetKg}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="drive-description" className="block text-xs font-semibold text-[#334155] mb-1">
                Scope &amp; Description <span className="text-[#991B1B]">*</span>
              </label>
              <textarea
                id="drive-description"
                rows={2}
                value={form.description}
                onChange={(e) => updateField('description', e.target.value)}
                placeholder="Outline target area, litter focus, and restoration goals..."
                className="w-full px-3 py-2 text-sm text-[#1E293B] border border-[#94A3B8] rounded-[3px]"
              />
              {errors.description && (
                <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.description}</p>
              )}
            </div>
          </div>

          {/* Medical Emergency Details */}
          <fieldset className="bg-[#FEF2F2]/60 border border-[#FECACA] p-4 space-y-3">
            <legend className="text-xs font-semibold text-[#991B1B] px-1">
              Medical Emergency Readiness
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="drive-med-contact" className="block text-xs font-semibold text-[#334155] mb-1">
                  Emergency / First-Aid Contact <span className="text-[#991B1B]">*</span>
                </label>
                <input
                  id="drive-med-contact"
                  type="text"
                  value={form.medicalEmergencyContact}
                  onChange={(e) => updateField('medicalEmergencyContact', e.target.value)}
                  placeholder="e.g. Coastal First-Aid Lead"
                  className="w-full h-9 px-3 text-sm bg-white border border-[#94A3B8] rounded-[3px]"
                />
                {errors.medicalEmergencyContact && (
                  <p className="mt-1 text-xs text-[#991B1B] font-medium">
                    {errors.medicalEmergencyContact}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="drive-med-phone" className="block text-xs font-semibold text-[#334155] mb-1">
                  Emergency Phone Number <span className="text-[#991B1B]">*</span>
                </label>
                <input
                  id="drive-med-phone"
                  type="tel"
                  value={form.medicalEmergencyPhone}
                  onChange={(e) => updateField('medicalEmergencyPhone', e.target.value)}
                  placeholder="e.g. 112 / 108 / +91 891-256-4890"
                  className="w-full h-9 px-3 text-sm font-mono bg-white border border-[#94A3B8] rounded-[3px]"
                />
                {errors.medicalEmergencyPhone && (
                  <p className="mt-1 text-xs text-[#991B1B] font-medium">
                    {errors.medicalEmergencyPhone}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="drive-med-facility" className="block text-xs font-semibold text-[#334155] mb-1">
                Nearest Hospital / Clinic <span className="text-[#991B1B]">*</span>
              </label>
              <input
                id="drive-med-facility"
                type="text"
                value={form.nearestMedicalFacility}
                onChange={(e) => updateField('nearestMedicalFacility', e.target.value)}
                placeholder="e.g. King George Hospital (2.1 km west)"
                className="w-full h-9 px-3 text-sm bg-white border border-[#94A3B8] rounded-[3px]"
              />
              {errors.nearestMedicalFacility && (
                <p className="mt-1 text-xs text-[#991B1B] font-medium">
                  {errors.nearestMedicalFacility}
                </p>
              )}
            </div>

            <label className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={form.firstAidAvailable}
                onChange={(e) => updateField('firstAidAvailable', e.target.checked)}
                className="w-4 h-4 accent-[#166534]"
              />
              <span>On-site first-aid kit and trained coordinator available during drive hours</span>
            </label>
          </fieldset>

          {/* Food & Refreshments */}
          <fieldset className="bg-[#F8FAFC] border border-[#CBD5E1] p-4 space-y-3">
            <legend className="text-xs font-semibold text-[#0F2B46] px-1">
              Food &amp; Refreshments Provided
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
              <div>
                <label htmlFor="drive-food" className="block text-xs font-semibold text-[#334155] mb-1">
                  Provision Status <span className="text-[#991B1B]">*</span>
                </label>
                <select
                  id="drive-food"
                  value={form.foodProvided}
                  onChange={(e) => updateField('foodProvided', e.target.value as FoodProvision)}
                  className="w-full h-9 px-2.5 text-sm bg-white border border-[#94A3B8] rounded-[3px]"
                >
                  {FOOD_PROVISION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                {errors.foodProvided && (
                  <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.foodProvided}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="drive-food-details" className="block text-xs font-semibold text-[#334155] mb-1">
                  Food / Water Details {form.foodProvided === 'Provided' && <span className="text-[#991B1B]">*</span>}
                </label>
                <input
                  id="drive-food-details"
                  type="text"
                  value={form.foodDetails}
                  onChange={(e) => updateField('foodDetails', e.target.value)}
                  placeholder="Describe meals, snacks, water station, or what volunteers should bring"
                  className="w-full h-9 px-3 text-sm bg-white border border-[#94A3B8] rounded-[3px]"
                />
                {errors.foodDetails && (
                  <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.foodDetails}</p>
                )}
              </div>
            </div>
          </fieldset>

          <div className="grid grid-cols-1 gap-4">
            <div>
              <label htmlFor="drive-equipment" className="block text-xs font-semibold text-[#334155] mb-1">
                Supplies Provided <span className="text-[#991B1B]">*</span>
              </label>
              <input
                id="drive-equipment"
                type="text"
                value={form.equipmentProvided}
                onChange={(e) => updateField('equipmentProvided', e.target.value)}
                className="w-full h-10 px-3 text-sm text-[#1E293B] border border-[#94A3B8] rounded-[3px]"
              />
              {errors.equipmentProvided && (
                <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.equipmentProvided}</p>
              )}
            </div>

            <div>
              <label htmlFor="drive-safety" className="block text-xs font-semibold text-[#334155] mb-1">
                Safety Brief <span className="text-[#991B1B]">*</span>
              </label>
              <textarea
                id="drive-safety"
                rows={2}
                value={form.safetyBrief}
                onChange={(e) => updateField('safetyBrief', e.target.value)}
                className="w-full px-3 py-2 text-sm text-[#1E293B] border border-[#94A3B8] rounded-[3px]"
              />
              {errors.safetyBrief && (
                <p className="mt-1 text-xs text-[#991B1B] font-medium">{errors.safetyBrief}</p>
              )}
            </div>
          </div>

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
              disabled={submitting}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] disabled:bg-[#94A3B8] rounded-[3px] cursor-pointer"
            >
              {submitting ? 'Publishing Drive…' : 'Publish Cleanup Drive'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
