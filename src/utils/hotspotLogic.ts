import type {
  ActivityType,
  CleanupDrive,
  HotspotRiskLevel,
  ImpactReport,
  PollutionHotspot,
} from '../types/civic.ts';

/** Visakhapatnam (GVMC & Coastal Andhra Pradesh) cleanup zone coordinates. */
export const MUNICIPAL_LOCALITY_COORDS: Record<
  string,
  { lat: number; lng: number; defaultSector: ActivityType }
> = {
  'rk beach (beach road)': { lat: 17.7143, lng: 83.3237, defaultSector: 'Beach' },
  'rushikonda beach': { lat: 17.7816, lng: 83.3853, defaultSector: 'Beach' },
  'bheemili shoreline': { lat: 17.8903, lng: 83.4552, defaultSector: 'Beach' },
  'kailasagiri hill park': { lat: 17.7492, lng: 83.3422, defaultSector: 'Park' },
  'tenneti park & mvp colony': { lat: 17.7478, lng: 83.3501, defaultSector: 'Park' },
  'mudasarlova park': { lat: 17.7662, lng: 83.2966, defaultSector: 'Park' },
  'kailasagiri foothill trail': { lat: 17.7465, lng: 83.3324, defaultSector: 'Park' },
  'anits campus (sangivalasa)': { lat: 17.9219, lng: 83.4257, defaultSector: 'Campus' },
  'andhra university north campus': { lat: 17.7318, lng: 83.3216, defaultSector: 'Campus' },
  'gajuwaka civic corridor': { lat: 17.6881, lng: 83.2185, defaultSector: 'Park' },
};

