import assert from 'node:assert/strict';
import test from 'node:test';
import type { CleanupDrive, ImpactReport } from '../types/civic.ts';
import {
  classifyHotspotRisk,
  computePollutionHotspots,
  resolveLocalityCoords,
} from './hotspotLogic.ts';

function makeDrive(overrides: Partial<CleanupDrive>): CleanupDrive {
  return {
    _id: 'd1',
    refCode: 'GAH-2026-001',
    title: 'Sample Drive',
    locality: 'Eastside District',
    activityType: 'Park',
    status: 'Completed',
    meetingPoint: 'Main Gate',
    organizer: 'Civic Club',
    date: '2026-10-01',
    startTime: '08:00',
    endTime: '11:00',
    capacity: 30,
    wasteTargetKg: 100,
    wasteCollectedKg: 0,
    equipmentProvided: 'Gloves',
    safetyBrief: 'Wear sturdy shoes',
    medicalEmergencyContact: 'Park Ranger',
    medicalEmergencyPhone: '911',
    nearestMedicalFacility: 'City Clinic',
    firstAidAvailable: true,
    foodProvided: 'Water Only',
    foodDetails: 'Refill station',
    description: 'Community cleanup',
    approvalStatus: 'approved',
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-10-01T00:00:00Z',
    ...overrides,
  };
}

function makeReport(overrides: Partial<ImpactReport>): ImpactReport {
  return {
    _id: 'r1',
    reportCode: 'IMP-2026-001',
    driveId: 'd1',
    driveTitle: 'Sample Drive',
    locality: 'Eastside District',
    activityType: 'Park',
    completedDate: '2026-10-01',
    organizer: 'Civic Club',
    leadCoordinator: 'Ward Lead',
    volunteersParticipated: 20,
    totalWasteKg: 260,
    recyclablesKg: 95,
    bagsCollected: 40,
    imageUrl: '/assets/sample.jpg',
    siteNotes: 'Perimeter swept cleanly',
    outcomeSummary: 'Cleaned park perimeter',
    verifiedBy: 'Ward Lead',
    wasteBreakdown: {
      plasticsKg: 120,
      glassMetalKg: 50,
      generalDebrisKg: 70,
      organicKg: 20,
    },
    createdAt: '2026-10-01T00:00:00Z',
    ...overrides,
  };
}

test('computePollutionHotspots ranks high-waste overdue localities highest and assigns valid scores', () => {
  const drives = [
    makeDrive({ _id: 'd1', locality: 'Eastside District', activityType: 'Park', status: 'Completed', date: '2026-10-01' }),
    makeDrive({ _id: 'd2', locality: 'Harbor Ward', activityType: 'Beach', status: 'Completed', date: '2026-12-20' }),
    makeDrive({ _id: 'd3', locality: 'University Quarter', activityType: 'Campus', status: 'In Progress', date: '2026-12-30', wasteCollectedKg: 40 }),
    makeDrive({ _id: 'd4', locality: 'Rejected Site', approvalStatus: 'rejected', status: 'Upcoming', date: '2027-01-20' }),
  ];

  const reports = [
    makeReport({ _id: 'r1', driveId: 'd1', locality: 'Eastside District', activityType: 'Park', completedDate: '2026-10-01', totalWasteKg: 290 }),
    makeReport({ _id: 'r2', driveId: 'd2', locality: 'Harbor Ward', activityType: 'Beach', completedDate: '2026-12-20', totalWasteKg: 80 }),
  ];

  const hotspots = computePollutionHotspots(drives, reports, '2026-12-30');
  assert.equal(hotspots.some((h) => h.locality === 'Rejected Site'), false, 'rejected drives must be excluded');
  assert.equal(hotspots[0].locality, 'Eastside District', 'overdue high-waste site should rank #1');
  assert.equal(hotspots[0].rank, 1);
  assert.ok(hotspots[0].priorityScore > hotspots[hotspots.length - 1].priorityScore);
  assert.ok(hotspots[0].daysSinceLastCleanup === 90);
  assert.equal(hotspots[0].primaryWasteStream, 'Plastics & packaging');
});

test('classifyHotspotRisk maps priority scores cleanly to civic tiers', () => {
  assert.equal(classifyHotspotRisk(80), 'Critical');
  assert.equal(classifyHotspotRisk(62), 'High');
  assert.equal(classifyHotspotRisk(44), 'Moderate');
  assert.equal(classifyHotspotRisk(25), 'Low');
});

test('resolveLocalityCoords returns exact Visakhapatnam coordinates and deterministic fallback for new wards', () => {
  const rkBeach = resolveLocalityCoords('RK Beach (Beach Road)', 'Beach');
  assert.equal(rkBeach.lat, 17.7143);
  assert.equal(rkBeach.lng, 83.3237);

  const customA = resolveLocalityCoords('Madhurawada Civic Park', 'Park');
  const customB = resolveLocalityCoords('Madhurawada Civic Park', 'Park');
  assert.deepEqual(customA, customB);
  assert.ok(customA.lat > 17.6 && customA.lat < 18.0);
  assert.ok(customA.lng > 83.1 && customA.lng < 83.6);
});
