import { useState } from 'react';
import { Columns2, SlidersHorizontal } from 'lucide-react';
import { SafeImage } from './SafeImage';

interface BeforeAfterViewerProps {
  beforeUrl?: string;
  afterUrl?: string;
  beforeCaption?: string;
  afterCaption?: string;
  title: string;
  subtitle?: string;
}

export function BeforeAfterViewer({
  beforeUrl,
  afterUrl,
  beforeCaption,
  afterCaption,
  title,
  subtitle,
}: BeforeAfterViewerProps) {
  const [mode, setMode] = useState<'slider' | 'side-by-side'>('slider');
  const [position, setPosition] = useState(50);

  const hasBoth = Boolean(beforeUrl && afterUrl);

  if (!hasBoth) {
    const singleUrl = afterUrl || beforeUrl;
    const singleLabel = afterUrl ? 'After Cleanup' : 'Before Cleanup';
    const singleCaption = afterUrl ? afterCaption : beforeCaption;
    return (
      <div className="space-y-2">
        <div className="relative aspect-[16/9] bg-[#E8EEF3] overflow-hidden border-b border-[#E2E8F0]">
          <SafeImage
            src={singleUrl}
            alt={`${title} — ${singleLabel}`}
            fallbackTitle={title}
            fallbackSubtitle={subtitle}
            className="w-full h-full object-cover"
          />
          <span className="absolute top-3 left-3 bg-[#0F2B46]/90 text-white text-[11px] font-semibold px-2.5 py-1">
            {singleLabel}
          </span>
        </div>
        {singleCaption && (
          <p className="px-6 text-xs font-serif italic text-[#475569]">{singleCaption}</p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3 border-b border-[#E2E8F0] pb-4">
      <div className="px-6 pt-4 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#166534]">
          Before &amp; After Photographic Proof Verified
        </span>
        <div
          role="group"
          aria-label="Proof comparison mode"
          className="inline-flex bg-[#F1F5F9] p-0.5 border border-[#CBD5E1] rounded-[3px]"
        >
          <button
            type="button"
            aria-pressed={mode === 'slider'}
            onClick={() => setMode('slider')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-[2px] cursor-pointer ${
              mode === 'slider' ? 'bg-[#0F2B46] text-white' : 'text-[#334155] hover:bg-white'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
            Slider
          </button>
          <button
            type="button"
            aria-pressed={mode === 'side-by-side'}
            onClick={() => setMode('side-by-side')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-[2px] cursor-pointer ${
              mode === 'side-by-side' ? 'bg-[#0F2B46] text-white' : 'text-[#334155] hover:bg-white'
            }`}
          >
            <Columns2 className="w-3 h-3" aria-hidden="true" />
            Side by Side
          </button>
        </div>
      </div>

      {mode === 'slider' ? (
        <div className="space-y-2">
          <div className="relative aspect-[16/9] bg-[#E8EEF3] overflow-hidden select-none border-y border-[#CBD5E1]">
            {/* After layer (full width underneath) */}
            <SafeImage
              src={afterUrl}
              alt={`${title} after cleanup`}
              fallbackTitle={title}
              fallbackSubtitle={subtitle}
              className="absolute inset-0 w-full h-full object-cover"
            />
            {/* Before layer (clipped from right according to slider position) */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
            >
              <SafeImage
                src={beforeUrl}
                alt={`${title} before cleanup`}
                fallbackTitle={title}
                fallbackSubtitle={subtitle}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Divider line & handle */}
            <div
              aria-hidden="true"
              className="absolute top-0 bottom-0 w-0.5 bg-white shadow pointer-events-none"
              style={{ left: `${position}%` }}
            >
              <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-[#0F2B46] border-2 border-white text-white flex items-center justify-center rounded-full shadow">
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </div>
            </div>

            <span className="absolute top-3 left-3 bg-[#0F2B46]/90 text-white text-[11px] font-semibold px-2.5 py-1 pointer-events-none">
              Before
            </span>
            <span className="absolute top-3 right-3 bg-[#166534]/90 text-white text-[11px] font-semibold px-2.5 py-1 pointer-events-none">
              After
            </span>

            <label htmlFor="proof-compare-slider" className="sr-only">
              Drag to compare before and after cleanup photographs
            </label>
            <input
              id="proof-compare-slider"
              type="range"
              min={0}
              max={100}
              value={position}
              onChange={(e) => setPosition(Number(e.target.value))}
              aria-label="Before and after comparison position"
              className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
            />
          </div>

          <div className="px-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-serif italic text-[#475569]">
            <p>{beforeCaption || 'Before cleanup site documentation.'}</p>
            <p className="sm:text-right">{afterCaption || 'After cleanup verified site documentation.'}</p>
          </div>
        </div>
      ) : (
        <div className="px-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <figure className="space-y-1.5">
            <div className="relative aspect-[4/3] bg-[#E8EEF3] border border-[#CBD5E1] overflow-hidden">
              <SafeImage
                src={beforeUrl}
                alt={`${title} before cleanup`}
                fallbackTitle={title}
                fallbackSubtitle="Before"
                className="w-full h-full object-cover"
              />
              <span className="absolute top-2 left-2 bg-[#0F2B46]/90 text-white text-[11px] font-semibold px-2 py-0.5">
                Before
              </span>
            </div>
            {beforeCaption && (
              <figcaption className="text-xs font-serif italic text-[#475569]">
                {beforeCaption}
              </figcaption>
            )}
          </figure>
          <figure className="space-y-1.5">
            <div className="relative aspect-[4/3] bg-[#E8EEF3] border border-[#CBD5E1] overflow-hidden">
              <SafeImage
                src={afterUrl}
                alt={`${title} after cleanup`}
                fallbackTitle={title}
                fallbackSubtitle="After"
                className="w-full h-full object-cover"
              />
              <span className="absolute top-2 left-2 bg-[#166534]/90 text-white text-[11px] font-semibold px-2 py-0.5">
                After
              </span>
            </div>
            {afterCaption && (
              <figcaption className="text-xs font-serif italic text-[#475569]">
                {afterCaption}
              </figcaption>
            )}
          </figure>
        </div>
      )}
    </div>
  );
}
