import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDriveShareCaption,
  buildDriveShareUrl,
  buildQrCheckInUrl,
  buildSeasonalWeatherBaseline,
  buildVolunteersCsv,
  computeAdminAnalytics,
  computeOrganizerAnalytics,
  computePortalMetrics,
  computeRegistrationPoints,
  computeVolunteerLeaderboard,
  computeVolunteerTier,
  detectDriveAnomalyHints,
  escapeCsvCell,
  evaluateWeatherSuitability,
  filterAndSortDrives,
  isSafeAuthorizationDocUrl,
  isSafeImageUrl,
  validateAccountRegisterInput,
  validateDriveInput,
  validateImpactInput,
  validateOrganizerLoginInput,
  validateOrganizerRegisterInput,
  validateVolunteerInput,
} from './civicLogic.ts';
import type {
  CleanupDrive,
  ImpactReport,
  OrganizerVerificationBundle,
  UserProfile,
  VolunteerRegistration,
} from '../types/civic.ts';

const sampleDrives: CleanupDrive[] = [
  {
    _id: 'drv-1',
    refCode: 'GAH-2027-001',
    title: 'North Harbor Shoreline Cleanup',
    locality: 'Harbor Ward',
    activityType: 'Beach',
    status: 'Upcoming',
    meetingPoint: 'Pier 4 Boardwalk Entrance',
    organizer: 'Coastal Stewards Alliance',
    organizerId: 'org-1',
    date: '2027-01-18',
    startTime: '08:30',
    endTime: '11:30',
    capacity: 2,
    wasteTargetKg: 180,
    wasteCollectedKg: 0,
    equipmentProvided: 'Gloves, canvas sacks, grabbers',
    safetyBrief: 'Wear closed-toe shoes and stay off wet riprap.',
    medicalEmergencyContact: 'Harbor First-Aid Lead',
    medicalEmergencyPhone: '911 / 555-0191',
    nearestMedicalFacility: 'Harbor Urgent Care (1.2 km)',
    firstAidAvailable: true,
    foodProvided: 'Provided',
    foodDetails: 'Packed breakfast wraps and drinking water jugs.',
    description: 'Seasonal shoreline litter sweep covering dunes and tide lines.',
    createdAt: '2026-12-01T08:00:00Z',
    updatedAt: '2026-12-01T08:00:00Z',
  },
  {
    _id: 'drv-2',
    refCode: 'GAH-2026-012',
    title: 'Oakridge Botanical Trail Restoration',
    locality: 'Central District',
    activityType: 'Park',
    status: 'Completed',
    meetingPoint: 'East Gate Pavilion',
    organizer: 'Oakridge Neighborhood Civic Guild',
    organizerId: null,
    date: '2026-11-12',
    startTime: '09:00',
    endTime: '12:00',
    capacity: 30,
    wasteTargetKg: 150,
    wasteCollectedKg: 210,
    equipmentProvided: 'Rakes, compost bags, gloves',
    safetyBrief: 'Use lifting straps for heavy branches.',
    medicalEmergencyContact: 'Central Parks Ranger',
    medicalEmergencyPhone: '911 / 555-0196',
    nearestMedicalFacility: 'Central Health Clinic (1.1 km)',
    firstAidAvailable: true,
    foodProvided: 'Water Only',
    foodDetails: 'Water dispensers provided at pavilion.',
    description: 'Clearing storm debris and litter along public trails.',
    createdAt: '2026-10-20T08:00:00Z',
    updatedAt: '2026-11-13T08:00:00Z',
  },
  {
    _id: 'drv-3',
    refCode: 'GAH-2027-004',
    title: 'State Quad Recycling & Litter Audit',
    locality: 'University Quarter',
    activityType: 'Campus',
    status: 'Upcoming',
    meetingPoint: 'Founders Courtyard North Table',
    organizer: 'Campus Ecology Society',
    organizerId: 'org-2',
    date: '2027-01-25',
    startTime: '10:00',
    endTime: '13:00',
    capacity: 40,
    wasteTargetKg: 120,
    wasteCollectedKg: 0,
    equipmentProvided: 'Sorting totes, gloves, clipboards',
    safetyBrief: 'Do not compress glass containers inside bags.',
    medicalEmergencyContact: 'Campus Health Desk',
    medicalEmergencyPhone: '555-0193',
    nearestMedicalFacility: 'Student Health Center (200 m)',
    firstAidAvailable: true,
    foodProvided: 'Not Provided',
    foodDetails: 'Bring personal snacks and water.',
    description: 'Student-led campus courtyard litter audit and waste diversion.',
    createdAt: '2026-12-05T08:00:00Z',
    updatedAt: '2026-12-05T08:00:00Z',
  },
];

