import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { ImpactReport } from '../types/civic';
import { formatCivicDate, formatWeightKg } from '../utils/civicLogic';
import { BeforeAfterViewer } from './BeforeAfterViewer';

interface ImpactDetailModalProps {
  report: ImpactReport | null;
  onClose: () => void;
}

export function ImpactDetailModal({ report, onClose }: ImpactDetailModalProps) {
  useEffect(() => {
    if (!report) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [report, onClose]);

  if (!report) return null;

  const recycRate =
    report.totalWasteKg > 0 ? Math.round((report.recyclablesKg / report.totalWasteKg) * 100) : 0;
  const maxItem = Math.max(
    1,
    report.wasteBreakdown.plasticsKg,
    report.wasteBreakdown.glassMetalKg,
    report.wasteBreakdown.generalDebrisKg,
    report.wasteBreakdown.organicKg,
  );

  const breakdownRows = [
    { label: 'Plastics', kg: report.wasteBreakdown.plasticsKg, color: 'bg-[#0F2B46]' },
    { label: 'Glass & Metal', kg: report.wasteBreakdown.glassMetalKg, color: 'bg-[#166534]' },
    { label: 'General Debris', kg: report.wasteBreakdown.generalDebrisKg, color: 'bg-[#64748B]' },
    { label: 'Organic & Yard', kg: report.wasteBreakdown.organicKg, color: 'bg-[#92400E]' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#091D30]/60 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="impact-detail-title"
    >
      <div className="bg-white border border-[#94A3B8] w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-[#0F2B46] text-white px-6 py-4 flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-[#CBD5E1]">
              {report.reportCode} · {report.activityType} · {formatCivicDate(report.completedDate)}
            </p>
            <h2 id="impact-detail-title" className="font-serif text-xl font-bold mt-1">
              {report.driveTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close impact report detail"
            className="p-1.5 text-[#CBD5E1] hover:text-white hover:bg-[#1B3F63] rounded-[3px] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <BeforeAfterViewer
          beforeUrl={report.beforeImageUrl}
          afterUrl={report.imageUrl}
          beforeCaption={report.beforeImageCaption}
          afterCaption={report.imageCaption}
          title={report.driveTitle}
          subtitle={`${report.locality} · ${report.organizer}`}
        />

        <div className="p-6 space-y-6">

          <div>
            <h3 className="text-xs font-semibold text-[#334155] mb-1">Outcome Summary</h3>
            <p className="text-sm text-[#1E293B] leading-relaxed">{report.outcomeSummary}</p>
          </div>

          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-[#E2E8F0]">
            <div>
              <dt className="text-xs text-[#64748B]">Total Waste</dt>
              <dd className="font-mono text-lg font-semibold text-[#0F2B46] tabular-nums mt-0.5">
                {formatWeightKg(report.totalWasteKg)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#64748B]">Recyclables</dt>
              <dd className="font-mono text-lg font-semibold text-[#166534] tabular-nums mt-0.5">
                {formatWeightKg(report.recyclablesKg)} ({recycRate}%)
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#64748B]">Bags Filled</dt>
              <dd className="font-mono text-lg font-semibold text-[#0F2B46] tabular-nums mt-0.5">
                {report.bagsCollected}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#64748B]">Volunteers</dt>
              <dd className="font-mono text-lg font-semibold text-[#0F2B46] tabular-nums mt-0.5">
                {report.volunteersParticipated}
              </dd>
            </div>
          </dl>

          <div className="space-y-3">
            <h3 className="font-serif text-base font-bold text-[#0F2B46]">Waste Stream Breakdown</h3>
            {breakdownRows.map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#334155]">{row.label}</span>
                  <span className="font-mono font-semibold text-[#0F2B46] tabular-nums">
                    {formatWeightKg(row.kg)}
                  </span>
                </div>
                <div className="w-full h-2.5 bg-[#E2E8F0] overflow-hidden">
                  <div
                    className={`h-full ${row.color}`}
                    style={{ width: `${Math.round((row.kg / maxItem) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="bg-[#F8FAFC] border border-[#CBD5E1] p-4 space-y-2 text-xs text-[#334155]">
            <p>
              <strong>Site Condition Notes:</strong> {report.siteNotes}
            </p>
            <p>
              <strong>Lead Coordinator:</strong> {report.leadCoordinator} ·{' '}
              <strong>Organizer:</strong> {report.organizer}
            </p>
            <p>
              <strong>Verification Record:</strong> {report.verifiedBy}
            </p>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#0F2B46] hover:bg-[#1B3F63] rounded-[3px] cursor-pointer"
            >
              Close Report
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
