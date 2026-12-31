/// <reference types="google.maps" />
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ArrowRight, MapPin, RefreshCw, TrendingUp, X } from 'lucide-react';
import { predictHotspotsApi } from '../api/civicApi';
import type {
  ActivityType,
  AiHotspotForecast,
  CleanupDrive,
  HotspotRiskLevel,
  ImpactReport,
  PollutionHotspot,
} from '../types/civic';
import { formatCivicDate, formatWeightKg } from '../utils/civicLogic';
import { computePollutionHotspots } from '../utils/hotspotLogic';

interface HotspotPredictorSectionProps {
  drives: CleanupDrive[];
  impactReports: ImpactReport[];
  mapsQuotaExceeded?: boolean;
  onScheduleCleanup: () => void;
  onBrowseDrivesByLocality: (locality: string) => void;
}

type RiskFilter = 'All' | 'Priority' | ActivityType;

function getRiskStyles(risk: HotspotRiskLevel): {
  text: string;
  markerBg: string;
  markerBorder: string;
  circleFill: string;
  circleStroke: string;
} {
  switch (risk) {
    case 'Critical':
      return {
        text: 'text-[#991B1B]',
        markerBg: '#991B1B',
        markerBorder: '#7F1D1D',
        circleFill: '#DC2626',
        circleStroke: '#991B1B',
      };
    case 'High':
      return {
        text: 'text-[#9A3412]',
        markerBg: '#C2410C',
        markerBorder: '#9A3412',
        circleFill: '#EA580C',
        circleStroke: '#C2410C',
      };
    case 'Moderate':
      return {
        text: 'text-[#92400E]',
        markerBg: '#B45309',
        markerBorder: '#78350F',
        circleFill: '#D97706',
        circleStroke: '#B45309',
      };
    case 'Low':
      return {
        text: 'text-[#166534]',
        markerBg: '#166534',
        markerBorder: '#14532D',
        circleFill: '#16A34A',
        circleStroke: '#166534',
      };
  }
}

/** Imperative Circle overlays stored in useRef (avoids deprecated HeatmapLayer and WebGL failures). */
function HotspotCirclesOverlay({
  hotspots,
  selectedId,
  onSelect,
}: {
  hotspots: PollutionHotspot[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const circlesRef = useRef<google.maps.Circle[]>([]);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    if (!map || !mapsLib) return;

    // Clear previous circles
    for (const c of circlesRef.current) {
      c.setMap(null);
    }
    circlesRef.current = [];

    for (const h of hotspots) {
      const style = getRiskStyles(h.riskLevel);
      const isSelected = h.id === selectedId;
      const circle = new mapsLib.Circle({
        map,
        center: { lat: h.lat, lng: h.lng },
        radius: h.radiusMeters,
        fillColor: style.circleFill,
        fillOpacity: isSelected ? 0.28 : 0.14,
        strokeColor: style.circleStroke,
        strokeOpacity: isSelected ? 0.85 : 0.45,
        strokeWeight: isSelected ? 2 : 1,
        clickable: true,
        zIndex: isSelected ? 20 : 10,
      });
      circle.addListener('click', () => {
        onSelectRef.current(h.id);
      });
      circlesRef.current.push(circle);
    }

    return () => {
      for (const c of circlesRef.current) {
        c.setMap(null);
      }
      circlesRef.current = [];
    };
  }, [map, mapsLib, hotspots, selectedId]);

  return null;
}

/** Fits all hotspots on initial load and pans smoothly when the user picks one from the list. */
function MapCameraController({
  hotspots,
  selectedHotspot,
}: {
  hotspots: PollutionHotspot[];
  selectedHotspot: PollutionHotspot | null;
}) {
  const map = useMap();
  const hasFittedRef = useRef(false);
  const lastIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!map || hasFittedRef.current || hotspots.length === 0) return;
    hasFittedRef.current = true;
    const lats = hotspots.map((h) => h.lat);
    const lngs = hotspots.map((h) => h.lng);
    const bounds = {
      north: Math.max(...lats) + 0.014,
      south: Math.min(...lats) - 0.014,
      east: Math.max(...lngs) + 0.016,
      west: Math.min(...lngs) - 0.016,
    };
    map.fitBounds(bounds, 28);
  }, [map, hotspots]);

  useEffect(() => {
    if (!map || !selectedHotspot) return;
    if (lastIdRef.current === selectedHotspot.id) return;
    lastIdRef.current = selectedHotspot.id;
    map.panTo({ lat: selectedHotspot.lat, lng: selectedHotspot.lng });
  }, [map, selectedHotspot]);

  return null;
}