const sampleVolunteers: VolunteerRegistration[] = [
  {
    _id: 'vol-1',
    regNumber: 'VOL-2027-001',
    driveId: 'drv-1',
    fullName: 'Maya Patel',
    email: 'maya.patel@example.org',
    phone: '555-0142',
    affiliation: 'Coastal Stewards Alliance',
    rolePreference: 'Sorting Lead',
    preferredActivity: 'Beach',
    attendanceStatus: 'Registered',
    hoursLogged: 0,
    safetyAcknowledged: true,
    registeredAt: '2026-12-10T10:00:00Z',
    updatedAt: '2026-12-10T10:00:00Z',
  },
  {
    _id: 'vol-2',
    regNumber: 'VOL-2026-014',
    driveId: 'drv-2',
    fullName: 'David Chen',
    email: 'david.chen@example.org',
    phone: '555-0188',
    affiliation: 'Independent',
    rolePreference: 'General Collector',
    preferredActivity: 'Park',
    attendanceStatus: 'Completed',
    hoursLogged: 3,
    safetyAcknowledged: true,
    registeredAt: '2026-11-01T10:00:00Z',
    updatedAt: '2026-11-12T13:00:00Z',
  },
  {
    _id: 'vol-3',
    regNumber: 'VOL-2026-015',
    driveId: 'drv-2',
    fullName: 'Elena Brooks',
    email: 'elena.brooks@example.org',
    phone: '555-0191',
    affiliation: 'Oakridge Neighborhood Civic Guild',
    rolePreference: 'Safety Monitor',
    preferredActivity: 'Park',
    attendanceStatus: 'No-Show',
    hoursLogged: 0,
    safetyAcknowledged: true,
    registeredAt: '2026-11-02T10:00:00Z',
    updatedAt: '2026-11-12T13:00:00Z',
  },
];

const sampleReports: ImpactReport[] = [
  {
    _id: 'rep-1',
    reportCode: 'IMP-2026-012',
    driveId: 'drv-2',
    driveTitle: 'Oakridge Botanical Trail Restoration',
    locality: 'Central District',
    activityType: 'Park',
    completedDate: '2026-11-12',
    organizer: 'Oakridge Neighborhood Civic Guild',
    leadCoordinator: 'Samuel Ortiz',
    volunteersParticipated: 24,
    bagsCollected: 38,
    totalWasteKg: 215,
    recyclablesKg: 90,
    wasteBreakdown: {
      plasticsKg: 42,
      glassMetalKg: 48,
      generalDebrisKg: 75,
      organicKg: 50,
    },
    siteNotes: 'All trail markers visible and stormwater grates cleared.',
    outcomeSummary: '215 kg removed from park corridors with 42% diverted to recycling.',
    verifiedBy: 'Municipal Parks Division',
    createdAt: '2026-11-13T09:00:00Z',
  },
];

