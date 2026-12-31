import { useEffect, useState, type FormEvent } from 'react';
import { Award, Search } from 'lucide-react';
import { fetchRewardsLeaderboardApi, lookupVolunteerRewardsApi } from '../api/civicApi';
import type { RewardPerk, VolunteerRewardSummary } from '../types/civic';
import { REWARD_PERKS } from '../utils/civicLogic';

export function VolunteerRewardsPanel() {
  const [leaderboard, setLeaderboard] = useState<VolunteerRewardSummary[]>([]);
  const [perks, setPerks] = useState<RewardPerk[]>([...REWARD_PERKS]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<VolunteerRewardSummary | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchRewardsLeaderboardApi()
      .then((res) => {
        if (!active) return;
        setLeaderboard(res.leaderboard);
        if (res.perks?.length) setPerks(res.perks);
      })
      .catch(() => {
        if (active) setError('Unable to load community rewards leaderboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    const q = lookupQuery.trim();
    if (!q) {
      setLookupError('Enter your registration ID (e.g. VOL-2027-001) or registered email.');
      return;
    }
    setLookupLoading(true);
    setLookupError(null);
    setLookupResult(null);
    try {
      const res = await lookupVolunteerRewardsApi(q);
      setLookupResult(res.summary);
    } catch (err) {
      setLookupError(
        err instanceof Error ? err.message : 'No volunteer record matched that ID or email.',
      );
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Points Lookup + Program Rules */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-labelledby="points-lookup-heading"
          className="lg:col-span-5 bg-white border border-[#D5DCE4] p-5 space-y-4"
        >
          <div>
            <h2 id="points-lookup-heading" className="font-serif text-xl font-bold text-[#0F2B46]">
              Check My Points &amp; Tier
            </h2>
            <p className="text-xs text-[#475569] mt-1">
              Look up your verified points, unlocked perks, and next tier progress using your
              Registration ID or email.
            </p>
          </div>

          <form onSubmit={handleLookup} noValidate className="flex gap-2">
            <label htmlFor="rewards-lookup-input" className="sr-only">
              Volunteer registration ID or email
            </label>
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="rewards-lookup-input"
                type="text"
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
                placeholder="VOL-2027-001 or email..."
                className="w-full h-10 pl-8 pr-2.5 text-sm bg-white border border-[#94A3B8] rounded-[3px]"
              />
            </div>
            <button
              type="submit"
              disabled={lookupLoading}
              className="px-4 h-10 text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] disabled:bg-[#94A3B8] rounded-[3px] whitespace-nowrap cursor-pointer"
            >
              {lookupLoading ? 'Checking…' : 'Lookup'}
            </button>
          </form>

          {lookupError && (
            <div role="alert" className="p-3 bg-[#FEF2F2] border border-[#FCA5A5] text-xs text-[#991B1B]">
              {lookupError}
            </div>
          )}

          {lookupResult && (
            <div className="bg-[#F8FAFC] border border-[#CBD5E1] p-4 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-sm text-[#0F2B46]">{lookupResult.fullName}</p>
                  <p className="text-[#475569]">{lookupResult.affiliation}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-lg font-semibold text-[#166534] tabular-nums">
                    {lookupResult.totalPoints} pts
                  </p>
                  <p className="font-medium text-[#0F2B46] flex items-center justify-end gap-1">
                    <Award className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />
                    {lookupResult.tier}
                  </p>
                </div>
              </div>

              {lookupResult.nextTier && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-[#475569]">
                    <span>Progress to {lookupResult.nextTier}</span>
                    <span className="font-mono tabular-nums">
                      {lookupResult.pointsToNextTier} pts remaining
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#E2E8F0] overflow-hidden">
                    <div
                      className="h-full bg-[#166534]"
                      style={{ width: `${Math.min(100, lookupResult.progressPct)}%` }}
                    />
                  </div>
                </div>
              )}

              <dl className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E2E8F0] tabular-nums">
                <div>
                  <dt className="text-[#64748B]">Drives</dt>
                  <dd className="font-mono font-semibold text-[#0F2B46]">
                    {lookupResult.completedDrives}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Hours</dt>
                  <dd className="font-mono font-semibold text-[#0F2B46]">
                    {lookupResult.totalHours.toFixed(1)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">QR Scans</dt>
                  <dd className="font-mono font-semibold text-[#0F2B46]">
                    {lookupResult.qrCheckIns}
                  </dd>
                </div>
              </dl>

              {lookupResult.badges.length > 0 && (
                <div className="pt-2 border-t border-[#E2E8F0]">
                  <p className="text-[#64748B] mb-0.5">Recognition Badges</p>
                  <p className="font-medium text-[#0F2B46]">{lookupResult.badges.join(' · ')}</p>
                </div>
              )}

              <div className="pt-2 border-t border-[#E2E8F0]">
                <p className="text-[#64748B] mb-0.5">Unlocked Municipal Perks</p>
                {lookupResult.unlockedPerks.length > 0 ? (
                  <p className="font-medium text-[#166534]">
                    {lookupResult.unlockedPerks.join(' · ')}
                  </p>
                ) : (
                  <p className="text-[#475569]">Complete 100 points to unlock your first perk.</p>
                )}
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-[#E2E8F0] text-xs text-[#475569] space-y-1">
            <p className="font-semibold text-[#0F2B46]">How Points Are Earned</p>
            <p>Completion: <strong className="font-mono text-[#0F2B46]">+100 pts</strong> · Verified hours: <strong className="font-mono text-[#0F2B46]">+25/hr</strong></p>
            <p>QR Check-In bonus: <strong className="font-mono text-[#0F2B46]">+20 pts</strong> · Role Lead bonus: <strong className="font-mono text-[#0F2B46]">+20 to +30 pts</strong></p>
            <p>Multi-drive streak: <strong className="font-mono text-[#0F2B46]">+50 pts</strong> per additional completed drive</p>
          </div>
        </section>

        {/* Perks Catalog */}
        <section
          aria-labelledby="perks-catalog-heading"
          className="lg:col-span-7 bg-white border border-[#D5DCE4]"
        >
          <div className="p-5 border-b border-[#CBD5E1]">
            <h2 id="perks-catalog-heading" className="font-serif text-xl font-bold text-[#0F2B46]">
              Municipal Reward Perks Catalog
            </h2>
            <p className="text-xs text-[#475569] mt-1">
              Civic incentives redeemable through partner departments upon reaching point thresholds.
            </p>
          </div>
          <div className="divide-y divide-[#E2E8F0]">
            {perks.map((perk) => (
              <div key={perk.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-[#0F2B46]">{perk.title}</p>
                  <p className="text-xs text-[#475569]">{perk.description}</p>
                  <p className="text-[11px] text-[#64748B]">Issued by {perk.partner}</p>
                </div>
                <span className="font-mono text-sm font-semibold text-[#166534] tabular-nums whitespace-nowrap shrink-0">
                  {perk.minPoints} pts
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Community Leaderboard */}
      <section aria-labelledby="leaderboard-heading" className="bg-white border border-[#D5DCE4]">
        <div className="p-5 border-b border-[#CBD5E1] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="leaderboard-heading" className="font-serif text-xl font-bold text-[#0F2B46]">
              Civic Volunteer Leaderboard
            </h2>
            <p className="text-xs text-[#475569] mt-0.5">
              Public recognition rankings with email addresses masked for privacy.
            </p>
          </div>
          <span className="font-mono text-xs text-[#475569] tabular-nums">
            {leaderboard.length} contributors
          </span>
        </div>

        {error && (
          <div role="alert" className="p-4 text-xs text-[#991B1B] bg-[#FEF2F2]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="p-8 text-xs text-[#64748B]">Loading leaderboard…</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#334155] font-semibold">
                  <th className="py-3 px-4 w-12">Rank</th>
                  <th className="py-3 px-4">Volunteer</th>
                  <th className="py-3 px-3">Tier &amp; Badges</th>
                  <th className="py-3 px-3 text-right">Drives</th>
                  <th className="py-3 px-3 text-right">QR</th>
                  <th className="py-3 px-3 text-right">Hours</th>
                  <th className="py-3 px-4 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {leaderboard.map((entry, idx) => (
                  <tr
                    key={`${idx}-${entry.fullName}-${entry.email}`}
                    className="hover:bg-[#F8FAFC]"
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-[#0F2B46] tabular-nums">
                      #{idx + 1}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#0F2B46]">{entry.fullName}</p>
                      <p className="text-[11px] text-[#475569]">
                        {entry.affiliation} · <span className="font-mono">{entry.email}</span>
                      </p>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-medium text-[#166534]">{entry.tier}</p>
                      {entry.badges.length > 0 && (
                        <p className="text-[11px] text-[#64748B]">
                          {entry.badges.slice(0, 3).join(' · ')}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {entry.completedDrives}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {entry.qrCheckIns}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {entry.totalHours.toFixed(1)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-[#0F2B46] tabular-nums">
                      {entry.totalPoints}
                    </td>
                  </tr>
                ))}
                {leaderboard.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 px-4 text-center text-xs text-[#64748B]">
                      No volunteer points recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
