import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { CIVIC_MOTIVATIONAL_QUOTES } from '../utils/civicLogic';

interface CivicQuoteStripProps {
  variant: 'overview' | 'gallery';
}

export function CivicQuoteStrip({ variant }: CivicQuoteStripProps) {
  const [index, setIndex] = useState(variant === 'gallery' ? 2 : 0);
  const current = CIVIC_MOTIVATIONAL_QUOTES[index % CIVIC_MOTIVATIONAL_QUOTES.length];

  const handleNext = () => {
    setIndex((prev) => (prev + 1) % CIVIC_MOTIVATIONAL_QUOTES.length);
  };

  return (
    <section
      aria-label="Civic stewardship reflection"
      className="bg-white border border-[#D5DCE4] px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <figure className="max-w-3xl space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#166534]">
          {current.context}
        </p>
        <blockquote className="font-serif italic text-lg sm:text-xl text-[#0F2B46] leading-snug">
          &ldquo;{current.quote}&rdquo;
        </blockquote>
        <figcaption className="text-xs text-[#475569]">
          — {current.attribution}
        </figcaption>
      </figure>

      <button
        type="button"
        onClick={handleNext}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F2B46] bg-[#F8FAFC] border border-[#CBD5E1] hover:bg-[#F1F5F9] rounded-[3px] whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
        Next Quote
      </button>
    </section>
  );
}
