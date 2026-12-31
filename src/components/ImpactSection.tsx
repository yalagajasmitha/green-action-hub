import { useMemo, useState } from 'react';
import { FilePlus2 } from 'lucide-react';
import type { ActivityType, ImpactReport, PortalMetrics } from '../types/civic';
import { ACTIVITY_TYPES, formatCivicDate, formatWeightKg } from '../utils/civicLogic';
import { CivicQuoteStrip } from './CivicQuoteStrip';
import { SafeImage } from './SafeImage';

interface ImpactSectionProps {
  impactReports: ImpactReport[];
  metrics: PortalMetrics;
  onOpenRecordImpact: () => void;
  onSelectImpactDetail: (report: ImpactReport) => void;
}

export function ImpactSection({
  impactReports,
  metrics,
  onOpenRecordImpact,
  onSelectImpactDetail,
}: ImpactSectionProps) {
  const [sectorFilter, setSectorFilter] = useState<'All' | ActivityType>('All');

  const filteredReports = useMemo(
    () =>
      impactReports
        .filter((r) => sectorFilter === 'All' || r.activityType === sectorFilter)
        .sort((a, b) => b.completedDate.localeCompare(a.completedDate)),
    [impactReports, sectorFilter],
  );

  const composition = useMemo(() => {
    const totals = {
      plasticsKg: 0,
      glassMetalKg: 0,
      generalDebrisKg: 0,
      organicKg: 0,
    };
    for (const r of impactReports) {
      totals.plasticsKg += r.wasteBreakdown.plasticsKg;
      totals.glassMetalKg += r.wasteBreakdown.glassMetalKg;
      totals.generalDebrisKg += r.wasteBreakdown.generalDebrisKg;
      totals.organicKg += r.wasteBreakdown.organicKg;
    }
    const grand =
      totals.plasticsKg + totals.glassMetalKg + totals.generalDebrisKg + totals.organicKg;
    return {
      grand: Math.max(1, grand),
      items: [
        { label: 'Plastics', kg: totals.plasticsKg, color: 'bg-[#0F2B46]' },
        { label: 'Glass & Metal', kg: totals.glassMetalKg, color: 'bg-[#166534]' },
        { label: 'General Debris', kg: totals.generalDebrisKg, color: 'bg-[#64748B]' },
        { label: 'Organic & Yard', kg: totals.organicKg, color: 'bg-[#92400E]' },
      ],
    };
  }, [impactReports]);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-10">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#CBD5E1]">
        <div>
          <p className="text-xs font-medium text-[#475569] mb-1">
            Green Action Hub · Verified Field Outcomes
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#0F2B46]">
            Completed Impact Gallery &amp; Metrics
          </h1>
          <p className="mt-2 text-sm text-[#475569] max-w-2xl">
            Documented cleanup summaries, waste composition breakdowns, and recycling diversion
            comparisons submitted by site coordinators.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenRecordImpact}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-[3px] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FilePlus2 className="w-4 h-4" />
          Submit Impact Report
        </button>
      </div>

      {/* Civic Stewardship Quote */}
      <CivicQuoteStrip variant="gallery" />

      {/* Totals & Waste Composition Strip */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-[#D5DCE4] p-6 grid grid-cols-2 gap-6">
          <div>
            <p className="text-xs text-[#475569]">Total Waste Removed</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#0F2B46] tabular-nums">
              {formatWeightKg(metrics.totalWasteKg)}
            </p>
            {metrics.totalWasteKg > composition.grand && (
              <p className="mt-0.5 text-[11px] text-[#475569]">
                {formatWeightKg(composition.grand)} in reports ·{' '}
                {formatWeightKg(Math.round((metrics.totalWasteKg - composition.grand) * 10) / 10)} in progress
              </p>
            )}
          </div>
          <div>
            <p className="text-xs text-[#475569]">Recycling Diversion</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#166534] tabular-nums">
              {metrics.recyclableRate}%
            </p>
            <p className="mt-0.5 text-[11px] text-[#475569]">
              {formatWeightKg(metrics.totalRecyclablesKg)} recycled
            </p>
          </div>
          <div>
            <p className="text-xs text-[#475569]">Total Sacks Filled</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#0F2B46] tabular-nums">
              {metrics.totalBagsCollected}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#475569]">Completed Reports</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#0F2B46] tabular-nums">
              {impactReports.length}
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#D5DCE4] p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-serif text-lg font-bold text-[#0F2B46]">
              Collected Material Composition
            </h2>
            <p className="mt-0.5 text-xs text-[#475569]">
              Aggregate distribution across {impactReports.length} completed field reports.
            </p>
          </div>

          <div className="mt-5">
            <div className="w-full h-5 flex overflow-hidden border border-[#CBD5E1]" role="img" aria-label="Material composition stacked bar">
              {composition.items.map((item) => {
                const widthPct = (item.kg / composition.grand) * 100;
                return (
                  <div
                    key={item.label}
                    className={item.color}
                    style={{ width: `${widthPct}%` }}
                    title={`${item.label}: ${formatWeightKg(item.kg)}`}
                  />
                );
              })}
            </div>

            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              {composition.items.map((item) => (
                <div key={item.label} className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-[#334155]">
                    <span className={`w-2.5 h-2.5 inline-block ${item.color}`} aria-hidden="true" />
                    <span>{item.label}</span>
                  </div>
                  <p className="font-mono font-semibold text-[#0F2B46] tabular-nums">
                    {formatWeightKg(item.kg)}{' '}
                    <span className="font-normal text-[#475569]">
                      ({Math.round((item.kg / composition.grand) * 100)}%)
                    </span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Gallery Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#CBD5E1]">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-xs font-semibold text-[#334155]">Filter Archive:</span>
          <div role="group" aria-label="Filter impact reports by activity type" className="inline-flex bg-[#F1F5F9] p-0.5 border border-[#CBD5E1] rounded-[3px]">
            {(['All', ...ACTIVITY_TYPES] as Array<'All' | ActivityType>).map((type) => {
              const active = sectorFilter === type;
              return (
                <button
                  key={type}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSectorFilter(type)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-[2px] whitespace-nowrap cursor-pointer ${
                    active ? 'bg-[#0F2B46] text-white' : 'text-[#334155] hover:bg-white'
                  }`}
                >
                  {type}
                </button>
              );
            })}
          </div>
        </div>
        <span className="font-mono text-xs text-[#475569] tabular-nums">
          {filteredReports.length} verified reports
        </span>
      </div>

      {/* Field Impact Gallery Grid */}
      <section aria-label="Impact report archive" className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredReports.map((report) => {
          const recycPct =
            report.totalWasteKg > 0
              ? Math.round((report.recyclablesKg / report.totalWasteKg) * 100)
              : 0;
          return (
            <article
              key={report._id}
              data-testid={`impact-card-${report.reportCode}`}
              className="bg-white border border-[#D5DCE4] flex flex-col"
            >
              {report.beforeImageUrl && report.imageUrl ? (
                <button
                  type="button"
                  onClick={() => onSelectImpactDetail(report)}
                  aria-label={`Inspect Before and After proof for ${report.driveTitle}`}
                  className="grid grid-cols-2 gap-0.5 bg-white aspect-[4/3] overflow-hidden border-b border-[#E2E8F0] cursor-pointer group"
                >
                  <div className="relative bg-[#E8EEF3] overflow-hidden">
                    <SafeImage
                      src={report.beforeImageUrl}
                      alt={`${report.driveTitle} before cleanup`}
                      fallbackTitle={report.driveTitle}
                      fallbackSubtitle="Before"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                    />
                    <span className="absolute top-2 left-2 bg-[#0F2B46]/90 text-white text-[10px] font-semibold px-2 py-0.5">
                      Before
                    </span>
                  </div>
                  <div className="relative bg-[#E8EEF3] overflow-hidden">
                    <SafeImage
                      src={report.imageUrl}
                      alt={`${report.driveTitle} after cleanup`}
                      fallbackTitle={report.driveTitle}
                      fallbackSubtitle="After"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                    />
                    <span className="absolute top-2 right-2 bg-[#166534]/90 text-white text-[10px] font-semibold px-2 py-0.5">
                      After
                    </span>
                  </div>
                </button>
              ) : (
                <div className="aspect-[4/3] bg-[#E8EEF3] overflow-hidden border-b border-[#E2E8F0]">
                  <SafeImage
                    src={report.imageUrl}
                    alt={`${report.driveTitle} verified cleanup outcome`}
                    fallbackTitle={report.driveTitle}
                    fallbackSubtitle={`${report.reportCode} · ${report.activityType} · ${report.locality}`}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="p-6 flex flex-col flex-1">
                {report.beforeImageUrl && report.imageUrl ? (
                  <p className="text-[11px] font-semibold text-[#166534] mb-2">
                    Before &amp; After Proof Verified
                  </p>
                ) : report.imageCaption ? (
                  <p className="text-xs font-serif italic text-[#475569] mb-3">
                    {report.imageCaption}
                  </p>
                ) : null}

                <p className="text-xs text-[#475569]">
                  <span className="font-mono font-medium text-[#0F2B46]">{report.reportCode}</span>
                  {' · '}
                  <span>{report.activityType}</span>
                  {' · '}
                  <span>{report.locality}</span>
                  {' · '}
                  <span>{formatCivicDate(report.completedDate)}</span>
                </p>

                <h2 className="mt-1.5 font-serif text-xl font-bold text-[#0F2B46]">
                  {report.driveTitle}
                </h2>
                <p className="mt-2 text-sm text-[#475569] leading-relaxed flex-1">
                  {report.outcomeSummary}
                </p>

                {/* Tabular 4-column record bar */}
                <dl className="mt-5 pt-4 border-t border-[#E2E8F0] grid grid-cols-4 gap-2 text-xs">
                  <div>
                    <dt className="text-[#64748B]">Waste</dt>
                    <dd className="font-mono font-semibold text-[#0F2B46] tabular-nums mt-0.5">
                      {formatWeightKg(report.totalWasteKg)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B]">Recycled</dt>
                    <dd className="font-mono font-semibold text-[#166534] tabular-nums mt-0.5">
                      {recycPct}%
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B]">Bags</dt>
                    <dd className="font-mono font-semibold text-[#0F2B46] tabular-nums mt-0.5">
                      {report.bagsCollected}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B]">Turnout</dt>
                    <dd className="font-mono font-semibold text-[#0F2B46] tabular-nums mt-0.5">
                      {report.volunteersParticipated}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 pt-4 border-t border-[#E2E8F0] flex items-center justify-between gap-4">
                  <span className="text-xs text-[#475569] truncate">
                    Lead: {report.leadCoordinator} · {report.organizer}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectImpactDetail(report)}
                    className="text-xs font-semibold text-[#166534] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Inspect Report
                  </button>
                </div>
              </div>
            </article>
          );
        })}

        {filteredReports.length === 0 && (
          <div className="md:col-span-2 bg-white border border-[#D5DCE4] p-10 text-center">
            <p className="font-serif text-lg font-semibold text-[#0F2B46]">
              No completed impact reports for this sector yet.
            </p>
            <button
              type="button"
              onClick={() => setSectorFilter('All')}
              className="mt-3 text-sm font-semibold text-[#166534] hover:underline cursor-pointer"
            >
              Show all completed reports
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