test('validateDriveInput validates medical emergency and food fields', () => {
  const bad = validateDriveInput({
    title: 'Hi',
    startTime: '12:00',
    endTime: '10:00',
    capacity: 2,
    wasteTargetKg: 5,
    date: '2027-02-31',
    medicalEmergencyContact: '',
    medicalEmergencyPhone: 'abc',
    nearestMedicalFacility: '',
    foodProvided: 'Provided',
    foodDetails: '',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.medicalEmergencyContact);
  assert.ok(bad.errors.medicalEmergencyPhone);
  assert.ok(bad.errors.nearestMedicalFacility);
  assert.ok(bad.errors.foodDetails);

  const ok = validateDriveInput({
    title: 'West Cove Coastal Cleanup Drive',
    locality: 'Harbor Ward',
    activityType: 'Beach',
    meetingPoint: 'West Cove Access Ramp B',
    organizer: 'Bayfront Civic Association',
    date: '2027-03-14',
    startTime: '08:00',
    endTime: '11:00',
    capacity: 45,
    wasteTargetKg: 250,
    equipmentProvided: 'Reusable sacks, gloves, tongs',
    safetyBrief: 'Stay above the high tide mark and follow steward signals.',
    medicalEmergencyContact: 'Harbor Medic Team',
    medicalEmergencyPhone: '911 / 555-0190',
    nearestMedicalFacility: 'Bayfront Hospital (1.5 km)',
    firstAidAvailable: true,
    foodProvided: 'Provided',
    foodDetails: 'Sandwiches, fruit, and drinking water provided.',
    description: 'Annual spring shoreline sweep coordinated with district parks.',
  });
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.errors, {});
});

test('validateOrganizerRegisterInput and validateOrganizerLoginInput enforce credentials', () => {
  const badReg = validateOrganizerRegisterInput({
    name: 'A',
    email: 'invalid',
    organization: '',
    password: 'short',
  });
  assert.equal(badReg.valid, false);
  assert.ok(badReg.errors.name);
  assert.ok(badReg.errors.email);
  assert.ok(badReg.errors.organization);
  assert.ok(badReg.errors.password);

  const okReg = validateOrganizerRegisterInput({
    name: 'Priya Sharma',
    email: 'priya@civic.org',
    organization: 'Northside Green Guild',
    password: 'strong-password-123',
  });
  assert.equal(okReg.valid, true);

  const badLogin = validateOrganizerLoginInput({ email: 'nope', password: '' });
  assert.equal(badLogin.valid, false);
});

test('buildDriveShareUrl and buildDriveShareCaption format complete links and captions', () => {
  const url = buildDriveShareUrl('https://greenaction.example/', 'GAH-2027-001', 'register');
  assert.equal(url, 'https://greenaction.example/?drive=GAH-2027-001&action=register');

  const detailsUrl = buildDriveShareUrl('https://greenaction.example', 'GAH-2027-001', 'details');
  assert.equal(detailsUrl, 'https://greenaction.example/?drive=GAH-2027-001');

  const caption = buildDriveShareCaption(sampleDrives[0], url);
  assert.ok(caption.includes('North Harbor Shoreline Cleanup'));
  assert.ok(caption.includes('Refreshments: Provided'));
  assert.ok(caption.includes('911 / 555-0191'));
  assert.ok(caption.includes(url));
});

test('validateVolunteerInput prevents duplicate sign-up, closed drives, and missing safety consent', () => {
  const dup = validateVolunteerInput(
    {
      driveId: 'drv-1',
      fullName: 'Maya Patel',
      email: 'MAYA.PATEL@example.org',
      phone: '555-0142',
      affiliation: 'Coastal Stewards',
      rolePreference: 'General Collector',
      preferredActivity: 'Beach',
      safetyAcknowledged: false,
    },
    sampleDrives[0],
    sampleVolunteers,
  );
  assert.equal(dup.valid, false);
  assert.ok(dup.errors.email);
  assert.ok(dup.errors.safetyAcknowledged);

  const closed = validateVolunteerInput(
    {
      driveId: 'drv-2',
      fullName: 'Noah Kim',
      email: 'noah.kim@example.org',
      phone: '555-0155',
      affiliation: 'Independent',
      rolePreference: 'General Collector',
      preferredActivity: 'Park',
      safetyAcknowledged: true,
    },
    sampleDrives[1],
    sampleVolunteers,
  );
  assert.equal(closed.valid, false);
  assert.ok(closed.errors.driveId);

  const fullVolunteers: VolunteerRegistration[] = [
    ...sampleVolunteers,
    { ...sampleVolunteers[0], _id: 'vol-9', email: 'other@example.org' },
  ];
  const atCapacity = validateVolunteerInput(
    {
      driveId: 'drv-1',
      fullName: 'Liam Wu',
      email: 'liam.wu@example.org',
      phone: '555-0199',
      affiliation: 'Independent',
      rolePreference: 'Data Weigher',
      preferredActivity: 'Beach',
      safetyAcknowledged: true,
    },
    sampleDrives[0],
    fullVolunteers,
  );
  assert.equal(atCapacity.valid, false);
  assert.match(atCapacity.errors.driveId ?? '', /capacity/i);
});

