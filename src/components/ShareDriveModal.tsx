import { useEffect, useState } from 'react';
import { Check, Copy, Mail, Share2, X } from 'lucide-react';
import type { CleanupDrive } from '../types/civic';
import { buildDriveShareCaption, buildDriveShareUrl } from '../utils/civicLogic';

interface ShareDriveModalProps {
  drive: CleanupDrive | null;
  onClose: () => void;
}

export function ShareDriveModal({ drive, onClose }: ShareDriveModalProps) {
  const [linkMode, setLinkMode] = useState<'register' | 'details'>('register');
  const [copiedState, setCopiedState] = useState<'none' | 'link' | 'instagram'>('none');

  useEffect(() => {
    if (!drive) return;
    setCopiedState('none');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drive, onClose]);

  if (!drive) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const shareUrl = buildDriveShareUrl(origin, drive.refCode, linkMode);
  const caption = buildDriveShareCaption(drive, shareUrl);

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(caption)}`;
  const xHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    `Join "${drive.title}" (${drive.refCode}) on ${drive.date} at ${drive.locality}. Sign up:`,
  )}&url=${encodeURIComponent(shareUrl)}`;
  const facebookHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
  const mailHref = `mailto:?subject=${encodeURIComponent(
    `Cleanup Drive Invitation: ${drive.title} (${drive.refCode})`,
  )}&body=${encodeURIComponent(caption)}`;

  const copyText = async (text: string, type: 'link' | 'instagram') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedState(type);
      setTimeout(() => setCopiedState('none'), 2800);
    } catch {
      // Fallback via temporary textarea if clipboard permission is restricted
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedState(type);
      setTimeout(() => setCopiedState('none'), 2800);
    }
  };

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: `${drive.title} (${drive.refCode})`,
        text: caption,
        url: shareUrl,
      });
    } catch {
      // User cancelled share sheet
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#091D30]/60 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-drive-title"
    >
      <div className="bg-white border border-[#94A3B8] w-full max-w-lg">
        <div className="bg-[#0F2B46] text-white px-6 py-4 flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-[#CBD5E1]">{drive.refCode} · Share Link</p>
            <h2 id="share-drive-title" className="font-serif text-xl font-bold mt-1">
              Share {drive.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="p-1.5 text-[#CBD5E1] hover:text-white hover:bg-[#1B3F63] rounded-[3px] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Toggle between direct volunteer form link vs drive details link */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#334155]">Link destination:</span>
            <div className="inline-flex bg-[#F1F5F9] p-0.5 border border-[#CBD5E1] rounded-[3px]">
              <button
                type="button"
                aria-pressed={linkMode === 'register'}
                onClick={() => setLinkMode('register')}
                className={`px-3 py-1 text-xs font-semibold rounded-[2px] cursor-pointer ${
                  linkMode === 'register' ? 'bg-[#0F2B46] text-white' : 'text-[#334155]'
                }`}
              >
                Volunteer Sign-up Form
              </button>
              <button
                type="button"
                aria-pressed={linkMode === 'details'}
                onClick={() => setLinkMode('details')}
                className={`px-3 py-1 text-xs font-semibold rounded-[2px] cursor-pointer ${
                  linkMode === 'details' ? 'bg-[#0F2B46] text-white' : 'text-[#334155]'
                }`}
              >
                Drive Details
              </button>
            </div>
          </div>

          {/* Direct copy link field */}
          <div>
            <label htmlFor="share-url-input" className="block text-xs font-semibold text-[#334155] mb-1.5">
              Shareable Link
            </label>
            <div className="flex gap-2">
              <input
                id="share-url-input"
                type="text"
                readOnly
                value={shareUrl}
                className="flex-1 h-10 px-3 text-xs font-mono text-[#0F2B46] bg-[#F8FAFC] border border-[#94A3B8] rounded-[3px]"
              />
              <button
                type="button"
                onClick={() => void copyText(shareUrl, 'link')}
                className="inline-flex items-center gap-1.5 px-4 h-10 text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-[3px] whitespace-nowrap cursor-pointer"
              >
                {copiedState === 'link' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedState === 'link' ? 'Copied' : 'Copy Link'}
              </button>
            </div>
          </div>

          {/* Social Channels Grid */}
          <div>
            <p className="text-xs font-semibold text-[#334155] mb-2">Share on Social Media</p>
            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-[3px] transition-colors"
              >
                WhatsApp
              </a>

              <button
                type="button"
                onClick={() => void copyText(caption, 'instagram')}
                className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0F2B46] bg-white border border-[#94A3B8] hover:bg-[#F1F5F9] rounded-[3px] transition-colors cursor-pointer"
              >
                {copiedState === 'instagram' ? <Check className="w-3.5 h-3.5 text-[#166534]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedState === 'instagram' ? 'Copied for Instagram' : 'Copy for Instagram'}
              </button>

              <a
                href={xHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0F2B46] bg-white border border-[#94A3B8] hover:bg-[#F1F5F9] rounded-[3px] transition-colors"
              >
                Share on X
              </a>

              <a
                href={facebookHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0F2B46] bg-white border border-[#94A3B8] hover:bg-[#F1F5F9] rounded-[3px] transition-colors"
              >
                Facebook
              </a>

              <a
                href={mailHref}
                className={`flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0F2B46] bg-white border border-[#94A3B8] hover:bg-[#F1F5F9] rounded-[3px] transition-colors ${
                  canNativeShare ? 'col-span-2 sm:col-span-1' : 'col-span-2'
                }`}
              >
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                Email Invite
              </a>

              {canNativeShare && (
                <button
                  type="button"
                  onClick={() => void handleNativeShare()}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0F2B46] bg-white border border-[#94A3B8] hover:bg-[#F1F5F9] rounded-[3px] transition-colors cursor-pointer col-span-2 sm:col-span-1"
                >
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                  More Apps
                </button>
              )}
            </div>
            {copiedState === 'instagram' && (
              <p role="status" className="mt-2 text-xs text-[#166534]">
                Caption &amp; link copied — paste it into your Instagram Story link sticker, bio, or post caption.
              </p>
            )}
          </div>

          {/* Caption preview */}
          <div>
            <p className="text-xs font-semibold text-[#334155] mb-1">Message Preview</p>
            <pre className="p-3 bg-[#F8FAFC] border border-[#D5DCE4] text-[11px] font-sans text-[#334155] whitespace-pre-wrap leading-relaxed">
              {caption}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