const SECTOR_EXPOSURE_SCORE: Record<ActivityType, number> = {
  Beach: 14,
  Park: 11,
  Campus: 8,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function hashLocality(locality: string): number {
  let h = 0;
  for (let i = 0; i < locality.length; i++) {
    h = (h * 31 + locality.charCodeAt(i)) >>> 0;
  }
  return h;
}

/** Deterministic fallback coordinate inside the Visakhapatnam bounding box for new wards. */
export function resolveLocalityCoords(
  locality: string,
  fallbackSector: ActivityType = 'Park',
): { lat: number; lng: number } {
  const known = MUNICIPAL_LOCALITY_COORDS[locality.trim().toLowerCase()];
  if (known) return { lat: known.lat, lng: known.lng };
  const h = hashLocality(locality.trim().toLowerCase());
  const latOffset = ((h % 90) - 45) * 0.0012;
  const lngOffset = (((Math.floor(h / 90)) % 90) - 45) * 0.0014;
  return {
    lat: Number((17.742 + latOffset + (fallbackSector === 'Beach' ? 0.012 : 0)).toFixed(5)),
    lng: Number((83.308 + lngOffset + (fallbackSector === 'Beach' ? 0.025 : 0)).toFixed(5)),
  };
}

function daysBetweenIsoDates(olderIso: string, referenceIso: string): number {
  const older = new Date(`${olderIso.slice(0, 10)}T00:00:00Z`).getTime();
  const ref = new Date(`${referenceIso.slice(0, 10)}T00:00:00Z`).getTime();
  if (!Number.isFinite(older) || !Number.isFinite(ref)) return 0;
  return Math.max(0, Math.round((ref - older) / (24 * 60 * 60 * 1000)));
}

export function classifyHotspotRisk(score: number): HotspotRiskLevel {
  if (score >= 72) return 'Critical';
  if (score >= 55) return 'High';
  if (score >= 38) return 'Moderate';
  return 'Low';
}

function derivePrimaryWasteStream(reports: ImpactReport[], sector: ActivityType): string {
  if (reports.length === 0) {
    if (sector === 'Beach') return 'Coastal plastics & fishing debris';
    if (sector === 'Park') return 'Picnic packaging & green debris';
    return 'Single-use cups & campus litter';
  }
  const totals = {
    plastics: 0,
    glassMetal: 0,
    generalDebris: 0,
    organic: 0,
  };
  for (const r of reports) {
    totals.plastics += r.wasteBreakdown?.plasticsKg ?? 0;
    totals.glassMetal += r.wasteBreakdown?.glassMetalKg ?? 0;
    totals.generalDebris += r.wasteBreakdown?.generalDebrisKg ?? 0;
    totals.organic += r.wasteBreakdown?.organicKg ?? 0;
  }
  const entries: Array<[string, number]> = [
    ['Plastics & packaging', totals.plastics],
    ['Glass & metal containers', totals.glassMetal],
    ['General street debris', totals.generalDebris],
    ['Organic yard waste', totals.organic],
  ];
  entries.sort((a, b) => b[1] - a[1]);
  return entries[0][0];
}

function recommendWindow(risk: HotspotRiskLevel, hasUpcoming: boolean): string {
  if (risk === 'Critical') return hasUpcoming ? 'Accelerate within 7 days' : 'Schedule within 7 days';
  if (risk === 'High') return hasUpcoming ? 'Confirm next scheduled drive' : 'Schedule within 14 days';
  if (risk === 'Moderate') return hasUpcoming ? 'Keep scheduled date' : 'Schedule within 30 days';
  return 'Routine monthly audit';
}

/**
 * Computes transparent, deterministic pollution hotspot priority scores (0-100)
 * grounded in historical impact reports, waste collected, cleanup recency, and sector exposure.
 */
export function computePollutionHotspots(
  drives: CleanupDrive[],
  impactReports: ImpactReport[],
  referenceDateIso: string = new Date().toISOString().slice(0, 10),
): PollutionHotspot[] {
  const localityNames = new Set<string>();
  for (const d of drives) {
    if (d.approvalStatus === 'rejected') continue;
    if (d.locality.trim()) localityNames.add(d.locality.trim());
  }
  for (const r of impactReports) {
    if (r.locality.trim()) localityNames.add(r.locality.trim());
  }

  const rawList: Array<Omit<PollutionHotspot, 'rank'>> = [];

  for (const locality of localityNames) {
    const key = locality.toLowerCase();
    const localDrives = drives.filter(
      (d) => d.approvalStatus !== 'rejected' && d.locality.trim().toLowerCase() === key,
    );
    const localReports = impactReports.filter(
      (r) => r.locality.trim().toLowerCase() === key,
    );

    const sectorCounts: Record<ActivityType, number> = { Beach: 0, Park: 0, Campus: 0 };
    for (const d of localDrives) sectorCounts[d.activityType]++;
    for (const r of localReports) sectorCounts[r.activityType]++;
    const activityType = (['Beach', 'Park', 'Campus'] as ActivityType[]).sort(
      (a, b) => sectorCounts[b] - sectorCounts[a],
    )[0];

    const completedDrives = localDrives.filter((d) => d.status === 'Completed');
    const activeOrUpcoming = localDrives
      .filter((d) => d.status === 'Upcoming' || d.status === 'In Progress')
      .sort((a, b) => a.date.localeCompare(b.date));

    const reportedWaste = localReports.reduce((sum, r) => sum + r.totalWasteKg, 0);
    const driveWaste = localDrives
      .filter((d) => !localReports.some((r) => r.driveId === d._id))
      .reduce((sum, d) => sum + d.wasteCollectedKg, 0);
    const totalWasteKg = Number((reportedWaste + driveWaste).toFixed(1));
    const recyclablesKg = Number(
      localReports.reduce((sum, r) => sum + r.recyclablesKg, 0).toFixed(1),
    );
    const recyclableRate =
      reportedWaste > 0 ? Math.round((recyclablesKg / reportedWaste) * 100) : 0;

    const historicalDates = [
      ...localReports.map((r) => r.completedDate),
      ...completedDrives.map((d) => d.date),
    ]
      .filter(Boolean)
      .sort((a, b) => b.localeCompare(a));

    const lastCleanupDate = historicalDates[0] ?? null;
    const daysSinceLastCleanup = lastCleanupDate
      ? daysBetweenIsoDates(lastCleanupDate, referenceDateIso)
      : null;

    const isInProgressToday = activeOrUpcoming.some((d) => d.status === 'In Progress');

    // Transparent 100-point rubric
    // 1. Waste severity (0-35): scales smoothly against 320 kg historical burden
    const wasteSeverity = clamp(Math.round((totalWasteKg / 320) * 35), 0, 35);

    // 2. Time since last cleanup (0-35): 90+ days = full urgency; unmonitored sites = moderate-high 22 pts
    let recencyUrgency = 22;
    if (daysSinceLastCleanup !== null) {
      recencyUrgency = clamp(Math.round((daysSinceLastCleanup / 90) * 35), 0, 35);
    }
    if (isInProgressToday) {
      recencyUrgency = Math.max(4, Math.round(recencyUrgency * 0.45));
    }

    // 3. Historical report recurrence frequency (0-15)
    const eventEvidenceCount = Math.max(localReports.length, completedDrives.length);
    const reportFrequency = clamp(eventEvidenceCount * 7 + (localReports.length > 0 ? 3 : 0), 0, 15);

    // 4. Sector environmental exposure (0-15) minus slight relief when upcoming drive already exists
    const baseExposure = SECTOR_EXPOSURE_SCORE[activityType] ?? 10;
    const scheduledRelief = activeOrUpcoming.length > 0 ? 3 : 0;
    const sectorExposure = clamp(baseExposure - scheduledRelief, 4, 15);

    const priorityScore = clamp(
      wasteSeverity + recencyUrgency + reportFrequency + sectorExposure,
      10,
      98,
    );
    const riskLevel = classifyHotspotRisk(priorityScore);

    // Re-pollution likelihood over next 30 days
    const rePollutionProbability = clamp(
      Math.round(
        priorityScore * 0.85 +
          (activityType === 'Beach' ? 8 : activityType === 'Park' ? 5 : 2) +
          (activeOrUpcoming.length === 0 ? 6 : -4),
      ),
      15,
      96,
    );

    const suggestedCrewSize = clamp(
      Math.round(16 + totalWasteKg * 0.08 + (riskLevel === 'Critical' ? 10 : 0)),
      16,
      60,
    );

    const coords = resolveLocalityCoords(locality, activityType);
    const primaryWasteStream = derivePrimaryWasteStream(localReports, activityType);
    const nextScheduledDate = activeOrUpcoming[0]?.date ?? null;

    let summaryReason = '';
    if (daysSinceLastCleanup === null) {
      summaryReason = `No completed impact report on record yet; ${activityType.toLowerCase()} exposure warrants baseline monitoring.`;
    } else if (activeOrUpcoming.length === 0) {
      summaryReason = `${totalWasteKg} kg recovered historically across ${eventEvidenceCount} report${eventEvidenceCount === 1 ? '' : 's'} with ${daysSinceLastCleanup} days elapsed and no upcoming drive scheduled.`;
    } else {
      summaryReason = `${totalWasteKg} kg recovered across ${eventEvidenceCount} report${eventEvidenceCount === 1 ? '' : 's'}; ${daysSinceLastCleanup} days since last cleanup (${isInProgressToday ? 'active drive underway' : `next drive ${nextScheduledDate}`}).`;
    }

    rawList.push({
      id: `hs-${key.replace(/[^a-z0-9]+/g, '-')}`,
      locality,
      activityType,
      lat: coords.lat,
      lng: coords.lng,
      priorityScore,
      riskLevel,
      rePollutionProbability,
      historicalReportsCount: localReports.length,
      completedDrivesCount: completedDrives.length,
      activeOrUpcomingCount: activeOrUpcoming.length,
      totalWasteKg,
      recyclablesKg,
      recyclableRate,
      daysSinceLastCleanup,
      lastCleanupDate,
      nextScheduledDate,
      primaryWasteStream,
      recommendedWindow: recommendWindow(riskLevel, activeOrUpcoming.length > 0),
      suggestedCrewSize,
      radiusMeters: Math.round(280 + priorityScore * 5.2),
      summaryReason,
      scoreBreakdown: {
        wasteSeverity,
        recencyUrgency,
        reportFrequency,
        sectorExposure,
      },
    });
  }

  rawList.sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
    return b.totalWasteKg - a.totalWasteKg;
  });

  return rawList.map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));
}