test('validateImpactInput enforces recyclables <= total waste', () => {
  const res = validateImpactInput({
    driveId: 'drv-1',
    completedDate: '2027-01-18',
    leadCoordinator: 'Avery Gomez',
    volunteersParticipated: 18,
    bagsCollected: 25,
    plasticsKg: 20,
    glassMetalKg: 10,
    generalDebrisKg: 15,
    organicKg: 5,
    recyclablesKg: 80,
    siteNotes: 'Completed clearing of north jetty footpath.',
    outcomeSummary: 'Shoreline cleared of plastic drift and fishing twine.',
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors.recyclablesKg);
});

test('filterAndSortDrives filters by activity, locality, status, and sorts active first', () => {
  const beachOnly = filterAndSortDrives(sampleDrives, {
    search: '',
    locality: 'All',
    activityType: 'Beach',
    status: 'All',
    sortBy: 'active-first',
  });
  assert.equal(beachOnly.length, 1);
  assert.equal(beachOnly[0]._id, 'drv-1');

  const queryMatch = filterAndSortDrives(sampleDrives, {
    search: 'founders courtyard',
    locality: 'All',
    activityType: 'All',
    status: 'Upcoming',
    sortBy: 'active-first',
  });
  assert.equal(queryMatch.length, 1);
  assert.equal(queryMatch[0]._id, 'drv-3');

  const activeFirst = filterAndSortDrives(sampleDrives, {
    search: '',
    locality: 'All',
    activityType: 'All',
    status: 'All',
    sortBy: 'active-first',
  });
  assert.equal(activeFirst[0].status, 'Upcoming');
  assert.equal(activeFirst[2].status, 'Completed');
});

test('computePortalMetrics computes attendance completion rate, waste totals, and category rows', () => {
  const metrics = computePortalMetrics(sampleDrives, sampleVolunteers, sampleReports);
  assert.equal(metrics.totalDrives, 3);
  assert.equal(metrics.upcomingDrives, 2);
  assert.equal(metrics.completedDrives, 1);
  assert.equal(metrics.activeRegistered, 3);
  assert.equal(metrics.completedAttendance, 1);
  assert.equal(metrics.attendanceRate, 50);
  assert.equal(metrics.totalWasteKg, 215);
  assert.equal(metrics.totalRecyclablesKg, 90);
  assert.equal(metrics.recyclableRate, 42);
  assert.equal(metrics.byCategory.length, 3);
});

test('escapeCsvCell neutralizes spreadsheet formula injection and builds valid CSV', () => {
  assert.equal(escapeCsvCell('=CMD|calc'), "'=CMD|calc");
  assert.equal(escapeCsvCell('+123'), "'+123");
  assert.equal(escapeCsvCell('Harbor, Ward'), '"Harbor, Ward"');

  const csv = buildVolunteersCsv(
    sampleVolunteers.slice(0, 1),
    new Map(sampleDrives.map((d) => [d._id, d])),
  );
  assert.ok(csv.includes('Registration ID'));
  assert.ok(csv.includes('Maya Patel'));
  assert.ok(csv.includes('GAH-2027-001'));
});

test('isSafeImageUrl blocks javascript, data URLs, and path traversal uploads', () => {
  assert.equal(isSafeImageUrl('/src/assets/images/impact_beach_cleanup_1798690793249.jpg'), true);
  assert.equal(isSafeImageUrl('/api/uploads/123e4567-e89b-12d3-a456-426614174000.jpg'), true);
  assert.equal(isSafeImageUrl('/api/uploads/../secret.jpg'), false);
  assert.equal(isSafeImageUrl('/api/uploads/script.svg'), false);
  assert.equal(isSafeImageUrl('https://example.org/photo.jpg'), true);
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('data:text/html,<script>alert(1)</script>'), false);
});

