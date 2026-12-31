import type { ActiveView } from '../types/civic';

interface PortalFooterProps {
  onNavigate: (view: ActiveView) => void;
  onOpenCreateDrive: () => void;
}

export function PortalFooter({ onNavigate, onOpenCreateDrive }: PortalFooterProps) {
  return (
    <footer className="bg-[#0F2B46] text-[#E2E8F0] mt-20 border-t border-[#1E4266]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-[#1E4266]">
          <div className="md:col-span-5">
            <h2 className="font-serif text-xl font-bold text-white">Green Action Hub</h2>
            <p className="mt-3 text-sm text-[#CBD5E1] leading-relaxed max-w-md">
              A civic environmental stewardship directory for Visakhapatnam, Andhra Pradesh helping
              neighborhood associations, municipal wards, and student clubs schedule cleanup drives,
              track volunteer attendance, and publish verified waste recovery records.
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-sm font-semibold text-white mb-3">Portal Sections</h3>
            <ul className="space-y-2 text-sm text-[#CBD5E1]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('overview')}
                  className="hover:text-white hover:underline cursor-pointer"
                >
                  Overview
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('drives')}
                  className="hover:text-white hover:underline cursor-pointer"
                >
                  Cleanup Drives Directory
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('hotspots')}
                  className="hover:text-white hover:underline cursor-pointer"
                >
                  Pollution Hotspot Map
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('impact')}
                  className="hover:text-white hover:underline cursor-pointer"
                >
                  Completed Impact Gallery
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="hover:text-white hover:underline cursor-pointer"
                >
                  Admin Console
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-sm font-semibold text-white mb-3">Public Data & Stewardship Notice</h3>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">
              This directory is seeded with sample cleanup drives across Visakhapatnam coastal,
              hill park, and campus corridors alongside verified organizer governance records.
            </p>
            <button
              type="button"
              onClick={onOpenCreateDrive}
              className="mt-4 inline-flex items-center px-4 py-2 text-sm font-semibold text-white border border-[#94A3B8] hover:bg-[#1B3F63] rounded-[3px] transition-colors cursor-pointer"
            >
              Submit a Cleanup Drive
            </button>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#CBD5E1]">
          <p>Green Action Hub · Visakhapatnam, Andhra Pradesh Environmental Cleanup Coordination</p>
          <p>Persistent Express Document Store · Civic Stewardship Ledger</p>
        </div>
      </div>
    </footer>
  );
}
