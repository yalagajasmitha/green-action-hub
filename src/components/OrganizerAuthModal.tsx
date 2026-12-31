import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { FileCheck2, Lock, ShieldCheck, Upload, Users, X } from 'lucide-react';
import type {
  AccountRegisterInput,
  AdminStatusResponse,
  OrganizationType,
  OrganizerIdentityDocType,
  OrganizerLoginInput,
  SitePermissionStatus,
  UserProfile,
  UserRole,
  ValidationErrors,
} from '../types/civic';
import {
  IDENTITY_DOC_TYPE_OPTIONS,
  ORGANIZATION_TYPE_OPTIONS,
  SITE_PERMISSION_OPTIONS,
  VIZAG_CLEANUP_LOCALITIES,
  validateAccountRegisterInput,
  validateOrganizerLoginInput,
} from '../utils/civicLogic';
import { ApiError, fetchAdminStatusApi, uploadAuthorizationDocApi } from '../api/civicApi';

interface OrganizerAuthModalProps {
  open: boolean;
  initialRole?: UserRole;
  reason?: string | null;
  onClose: () => void;
  onLogin: (payload: OrganizerLoginInput) => Promise<UserProfile>;
  onRegisterAccount: (payload: AccountRegisterInput) => Promise<UserProfile>;
  onAdminLogin: (payload: { email?: string; password: string }) => Promise<UserProfile>;
  onAdminBootstrap: (payload: { name: string; email: string; password: string }) => Promise<UserProfile>;
}

const MAX_DOC_BYTES = 4 * 1024 * 1024;