test('buildQrCheckInUrl encodes refCode and token cleanly', () => {
  const url = buildQrCheckInUrl('https://hub.example/', 'GAH-2027-001', 'tok_abc123');
  assert.equal(url, 'https://hub.example/?drive=GAH-2027-001&qr=tok_abc123');
});

test('computeRegistrationPoints, computeVolunteerTier, and computeVolunteerLeaderboard award bonuses and streaks', () => {
  const qrCompleted: VolunteerRegistration = {
    ...sampleVolunteers[1],
    _id: 'vol-q1',
    rolePreference: 'Sorting Lead',
    hoursLogged: 3,
    checkedInVia: 'qr',
  };
  // 100 base + 75 hours + 30 Sorting Lead + 20 QR = 225
  assert.equal(computeRegistrationPoints(qrCompleted), 225);

  const secondCompleted: VolunteerRegistration = {
    ...qrCompleted,
    _id: 'vol-q2',
    driveId: 'drv-1',
    rolePreference: 'Safety Monitor',
    hoursLogged: 4,
    checkedInVia: 'qr',
  };
  // 100 + 100 + 30 + 20 = 250
  assert.equal(computeRegistrationPoints(secondCompleted), 250);

  const board = computeVolunteerLeaderboard([qrCompleted, secondCompleted, sampleVolunteers[2]]);
  assert.equal(board[0].email, qrCompleted.email);
  // 225 + 250 + 50 streak bonus = 525
  assert.equal(board[0].totalPoints, 525);
  assert.equal(board[0].tier, 'Eco Champion');
  assert.ok(board[0].badges.includes('Repeat Steward'));
  assert.ok(board[0].badges.includes('QR Verified'));
  assert.ok(board[0].badges.includes('Sorting Specialist'));
  assert.ok(board[0].badges.includes('Safety Lead'));
  assert.equal(board[0].unlockedPerks.length, 4);

  assert.equal(computeVolunteerTier(150).tier, 'Civic Steward');
  assert.equal(computeVolunteerTier(250).tier, 'Green Advocate');
  assert.equal(computeVolunteerTier(500).tier, 'Eco Champion');
  assert.equal(computeVolunteerTier(900).tier, 'Urban Guardian');
});

test('evaluateWeatherSuitability and buildSeasonalWeatherBaseline classify conditions accurately', () => {
  const fav = evaluateWeatherSuitability({
    tempMaxC: 21,
    precipitationChancePct: 5,
    precipitationMm: 0,
    windSpeedKmh: 10,
    uvIndex: 4,
  });
  assert.equal(fav.suitability, 'Favorable');
  assert.equal(fav.score, 100);

  const caution = evaluateWeatherSuitability({
    tempMaxC: 31,
    precipitationChancePct: 45,
    precipitationMm: 4,
    windSpeedKmh: 18,
    uvIndex: 6,
  });
  assert.equal(caution.suitability, 'Caution');

  const postpone = evaluateWeatherSuitability({
    tempMaxC: 36,
    precipitationChancePct: 85,
    precipitationMm: 18,
    windSpeedKmh: 45,
    uvIndex: 9,
  });
  assert.equal(postpone.suitability, 'Postpone Advised');
  assert.ok(postpone.score < 45);

  const baseline = buildSeasonalWeatherBaseline('RK Beach (Beach Road)', '2027-07-15');
  assert.equal(baseline.source, 'seasonal-baseline');
  assert.equal(baseline.locality, 'RK Beach (Beach Road)');
  assert.ok(baseline.advisories.length >= 1);
});

