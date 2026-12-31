import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { ActiveView, UserProfile, UserRole } from '../types/civic';

interface PortalHeaderProps {
  activeView: ActiveView;
  organizer: UserProfile | null;
  onNavigate: (view: ActiveView) => void;
  onOpenAuth: (role?: UserRole) => void;
  onOpenCreateDrive: () => void;
  onLogout: () => void;
}

function getRoleLabel(user: UserProfile): string {
  if (user.role === 'admin') return 'Main Administrator';
  if (user.role === 'volunteer') return 'Volunteer';
  if (user.approvalStatus === 'pending') return 'Organizer (Pending Approval)';
  if (user.approvalStatus === 'rejected') return 'Organizer (Rejected)';
  return 'Community Organizer';
}

export function PortalHeader({
  activeView,
  organizer,
  onNavigate,
  onOpenAuth,
  onOpenCreateDrive,
  onLogout,
}: PortalHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const isAdmin = organizer?.role === 'admin';
  const navItems: ReadonlyArray<{ id: ActiveView; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'drives', label: 'Drives' },
    { id: 'hotspots', label: 'Hotspot Map' },
    { id: 'impact', label: 'Impact' },
    isAdmin
      ? { id: 'admin', label: 'Admin Console' }
      : { id: 'dashboard', label: 'Organizer Hub' },
  ];

  const handleNav = (view: ActiveView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-[#D5DCE4]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleNav('overview')}
          className="font-serif text-xl font-bold tracking-tight text-[#0F2B46] hover:text-[#166534] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Green Action Hub
        </button>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative h-16 inline-flex items-center text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#0F2B46] font-semibold'
                    : 'text-[#475569] hover:text-[#0F2B46]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#166534]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Sign In / Account menu */}
        <div className="flex items-center gap-2 shrink-0 relative">
          {organizer ? (
            <div className="hidden sm:block relative">
              <button
                type="button"
                aria-expanded={accountMenuOpen}
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                className="inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-[#0F2B46] hover:bg-[#1B3F63] rounded-[3px] transition-colors whitespace-nowrap shrink-0 max-w-[190px] truncate cursor-pointer"
              >
                {organizer.name}
              </button>
              {accountMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white border border-[#94A3B8] shadow-sm py-2 z-50">
                  <div className="px-4 py-2 border-b border-[#E2E8F0]">
                    <p className="text-xs font-semibold text-[#0F2B46] truncate">{organizer.name}</p>
                    <p className="text-[11px] font-medium text-[#166534] truncate">
                      {getRoleLabel(organizer)}
                    </p>
                    <p className="text-[11px] text-[#475569] truncate">{organizer.organization}</p>
                    <p className="text-[11px] text-[#64748B] truncate">{organizer.email}</p>
                  </div>

                  {organizer.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => handleNav('admin')}
                      className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F2B46] hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      Main Admin Console
                    </button>
                  )}

                  {(organizer.role === 'organizer' || organizer.role === 'admin') && (
                    <button
                      type="button"
                      onClick={() => handleNav('dashboard')}
                      className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F2B46] hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      Organizer Hub
                    </button>
                  )}

                  {organizer.role === 'volunteer' && (
                    <button
                      type="button"
                      onClick={() => handleNav('volunteers')}
                      className="w-full text-left px-4 py-2 text-xs font-semibold text-[#0F2B46] hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      My Drives &amp; Points
                    </button>
                  )}

                  {((organizer.role === 'organizer' && organizer.approvalStatus === 'approved') ||
                    organizer.role === 'admin') && (
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onOpenCreateDrive();
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-semibold text-[#166534] hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      {organizer.role === 'admin' ? 'Publish Drive' : 'Submit Drive Proposal'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer border-t border-[#E2E8F0] mt-1"
                  >
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('organizer')}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-[3px] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 text-[#0F2B46] border border-[#D5DCE4] rounded-[3px] hover:bg-[#F1F5F9] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden bg-white border-t border-[#D5DCE4] px-4 py-3 space-y-1"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full text-left px-3 py-3 text-sm font-medium rounded-[3px] transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#EEF5F0] text-[#14532D] font-semibold'
                    : 'text-[#1E293B] hover:bg-[#F1F5F9]'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          {organizer ? (
            <div className="pt-2 mt-2 border-t border-[#E2E8F0] space-y-2">
              <div className="px-3 text-xs text-[#475569]">
                Signed in as <strong className="text-[#0F2B46]">{organizer.name}</strong>
                <span className="block text-[11px] text-[#166534] font-medium">
                  {getRoleLabel(organizer)}
                </span>
              </div>
              {organizer.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => handleNav('dashboard')}
                  className="w-full px-4 py-2 text-sm font-semibold text-[#0F2B46] border border-[#94A3B8] rounded-[3px] cursor-pointer"
                >
                  Organizer Hub View
                </button>
              )}
              {((organizer.role === 'organizer' && organizer.approvalStatus === 'approved') ||
                organizer.role === 'admin') && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenCreateDrive();
                  }}
                  className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-[#166534] rounded-[3px] cursor-pointer"
                >
                  {organizer.role === 'admin' ? 'Publish Drive' : 'Submit Drive Proposal'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onLogout();
                }}
                className="w-full px-4 py-2.5 text-sm font-semibold text-[#991B1B] border border-[#FCA5A5] rounded-[3px] cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <div className="pt-2 mt-2 border-t border-[#E2E8F0] grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth('organizer');
                }}
                className="w-full px-4 py-3 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-[3px] transition-colors cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate('admin');
                }}
                className="w-full px-4 py-2.5 text-sm font-semibold text-[#0F2B46] border border-[#94A3B8] rounded-[3px] cursor-pointer"
              >
                Admin Console
              </button>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}
