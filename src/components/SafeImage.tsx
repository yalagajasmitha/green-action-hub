import { useState } from 'react';
import { Leaf } from 'lucide-react';
import { isSafeImageUrl } from '../utils/civicLogic';

interface SafeImageProps {
  src?: string;
  alt: string;
  fallbackTitle: string;
  fallbackSubtitle?: string;
  className?: string;
}

export function SafeImage({
  src,
  alt,
  fallbackTitle,
  fallbackSubtitle,
  className = '',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed || !isSafeImageUrl(src)) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#E8EEF3] text-[#0F2B46] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Leaf className="w-8 h-8 text-[#166534] mb-3" strokeWidth={1.6} />
        <p className="font-serif text-base font-semibold leading-snug max-w-xs">{fallbackTitle}</p>
        {fallbackSubtitle && (
          <p className="mt-1 text-xs text-[#475569]">{fallbackSubtitle}</p>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