test('computeOrganizerAnalytics scopes totals, funnel, proof completion, and drive performance', () => {
  const repWithProof: ImpactReport = {
    ...sampleReports[0],
    beforeImageUrl: '/src/assets/images/before_park_trail_1798694335122.jpg',
    imageUrl: '/src/assets/images/impact_park_restoration_1798690793835.jpg',
  };
  const analytics = computeOrganizerAnalytics([sampleDrives[1]], sampleVolunteers, [repWithProof]);
  assert.equal(analytics.ownedDrivesCount, 1);
  assert.equal(analytics.proofCompletedCount, 1);
  assert.equal(analytics.proofPendingCount, 0);
  assert.equal(analytics.totalWasteKg, 215);
  assert.equal(analytics.attendanceFunnel.length, 4);
  assert.equal(analytics.wasteComposition.length, 4);
  assert.equal(analytics.drivePerformance[0].hasBeforeProof, true);
  assert.equal(analytics.drivePerformance[0].hasAfterProof, true);
});

test('isSafeAuthorizationDocUrl allows UUID pdf/image uploads and blocks traversal', () => {
  assert.equal(isSafeAuthorizationDocUrl('/api/uploads/123e4567-e89b-12d3-a456-426614174000.pdf'), true);
  assert.equal(isSafeAuthorizationDocUrl('/api/uploads/123e4567-e89b-12d3-a456-426614174000.png'), true);
  assert.equal(isSafeAuthorizationDocUrl('/api/uploads/../secret.pdf'), false);
  assert.equal(isSafeAuthorizationDocUrl('javascript:alert(1)'), false);
});

test('validateAccountRegisterInput enforces 4-pillar organizer rules, strict 18+, and welcomes first-time organizers', () => {
  const blockedAdmin = validateAccountRegisterInput({
    name: 'Sneaky User',
    email: 'sneaky@example.org',
    organization: 'Test',
    password: 'strong-password-123',
    role: 'admin' as unknown as 'volunteer',
  });
  assert.equal(blockedAdmin.valid, false);
  assert.ok(blockedAdmin.errors.role);

  const volOk = validateAccountRegisterInput({
    name: 'Asha Rao',
    email: 'asha@example.org',
    organization: '',
    password: 'strong-password-123',
    role: 'volunteer',
  });
  assert.equal(volOk.valid, true);

  const validFirstTimeBundle: OrganizerVerificationBundle = {
    identity: {
      phone: '+91 98480 12345',
      idType: 'College / Student ID',
      idReference: 'ANITS-22CS048',
      ageConfirmed18Plus: true,
    },
    organizationDetails: {
      organizationType: 'Student Club',
      socialOrWebsiteUrl: 'https://instagram.com/anits_green_club',
      authorizationDocUrl: '/api/uploads/123e4567-e89b-12d3-a456-426614174000.pdf',
      authorizationDocName: 'anits-auth.pdf',
    },
    locationAuthenticity: {
      operatingLocality: 'ANITS Campus (Sangivalasa)',
      proposedSites: 'ANITS Main Gate Avenue & Bheemili Road',
      localConnectionNote: 'Final-year student coordinator living in Tagarapuvalasa.',
      permissionStatus: 'Permission Obtained',
      permissionNote: 'Approved by faculty NSS coordinator',
    },
    experience: {
      isFirstTimeOrganizer: true,
      pastDrivesCount: 0,
      pastDrivesSummary: '',
      pastActivityUrl: '',
      pastVolunteersCount: 0,
      referenceContact: 'Dr. Ramesh Babu (NSS Coordinator)',
    },
  };

  const firstTimeOk = validateAccountRegisterInput({
    name: 'Karthikeya Naidu',
    email: 'karthik@anits.edu.in',
    organization: 'ANITS Green Club',
    password: 'strong-password-123',
    role: 'organizer',
    organizerVerification: validFirstTimeBundle,
  });
  assert.equal(firstTimeOk.valid, true, 'first-time organizer with 0 past drives must pass cleanly');

  const underageBlocked = validateAccountRegisterInput({
    name: 'Karthikeya Naidu',
    email: 'karthik@anits.edu.in',
    organization: 'ANITS Green Club',
    password: 'strong-password-123',
    role: 'organizer',
    organizerVerification: {
      ...validFirstTimeBundle,
      identity: { ...validFirstTimeBundle.identity, ageConfirmed18Plus: false },
    },
  });
  assert.equal(underageBlocked.valid, false);
  assert.ok(underageBlocked.errors.ageConfirmed18Plus);

  const aadhaarBlocked = validateAccountRegisterInput({
    name: 'Karthikeya Naidu',
    email: 'karthik@anits.edu.in',
    organization: 'ANITS Green Club',
    password: 'strong-password-123',
    role: 'organizer',
    organizerVerification: {
      ...validFirstTimeBundle,
      identity: { ...validFirstTimeBundle.identity, idReference: '123456789012' },
    },
  });
  assert.equal(aadhaarBlocked.valid, false);
  assert.ok(aadhaarBlocked.errors.idReference);
});

