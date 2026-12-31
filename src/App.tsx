/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ApiError,
  bootstrapAdminApi,
  createDriveApi,
  deleteDriveApi,
  fetchPortalSnapshot,
  loginAdminApi,
  loginOrganizerApi,
  logoutOrganizerApi,
  registerAccountApi,
  registerVolunteerApi,
  removeVolunteerApi,
  submitImpactReportApi,
  updateDriveApi,
  updateVolunteerStatusApi,
} from './api/civicApi';
import { AdminDashboardSection } from './components/AdminDashboardSection';
import { CreateDriveModal } from './components/CreateDriveModal';
import { DriveDetailModal } from './components/DriveDetailModal';
import { DriveQrPosterModal } from './components/DriveQrPosterModal';
import { DrivesSection } from './components/DrivesSection';
import { HotspotPredictorSection } from './components/HotspotPredictorSection';
import { ImpactDetailModal } from './components/ImpactDetailModal';
import { ImpactSection } from './components/ImpactSection';
import { OrganizerAuthModal } from './components/OrganizerAuthModal';
import { OrganizerDashboardSection } from './components/OrganizerDashboardSection';
import { OverviewSection } from './components/OverviewSection';
import { PortalFooter } from './components/PortalFooter';
import { PortalHeader } from './components/PortalHeader';
import { QrCheckInModal } from './components/QrCheckInModal';
import { RecordImpactModal } from './components/RecordImpactModal';
import { ShareDriveModal } from './components/ShareDriveModal';
import { VolunteersSection } from './components/VolunteersSection';
import type {
  AccountRegisterInput,
  ActiveView,
  AttendanceStatus,
  CleanupDrive,
  CreateDriveInput,
  CreateImpactInput,
  CreateVolunteerInput,
  DriveStatus,
  ImpactReport,
  OrganizerLoginInput,
  UserProfile,
  UserRole,
  VolunteerRegistration,
} from './types/civic';
import { computePortalMetrics } from './utils/civicLogic';