export function OrganizerAuthModal({
  open,
  initialRole = 'organizer',
  reason,
  onClose,
  onLogin,
  onRegisterAccount,
  onAdminLogin,
  onAdminBootstrap,
}: OrganizerAuthModalProps) {
  const [roleTab, setRoleTab] = useState<UserRole>(initialRole);
  const [mode, setMode] = useState<'login' | 'register'>('login');

  // Common account fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [organization, setOrganization] = useState('');
  const [applicationNote, setApplicationNote] = useState('');
  const [password, setPassword] = useState('');

  // Pillar 1: Identity
  const [identityPhone, setIdentityPhone] = useState('');
  const [idType, setIdType] = useState<OrganizerIdentityDocType>('College / Student ID');
  const [idReference, setIdReference] = useState('');
  const [ageConfirmed18Plus, setAgeConfirmed18Plus] = useState(false);

  // Pillar 2: Organization & Authorization Document
  const [organizationType, setOrganizationType] = useState<OrganizationType>('Student Club');
  const [socialOrWebsiteUrl, setSocialOrWebsiteUrl] = useState('');
  const [authorizationDocUrl, setAuthorizationDocUrl] = useState('');
  const [authorizationDocName, setAuthorizationDocName] = useState('');
  const [docUploading, setDocUploading] = useState(false);

  // Pillar 3: Location Authenticity (Visakhapatnam)
  const [operatingLocality, setOperatingLocality] = useState('');
  const [proposedSites, setProposedSites] = useState('');
  const [localConnectionNote, setLocalConnectionNote] = useState('');
  const [permissionStatus, setPermissionStatus] = useState<SitePermissionStatus>('Not Required');
  const [permissionNote, setPermissionNote] = useState('');

  // Pillar 4: Previous Experience (First-Time Friendly)
  const [isFirstTimeOrganizer, setIsFirstTimeOrganizer] = useState(true);
  const [pastDrivesCount, setPastDrivesCount] = useState(0);
  const [pastVolunteersCount, setPastVolunteersCount] = useState(0);
  const [pastDrivesSummary, setPastDrivesSummary] = useState('');
  const [pastActivityUrl, setPastActivityUrl] = useState('');
  const [referenceContact, setReferenceContact] = useState('');

  const [adminStatus, setAdminStatus] = useState<AdminStatusResponse | null>(null);
  const [loadingAdminStatus, setLoadingAdminStatus] = useState(false);

  const [errors, setErrors] = useState<ValidationErrors<string>>({});
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const resetOrganizerFields = () => {
    setApplicationNote('');
    setIdentityPhone('');
    setIdType('College / Student ID');
    setIdReference('');
    setAgeConfirmed18Plus(false);
    setOrganizationType('Student Club');
    setSocialOrWebsiteUrl('');
    setAuthorizationDocUrl('');
    setAuthorizationDocName('');
    setOperatingLocality('');
    setProposedSites('');
    setLocalConnectionNote('');
    setPermissionStatus('Not Required');
    setPermissionNote('');
    setIsFirstTimeOrganizer(true);
    setPastDrivesCount(0);
    setPastVolunteersCount(0);
    setPastDrivesSummary('');
    setPastActivityUrl('');
    setReferenceContact('');
  };

  useEffect(() => {
    if (!open) return;
    setRoleTab(initialRole);
    setMode('login');
    setErrors({});
    setBannerError(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, initialRole, onClose]);

  useEffect(() => {
    if (!open || roleTab !== 'admin') return;
    let active = true;
    setLoadingAdminStatus(true);
    fetchAdminStatusApi()
      .then((res) => {
        if (active) setAdminStatus(res);
      })
      .catch(() => {
        if (active) setAdminStatus(null);
      })
      .finally(() => {
        if (active) setLoadingAdminStatus(false);
      });
    return () => {
      active = false;
    };
  }, [open, roleTab]);

  if (!open) return null;

  const clearError = (key: string) => {
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const switchRole = (next: UserRole) => {
    setRoleTab(next);
    setMode('login');
    setErrors({});
    setBannerError(null);
  };

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setErrors({});
    setBannerError(null);
  };

  const handleAuthDocChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > MAX_DOC_BYTES) {
      setErrors((prev) => ({
        ...prev,
        authorizationDocUrl: 'Authorization document must be 4 MB or smaller.',
      }));
      return;
    }

    const allowedMime = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (file.type && !allowedMime.includes(file.type.toLowerCase())) {
      setErrors((prev) => ({
        ...prev,
        authorizationDocUrl: 'Upload a PDF, JPEG, PNG, or WebP document.',
      }));
      return;
    }

    setDocUploading(true);
    clearError('authorizationDocUrl');
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read selected file.'));
        reader.readAsDataURL(file);
      });
      const uploaded = await uploadAuthorizationDocApi(dataUrl, file.name);
      setAuthorizationDocUrl(uploaded.url);
      setAuthorizationDocName(uploaded.fileName || file.name);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        authorizationDocUrl:
          err instanceof Error ? err.message : 'Unable to upload authorization document.',
      }));
    } finally {
      setDocUploading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBannerError(null);

    if (roleTab === 'admin') {
      const canClaim = Boolean(adminStatus?.canClaimFirstRunAdmin);
      if (canClaim) {
        const errs: ValidationErrors<string> = {};
        if (name.trim().length < 2) errs.name = 'Enter the administrator full name.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
          errs.email = 'Enter a valid administrator email address.';
        }
        if (password.length < 8) {
          errs.password = 'Administrator password must be at least 8 characters.';
        }
        if (Object.keys(errs).length > 0) {
          setErrors(errs);
          return;
        }
        setErrors({});
        setSubmitting(true);
        try {
          await onAdminBootstrap({ name: name.trim(), email: email.trim(), password });
          setPassword('');
          onClose();
        } catch (err) {
          if (err instanceof ApiError && err.fieldErrors) setErrors(err.fieldErrors);
          setBannerError(err instanceof Error ? err.message : 'Unable to claim administrator account.');
        } finally {
          setSubmitting(false);
        }
        return;
      }

      if (!password) {
        setErrors({ password: 'Enter your administrator password or passcode.' });
        return;
      }
      if (!adminStatus?.envPasscodeConfigured && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
        setErrors({ email: 'Enter your administrator email address.' });
        return;
      }
      setErrors({});
      setSubmitting(true);
      try {
        await onAdminLogin({ email: email.trim(), password });
        setPassword('');
        onClose();
      } catch (err) {
        setBannerError(err instanceof Error ? err.message : 'Administrator sign-in failed.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'login') {
      const check = validateOrganizerLoginInput({ email, password });
      if (!check.valid) {
        setErrors(check.errors);
        return;
      }
      setErrors({});
      setSubmitting(true);
      try {
        await onLogin({ email, password });
        setPassword('');
        onClose();
      } catch (err) {
        setBannerError(err instanceof Error ? err.message : 'Sign-in failed.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const payload: AccountRegisterInput = {
      name,
      email,
      organization,
      password,
      role: roleTab,
      applicationNote: roleTab === 'organizer' ? applicationNote : undefined,
      organizerVerification:
        roleTab === 'organizer'
          ? {
              identity: {
                phone: identityPhone,
                idType,
                idReference,
                ageConfirmed18Plus,
              },
              organizationDetails: {
                organizationType,
                socialOrWebsiteUrl,
                authorizationDocUrl,
                authorizationDocName,
              },
              locationAuthenticity: {
                operatingLocality,
                proposedSites,
                localConnectionNote,
                permissionStatus,
                permissionNote,
              },
              experience: {
                isFirstTimeOrganizer,
                pastDrivesCount: isFirstTimeOrganizer ? 0 : pastDrivesCount,
                pastDrivesSummary: isFirstTimeOrganizer ? '' : pastDrivesSummary,
                pastActivityUrl: isFirstTimeOrganizer ? '' : pastActivityUrl,
                pastVolunteersCount: isFirstTimeOrganizer ? 0 : pastVolunteersCount,
                referenceContact,
              },
            }
          : undefined,
    };

    const check = validateAccountRegisterInput(payload);
    if (!check.valid) {
      setErrors(check.errors);
      setBannerError('Please review the highlighted verification fields below.');
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await onRegisterAccount(payload);
      setPassword('');
      resetOrganizerFields();
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setErrors(err.fieldErrors);
      }
      setBannerError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  const isOrganizerRegister = roleTab === 'organizer' && mode === 'register';

  const roleHeading =
    roleTab === 'admin'
      ? adminStatus?.canClaimFirstRunAdmin
        ? 'Main Administrator Setup'
        : 'Main Administrator Sign In'
      : roleTab === 'volunteer'
        ? mode === 'login'
          ? 'Volunteer Sign In'
          : 'Create Volunteer Account'
        : mode === 'login'
          ? 'Organizer Sign In'
          : 'Apply as Community Organizer';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#091D30]/60 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-auth-title"
    >
      <div
        className={`bg-white border border-[#94A3B8] w-full ${
          isOrganizerRegister ? 'max-w-2xl' : 'max-w-lg'
        } max-h-[92vh] overflow-y-auto my-auto`}
      >
        <div className="sticky top-0 z-10 bg-[#0F2B46] text-white px-6 py-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs text-[#CBD5E1] flex items-center gap-1.5">
              {roleTab === 'admin' ? (
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              ) : roleTab === 'volunteer' ? (
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              Green Action Hub · Visakhapatnam Role Access Portal
            </p>
            <h2 id="account-auth-title" className="font-serif text-xl font-bold mt-1">
              {roleHeading}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-1.5 text-[#CBD5E1] hover:text-white hover:bg-[#1B3F63] rounded-[3px] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* 3-Role Selector */}
          <div
            role="tablist"
            aria-label="Select user role"
            className="grid grid-cols-3 bg-[#F1F5F9] p-0.5 border border-[#CBD5E1] rounded-[3px]"
          >
            {(
              [
                { id: 'volunteer', label: 'Volunteer' },
                { id: 'organizer', label: 'Organizer' },
                { id: 'admin', label: 'Administrator' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={roleTab === item.id}
                onClick={() => switchRole(item.id)}
                className={`py-2 text-xs font-semibold rounded-[2px] cursor-pointer transition-colors ${
                  roleTab === item.id ? 'bg-[#0F2B46] text-white' : 'text-[#334155] hover:bg-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <p className="text-xs text-[#475569] leading-relaxed">
            {reason && roleTab === initialRole
              ? reason
              : roleTab === 'volunteer'
                ? 'Optional account to track your registered drives, QR check-in history, points, and rewards across Visakhapatnam.'
                : roleTab === 'organizer'
                  ? 'Community organizers, college green clubs, and NGOs verify identity, club authorization, and Visakhapatnam locality authenticity before submitting cleanup proposals.'
                  : adminStatus?.canClaimFirstRunAdmin
                    ? 'No Main Administrator has been configured yet. Create the central administrator account below to unlock organizer approvals, drive proposal reviews, event verification, and platform analytics.'
                    : 'Central Green Action Hub administration for reviewing 4-pillar organizer applications, approving drive proposals, auditing flagged events, and monitoring Visakhapatnam analytics.'}
          </p>

          {roleTab !== 'admin' && (
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 border-b border-[#CBD5E1]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`pb-2 text-xs font-semibold border-b-2 cursor-pointer ${
                  mode === 'login'
                    ? 'border-[#166534] text-[#0F2B46]'
                    : 'border-transparent text-[#64748B] hover:text-[#0F2B46]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`pb-2 text-xs font-semibold border-b-2 cursor-pointer ${
                  mode === 'register'
                    ? 'border-[#166534] text-[#0F2B46]'
                    : 'border-transparent text-[#64748B] hover:text-[#0F2B46]'
                }`}
              >
                {roleTab === 'organizer' ? 'Apply as Organizer' : 'Create Account'}
              </button>
            </div>
          )}

          {bannerError && (
            <div
              role="alert"
              className="p-3 bg-[#FEF2F2] border border-[#FCA5A5] text-xs text-[#991B1B]"
            >
              {bannerError}
            </div>
          )}

          {roleTab === 'admin' && loadingAdminStatus ? (
            <div className="py-6 text-center text-xs text-[#64748B]">
              Checking administrator setup status…
            </div>
          ) : isOrganizerRegister ? (
            /* Full 4-Pillar Community Organizer Application Form */
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {/* Pillar 1: Identity Verification */}
              <fieldset className="bg-[#F8FAFC] border border-[#CBD5E1] p-4 space-y-3">
                <legend className="text-xs font-semibold text-[#0F2B46] px-1">
                  1. Identity Verification (18+ Strict Eligibility)
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="auth-name" className="block text-xs font-semibold text-[#334155] mb-1">
                      Full Name <span className="text-[#991B1B]">*</span>
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        clearError('name');
                      }}
                      placeholder="e.g. Karthikeya Naidu"
                      className="w-full h-9 px-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                    />
                    {errors.name && <p className="mt-1 text-xs text-[#991B1B]">{errors.name}</p>}
                  </div>

                  <div>
                    <label htmlFor="org-phone" className="block text-xs font-semibold text-[#334155] mb-1">
                      Valid Phone Number <span className="text-[#991B1B]">*</span>
                    </label>
                    <input
                      id="org-phone"
                      type="tel"
                      value={identityPhone}
                      onChange={(e) => {
                        setIdentityPhone(e.target.value);
                        clearError('identityPhone');
                      }}
                      placeholder="+91 98480 12345"
                      className="w-full h-9 px-3 text-sm font-mono text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                    />
                    {errors.identityPhone && (
                      <p className="mt-1 text-xs text-[#991B1B]">{errors.identityPhone}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="auth-email" className="block text-xs font-semibold text-[#334155] mb-1">
                      Official / Valid Email <span className="text-[#991B1B]">*</span>
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearError('email');
                      }}
                      placeholder="coordinator@anits.edu.in"
                      autoComplete="email"
                      className="w-full h-9 px-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                    />
                    {errors.email && <p className="mt-1 text-xs text-[#991B1B]">{errors.email}</p>}
                  </div>

                  <div>
                    <label htmlFor="org-id-type" className="block text-xs font-semibold text-[#334155] mb-1">
                      Identity Confirmation Type <span className="text-[#991B1B]">*</span>
                    </label>
                    <select
                      id="org-id-type"
                      value={idType}
                      onChange={(e) => setIdType(e.target.value as OrganizerIdentityDocType)}
                      className="w-full h-9 px-2.5 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                    >
                      {IDENTITY_DOC_TYPE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="org-id-ref" className="block text-xs font-semibold text-[#334155] mb-1">
                    Identity Reference Code <span className="text-[#991B1B]">*</span>
                  </label>
                  <input
                    id="org-id-ref"
                    type="text"
                    value={idReference}
                    onChange={(e) => {
                      setIdReference(e.target.value);
                      clearError('idReference');
                    }}
                    placeholder="e.g. ANITS-22CS048 or last 4 digits only (e.g. 4821)"
                    className="w-full h-9 px-3 text-sm font-mono text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                  />
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    For privacy, enter your college/NGO ID or last 4 digits only — never enter a full 12-digit Aadhaar number.
                  </p>
                  {errors.idReference && (
                    <p className="mt-1 text-xs text-[#991B1B]">{errors.idReference}</p>
                  )}
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[#1E293B] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={ageConfirmed18Plus}
                    onChange={(e) => {
                      setAgeConfirmed18Plus(e.target.checked);
                      clearError('ageConfirmed18Plus');
                    }}
                    className="mt-0.5 w-4 h-4 accent-[#166534]"
                  />
                  <span>
                    <strong>Eligibility Confirmation (18+):</strong> I confirm I am at least 18 years
                    old and authorized to act as an adult organizer for public cleanup drives.{' '}
                    <span className="text-[#991B1B]">*</span>
                  </span>
                </label>
                {errors.ageConfirmed18Plus && (
                  <p className="text-xs text-[#991B1B]">{errors.ageConfirmed18Plus}</p>
                )}
              </fieldset>

              {/* Pillar 2: Organization Verification */}
              <fieldset className="bg-[#F8FAFC] border border-[#CBD5E1] p-4 space-y-3">
                <legend className="text-xs font-semibold text-[#0F2B46] px-1">
                  2. Organization &amp; Authorization Proof
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="auth-org" className="block text-xs font-semibold text-[#334155] mb-1">
                      College, NGO, Club or Group Name <span className="text-[#991B1B]">*</span>
                    </label>
                    <input
                      id="auth-org"
                      type="text"
                      value={organization}
                      onChange={(e) => {
                        setOrganization(e.target.value);
                        clearError('organization');
                      }}
                      placeholder="e.g. ANITS Green Club"
                      className="w-full h-9 px-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                    />
                    {errors.organization && (
                      <p className="mt-1 text-xs text-[#991B1B]">{errors.organization}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="org-type" className="block text-xs font-semibold text-[#334155] mb-1">
                      Organization Type <span className="text-[#991B1B]">*</span>
                    </label>
                    <select
                      id="org-type"
                      value={organizationType}
                      onChange={(e) => setOrganizationType(e.target.value as OrganizationType)}
                      className="w-full h-9 px-2.5 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                    >
                      {ORGANIZATION_TYPE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="org-social" className="block text-xs font-semibold text-[#334155] mb-1">
                    Official Website or Social Media Page (optional)
                  </label>
                  <input
                    id="org-social"
                    type="url"
                    value={socialOrWebsiteUrl}
                    onChange={(e) => {
                      setSocialOrWebsiteUrl(e.target.value);
                      clearError('socialOrWebsiteUrl');
                    }}
                    placeholder="https://instagram.com/anits_green_club"
                    className="w-full h-9 px-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                  />
                  {errors.socialOrWebsiteUrl && (
                    <p className="mt-1 text-xs text-[#991B1B]">{errors.socialOrWebsiteUrl}</p>
                  )}
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[#334155] mb-1">
                    Club Authorization Letter / Endorsement Document{' '}
                    <span className="text-[#991B1B]">*</span>
                  </span>
                  <p className="text-[11px] text-[#475569] mb-2">
                    Upload a signed club coordinator authorization letter or NGO endorsement (PDF, JPG, PNG, or WebP, max 4 MB).
                  </p>
                  {authorizationDocUrl ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-[#EEF5F0] border border-[#86EFAC] px-3 py-2 text-xs">
                      <span className="flex items-center gap-1.5 font-medium text-[#14532D] truncate">
                        <FileCheck2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        Uploaded: {authorizationDocName || 'Authorization Document'}
                      </span>
                      <div className="flex items-center gap-3 shrink-0">
                        <label className="font-semibold text-[#0F2B46] hover:underline cursor-pointer">
                          Replace
                          <input
                            type="file"
                            accept=".pdf,image/jpeg,image/png,image/webp"
                            onChange={handleAuthDocChange}
                            className="sr-only"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthorizationDocUrl('');
                            setAuthorizationDocName('');
                          }}
                          className="font-semibold text-[#991B1B] hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0F2B46] bg-white border border-[#94A3B8] hover:bg-[#F1F5F9] rounded-[3px] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      {docUploading ? 'Uploading document…' : 'Upload Authorization File (PDF / Image)'}
                      <input
                        id="org-auth-doc-input"
                        type="file"
                        accept=".pdf,image/jpeg,image/png,image/webp"
                        disabled={docUploading}
                        onChange={handleAuthDocChange}
                        className="sr-only"
                      />
                    </label>
                  )}
                  {errors.authorizationDocUrl && (
                    <p className="mt-1 text-xs text-[#991B1B]">{errors.authorizationDocUrl}</p>
                  )}
                </div>
              </fieldset>

              {/* Pillar 3: Location Authenticity (Visakhapatnam) */}
              <fieldset className="bg-[#F8FAFC] border border-[#CBD5E1] p-4 space-y-3">
                <legend className="text-xs font-semibold text-[#0F2B46] px-1">
                  3. Location Authenticity (Visakhapatnam, Andhra Pradesh)
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="org-locality" className="block text-xs font-semibold text-[#334155] mb-1">
                      Proposed Operating Ward / Zone <span className="text-[#991B1B]">*</span>
                    </label>
                    <input
                      id="org-locality"
                      type="text"
                      list="vizag-org-localities"
                      value={operatingLocality}
                      onChange={(e) => {
                        setOperatingLocality(e.target.value);
                        clearError('operatingLocality');
                      }}
                      placeholder="e.g. ANITS Campus (Sangivalasa)"
                      className="w-full h-9 px-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                    />
                    <datalist id="vizag-org-localities">
                      {VIZAG_CLEANUP_LOCALITIES.map((loc) => (
                        <option key={loc} value={loc} />
                      ))}
                    </datalist>
                    {errors.operatingLocality && (
                      <p className="mt-1 text-xs text-[#991B1B]">{errors.operatingLocality}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="org-perm-status" className="block text-xs font-semibold text-[#334155] mb-1">
                      Site / Municipal Permission <span className="text-[#991B1B]">*</span>
                    </label>
                    <select
                      id="org-perm-status"
                      value={permissionStatus}
                      onChange={(e) => setPermissionStatus(e.target.value as SitePermissionStatus)}
                      className="w-full h-9 px-2.5 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                    >
                      {SITE_PERMISSION_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="org-sites" className="block text-xs font-semibold text-[#334155] mb-1">
                    Proposed Cleanup Locations <span className="text-[#991B1B]">*</span>
                  </label>
                  <input
                    id="org-sites"
                    type="text"
                    value={proposedSites}
                    onChange={(e) => {
                      setProposedSites(e.target.value);
                      clearError('proposedSites');
                    }}
                    placeholder="e.g. Sangivalasa campus perimeter and Bheemili shoreline road"
                    className="w-full h-9 px-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                  />
                  {errors.proposedSites && (
                    <p className="mt-1 text-xs text-[#991B1B]">{errors.proposedSites}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="org-local-conn" className="block text-xs font-semibold text-[#334155] mb-1">
                    Connection to Proposed Area <span className="text-[#991B1B]">*</span>
                  </label>
                  <textarea
                    id="org-local-conn"
                    rows={2}
                    value={localConnectionNote}
                    onChange={(e) => {
                      setLocalConnectionNote(e.target.value);
                      clearError('localConnectionNote');
                    }}
                    placeholder="e.g. Student coordinator residing near Tagarapuvalasa / active member of ANITS Green Club."
                    className="w-full px-3 py-2 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                  />
                  {errors.localConnectionNote && (
                    <p className="mt-1 text-xs text-[#991B1B]">{errors.localConnectionNote}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="org-perm-note" className="block text-xs font-semibold text-[#334155] mb-1">
                    Site Permission Details (if required or obtained)
                  </label>
                  <input
                    id="org-perm-note"
                    type="text"
                    value={permissionNote}
                    onChange={(e) => setPermissionNote(e.target.value)}
                    placeholder="e.g. Campus Dean & GVMC Ward 4 sanitation approval note"
                    className="w-full h-9 px-3 text-sm text-[#1E293B] bg-white border border-[#94A3B8] rounded-[3px]"
                  />
                </div>
              </fieldset>

              {/* Pillar 4: Previous Experience (First-Time Friendly) */}
              <fieldset className="bg-[#EEF5F0]/60 border border-[#BBF7D0] p-4 space-y-3">
                <legend className="text-xs font-semibold text-[#166534] px-1">
                  4. Previous Experience (First-Time Friendly)
                </legend>
                <p className="text-xs text-[#14532D] leading-relaxed">
                  First-time organizers are welcome and will <strong>not</strong> be rejected simply
                  for having no prior drives. Applications are judged on valid identity, club
                  authorization, and local authenticity.
                </p>

                <label className="flex items-center gap-2 text-xs font-medium text-[#0F2B46] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFirstTimeOrganizer}
                    onChange={(e) => setIsFirstTimeOrganizer(e.target.checked)}
                    className="w-4 h-4 accent-[#166534]"
                  />
                  <span>Applying as a first-time organizer (no previous cleanup drives conducted)</span>
                </label>

                {!isFirstTimeOrganizer && (
                  <div className="space-y-3 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="org-past-drives" className="block text-xs font-semibold text-[#334155] mb-1">
                          Previous Drives Conducted
                        </label>
                        <input
                          id="org-past-drives"
                          type="number"
                          min={0}
                          max={500}
                          value={pastDrivesCount}
                          onChange={(e) => setPastDrivesCount(Number(e.target.value))}
                          className="w-full h-9 px-3 text-sm font-mono bg-white border border-[#94A3B8] rounded-[3px]"
                        />
                      </div>
                      <div>
                        <label htmlFor="org-past-vols" className="block text-xs font-semibold text-[#334155] mb-1">
                          Approx. Past Volunteers Mobilized
                        </label>
                        <input
                          id="org-past-vols"
                          type="number"
                          min={0}
                          max={50000}
                          value={pastVolunteersCount}
                          onChange={(e) => setPastVolunteersCount(Number(e.target.value))}
                          className="w-full h-9 px-3 text-sm font-mono bg-white border border-[#94A3B8] rounded-[3px]"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="org-past-summary" className="block text-xs font-semibold text-[#334155] mb-1">
                        Summary of Past Cleanups (optional)
                      </label>
                      <textarea
                        id="org-past-summary"
                        rows={2}
                        value={pastDrivesSummary}
                        onChange={(e) => setPastDrivesSummary(e.target.value)}
                        placeholder="Describe locations, waste collected, or college/NGO events led..."
                        className="w-full px-3 py-2 text-sm bg-white border border-[#94A3B8] rounded-[3px]"
                      />
                    </div>

                    <div>
                      <label htmlFor="org-past-url" className="block text-xs font-semibold text-[#334155] mb-1">
                        Link to Past Photos or Activity Report (optional)
                      </label>
                      <input
                        id="org-past-url"
                        type="url"
                        value={pastActivityUrl}
                        onChange={(e) => {
                          setPastActivityUrl(e.target.value);
                          clearError('pastActivityUrl');
                        }}
                        placeholder="https://example.org/past-drive-report"
                        className="w-full h-9 px-3 text-sm bg-white border border-[#94A3B8] rounded-[3px]"
                      />
                      {errors.pastActivityUrl && (
                        <p className="mt-1 text-xs text-[#991B1B]">{errors.pastActivityUrl}</p>
                      )}
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="org-reference" className="block text-xs font-semibold text-[#334155] mb-1">
                    Club Coordinator / Community Leader Reference (optional)
                  </label>
                  <input
                    id="org-reference"
                    type="text"
                    value={referenceContact}
                    onChange={(e) => setReferenceContact(e.target.value)}
                    placeholder="e.g. Dr. Ramesh Babu (ANITS NSS Coordinator) · +91 94401 55210"
                    className="w-full h-9 px-3 text-sm bg-white border border-[#94A3B8] rounded-[3px]"
                  />
                </div>
              </fieldset>

              {/* Password & Application Note */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="auth-password" className="block text-xs font-semibold text-[#334155] mb-1">
                    Account Password <span className="text-[#991B1B]">*</span>
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearError('password');
                    }}
                    placeholder="Minimum 8 characters"
                    autoComplete="new-password"
                    className="w-full h-9 px-3 text-sm text-[#1E293B] border border-[#94A3B8] rounded-[3px]"
                  />
                  {errors.password && <p className="mt-1 text-xs text-[#991B1B]">{errors.password}</p>}
                </div>

                <div>
                  <label htmlFor="auth-note" className="block text-xs font-semibold text-[#334155] mb-1">
                    Additional Notes for Admin (optional)
                  </label>
                  <input
                    id="auth-note"
                    type="text"
                    value={applicationNote}
                    onChange={(e) => setApplicationNote(e.target.value)}
                    placeholder="Any extra context for review"
                    className="w-full h-9 px-3 text-sm text-[#1E293B] border border-[#94A3B8] rounded-[3px]"
                  />
                </div>
              </div>

              <p className="text-[11px] text-[#92400E] bg-[#FFFBEB] border border-[#FCD34D] p-2.5 leading-relaxed">
                New organizer applications start as <strong>Pending Approval</strong>. Once the Main
                Administrator verifies your dossier, you can submit drive proposals across Visakhapatnam.
              </p>

              <button
                type="submit"
                disabled={submitting || docUploading}
                className="w-full py-2.5 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] disabled:bg-[#94A3B8] rounded-[3px] cursor-pointer"
              >
                {submitting ? 'Submitting Organizer Application…' : 'Submit 4-Pillar Organizer Application'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
              {((roleTab !== 'admin' && mode === 'register') ||
                (roleTab === 'admin' && adminStatus?.canClaimFirstRunAdmin)) && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-semibold text-[#334155] mb-1">
                    Full Name <span className="text-[#991B1B]">*</span>
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={roleTab === 'admin' ? 'Central Administrator Name' : 'e.g. Sai Kiran Reddy'}
                    className="w-full h-10 px-3 text-sm text-[#1E293B] border border-[#94A3B8] rounded-[3px]"
                  />
                  {errors.name && <p className="mt-1 text-xs text-[#991B1B]">{errors.name}</p>}
                </div>
              )}

              {roleTab !== 'admin' && mode === 'register' && (
                <div>
                  <label htmlFor="auth-org" className="block text-xs font-semibold text-[#334155] mb-1">
                    School, Club, or Neighborhood (optional)
                  </label>
                  <input
                    id="auth-org"
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="e.g. Independent or ANITS Green Club"
                    className="w-full h-10 px-3 text-sm text-[#1E293B] border border-[#94A3B8] rounded-[3px]"
                  />
                  {errors.organization && (
                    <p className="mt-1 text-xs text-[#991B1B]">{errors.organization}</p>
                  )}
                </div>
              )}

              {!(roleTab === 'admin' && adminStatus?.envPasscodeConfigured) && (
                <div>
                  <label htmlFor="auth-email" className="block text-xs font-semibold text-[#334155] mb-1">
                    Email Address <span className="text-[#991B1B]">*</span>
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      roleTab === 'admin'
                        ? 'admin@greenactionhub.org'
                        : roleTab === 'organizer'
                          ? 'coordinator@anits.edu.in'
                          : 'volunteer@vizag-civic-demo.org'
                    }
                    autoComplete="email"
                    className="w-full h-10 px-3 text-sm text-[#1E293B] border border-[#94A3B8] rounded-[3px]"
                  />
                  {errors.email && <p className="mt-1 text-xs text-[#991B1B]">{errors.email}</p>}
                </div>
              )}

              <div>
                <label htmlFor="auth-password" className="block text-xs font-semibold text-[#334155] mb-1">
                  {roleTab === 'admin' && adminStatus?.envPasscodeConfigured
                    ? 'Administrator Passcode'
                    : 'Password'}{' '}
                  <span className="text-[#991B1B]">*</span>
                </label>
                <input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    roleTab === 'admin' && adminStatus?.envPasscodeConfigured
                      ? 'Enter server ADMIN_PASSCODE'
                      : mode === 'register' || adminStatus?.canClaimFirstRunAdmin
                        ? 'Minimum 8 characters'
                        : 'Enter password'
                  }
                  autoComplete={
                    mode === 'register' || adminStatus?.canClaimFirstRunAdmin
                      ? 'new-password'
                      : 'current-password'
                  }
                  className="w-full h-10 px-3 text-sm text-[#1E293B] border border-[#94A3B8] rounded-[3px]"
                />
                {errors.password && <p className="mt-1 text-xs text-[#991B1B]">{errors.password}</p>}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] disabled:bg-[#94A3B8] rounded-[3px] cursor-pointer"
              >
                {submitting
                  ? 'Processing…'
                  : roleTab === 'admin'
                    ? adminStatus?.canClaimFirstRunAdmin
                      ? 'Claim Main Administrator Account'
                      : 'Sign In as Main Administrator'
                    : roleTab === 'volunteer'
                      ? mode === 'login'
                        ? 'Sign In as Volunteer'
                        : 'Create Volunteer Account'
                      : 'Sign In as Organizer'}
              </button>
            </form>
          )}

          <p className="text-[11px] text-[#64748B] pt-2 border-t border-[#E2E8F0]">
            Your session token is held in memory only and cleared when you sign out or reload the
            page.
          </p>
        </div>
      </div>
    </div>
  );
}
