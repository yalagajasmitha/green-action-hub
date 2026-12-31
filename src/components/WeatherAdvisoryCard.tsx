import { useEffect, useState } from 'react';
import { CloudRain, Sun, Thermometer, Wind } from 'lucide-react';
import { fetchWeatherApi } from '../api/civicApi';
import type { DriveWeatherAnalysis, WeatherSuitability } from '../types/civic';

interface WeatherAdvisoryCardProps {
  locality: string;
  date: string;
  compact?: boolean;
  label?: string;
}

const SUITABILITY_STYLES: Record<WeatherSuitability, string> = {
  Favorable: 'text-[#166534] bg-[#EEF5F0] border-[#86EFAC]',
  Caution: 'text-[#92400E] bg-[#FFFBEB] border-[#FCD34D]',
  'Postpone Advised': 'text-[#991B1B] bg-[#FEF2F2] border-[#FCA5A5]',
};

export function WeatherAdvisoryCard({
  locality,
  date,
  compact = false,
  label,
}: WeatherAdvisoryCardProps) {
  const [data, setData] = useState<DriveWeatherAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!locality || !date) return;
    let active = true;
    setLoading(true);
    setError(null);

    fetchWeatherApi(locality, date)
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {
        if (active) setError('Weather analysis temporarily unavailable.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [locality, date]);

  if (loading) {
    return (
      <div className="bg-[#F8FAFC] border border-[#CBD5E1] p-3.5 text-xs text-[#64748B]">
        Loading weather analysis for {locality}…
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-[#F8FAFC] border border-[#CBD5E1] p-3.5 text-xs text-[#64748B]">
        {error || 'No weather data available for this drive.'}
      </div>
    );
  }

  const badgeClass = SUITABILITY_STYLES[data.suitability];
  const sourceLabel =
    data.source === 'open-meteo' ? 'Live Open-Meteo Forecast' : 'Seasonal Climate Estimate';

  if (compact) {
    return (
      <div className="bg-[#F8FAFC] border border-[#CBD5E1] p-3 space-y-2 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold text-[#0F2B46] truncate">
              {label || `${locality} · ${date}`}
            </p>
            <p className="text-[11px] text-[#475569]">{data.condition}</p>
          </div>
          <span
            className={`px-2 py-0.5 text-[11px] font-semibold border whitespace-nowrap ${badgeClass}`}
          >
            {data.suitability} · {data.score}/100
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-[#334155] tabular-nums">
          <span>
            {data.tempMinC}–{data.tempMaxC}°C
          </span>
          <span>Rain {data.precipitationChancePct}%</span>
          <span>Wind {data.windSpeedKmh} km/h</span>
          <span>UV {data.uvIndex}</span>
          <span className="font-sans text-[#64748B] ml-auto">{sourceLabel}</span>
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="Weather analysis and cleanup suitability"
      className="bg-[#F8FAFC] border border-[#CBD5E1] p-4 space-y-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-serif text-base font-bold text-[#0F2B46]">
            Weather Analysis &amp; Suitability
          </h3>
          <p className="text-xs text-[#475569] mt-0.5">
            {data.condition} · <span className="font-medium">{sourceLabel}</span>
          </p>
        </div>
        <span className={`px-2.5 py-1 text-xs font-semibold border whitespace-nowrap ${badgeClass}`}>
          {data.suitability} · {data.score}/100
        </span>
      </div>

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-2 border-t border-[#E2E8F0]">
        <div>
          <dt className="text-[#64748B] flex items-center gap-1">
            <Thermometer className="w-3.5 h-3.5" aria-hidden="true" />
            Temperature
          </dt>
          <dd className="font-mono font-semibold text-[#0F2B46] tabular-nums mt-0.5">
            {data.tempMinC}–{data.tempMaxC}°C
          </dd>
        </div>
        <div>
          <dt className="text-[#64748B] flex items-center gap-1">
            <CloudRain className="w-3.5 h-3.5" aria-hidden="true" />
            Precipitation
          </dt>
          <dd className="font-mono font-semibold text-[#0F2B46] tabular-nums mt-0.5">
            {data.precipitationChancePct}% ({data.precipitationMm} mm)
          </dd>
        </div>
        <div>
          <dt className="text-[#64748B] flex items-center gap-1">
            <Wind className="w-3.5 h-3.5" aria-hidden="true" />
            Wind Speed
          </dt>
          <dd className="font-mono font-semibold text-[#0F2B46] tabular-nums mt-0.5">
            {data.windSpeedKmh} km/h
          </dd>
        </div>
        <div>
          <dt className="text-[#64748B] flex items-center gap-1">
            <Sun className="w-3.5 h-3.5" aria-hidden="true" />
            UV Index
          </dt>
          <dd className="font-mono font-semibold text-[#0F2B46] tabular-nums mt-0.5">
            {data.uvIndex}
          </dd>
        </div>
      </dl>

      {data.advisories.length > 0 && (
        <ul className="space-y-1 pt-2 border-t border-[#E2E8F0] text-xs text-[#334155] list-disc list-inside">
          {data.advisories.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
