import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';

interface QrCodeCanvasProps {
  value: string;
  size?: number;
  label?: string;
  downloadFileName?: string;
}

export function QrCodeCanvas({
  value,
  size = 220,
  label = 'Drive attendance check-in QR code',
  downloadFileName,
}: QrCodeCanvasProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setError(null);
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0F2B46',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setError('Could not render QR code.');
      });

    return () => {
      active = false;
    };
  }, [value, size]);

  if (error) {
    return (
      <div
        className="flex items-center justify-center bg-[#FEF2F2] border border-[#FCA5A5] text-xs text-[#991B1B] p-4"
        style={{ width: size, height: size }}
      >
        {error}
      </div>
    );
  }

  if (!dataUrl) {
    return (
      <div
        className="bg-[#F1F5F9] border border-[#CBD5E1] animate-pulse"
        style={{ width: size, height: size }}
        aria-label="Generating QR code"
      />
    );
  }

  return (
    <div className="inline-flex flex-col items-center gap-2">
      <div className="bg-white border border-[#94A3B8] p-2">
        <img
          src={dataUrl}
          alt={label}
          width={size}
          height={size}
          className="block"
          style={{ width: size, height: size }}
        />
      </div>
      {downloadFileName && (
        <a
          href={dataUrl}
          download={downloadFileName}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F2B46] hover:text-[#166534] hover:underline print:hidden"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Download PNG
        </a>
      )}
    </div>
  );
}