export function HotspotPredictorSection({
  drives,
  impactReports,
  mapsQuotaExceeded = false,
  onScheduleCleanup,
  onBrowseDrivesByLocality,
}: HotspotPredictorSectionProps) {
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ?? '';

  const [filter, setFilter] = useState<RiskFilter>('All');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [forecast, setForecast] = useState<AiHotspotForecast | null>(null);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [forecastError, setForecastError] = useState<string | null>(null);

  const baselineHotspots = useMemo(
    () => computePollutionHotspots(drives, impactReports),
    [drives, impactReports],
  );

  // Merge optional AI priority adjustments into displayed hotspots cleanly
  const enrichedHotspots = useMemo(() => {
    if (!forecast) return baselineHotspots;
    const byLocality: Record<string, (typeof forecast.predictions)[number]> = {};
    for (const p of forecast.predictions) {
      byLocality[p.locality.toLowerCase()] = p;
    }
    const updated = baselineHotspots.map((h) => {
      const aiItem = byLocality[h.locality.toLowerCase()];
      if (!aiItem) return h;
      const adjustedScore = Math.max(10, Math.min(99, h.priorityScore + aiItem.priorityAdjustment));
      const riskLevel: HotspotRiskLevel =
        adjustedScore >= 72
          ? 'Critical'
          : adjustedScore >= 55
            ? 'High'
            : adjustedScore >= 38
              ? 'Moderate'
              : 'Low';
      return {
        ...h,
        priorityScore: adjustedScore,
        riskLevel,
      };
    });
    updated.sort((a, b) => {
      if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
      return b.totalWasteKg - a.totalWasteKg;
    });
    return updated.map((item, idx) => ({ ...item, rank: idx + 1 }));
  }, [baselineHotspots, forecast]);

  const filteredHotspots = useMemo(() => {
    if (filter === 'All') return enrichedHotspots;
    if (filter === 'Priority') {
      return enrichedHotspots.filter((h) => h.riskLevel === 'Critical' || h.riskLevel === 'High');
    }
    return enrichedHotspots.filter((h) => h.activityType === filter);
  }, [enrichedHotspots, filter]);

  const topHotspot = enrichedHotspots[0] ?? null;

  const selectedHotspot = useMemo(
    () => enrichedHotspots.find((h) => h.id === selectedId) ?? null,
    [enrichedHotspots, selectedId],
  );

  const aiPredictionMap = useMemo(() => {
    const record: Record<string, AiHotspotForecast['predictions'][number]> = {};
    if (!forecast) return record;
    for (const p of forecast.predictions) {
      record[p.locality.toLowerCase()] = p;
    }
    return record;
  }, [forecast]);

  const criticalOrHighCount = enrichedHotspots.filter(
    (h) => h.riskLevel === 'Critical' || h.riskLevel === 'High',
  ).length;
  const avgRecurrencePct =
    enrichedHotspots.length > 0
      ? Math.round(
          enrichedHotspots.reduce((sum, h) => sum + h.rePollutionProbability, 0) /
            enrichedHotspots.length,
        )
      : 0;

  const defaultCenter = useMemo(() => {
    if (enrichedHotspots.length === 0) return { lat: 17.752, lng: 83.336 };
    const lat =
      enrichedHotspots.reduce((sum, h) => sum + h.lat, 0) / enrichedHotspots.length;
    const lng =
      enrichedHotspots.reduce((sum, h) => sum + h.lng, 0) / enrichedHotspots.length;
    return { lat, lng };
  }, [enrichedHotspots]);

  const handleRunAiForecast = async () => {
    setForecastLoading(true);
    setForecastError(null);
    try {
      const result = await predictHotspotsApi();
      setForecast(result.forecast);
      const topRecLocality = result.forecast.nextCleanupRecommendation.locality.toLowerCase();
      const matched = result.hotspots.find((h) => h.locality.toLowerCase() === topRecLocality);
      if (matched) setSelectedId(matched.id);
    } catch (err) {
      setForecastError(
        err instanceof Error
          ? err.message
          : 'Unable to run the AI pollution hotspot forecast right now.',
      );
    } finally {
      setForecastLoading(false);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-[#CBD5E1]">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#475569] mb-1.5">
            Predictive Environmental Planning · Visakhapatnam, Andhra Pradesh
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#0F2B46] tracking-tight">
            Pollution Hotspot Predictor
          </h1>
          <p className="mt-2 text-sm text-[#475569] leading-relaxed">
            Interactive priority map scoring Visakhapatnam (GVMC) coastal, park, and campus zones
            by historical impact reports, waste collected, sector exposure, and elapsed days since
            the last cleanup.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={forecastLoading || enrichedHotspots.length === 0}
            onClick={() => void handleRunAiForecast()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] disabled:bg-[#94A3B8] disabled:cursor-not-allowed rounded-[3px] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {forecastLoading ? (
              <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
            )}
            {forecastLoading
              ? 'Analyzing Hotspots...'
              : forecast
                ? 'Refresh AI Forecast'
                : 'Run AI Forecast'}
          </button>
        </div>
      </div>

      {/* Forecast Error Notice */}
      {forecastError && (
        <div
          role="alert"
          className="p-4 bg-[#FEF2F2] border border-[#FCA5A5] text-sm text-[#991B1B] flex items-start justify-between gap-4"
        >
          <span>{forecastError}</span>
          <button
            type="button"
            onClick={() => setForecastError(null)}
            aria-label="Dismiss error"
            className="p-1 text-[#991B1B] hover:bg-[#FEE2E2] rounded-[3px] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Key Summary Strip */}
      <section aria-label="Hotspot summary metrics" className="bg-white border border-[#D5DCE4]">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0]">
          <div className="p-5">
            <p className="text-xs font-medium text-[#475569]">Recommended Next Site</p>
            <p className="mt-1 font-serif text-xl font-bold text-[#0F2B46] truncate">
              {forecast?.nextCleanupRecommendation.locality || topHotspot?.locality || '—'}
            </p>
            <p className="mt-1 text-xs text-[#166534] font-medium">
              Priority Score {topHotspot?.priorityScore ?? 0} / 100
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-[#475569]">Monitored Zones</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#0F2B46] tabular-nums">
              {enrichedHotspots.length}
            </p>
            <p className="mt-1 text-xs text-[#475569]">
              {criticalOrHighCount} critical or high risk
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-[#475569]">Avg 30-Day Recurrence</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#9A3412] tabular-nums">
              {avgRecurrencePct}%
            </p>
            <p className="mt-1 text-xs text-[#475569]">Likelihood of re-pollution</p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-[#475569]">Suggested Next Crew</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#0F2B46] tabular-nums">
              {forecast?.nextCleanupRecommendation.suggestedCrewSize ||
                topHotspot?.suggestedCrewSize ||
                0}{' '}
              <span className="font-sans text-sm font-normal text-[#475569]">people</span>
            </p>
            <p className="mt-1 text-xs text-[#475569] truncate">
              {forecast?.nextCleanupRecommendation.targetWindow ||
                topHotspot?.recommendedWindow ||
                '—'}
            </p>
          </div>
        </div>
      </section>

      {/* AI Forecast Executive Summary (shown after Run AI Forecast) */}
      {forecast && (
        <section className="bg-[#EEF5F0] border border-[#BBF7D0] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#BBF7D0]">
            <div>
              <p className="text-xs font-semibold text-[#166534]">
                AI Environmental Forecast
              </p>
              <h2 className="font-serif text-xl font-bold text-[#0F2B46]">
                Next Recommended Cleanup: {forecast.nextCleanupRecommendation.locality}
              </h2>
            </div>
            <p className="text-xs text-[#475569]">
              Generated {new Date(forecast.generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>
          <p className="text-sm text-[#1E293B] leading-relaxed max-w-4xl">
            {forecast.executiveSummary}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1 text-sm">
            <div className="bg-white border border-[#D5DCE4] p-4">
              <p className="text-xs text-[#64748B]">Why This Site First</p>
              <p className="mt-1 text-[#1E293B] leading-snug">
                {forecast.nextCleanupRecommendation.rationale}
              </p>
            </div>
            <div className="bg-white border border-[#D5DCE4] p-4">
              <p className="text-xs text-[#64748B]">Target Waste Stream</p>
              <p className="mt-1 font-semibold text-[#0F2B46]">
                {forecast.nextCleanupRecommendation.focusWasteStream}
              </p>
              <p className="mt-1 text-xs text-[#475569]">
                Equip sorting bins and protective gloves accordingly.
              </p>
            </div>
            <div className="bg-white border border-[#D5DCE4] p-4 flex flex-col justify-between gap-3">
              <div>
                <p className="text-xs text-[#64748B]">Recommended Window &amp; Crew</p>
                <p className="mt-1 font-semibold text-[#0F2B46]">
                  {forecast.nextCleanupRecommendation.targetWindow} ·{' '}
                  {forecast.nextCleanupRecommendation.suggestedCrewSize} volunteers
                </p>
              </div>
              <button
                type="button"
                onClick={onScheduleCleanup}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-[3px] whitespace-nowrap cursor-pointer"
              >
                Schedule Cleanup Drive
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Filter hotspots by risk or sector"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#E8EEF3] rounded-[3px]"
        >
          {(['All', 'Priority', 'Beach', 'Park', 'Campus'] as RiskFilter[]).map((item) => {
            const active = filter === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setFilter(item)}
                className={`px-3 py-1.5 text-xs font-medium rounded-[2px] whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#0F2B46] font-semibold shadow-sm'
                    : 'text-[#475569] hover:text-[#0F2B46]'
                }`}
              >
                {item === 'Priority' ? 'Critical & High' : item}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-[#475569]">
          <span className="font-medium text-[#991B1B]">Critical (72–100)</span>
          <span className="font-medium text-[#9A3412]">High (55–71)</span>
          <span className="font-medium text-[#92400E]">Moderate (38–54)</span>
          <span className="font-medium text-[#166534]">Low (&lt;38)</span>
        </div>
      </div>

      {/* Main Split: Interactive Google Map (7) + Ranked Hotspot List (5) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 items-stretch gap-6">
        <div className="lg:col-span-7 bg-white border border-[#D5DCE4] flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-[#0F2B46]">
              Interactive Priority Hotspot Map
            </p>
            <p className="text-xs text-[#64748B]">
              Click any pin or ring to inspect score breakdown
            </p>
          </div>

          <div className="relative h-[480px] lg:h-[540px] w-full bg-[#E8EEF3]">
            {!mapsApiKey || mapsQuotaExceeded ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-3">
                <MapPin className="w-8 h-8 text-[#64748B]" aria-hidden="true" />
                <h2 className="font-serif text-lg font-bold text-[#0F2B46]">
                  {mapsQuotaExceeded
                    ? 'Interactive map quota temporarily reached'
                    : 'Google Maps key not configured'}
                </h2>
                <p className="text-sm text-[#475569] max-w-md">
                  All hotspot priority scores, re-pollution risk estimates, and recommendations are
                  fully available in the ranked directory and table.
                </p>
              </div>
            ) : (
              <APIProvider apiKey={mapsApiKey} language="en" region="IN">
                <GoogleMap
                  style={{ width: '100%', height: '100%' }}
                  mapId="DEMO_MAP_ID"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  defaultCenter={defaultCenter}
                  defaultZoom={11}
                  gestureHandling="cooperative"
                  streetViewControl={false}
                  mapTypeControl={false}
                  fullscreenControl={true}
                  zoomControl={true}
                >
                  <HotspotCirclesOverlay
                    hotspots={filteredHotspots}
                    selectedId={selectedId}
                    onSelect={(id) => setSelectedId(id)}
                  />
                  <MapCameraController
                    hotspots={filteredHotspots}
                    selectedHotspot={selectedHotspot}
                  />

                  {filteredHotspots.map((hotspot) => {
                    const style = getRiskStyles(hotspot.riskLevel);
                    const isSelected = hotspot.id === selectedId;
                    return (
                      <AdvancedMarker
                        key={hotspot.id}
                        position={{ lat: hotspot.lat, lng: hotspot.lng }}
                        title={`#${hotspot.rank} ${hotspot.locality} — Score ${hotspot.priorityScore}`}
                        onClick={() => setSelectedId(hotspot.id)}
                        zIndex={isSelected ? 50 : 30 - hotspot.rank}
                      >
                        <div
                          style={{
                            backgroundColor: style.markerBg,
                            borderColor: isSelected ? '#0F2B46' : style.markerBorder,
                            transform: isSelected ? 'scale(1.18)' : 'scale(1)',
                          }}
                          className="w-9 h-9 rounded-full border-2 text-white font-mono text-xs font-bold flex items-center justify-center shadow-sm transition-transform cursor-pointer"
                        >
                          {hotspot.priorityScore}
                        </div>
                      </AdvancedMarker>
                    );
                  })}

                  {selectedHotspot && (
                    <InfoWindow
                      position={{ lat: selectedHotspot.lat, lng: selectedHotspot.lng }}
                      pixelOffset={[0, -30]}
                      onCloseClick={() => setSelectedId(null)}
                    >
                      <div className="max-w-[260px] p-1 text-[#1E293B] space-y-1.5">
                        <p className="text-[11px] font-medium text-[#475569]">
                          Rank #{selectedHotspot.rank} · {selectedHotspot.activityType} ·{' '}
                          <span className={getRiskStyles(selectedHotspot.riskLevel).text + ' font-semibold'}>
                            {selectedHotspot.riskLevel}
                          </span>
                        </p>
                        <h3 className="font-serif text-base font-bold text-[#0F2B46]">
                          {selectedHotspot.locality}
                        </h3>
                        <p className="font-mono text-xs font-semibold text-[#0F2B46]">
                          Priority Score: {selectedHotspot.priorityScore}/100 · Risk:{' '}
                          {selectedHotspot.rePollutionProbability}%
                        </p>
                        <p className="text-xs text-[#475569]">
                          Waste logged: {formatWeightKg(selectedHotspot.totalWasteKg)} ·{' '}
                          {selectedHotspot.daysSinceLastCleanup !== null
                            ? `${selectedHotspot.daysSinceLastCleanup} days since cleanup`
                            : 'No completed report yet'}
                        </p>
                        <p className="text-xs text-[#334155]">
                          {aiPredictionMap[selectedHotspot.locality.toLowerCase()]
                            ?.recurrenceForecast || selectedHotspot.summaryReason}
                        </p>
                        <button
                          type="button"
                          onClick={() => onBrowseDrivesByLocality(selectedHotspot.locality)}
                          className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#166534] hover:underline cursor-pointer"
                        >
                          View local drives
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </InfoWindow>
                  )}
                </GoogleMap>
              </APIProvider>
            )}
          </div>
        </div>

        {/* Right Ranked Hotspot Directory */}
        <div className="lg:col-span-5 bg-white border border-[#D5DCE4] flex flex-col">
          <div className="px-5 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#0F2B46]">
              Priority Ranking ({filteredHotspots.length})
            </h2>
            <span className="text-xs text-[#64748B]">Score / 100</span>
          </div>

          <div className="divide-y divide-[#E2E8F0] overflow-y-auto max-h-[540px]">
            {filteredHotspots.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#475569]">
                No hotspots match the current filter.
              </div>
            ) : (
              filteredHotspots.map((hotspot) => {
                const riskStyle = getRiskStyles(hotspot.riskLevel);
                const isSelected = hotspot.id === selectedId;
                const aiPred = aiPredictionMap[hotspot.locality.toLowerCase()];

                return (
                  <button
                    key={hotspot.id}
                    type="button"
                    onClick={() => setSelectedId(hotspot.id)}
                    className={`w-full text-left p-5 transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#F1F5F9]' : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-xs text-[#475569]">
                          #{hotspot.rank} · {hotspot.activityType} ·{' '}
                          <span className={`font-semibold ${riskStyle.text}`}>
                            {hotspot.riskLevel}
                          </span>
                        </p>
                        <h3 className="mt-0.5 font-serif text-lg font-bold text-[#0F2B46]">
                          {hotspot.locality}
                        </h3>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="font-mono text-2xl font-bold text-[#0F2B46] tabular-nums leading-none">
                          {hotspot.priorityScore}
                        </p>
                        <p className="mt-1 font-mono text-[11px] text-[#475569] tabular-nums">
                          {hotspot.rePollutionProbability}% risk
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 w-full h-1.5 bg-[#E2E8F0] overflow-hidden">
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${hotspot.priorityScore}%`,
                          backgroundColor: riskStyle.markerBg,
                        }}
                      />
                    </div>

                    <p className="mt-2.5 text-xs text-[#475569] leading-relaxed">
                      {aiPred ? aiPred.recurrenceForecast : hotspot.summaryReason}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
                      <span className="font-mono tabular-nums text-[#0F2B46]">
                        {formatWeightKg(hotspot.totalWasteKg)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {hotspot.daysSinceLastCleanup !== null
                          ? `${hotspot.daysSinceLastCleanup}d since cleanup`
                          : 'Unmonitored'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{hotspot.recommendedWindow}</span>
                    </div>

                    {aiPred && (
                      <p className="mt-2 text-xs text-[#166534] font-medium">
                        Action: {aiPred.recommendedAction}
                      </p>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* Priority Scoring & Forecast Table */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#CBD5E1]">
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#0F2B46]">
              Hotspot Priority &amp; Cleanup Schedule Matrix
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              Scores combine waste volume (35 pts), time elapsed since cleanup (35 pts), report
              frequency (15 pts), and sector exposure (15 pts).
            </p>
          </div>
          <button
            type="button"
            onClick={onScheduleCleanup}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#166534] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Submit New Drive Proposal
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="bg-white border-x border-b border-[#D5DCE4] overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-xs font-semibold text-[#334155]">
                <th scope="col" className="py-3 px-4">Rank &amp; Locality</th>
                <th scope="col" className="py-3 px-4">Sector</th>
                <th scope="col" className="py-3 px-4 text-right">Score</th>
                <th scope="col" className="py-3 px-4 text-right">30d Risk</th>
                <th scope="col" className="py-3 px-4 text-right">Waste Logged</th>
                <th scope="col" className="py-3 px-4 text-right">Reports</th>
                <th scope="col" className="py-3 px-4">Last Cleanup</th>
                <th scope="col" className="py-3 px-4">Recommended Window</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {enrichedHotspots.map((h) => {
                const riskStyle = getRiskStyles(h.riskLevel);
                return (
                  <tr
                    key={h.id}
                    onClick={() => setSelectedId(h.id)}
                    className={`cursor-pointer ${
                      h.id === selectedId ? 'bg-[#F1F5F9]' : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <th scope="row" className="py-3.5 px-4 font-semibold text-[#0F2B46]">
                      <span className="font-mono text-xs text-[#64748B] mr-2">#{h.rank}</span>
                      {h.locality}
                    </th>
                    <td className="py-3.5 px-4 text-[#475569]">{h.activityType}</td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums">
                      <span className={riskStyle.text}>{h.priorityScore}</span>
                      <span className="text-xs text-[#64748B]">/100</span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#1E293B]">
                      {h.rePollutionProbability}%
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#0F2B46]">
                      {formatWeightKg(h.totalWasteKg)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#475569]">
                      {h.historicalReportsCount}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#475569]">
                      {h.lastCleanupDate ? (
                        <>
                          {formatCivicDate(h.lastCleanupDate)}
                          <span className="block text-[#64748B]">
                            {h.daysSinceLastCleanup} days ago
                          </span>
                        </>
                      ) : (
                        'No report yet'
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium text-[#0F2B46]">
                      {h.recommendedWindow}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