const LOCAL_CACHE_KEY = 'green_action_hub_portal_cache_v1';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [drives, setDrives] = useState<CleanupDrive[]>([]);
  const [volunteers, setVolunteers] = useState<VolunteerRegistration[]>([]);
  const [impactReports, setImpactReports] = useState<ImpactReport[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Auth state strictly held in React memory (never persisted to localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [organizer, setOrganizer] = useState<UserProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialRole, setAuthInitialRole] = useState<UserRole>('organizer');
  const [authReason, setAuthReason] = useState<string | null>(null);
  const [pendingActionAfterAuth, setPendingActionAfterAuth] = useState<'create-drive' | 'record-impact' | null>(null);

  // Modals & cross-section selection state
  const [createDriveOpen, setCreateDriveOpen] = useState(false);
  const [selectedDriveDetail, setSelectedDriveDetail] = useState<CleanupDrive | null>(null);
  const [shareDrive, setShareDrive] = useState<CleanupDrive | null>(null);
  const [selectedImpactDetail, setSelectedImpactDetail] = useState<ImpactReport | null>(null);
  const [recordImpactOpen, setRecordImpactOpen] = useState(false);
  const [impactPreselectedDriveId, setImpactPreselectedDriveId] = useState<string | null>(null);
  const [volunteerPreselectedDriveId, setVolunteerPreselectedDriveId] = useState<string | null>(null);
  const [drivesInitialLocality, setDrivesInitialLocality] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [qrPosterDrive, setQrPosterDrive] = useState<CleanupDrive | null>(null);
  const [qrCheckInState, setQrCheckInState] = useState<{
    refCode: string;
    qrToken: string;
    driveTitle?: string;
  } | null>(null);
  const [analyticsRefreshSignal, setAnalyticsRefreshSignal] = useState(0);

  const deepLinkAppliedRef = useRef(false);

  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const persistCache = useCallback(
    (
      nextDrives: CleanupDrive[],
      nextVolunteers: VolunteerRegistration[],
      nextReports: ImpactReport[],
    ) => {
      try {
        window.localStorage.setItem(
          LOCAL_CACHE_KEY,
          JSON.stringify({
            drives: nextDrives,
            volunteers: nextVolunteers,
            impactReports: nextReports,
          }),
        );
      } catch {
        // Ignore storage quota or privacy-mode errors
      }
    },
    [],
  );

  const loadPortal = useCallback(async (tokenOverride?: string | null) => {
    setLoading(true);
    setLoadError(null);
    const activeToken = tokenOverride !== undefined ? tokenOverride : authToken;
    try {
      const snapshot = await fetchPortalSnapshot(activeToken);
      setDrives(snapshot.drives);
      setVolunteers(snapshot.volunteers);
      setImpactReports(snapshot.impactReports);
      persistCache(snapshot.drives, snapshot.volunteers, snapshot.impactReports);
    } catch (err) {
      // Fallback gracefully to last cached snapshot if server unreachable
      try {
        const raw = window.localStorage.getItem(LOCAL_CACHE_KEY);
        if (raw) {
          const cached = JSON.parse(raw);
          if (Array.isArray(cached.drives)) {
            setDrives(cached.drives);
            setVolunteers(Array.isArray(cached.volunteers) ? cached.volunteers : []);
            setImpactReports(Array.isArray(cached.impactReports) ? cached.impactReports : []);
            setLoadError('Showing cached local data while the server reconnects.');
            setLoading(false);
            return;
          }
        }
      } catch {
        // Ignore invalid cache
      }
      setLoadError(
        err instanceof Error ? err.message : 'Unable to load environmental records from server.',
      );
    } finally {
      setLoading(false);
    }
  }, [persistCache, authToken]);

  useEffect(() => {
    void loadPortal();
    // Initial load only; subsequent reloads pass explicit token override on auth changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle shareable deep links & QR attendance scans
  useEffect(() => {
    if (loading || deepLinkAppliedRef.current || drives.length === 0) return;
    deepLinkAppliedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const refCode = params.get('drive')?.trim().toUpperCase();
    if (!refCode) return;
    const target = drives.find((d) => d.refCode.toUpperCase() === refCode);

    const qrParam = params.get('qr')?.trim();
    if (qrParam) {
      setQrCheckInState({
        refCode,
        qrToken: qrParam,
        driveTitle: target?.title,
      });
      return;
    }

    if (!target) return;
    const action = params.get('action')?.trim().toLowerCase();
    if (action === 'register') {
      setVolunteerPreselectedDriveId(target._id);
      setActiveView('volunteers');
    } else {
      setSelectedDriveDetail(target);
      setActiveView('drives');
    }
  }, [loading, drives]);

  const metrics = useMemo(
    () => computePortalMetrics(drives, volunteers, impactReports),
    [drives, volunteers, impactReports],
  );

  const ownedDrives = useMemo(() => {
    if (!organizer) return [];
    if (organizer.role === 'admin') return drives;
    return drives.filter((d) => d.organizerId && d.organizerId === organizer._id);
  }, [drives, organizer]);

  const handleNavigate = (view: ActiveView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openAuth = useCallback((role: UserRole = 'organizer', reason: string | null = null) => {
    setAuthInitialRole(role);
    setAuthReason(reason);
    setAuthModalOpen(true);
  }, []);

  const openOrganizerAuth = useCallback(
    (reason: string | null = null) => {
      openAuth('organizer', reason);
    },
    [openAuth],
  );

  const handleAuthFailure = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) {
        setAuthToken(null);
        setOrganizer(null);
        openAuth('organizer', 'Your session has expired. Please sign in again.');
      }
    },
    [openAuth],
  );

  const handleOpenCreateDrive = () => {
    if (!authToken || !organizer) {
      setPendingActionAfterAuth('create-drive');
      openAuth(
        'organizer',
        'Sign in or apply as a Community Organizer to submit a cleanup drive proposal.',
      );
      return;
    }
    if (organizer.role === 'volunteer') {
      setPendingActionAfterAuth('create-drive');
      openAuth(
        'organizer',
        'You are signed in as a Volunteer. Apply or sign in as a Community Organizer to propose cleanup drives.',
      );
      return;
    }
    if (organizer.role === 'organizer' && organizer.approvalStatus !== 'approved') {
      handleNavigate('dashboard');
      return;
    }
    setCreateDriveOpen(true);
  };

  const handleRegisterForDrive = (driveId: string) => {
    setVolunteerPreselectedDriveId(driveId);
    handleNavigate('volunteers');
  };

  const handleOpenRecordImpact = (driveId: string | null = null) => {
    if (!authToken || !organizer) {
      setImpactPreselectedDriveId(driveId);
      setPendingActionAfterAuth('record-impact');
      openAuth(
        'organizer',
        'Sign in as the owning organizer (or Main Administrator) to submit or update a cleanup impact report.',
      );
      return;
    }
    if (organizer.role === 'volunteer') {
      openAuth(
        'organizer',
        'Only approved Community Organizers or the Main Administrator can submit impact reports.',
      );
      return;
    }
    if (organizer.role === 'organizer' && organizer.approvalStatus !== 'approved') {
      handleNavigate('dashboard');
      return;
    }
    setImpactPreselectedDriveId(driveId);
    setRecordImpactOpen(true);
  };

  const applyAuthenticatedUser = (user: UserProfile, token: string) => {
    setAuthToken(token);
    setOrganizer(user);
    void loadPortal(token);
    setAnalyticsRefreshSignal((n) => n + 1);

    const pending = pendingActionAfterAuth;
    setPendingActionAfterAuth(null);

    if (user.role === 'admin') {
      if (pending === 'create-drive') {
        setCreateDriveOpen(true);
      } else if (pending === 'record-impact') {
        setRecordImpactOpen(true);
      } else {
        setActiveView('admin');
      }
      return;
    }

    if (user.role === 'organizer') {
      if (user.approvalStatus === 'approved' && pending === 'create-drive') {
        setCreateDriveOpen(true);
      } else if (user.approvalStatus === 'approved' && pending === 'record-impact') {
        setRecordImpactOpen(true);
      } else {
        setActiveView('dashboard');
      }
      return;
    }

    // Volunteer role
    setActiveView('volunteers');
  };

  const handleLogin = async (payload: OrganizerLoginInput): Promise<UserProfile> => {
    const res = await loginOrganizerApi(payload);
    applyAuthenticatedUser(res.organizer, res.token);
    return res.organizer;
  };

  const handleRegisterAccount = async (payload: AccountRegisterInput): Promise<UserProfile> => {
    const res = await registerAccountApi(payload);
    applyAuthenticatedUser(res.user, res.token);
    return res.user;
  };

  const handleAdminLogin = async (payload: {
    email?: string;
    password: string;
  }): Promise<UserProfile> => {
    const res = await loginAdminApi(payload);
    applyAuthenticatedUser(res.user, res.token);
    return res.user;
  };

  const handleAdminBootstrap = async (payload: {
    name: string;
    email: string;
    password: string;
  }): Promise<UserProfile> => {
    const res = await bootstrapAdminApi(payload);
    applyAuthenticatedUser(res.user, res.token);
    return res.user;
  };

  const handleOrganizerLogout = async () => {
    const token = authToken;
    setAuthToken(null);
    setOrganizer(null);
    setPendingActionAfterAuth(null);
    if (activeView === 'admin' || activeView === 'dashboard') {
      setActiveView('overview');
    }
    void loadPortal(null);
    if (token) {
      try {
        await logoutOrganizerApi(token);
      } catch {
        // Ignore network errors on sign-out after clearing local memory
      }
    }
  };

  const handleCreateDrive = async (payload: CreateDriveInput): Promise<CleanupDrive> => {
    if (!authToken) {
      openOrganizerAuth('Please sign in as an organizer to create a cleanup drive.');
      throw new Error('Organizer authentication required.');
    }
    try {
      const created = await createDriveApi(payload, authToken);
      setDrives((prev) => {
        const next = [created, ...prev];
        persistCache(next, volunteers, impactReports);
        return next;
      });
      setActiveView('drives');
      setAnalyticsRefreshSignal((n) => n + 1);
      return created;
    } catch (err) {
      handleAuthFailure(err);
      throw err;
    }
  };

  const handleUpdateDriveStatus = async (driveId: string, status: DriveStatus): Promise<void> => {
    if (!authToken) {
      openOrganizerAuth('Please sign in as the drive organizer to change its status.');
      throw new Error('Organizer authentication required.');
    }
    try {
      const updated = await updateDriveApi(driveId, { status }, authToken);
      setDrives((prev) => {
        const next = prev.map((d) => (d._id === driveId ? updated : d));
        persistCache(next, volunteers, impactReports);
        return next;
      });
    } catch (err) {
      handleAuthFailure(err);
      throw err;
    }
  };

  const handleDeleteDrive = async (driveId: string): Promise<void> => {
    if (!authToken) {
      openOrganizerAuth('Please sign in as the drive organizer to delete this drive.');
      throw new Error('Organizer authentication required.');
    }
    try {
      await deleteDriveApi(driveId, authToken);
      const nextDrives = drives.filter((d) => d._id !== driveId);
      const nextVols = volunteers.filter((v) => v.driveId !== driveId);
      const nextReports = impactReports.filter((r) => r.driveId !== driveId);
      setDrives(nextDrives);
      setVolunteers(nextVols);
      setImpactReports(nextReports);
      persistCache(nextDrives, nextVols, nextReports);
    } catch (err) {
      handleAuthFailure(err);
      throw err;
    }
  };

  const handleRegisterVolunteer = async (
    payload: CreateVolunteerInput,
  ): Promise<VolunteerRegistration> => {
    const created = await registerVolunteerApi(payload);
    setVolunteers((prev) => {
      const next = [created, ...prev];
      persistCache(drives, next, impactReports);
      return next;
    });
    return created;
  };

  const handleUpdateVolunteerStatus = async (
    id: string,
    status: AttendanceStatus,
  ): Promise<void> => {
    if (!authToken) {
      openOrganizerAuth('Please sign in as the drive organizer to update attendance.');
      throw new Error('Organizer authentication required.');
    }
    try {
      const updated = await updateVolunteerStatusApi(id, status, authToken);
      setVolunteers((prev) => {
        const next = prev.map((v) => (v._id === id ? updated : v));
        persistCache(drives, next, impactReports);
        return next;
      });
    } catch (err) {
      handleAuthFailure(err);
      throw err;
    }
  };

  const handleRemoveVolunteer = async (id: string): Promise<void> => {
    if (!authToken) {
      openOrganizerAuth('Please sign in as the drive organizer to remove a volunteer.');
      throw new Error('Organizer authentication required.');
    }
    try {
      await removeVolunteerApi(id, authToken);
      setVolunteers((prev) => {
        const next = prev.filter((v) => v._id !== id);
        persistCache(drives, next, impactReports);
        return next;
      });
    } catch (err) {
      handleAuthFailure(err);
      throw err;
    }
  };

  const handleSubmitImpact = async (payload: CreateImpactInput): Promise<ImpactReport> => {
    if (!authToken) {
      openOrganizerAuth('Please sign in as the drive organizer to publish an impact report.');
      throw new Error('Organizer authentication required.');
    }
    try {
      const created = await submitImpactReportApi(payload, authToken);
      const snapshot = await fetchPortalSnapshot(authToken);
      setDrives(snapshot.drives);
      setVolunteers(snapshot.volunteers);
      setImpactReports(snapshot.impactReports);
      persistCache(snapshot.drives, snapshot.volunteers, snapshot.impactReports);
      setActiveView('impact');
      setAnalyticsRefreshSignal((n) => n + 1);
      return created;
    } catch (err) {
      handleAuthFailure(err);
      throw err;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#1E293B]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#0F2B46] focus:text-white focus:text-sm focus:font-semibold"
      >
        Skip to main content
      </a>

      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <PortalHeader
        activeView={activeView}
        organizer={organizer}
        onNavigate={handleNavigate}
        onOpenAuth={(role) => openAuth(role ?? 'organizer', null)}
        onOpenCreateDrive={handleOpenCreateDrive}
        onLogout={() => void handleOrganizerLogout()}
      />

      <main id="main-content" className="flex-1">
        {loading ? (
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
            <div className="h-64 bg-[#E2E8F0] animate-pulse" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="h-24 bg-[#E2E8F0] animate-pulse" />
              <div className="h-24 bg-[#E2E8F0] animate-pulse" />
              <div className="h-24 bg-[#E2E8F0] animate-pulse" />
              <div className="h-24 bg-[#E2E8F0] animate-pulse" />
            </div>
          </div>
        ) : (
          <>
            {loadError && (
              <div
                role="alert"
                className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-6"
              >
                <div className="p-4 bg-[#FEF2F2] border border-[#FCA5A5] text-sm text-[#991B1B] flex items-center justify-between gap-4">
                  <span>{loadError}</span>
                  <button
                    type="button"
                    onClick={() => void loadPortal()}
                    className="px-3 py-1 text-xs font-semibold border border-[#991B1B] rounded-[3px] hover:bg-[#FEE2E2] cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              </div>
            )}

            {activeView === 'overview' && (
              <OverviewSection
                drives={drives}
                impactReports={impactReports}
                metrics={metrics}
                onNavigate={handleNavigate}
                onOpenCreateDrive={handleOpenCreateDrive}
                onRegisterForDrive={handleRegisterForDrive}
                onSelectDriveDetail={setSelectedDriveDetail}
                onShareDrive={setShareDrive}
                onSelectImpactDetail={setSelectedImpactDetail}
              />
            )}

            {activeView === 'drives' && (
              <DrivesSection
                drives={drives}
                metrics={metrics}
                organizer={organizer}
                onOpenCreateDrive={handleOpenCreateDrive}
                onRegisterForDrive={handleRegisterForDrive}
                onSelectDriveDetail={setSelectedDriveDetail}
                onRecordImpactForDrive={(id) => handleOpenRecordImpact(id)}
                onShareDrive={setShareDrive}
                onRequireOrganizerAuth={openOrganizerAuth}
                onUpdateDriveStatus={handleUpdateDriveStatus}
                onDeleteDrive={handleDeleteDrive}
                initialLocalityFilter={drivesInitialLocality}
                onClearInitialLocalityFilter={() => setDrivesInitialLocality(null)}
              />
            )}

            {activeView === 'hotspots' && (
              <HotspotPredictorSection
                drives={drives}
                impactReports={impactReports}
                mapsQuotaExceeded={mapsQuotaExceeded}
                onScheduleCleanup={handleOpenCreateDrive}
                onBrowseDrivesByLocality={(locality) => {
                  setDrivesInitialLocality(locality);
                  handleNavigate('drives');
                }}
              />
            )}

            {activeView === 'volunteers' && (
              <VolunteersSection
                drives={drives}
                volunteers={volunteers}
                metrics={metrics}
                organizer={organizer}
                authToken={authToken}
                preselectedDriveId={volunteerPreselectedDriveId}
                onClearPreselectedDrive={() => setVolunteerPreselectedDriveId(null)}
                onShareDrive={setShareDrive}
                onRequireOrganizerAuth={openOrganizerAuth}
                onRegisterVolunteer={handleRegisterVolunteer}
                onUpdateVolunteerStatus={handleUpdateVolunteerStatus}
                onRemoveVolunteer={handleRemoveVolunteer}
              />
            )}

            {activeView === 'impact' && (
              <ImpactSection
                impactReports={impactReports}
                metrics={metrics}
                onOpenRecordImpact={() => handleOpenRecordImpact(null)}
                onSelectImpactDetail={setSelectedImpactDetail}
              />
            )}

            {activeView === 'dashboard' && (
              <OrganizerDashboardSection
                organizer={organizer}
                authToken={authToken}
                ownedDrives={ownedDrives}
                refreshSignal={analyticsRefreshSignal}
                onOpenOrganizerAuth={openOrganizerAuth}
                onOpenCreateDrive={handleOpenCreateDrive}
                onOpenDriveQr={setQrPosterDrive}
                onRecordImpactForDrive={(id) => handleOpenRecordImpact(id)}
                onSelectDriveDetail={setSelectedDriveDetail}
                onRefreshPortal={loadPortal}
              />
            )}

            {activeView === 'admin' && (
              <AdminDashboardSection
                currentUser={organizer}
                authToken={authToken}
                impactReports={impactReports}
                refreshSignal={analyticsRefreshSignal}
                onOpenRoleAuth={(role, reason) => openAuth(role, reason ?? null)}
                onSelectDriveDetail={setSelectedDriveDetail}
                onRefreshPortal={loadPortal}
              />
            )}
          </>
        )}
      </main>

      <PortalFooter
        onNavigate={handleNavigate}
        onOpenCreateDrive={handleOpenCreateDrive}
      />

      <OrganizerAuthModal
        open={authModalOpen}
        initialRole={authInitialRole}
        reason={authReason}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthReason(null);
          setPendingActionAfterAuth(null);
        }}
        onLogin={handleLogin}
        onRegisterAccount={handleRegisterAccount}
        onAdminLogin={handleAdminLogin}
        onAdminBootstrap={handleAdminBootstrap}
      />

      <CreateDriveModal
        open={createDriveOpen}
        organizer={organizer}
        onClose={() => setCreateDriveOpen(false)}
        onCreateDrive={handleCreateDrive}
      />

      <DriveDetailModal
        drive={selectedDriveDetail}
        volunteers={volunteers}
        organizer={organizer}
        onClose={() => setSelectedDriveDetail(null)}
        onRegisterForDrive={handleRegisterForDrive}
        onRecordImpactForDrive={(id) => handleOpenRecordImpact(id)}
        onShareDrive={setShareDrive}
        onOpenDriveQr={setQrPosterDrive}
      />

      <ShareDriveModal
        drive={shareDrive}
        onClose={() => setShareDrive(null)}
      />

      <DriveQrPosterModal
        drive={qrPosterDrive}
        authToken={authToken}
        onClose={() => setQrPosterDrive(null)}
        onDriveUpdated={(updated) => {
          setDrives((prev) => {
            const next = prev.map((d) => (d._id === updated._id ? updated : d));
            persistCache(next, volunteers, impactReports);
            return next;
          });
          setAnalyticsRefreshSignal((n) => n + 1);
        }}
        onOpenSelfCheckIn={(refCode, qrToken, driveTitle) => {
          setQrPosterDrive(null);
          setQrCheckInState({ refCode, qrToken, driveTitle });
        }}
      />

      <QrCheckInModal
        open={Boolean(qrCheckInState)}
        refCode={qrCheckInState?.refCode ?? ''}
        qrToken={qrCheckInState?.qrToken ?? ''}
        driveTitle={qrCheckInState?.driveTitle}
        onClose={() => setQrCheckInState(null)}
        onSuccess={() => {
          void loadPortal();
          setAnalyticsRefreshSignal((n) => n + 1);
        }}
      />

      <RecordImpactModal
        open={recordImpactOpen}
        drives={ownedDrives}
        preselectedDriveId={impactPreselectedDriveId}
        authToken={authToken}
        onClose={() => {
          setRecordImpactOpen(false);
          setImpactPreselectedDriveId(null);
        }}
        onSubmitImpact={handleSubmitImpact}
      />

      <ImpactDetailModal
        report={selectedImpactDetail}
        onClose={() => setSelectedImpactDetail(null)}
      />
    </div>
  );
}