test('detectDriveAnomalyHints flags missing proof and inflated waste figures', () => {
  const suspiciousDrive: CleanupDrive = {
    ...sampleDrives[1],
    wasteTargetKg: 50,
    wasteCollectedKg: 260,
  };
  const suspiciousReport: ImpactReport = {
    ...sampleReports[0],
    volunteersParticipated: 2,
    totalWasteKg: 260,
  };
  const hints = detectDriveAnomalyHints(suspiciousDrive, sampleVolunteers, suspiciousReport);
  assert.ok(hints.some((h) => h.includes('3x')));
  assert.ok(hints.some((h) => h.includes('Before or After')));
  assert.ok(hints.some((h) => h.includes('>45 kg/person')));
});

test('computeAdminAnalytics summarizes approved-scoped metrics, conversion rates, and ward breakdown', () => {
  const users: UserProfile[] = [
    {
      _id: 'u-1',
      name: 'Central Admin',
      email: 'admin@civic.org',
      organization: 'Green Action Hub',
      role: 'admin',
      approvalStatus: 'approved',
      accountStatus: 'active',
      createdAt: '2026-12-01T00:00:00Z',
    },
    {
      _id: 'u-2',
      name: 'Club Applicant',
      email: 'club@civic.org',
      organization: 'ANITS Green Club',
      role: 'organizer',
      approvalStatus: 'pending',
      accountStatus: 'active',
      createdAt: '2026-12-02T00:00:00Z',
    },
    {
      _id: 'u-3',
      name: 'Volunteer Member',
      email: 'vol@civic.org',
      organization: 'Independent',
      role: 'volunteer',
      approvalStatus: 'approved',
      accountStatus: 'active',
      createdAt: '2026-12-03T00:00:00Z',
    },
  ];
  const drives: CleanupDrive[] = [
    { ...sampleDrives[0], approvalStatus: 'pending', verificationStatus: 'unverified' },
    { ...sampleDrives[1], approvalStatus: 'approved', verificationStatus: 'flagged', suspiciousFlagReason: 'Check scale log' },
    { ...sampleDrives[2], approvalStatus: 'rejected', verificationStatus: 'unverified' },
  ];
  const adminStats = computeAdminAnalytics(users, drives, sampleVolunteers, sampleReports);
  assert.equal(adminStats.totalUsers, 3);
  assert.equal(adminStats.pendingOrganizers, 1);
  assert.equal(adminStats.totalVolunteersCount, 1);
  assert.equal(adminStats.pendingDriveProposals, 1);
  assert.equal(adminStats.approvedDrives, 1);
  assert.equal(adminStats.rejectedDrives, 1);
  assert.equal(adminStats.flaggedDrives, 1);
  assert.equal(adminStats.wardBreakdown.length, 1);
  assert.equal(adminStats.conversionMetrics.activeRegistered, 2);
  assert.equal(adminStats.conversionMetrics.firstTimeOrganizerCount, 1);
  assert.ok(adminStats.suspiciousQueue.length >= 1);
  assert.equal(adminStats.wasteBySector.length, 3);
  assert.equal(adminStats.drivesByApproval.length, 4);
});


