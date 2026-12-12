import type {
  HospitalFacilityOption,
  HospitalRoomSpec,
  PolicyRoomTerms,
  RoomCategoryName,
  RoomDocumentItem,
  RoomEligibilityEvaluation,
  RoomImpactCalculation,
  SavedRoomAdmissionRecord,
} from '../types/claims';

export const DEMO_HOSPITALS: HospitalFacilityOption[] = [
  {
    id: 'manipal-blr',
    name: 'Manipal Care Bengaluru',
    location: 'Old Airport Road, Bengaluru, Karnataka',
    state: 'Karnataka',
    tier: 'Metro Tertiary',
    tariffMultiplier: 1.0,
  },
  {
    id: 'breach-mum',
    name: 'Breach Bay Surgical Centre',
    location: 'South Mumbai, Maharashtra',
    state: 'Maharashtra',
    tier: 'Corporate Surgical',
    tariffMultiplier: 1.15,
  },
  {
    id: 'indraprastha-del',
    name: 'Indraprastha Heart & Multi-Specialty',
    location: 'Sarita Vihar, New Delhi, Delhi NCR',
    state: 'Delhi NCR',
    tier: 'Cardiac Super-Specialty',
    tariffMultiplier: 1.1,
  },
  {
    id: 'apollo-chn',
    name: 'Apollo Metro Ortho & Care Wing',
    location: 'Greams Road, Chennai, Tamil Nadu',
    state: 'Tamil Nadu',
    tier: 'Metro Tertiary',
    tariffMultiplier: 1.0,
  },
  {
    id: 'kims-hyd',
    name: 'KIMS Jubilee Network Hospital',
    location: 'Secunderabad, Hyderabad, Telangana',
    state: 'Telangana',
    tier: 'Tier-2 Multi-Specialty',
    tariffMultiplier: 0.9,
  },
];

export const BASE_ROOM_CATALOG: HospitalRoomSpec[] = [
  // General Accommodation
  {
    id: 'General Ward',
    group: 'General Accommodation',
    shortExplanation:
      'Economical multi-bed common inpatient ward with shared nursing station and standard clinical monitoring.',
    demoRoomNumber: 'GW-104',
    demoBedNumber: 'GW-104-B3',
    availabilityStatus: 'Available',
    bedsInRoom: 8,
    totalSimulatedBeds: 48,
    occupiedSimulatedBeds: 36,
    occupancyType: 'Multi-Bed Ward (8 Beds)',
    dailyRoomRentInr: 1800,
    nursingChargesPerDayInr: 450,
    housekeepingChargesPerDayInr: 250,
    otherChargesPerDayInr: 200,
    isCriticalCare: false,
  },
  {
    id: 'Shared Ward',
    group: 'General Accommodation',
    shortExplanation:
      'Budget-friendly shared bay (3 to 4 beds) with privacy curtains and dedicated ward nursing support.',
    demoRoomNumber: 'SW-202',
    demoBedNumber: 'SW-202-B2',
    availabilityStatus: 'Available',
    bedsInRoom: 4,
    totalSimulatedBeds: 32,
    occupiedSimulatedBeds: 24,
    occupancyType: 'Shared Bay (4 Beds)',
    dailyRoomRentInr: 2800,
    nursingChargesPerDayInr: 600,
    housekeepingChargesPerDayInr: 300,
    otherChargesPerDayInr: 250,
    isCriticalCare: false,
  },
  {
    id: 'Semi-Private Room',
    group: 'General Accommodation',
    shortExplanation:
      'Twin-sharing air-conditioned room for two patients with attached washroom and visitor chair.',
    demoRoomNumber: 'SP-312',
    demoBedNumber: 'SP-312-A',
    availabilityStatus: 'Available',
    bedsInRoom: 2,
    totalSimulatedBeds: 40,
    occupiedSimulatedBeds: 30,
    occupancyType: 'Twin Sharing (2 Beds)',
    dailyRoomRentInr: 4800,
    nursingChargesPerDayInr: 850,
    housekeepingChargesPerDayInr: 400,
    otherChargesPerDayInr: 350,
    isCriticalCare: false,
  },
  {
    id: 'Private Room',
    group: 'General Accommodation',
    shortExplanation:
      'Standard individual patient room offering privacy, attendant couch, and en-suite bathroom.',
    demoRoomNumber: 'PR-408',
    demoBedNumber: 'PR-408-01',
    availabilityStatus: 'Available',
    bedsInRoom: 1,
    totalSimulatedBeds: 30,
    occupiedSimulatedBeds: 23,
    occupancyType: 'Single Private',
    dailyRoomRentInr: 7200,
    nursingChargesPerDayInr: 1100,
    housekeepingChargesPerDayInr: 500,
    otherChargesPerDayInr: 450,
    isCriticalCare: false,
  },
  {
    id: 'Single Occupancy Room',
    group: 'General Accommodation',
    shortExplanation:
      'Compact single-occupancy AC room designed specifically to match standard insurer single-room caps.',
    demoRoomNumber: 'SO-415',
    demoBedNumber: 'SO-415-01',
    availabilityStatus: 'Limited',
    bedsInRoom: 1,
    totalSimulatedBeds: 24,
    occupiedSimulatedBeds: 20,
    occupancyType: 'Single Standard AC',
    dailyRoomRentInr: 6200,
    nursingChargesPerDayInr: 950,
    housekeepingChargesPerDayInr: 450,
    otherChargesPerDayInr: 400,
    isCriticalCare: false,
  },
  {
    id: 'Deluxe Room',
    group: 'General Accommodation',
    shortExplanation:
      'Spacious single room with upgraded furnishings and larger attendant lounge; often exceeds standard policy caps.',
    demoRoomNumber: 'DX-506',
    demoBedNumber: 'DX-506-01',
    availabilityStatus: 'Available',
    bedsInRoom: 1,
    totalSimulatedBeds: 16,
    occupiedSimulatedBeds: 11,
    occupancyType: 'Single Deluxe',
    dailyRoomRentInr: 9800,
    nursingChargesPerDayInr: 1300,
    housekeepingChargesPerDayInr: 650,
    otherChargesPerDayInr: 600,
    isCriticalCare: false,
  },
  {
    id: 'Suite Room',
    group: 'General Accommodation',
    shortExplanation:
      'Executive hospital suite with separate visitor living area; frequently excluded or capped under standard health policies.',
    demoRoomNumber: 'ST-601',
    demoBedNumber: 'ST-601-01',
    availabilityStatus: 'Unavailable (Demo Occupied)',
    bedsInRoom: 1,
    totalSimulatedBeds: 6,
    occupiedSimulatedBeds: 6,
    occupancyType: 'Executive Suite',
    dailyRoomRentInr: 16500,
    nursingChargesPerDayInr: 1800,
    housekeepingChargesPerDayInr: 900,
    otherChargesPerDayInr: 1000,
    isCriticalCare: false,
  },

  // Critical Care Accommodation
  {
    id: 'ICU – Intensive Care Unit',
    group: 'Critical Care Accommodation',
    shortExplanation:
      'Continuous 1:1 or 1:2 critical monitoring, invasive ventilation capability, and round-the-clock intensivist care.',
    demoRoomNumber: 'ICU-02',
    demoBedNumber: 'ICU-02-B5',
    availabilityStatus: 'Available',
    bedsInRoom: 1,
    totalSimulatedBeds: 20,
    occupiedSimulatedBeds: 16,
    occupancyType: 'Critical Care Cubicle',
    dailyRoomRentInr: 14500,
    nursingChargesPerDayInr: 2800,
    housekeepingChargesPerDayInr: 900,
    otherChargesPerDayInr: 1400,
    isCriticalCare: true,
  },
  {
    id: 'HDU – High Dependency Unit',
    group: 'Critical Care Accommodation',
    shortExplanation:
      'Step-down or intermediate critical unit for patients needing close telemetry monitoring without full ICU ventilation.',
    demoRoomNumber: 'HDU-01',
    demoBedNumber: 'HDU-01-B4',
    availabilityStatus: 'Available',
    bedsInRoom: 1,
    totalSimulatedBeds: 14,
    occupiedSimulatedBeds: 10,
    occupancyType: 'Step-Down Monitored Bed',
    dailyRoomRentInr: 9600,
    nursingChargesPerDayInr: 1900,
    housekeepingChargesPerDayInr: 700,
    otherChargesPerDayInr: 850,
    isCriticalCare: true,
  },
  {
    id: 'CCU – Coronary Care Unit',
    group: 'Critical Care Accommodation',
    shortExplanation:
      'Specialized cardiac intensive unit for acute myocardial infarction, arrhythmias, and post-PTCA monitoring.',
    demoRoomNumber: 'CCU-03',
    demoBedNumber: 'CCU-03-B2',
    availabilityStatus: 'Limited',
    bedsInRoom: 1,
    totalSimulatedBeds: 12,
    occupiedSimulatedBeds: 10,
    occupancyType: 'Cardiac Critical Cubicle',
    dailyRoomRentInr: 15500,
    nursingChargesPerDayInr: 2900,
    housekeepingChargesPerDayInr: 950,
    otherChargesPerDayInr: 1500,
    isCriticalCare: true,
  },
  {
    id: 'NICU – Neonatal Intensive Care Unit',
    group: 'Critical Care Accommodation',
    shortExplanation:
      'Specialized incubator & neonatal respiratory support unit for premature or critically ill newborns.',
    demoRoomNumber: 'NICU-01',
    demoBedNumber: 'NICU-01-INC4',
    availabilityStatus: 'Unavailable (Demo Occupied)',
    bedsInRoom: 1,
    totalSimulatedBeds: 10,
    occupiedSimulatedBeds: 10,
    occupancyType: 'Neonatal Incubator Bay',
    dailyRoomRentInr: 12800,
    nursingChargesPerDayInr: 2600,
    housekeepingChargesPerDayInr: 850,
    otherChargesPerDayInr: 1300,
    isCriticalCare: true,
  },
  {
    id: 'PICU – Paediatric Intensive Care Unit',
    group: 'Critical Care Accommodation',
    shortExplanation:
      'Dedicated child-friendly critical care unit staffed by paediatric intensivists and specialized nurses.',
    demoRoomNumber: 'PICU-02',
    demoBedNumber: 'PICU-02-B3',
    availabilityStatus: 'Available',
    bedsInRoom: 1,
    totalSimulatedBeds: 10,
    occupiedSimulatedBeds: 6,
    occupancyType: 'Paediatric Critical Bed',
    dailyRoomRentInr: 12400,
    nursingChargesPerDayInr: 2500,
    housekeepingChargesPerDayInr: 800,
    otherChargesPerDayInr: 1200,
    isCriticalCare: true,
  },
  {
    id: 'SICU – Surgical Intensive Care Unit',
    group: 'Critical Care Accommodation',
    shortExplanation:
      'Post-major surgery critical unit managing complex neuro, cardiac, trauma, or abdominal surgical recovery.',
    demoRoomNumber: 'SICU-01',
    demoBedNumber: 'SICU-01-B6',
    availabilityStatus: 'Available',
    bedsInRoom: 1,
    totalSimulatedBeds: 12,
    occupiedSimulatedBeds: 8,
    occupancyType: 'Surgical Critical Cubicle',
    dailyRoomRentInr: 14200,
    nursingChargesPerDayInr: 2700,
    housekeepingChargesPerDayInr: 900,
    otherChargesPerDayInr: 1350,
    isCriticalCare: true,
  },
  {
    id: 'Isolation Room',
    group: 'Critical Care Accommodation',
    shortExplanation:
      'Negative/positive pressure single room with anteroom for infectious or immunocompromised inpatient care.',
    demoRoomNumber: 'ISO-09',
    demoBedNumber: 'ISO-09-01',
    availabilityStatus: 'Limited',
    bedsInRoom: 1,
    totalSimulatedBeds: 8,
    occupiedSimulatedBeds: 6,
    occupancyType: 'Single Isolation Cubicle',
    dailyRoomRentInr: 10500,
    nursingChargesPerDayInr: 2100,
    housekeepingChargesPerDayInr: 1100,
    otherChargesPerDayInr: 950,
    isCriticalCare: true,
  },

  // Special Accommodation
  {
    id: 'Day Care Bed',
    group: 'Special Accommodation',
    shortExplanation:
      'Short-stay monitored bay (< 24 hours) for cataract surgery, chemotherapy infusion, or dialysis sessions.',
    demoRoomNumber: 'DC-04',
    demoBedNumber: 'DC-04-B7',
    availabilityStatus: 'Available',
    bedsInRoom: 6,
    totalSimulatedBeds: 18,
    occupiedSimulatedBeds: 9,
    occupancyType: 'Day Care Bay',
    dailyRoomRentInr: 2400,
    nursingChargesPerDayInr: 650,
    housekeepingChargesPerDayInr: 250,
    otherChargesPerDayInr: 300,
    isCriticalCare: false,
  },
  {
    id: 'Emergency Observation Bed',
    group: 'Special Accommodation',
    shortExplanation:
      'Triage and short-term stabilization bed in the Emergency Department prior to ward admission or discharge.',
    demoRoomNumber: 'ER-OBS-1',
    demoBedNumber: 'ER-OBS-1-B2',
    availabilityStatus: 'Available',
    bedsInRoom: 4,
    totalSimulatedBeds: 16,
    occupiedSimulatedBeds: 11,
    occupancyType: 'Emergency Triage Bay',
    dailyRoomRentInr: 3200,
    nursingChargesPerDayInr: 900,
    housekeepingChargesPerDayInr: 350,
    otherChargesPerDayInr: 500,
    isCriticalCare: false,
  },
  {
    id: 'Labour and Delivery Room',
    group: 'Special Accommodation',
    shortExplanation:
      'Dedicated LDR suite equipped for obstetric labour monitoring, delivery, and immediate maternal-newborn care.',
    demoRoomNumber: 'LDR-03',
    demoBedNumber: 'LDR-03-01',
    availabilityStatus: 'Available',
    bedsInRoom: 1,
    totalSimulatedBeds: 8,
    occupiedSimulatedBeds: 4,
    occupancyType: 'Single Obstetric Suite',
    dailyRoomRentInr: 8200,
    nursingChargesPerDayInr: 1600,
    housekeepingChargesPerDayInr: 700,
    otherChargesPerDayInr: 750,
    isCriticalCare: false,
  },
  {
    id: 'Post-Operative Recovery Bed',
    group: 'Special Accommodation',
    shortExplanation:
      'PACU recovery bay adjacent to Operating Theatres for post-anaesthesia stabilization before ward transfer.',
    demoRoomNumber: 'PACU-02',
    demoBedNumber: 'PACU-02-B4',
    availabilityStatus: 'Available',
    bedsInRoom: 4,
    totalSimulatedBeds: 12,
    occupiedSimulatedBeds: 7,
    occupancyType: 'PACU Monitored Bay',
    dailyRoomRentInr: 4500,
    nursingChargesPerDayInr: 1200,
    housekeepingChargesPerDayInr: 450,
    otherChargesPerDayInr: 550,
    isCriticalCare: false,
  },
];

export interface PolicyPresetOption {
  id: string;
  label: string;
  terms: PolicyRoomTerms;
}

export const DEMO_POLICY_PRESETS: PolicyPresetOption[] = [
  {
    id: 'standard-5l-1pct',
    label: 'Standard 5L Health Floater (₹5,000/day Cap · Semi-Private Eligible)',
    terms: {
      insurerName: 'NivaShield Health Insurance',
      policyName: 'Arogya Shield Family Floater 5L (Demo)',
      policyNumber: 'POL-DEMO-502819',
      tpaName: 'MediAssist Demo TPA',
      sumInsuredInr: 500000,
      roomRentLimitPerDayInr: 5000,
      roomCategoryEligibility: 'Up to Semi-Private Room',
      singlePrivateRoomEligible: 'No',
      icuCoverageLimitPerDayInr: 10000,
      copaymentPercent: 0,
      deductibleInr: 0,
      subLimitsNote: 'Normal room capped at 1% of Sum Insured (₹5,000/day); ICU capped at 2% (₹10,000/day).',
      policyExclusionsNote: 'Executive Suites & non-medical consumables (IRDAI List I) excluded.',
      proportionateDeductionClause: 'Proportionate Deduction Applies (Per Policy Wording)',
      nonRoomMedicalEstimateInr: 75000,
    },
  },
  {
    id: 'senior-copay',
    label: 'Senior Care Plan (₹5,000 Cap · 20% Co-pay · ₹5,000 Deductible)',
    terms: {
      insurerName: 'ApexCare General Insurance',
      policyName: 'Senior Shield Gold 5L (Demo)',
      policyNumber: 'POL-DEMO-884120',
      tpaName: 'Vidal Health Demo TPA',
      sumInsuredInr: 500000,
      roomRentLimitPerDayInr: 5000,
      roomCategoryEligibility: 'Up to Semi-Private Room',
      singlePrivateRoomEligible: 'No',
      icuCoverageLimitPerDayInr: 12000,
      copaymentPercent: 20,
      deductibleInr: 5000,
      subLimitsNote: 'Mandatory 20% co-payment on admissible claim; cataract & knee sub-limits apply.',
      policyExclusionsNote: 'Deluxe & Suite categories restricted under senior tariff.',
      proportionateDeductionClause: 'None / Not Applicable',
      nonRoomMedicalEstimateInr: 60000,
    },
  },
  {
    id: 'single-private-10l',
    label: 'Comprehensive 10L Plan (Single Private AC · ₹15,000 ICU Cap)',
    terms: {
      insurerName: 'Bharati MedProtect',
      policyName: 'PrimeCare Comprehensive 10L (Demo)',
      policyNumber: 'POL-DEMO-119044',
      tpaName: 'In-House Cashless Desk',
      sumInsuredInr: 1000000,
      roomRentLimitPerDayInr: 8500,
      roomCategoryEligibility: 'Any Non-Suite Room (Up to Private / Single Occupancy)',
      singlePrivateRoomEligible: 'Yes',
      icuCoverageLimitPerDayInr: 18000,
      copaymentPercent: 0,
      deductibleInr: 0,
      subLimitsNote: 'Single Standard Private Room covered; Deluxe/Suite differential payable by patient.',
      policyExclusionsNote: 'Suite upgrade & personal attendant charges excluded.',
      proportionateDeductionClause: 'None / Not Applicable',
      nonRoomMedicalEstimateInr: 90000,
    },
  },
  {
    id: 'incomplete-policy',
    label: 'Incomplete Policy Details (Missing Room Limit — Verification Test)',
    terms: {
      insurerName: 'National JanSuraksha Assurance',
      policyName: 'Policy Schedule Pending Upload (Demo)',
      policyNumber: 'POL-DEMO-000000',
      tpaName: 'Pending TPA Confirmation',
      sumInsuredInr: 500000,
      roomRentLimitPerDayInr: '',
      roomCategoryEligibility: 'Not Specified',
      singlePrivateRoomEligible: 'Unknown',
      icuCoverageLimitPerDayInr: '',
      copaymentPercent: '',
      deductibleInr: '',
      subLimitsNote: '',
      policyExclusionsNote: '',
      proportionateDeductionClause: 'Unknown / Verify Policy Wording',
      nonRoomMedicalEstimateInr: 0,
    },
  },
];

export function getHospitalRooms(hospital: HospitalFacilityOption): HospitalRoomSpec[] {
  return BASE_ROOM_CATALOG.map((room) => ({
    ...room,
    dailyRoomRentInr: Math.round((room.dailyRoomRentInr * hospital.tariffMultiplier) / 50) * 50,
    nursingChargesPerDayInr:
      Math.round((room.nursingChargesPerDayInr * hospital.tariffMultiplier) / 50) * 50,
    housekeepingChargesPerDayInr:
      Math.round((room.housekeepingChargesPerDayInr * hospital.tariffMultiplier) / 50) * 50,
    otherChargesPerDayInr:
      Math.round((room.otherChargesPerDayInr * hospital.tariffMultiplier) / 50) * 50,
  }));
}

export function calculateStayDays(checkInDate: string, expectedDischargeDate: string): number {
  if (!checkInDate || !expectedDischargeDate) return 1;
  const start = new Date(checkInDate);
  const end = new Date(expectedDischargeDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1;
  const diffMs = end.getTime() - start.getTime();
  const days = Math.round(diffMs / (1000 * 60 * 60 * 24));
  return Math.max(1, days);
}

export function evaluateRoomEligibility(
  room: HospitalRoomSpec,
  policy: PolicyRoomTerms
): RoomEligibilityEvaluation {
  const isCritical = room.isCriticalCare;
  const applicableLimitRaw = isCritical
    ? policy.icuCoverageLimitPerDayInr
    : policy.roomRentLimitPerDayInr;

  const hasInsurer = policy.insurerName.trim().length > 0 && policy.policyName.trim().length > 0;
  const hasLimit =
    applicableLimitRaw !== '' && Number.isFinite(Number(applicableLimitRaw)) && Number(applicableLimitRaw) > 0;

  // Check explicit category restriction in entered policy terms
  const catEligibility = policy.roomCategoryEligibility.toLowerCase();
  const roomNameLower = room.id.toLowerCase();

  let categoryRestricted = false;
  if (
    !isCritical &&
    (catEligibility.includes('semi-private') || catEligibility.includes('semi private')) &&
    (roomNameLower.includes('private') ||
      roomNameLower.includes('single occupancy') ||
      roomNameLower.includes('deluxe') ||
      roomNameLower.includes('suite')) &&
    !roomNameLower.includes('semi-private')
  ) {
    categoryRestricted = true;
  } else if (
    !isCritical &&
    catEligibility.includes('general / shared') &&
    !roomNameLower.includes('general') &&
    !roomNameLower.includes('shared') &&
    !roomNameLower.includes('day care') &&
    !roomNameLower.includes('emergency')
  ) {
    categoryRestricted = true;
  } else if (
    !isCritical &&
    catEligibility.includes('non-suite') &&
    (roomNameLower.includes('suite') || roomNameLower.includes('deluxe'))
  ) {
    categoryRestricted = true;
  } else if (
    !isCritical &&
    policy.singlePrivateRoomEligible === 'No' &&
    (roomNameLower === 'private room' ||
      roomNameLower === 'single occupancy room' ||
      roomNameLower === 'deluxe room' ||
      roomNameLower === 'suite room')
  ) {
    categoryRestricted = true;
  }

  // Missing policy info -> NEVER invent rules
  if (!hasInsurer || !hasLimit || policy.roomCategoryEligibility === 'Not Specified') {
    return {
      verdict: 'Policy information incomplete',
      indicator: 'Information missing',
      coverageConfirmed: false,
      applicableDailyLimitInr: hasLimit ? Number(applicableLimitRaw) : null,
      categoryRestricted,
      headline: 'Coverage cannot be confirmed.',
      explanation: `Entered policy details are incomplete (${
        !hasLimit
          ? isCritical
            ? 'missing ICU coverage limit per day'
            : 'missing daily room rent limit'
          : 'missing room category eligibility or insurer policy wording'
      }). Coverage cannot be confirmed without verified policy schedule parameters.`,
    };
  }

  const limit = Number(applicableLimitRaw);

  if (policy.proportionateDeductionClause === 'Unknown / Verify Policy Wording' && room.dailyRoomRentInr > limit) {
    return {
      verdict: 'Manual policy verification required',
      indicator: 'Pending manual verification',
      coverageConfirmed: false,
      applicableDailyLimitInr: limit,
      categoryRestricted,
      headline: 'Manual policy verification required (Above limit & wording unverified)',
      explanation: `Hospital daily room rent (₹${room.dailyRoomRentInr.toLocaleString(
        'en-IN'
      )}) exceeds the entered limit (₹${limit.toLocaleString(
        'en-IN'
      )}/day), and the proportionate deduction clause is marked as unverified. Obtain pre-authorisation clarity from the TPA/insurer.`,
    };
  }

  if (categoryRestricted) {
    return {
      verdict: 'Above stated room rent limit',
      indicator: 'Not within entered limit',
      coverageConfirmed: false,
      applicableDailyLimitInr: limit,
      categoryRestricted: true,
      headline: `Room category restricted by entered policy ("${policy.roomCategoryEligibility}")`,
      explanation: `Even where daily rent appears close to ₹${limit.toLocaleString(
        'en-IN'
      )}, the entered policy restricts eligibility to "${
        policy.roomCategoryEligibility
      }" (Single Private Room Eligible: ${
        policy.singlePrivateRoomEligible
      }). Selecting ${room.id} may trigger room differential and policy-specific deductions.`,
    };
  }

  if (room.dailyRoomRentInr > limit) {
    return {
      verdict: 'Above stated room rent limit',
      indicator: 'Not within entered limit',
      coverageConfirmed: false,
      applicableDailyLimitInr: limit,
      categoryRestricted: false,
      headline: `Above stated ${isCritical ? 'ICU' : 'room rent'} limit by ₹${(
        room.dailyRoomRentInr - limit
      ).toLocaleString('en-IN')}/day`,
      explanation: `Selected ${room.id} rent (₹${room.dailyRoomRentInr.toLocaleString(
        'en-IN'
      )}/day) is higher than the entered policy cap (₹${limit.toLocaleString(
        'en-IN'
      )}/day). The excess daily rent is typically borne by the patient, and additional deductions depend on your exact policy wording.`,
    };
  }

  if (policy.singlePrivateRoomEligible === 'Unknown' && !isCritical && roomNameLower.includes('private')) {
    return {
      verdict: 'Manual policy verification required',
      indicator: 'Pending manual verification',
      coverageConfirmed: false,
      applicableDailyLimitInr: limit,
      categoryRestricted: false,
      headline: 'Manual policy verification required for Private Room eligibility',
      explanation: `Daily rent (₹${room.dailyRoomRentInr.toLocaleString(
        'en-IN'
      )}) is within the ₹${limit.toLocaleString(
        'en-IN'
      )} limit, but Single Private Room eligibility is marked "Unknown". Verify policy schedule before admission.`,
    };
  }

  return {
    verdict: 'Within stated room rent limit',
    indicator: 'Eligible according to entered policy details',
    coverageConfirmed: true,
    applicableDailyLimitInr: limit,
    categoryRestricted: false,
    headline: `Within stated ${isCritical ? 'ICU' : 'room rent'} limit (₹${limit.toLocaleString(
      'en-IN'
    )}/day)`,
    explanation: `Selected ${room.id} daily rent (₹${room.dailyRoomRentInr.toLocaleString(
      'en-IN'
    )}/day) is within the entered policy cap of ₹${limit.toLocaleString(
      'en-IN'
    )}/day. Final payable amounts still depend on policy waiting periods, exclusions, co-payment, and insurer adjudication.`,
  };
}

export function calculateRoomRentImpact(
  room: HospitalRoomSpec,
  policy: PolicyRoomTerms,
  stayDays: number
): RoomImpactCalculation {
  const days = Math.max(1, stayDays);
  const dailyAncillary =
    room.nursingChargesPerDayInr +
    room.housekeepingChargesPerDayInr +
    room.otherChargesPerDayInr;
  const totalRoomRent = room.dailyRoomRentInr * days;
  const totalAncillary = dailyAncillary * days;
  const estimatedTotalAccommodationInr = totalRoomRent + totalAncillary;

  const limitRaw = room.isCriticalCare
    ? policy.icuCoverageLimitPerDayInr
    : policy.roomRentLimitPerDayInr;
  const hasLimit =
    limitRaw !== '' && Number.isFinite(Number(limitRaw)) && Number(limitRaw) > 0;

  if (!hasLimit) {
    return {
      stayDays: days,
      dailyRoomRentInr: room.dailyRoomRentInr,
      dailyAncillaryChargesInr: dailyAncillary,
      estimatedTotalAccommodationInr,
      policyDailyLimitInr: null,
      estimatedEligibleRoomRentInr: null,
      estimatedNonCoveredRoomRentInr: null,
      estimatedCopayInr: 0,
      estimatedDeductibleInr:
        policy.deductibleInr !== '' ? Number(policy.deductibleInr) : 0,
      estimatedProportionateDeductionInr: 0,
      estimatedPatientPayableInr: null,
      calculationComplete: false,
    };
  }

  const limit = Number(limitRaw);
  const eligibleDailyRoom = Math.min(room.dailyRoomRentInr, limit);
  const estimatedEligibleRoomRentInr = eligibleDailyRoom * days;
  const estimatedNonCoveredRoomRentInr = Math.max(
    0,
    totalRoomRent - estimatedEligibleRoomRentInr
  );

  const copayPct =
    policy.copaymentPercent !== '' && Number(policy.copaymentPercent) > 0
      ? Math.min(100, Number(policy.copaymentPercent))
      : 0;
  const deductible =
    policy.deductibleInr !== '' && Number(policy.deductibleInr) > 0
      ? Number(policy.deductibleInr)
      : 0;

  // Eligible base includes covered room rent + standard nursing charges (housekeeping/other treated carefully)
  const admissibleAccommodationBase = Math.max(
    0,
    estimatedEligibleRoomRentInr + room.nursingChargesPerDayInr * days - deductible
  );
  const estimatedCopayInr = Math.round((admissibleAccommodationBase * copayPct) / 100);

  // Proportionate deduction ONLY calculated when explicitly supported by entered policy wording
  let estimatedProportionateDeductionInr = 0;
  if (
    policy.proportionateDeductionClause ===
      'Proportionate Deduction Applies (Per Policy Wording)' &&
    room.dailyRoomRentInr > limit &&
    policy.nonRoomMedicalEstimateInr > 0
  ) {
    const excessRatio = (room.dailyRoomRentInr - limit) / room.dailyRoomRentInr;
    estimatedProportionateDeductionInr = Math.round(
      policy.nonRoomMedicalEstimateInr * excessRatio
    );
  }

  const estimatedUncoveredAncillary =
    (room.housekeepingChargesPerDayInr + room.otherChargesPerDayInr) * days;

  const estimatedPatientPayableInr = Math.min(
    estimatedTotalAccommodationInr + estimatedProportionateDeductionInr,
    estimatedNonCoveredRoomRentInr +
      Math.min(deductible, estimatedEligibleRoomRentInr + room.nursingChargesPerDayInr * days) +
      estimatedCopayInr +
      estimatedUncoveredAncillary +
      estimatedProportionateDeductionInr
  );

  return {
    stayDays: days,
    dailyRoomRentInr: room.dailyRoomRentInr,
    dailyAncillaryChargesInr: dailyAncillary,
    estimatedTotalAccommodationInr,
    policyDailyLimitInr: limit,
    estimatedEligibleRoomRentInr,
    estimatedNonCoveredRoomRentInr,
    estimatedCopayInr,
    estimatedDeductibleInr: deductible,
    estimatedProportionateDeductionInr,
    estimatedPatientPayableInr,
    calculationComplete: true,
  };
}

export function buildDefaultRoomDocuments(hasPolicyDoc = false): RoomDocumentItem[] {
  return [
    { id: 'admission-notes', label: 'Admission Notes', attached: true, fileName: 'admission-clinical-note-demo.pdf', uploadedAt: '2026-12-12 09:20' },
    { id: 'room-allocation', label: 'Room Allocation Record', attached: true, fileName: 'bed-allocation-slip-demo.pdf', uploadedAt: '2026-12-12 09:25' },
    { id: 'pre-auth-form', label: 'Pre-authorisation Form', attached: true, fileName: 'nhcx-preauth-request-demo.pdf', uploadedAt: '2026-12-12 09:40' },
    { id: 'policy-doc', label: 'Insurance Policy Document', attached: hasPolicyDoc, fileName: hasPolicyDoc ? 'policy-schedule-demo.pdf' : undefined, uploadedAt: hasPolicyDoc ? '2026-12-12 09:15' : undefined },
    { id: 'discharge-summary', label: 'Discharge Summary', attached: false },
    { id: 'final-bill', label: 'Final Itemised Hospital Bill', attached: false },
  ];
}

export function buildInitialSyntheticRoomAdmissions(): SavedRoomAdmissionRecord[] {
  return [
    {
      id: 'ADM-DEMO-001',
      linkedClaimId: 'CLM-IN-2026-0101',
      createdAt: '2026-12-10 10:15',
      patientDemoId: 'DEMO-PT-1001',
      patientName: 'Ananya Rao (Demo)',
      age: 32,
      gender: 'Female',
      contactDemo: '+91-98XXX-11021 (Demo)',
      hospitalName: 'Manipal Care Bengaluru',
      hospitalLocation: 'Old Airport Road, Bengaluru, Karnataka',
      department: 'Internal Medicine',
      treatingDoctor: 'Dr. Kavita Hegde (Demo)',
      admissionType: 'Emergency',
      admissionDate: '2026-12-06',
      checkInTime: '09:30',
      expectedDischargeDate: '2026-12-10',
      stayDays: 4,
      diagnosis: 'Dengue Haemorrhagic Fever (A91)',
      procedure: 'Inpatient Platelet & Fluid Management',
      roomCategory: 'Semi-Private Room',
      roomGroup: 'General Accommodation',
      demoRoomNumber: 'SP-312',
      demoBedNumber: 'SP-312-A',
      dailyRoomRentInr: 4800,
      totalEstimatedAccommodationInr: 25600,
      estimatedPatientPayableInr: 3000,
      insuranceProvider: 'NivaShield Health Insurance',
      policyNumber: 'POL-DEMO-502819',
      tpaName: 'MediAssist Demo TPA',
      preAuthStatus: 'Approved',
      eligibilityVerdict: 'Within stated room rent limit',
      documents: buildDefaultRoomDocuments(true),
    },
    {
      id: 'ADM-DEMO-002',
      linkedClaimId: 'CLM-IN-2026-0102',
      createdAt: '2026-12-11 11:40',
      patientDemoId: 'DEMO-PT-1002',
      patientName: 'Rajesh Mehta (Demo)',
      age: 46,
      gender: 'Male',
      contactDemo: '+91-98XXX-22409 (Demo)',
      hospitalName: 'Breach Bay Surgical Centre',
      hospitalLocation: 'South Mumbai, Maharashtra',
      department: 'Minimal Access Surgery',
      treatingDoctor: 'Dr. Siddharth Kulkarni (Demo)',
      admissionType: 'Planned',
      admissionDate: '2026-12-08',
      checkInTime: '08:00',
      expectedDischargeDate: '2026-12-11',
      stayDays: 3,
      diagnosis: 'Acute Calculus Cholecystitis (K80.00)',
      procedure: 'Laparoscopic Cholecystectomy',
      roomCategory: 'Deluxe Room',
      roomGroup: 'General Accommodation',
      demoRoomNumber: 'DX-506',
      demoBedNumber: 'DX-506-01',
      dailyRoomRentInr: 11250,
      totalEstimatedAccommodationInr: 42450,
      estimatedPatientPayableInr: 36800,
      insuranceProvider: 'ApexCare General Insurance',
      policyNumber: 'POL-DEMO-884120',
      tpaName: 'Vidal Health Demo TPA',
      preAuthStatus: 'Approved',
      eligibilityVerdict: 'Above stated room rent limit',
      documents: buildDefaultRoomDocuments(true),
    },
    {
      id: 'ADM-DEMO-003',
      linkedClaimId: 'CLM-IN-2026-0103',
      createdAt: '2026-12-11 14:10',
      patientDemoId: 'DEMO-PT-1003',
      patientName: 'Vikram Sharma (Demo)',
      age: 58,
      gender: 'Male',
      contactDemo: '+91-98XXX-77310 (Demo)',
      hospitalName: 'Indraprastha Heart & Multi-Specialty',
      hospitalLocation: 'Sarita Vihar, New Delhi, Delhi NCR',
      department: 'Interventional Cardiology',
      treatingDoctor: 'Dr. Arvind Malhotra (Demo)',
      admissionType: 'Emergency',
      admissionDate: '2026-12-09',
      checkInTime: '02:15',
      expectedDischargeDate: '2026-12-14',
      stayDays: 5,
      diagnosis: 'Acute Anterior STEMI (I21.09)',
      procedure: 'Primary PTCA with Drug-Eluting Stent',
      roomCategory: 'CCU – Coronary Care Unit',
      roomGroup: 'Critical Care Accommodation',
      demoRoomNumber: 'CCU-03',
      demoBedNumber: 'CCU-03-B2',
      dailyRoomRentInr: 17050,
      totalEstimatedAccommodationInr: 114650,
      estimatedPatientPayableInr: 22400,
      insuranceProvider: 'Bharati MedProtect',
      policyNumber: 'POL-DEMO-119044',
      tpaName: 'In-House Cashless Desk',
      preAuthStatus: 'Query Raised',
      eligibilityVerdict: 'Manual policy verification required',
      documents: buildDefaultRoomDocuments(false),
    },
    {
      id: 'ADM-DEMO-004',
      linkedClaimId: 'CLM-IN-2026-0104',
      createdAt: '2026-12-11 16:05',
      patientDemoId: 'DEMO-PT-1004',
      patientName: 'Meenakshi Sundaram (Demo)',
      age: 62,
      gender: 'Female',
      contactDemo: '+91-98XXX-55182 (Demo)',
      hospitalName: 'Apollo Metro Ortho & Care Wing',
      hospitalLocation: 'Greams Road, Chennai, Tamil Nadu',
      department: 'Orthopaedics & Joint Replacement',
      treatingDoctor: 'Dr. R. Subramanian (Demo)',
      admissionType: 'Planned',
      admissionDate: '2026-12-07',
      checkInTime: '10:00',
      expectedDischargeDate: '2026-12-12',
      stayDays: 5,
      diagnosis: 'Primary Osteoarthritis Knee (M17.11)',
      procedure: 'Unilateral Total Knee Replacement',
      roomCategory: 'Single Occupancy Room',
      roomGroup: 'General Accommodation',
      demoRoomNumber: 'SO-415',
      demoBedNumber: 'SO-415-01',
      dailyRoomRentInr: 6200,
      totalEstimatedAccommodationInr: 40000,
      estimatedPatientPayableInr: 4250,
      insuranceProvider: 'NivaShield Health Insurance',
      policyNumber: 'POL-DEMO-119044',
      tpaName: 'MediAssist Demo TPA',
      preAuthStatus: 'Approved',
      eligibilityVerdict: 'Within stated room rent limit',
      documents: buildDefaultRoomDocuments(true),
    },
    {
      id: 'ADM-DEMO-005',
      createdAt: '2026-12-12 08:30',
      patientDemoId: 'DEMO-PT-1055',
      patientName: 'Srinivas Reddy (Demo)',
      age: 41,
      gender: 'Male',
      contactDemo: '+91-98XXX-90123 (Demo)',
      hospitalName: 'KIMS Jubilee Network Hospital',
      hospitalLocation: 'Secunderabad, Hyderabad, Telangana',
      department: 'General Medicine',
      treatingDoctor: 'Dr. Padma Rao (Demo)',
      admissionType: 'Planned',
      admissionDate: '2026-12-12',
      checkInTime: '11:00',
      expectedDischargeDate: '2026-12-14',
      stayDays: 2,
      diagnosis: 'Acute Gastritis / Observation',
      procedure: 'Medical Management & Endoscopy',
      roomCategory: 'General Ward',
      roomGroup: 'General Accommodation',
      demoRoomNumber: 'GW-104',
      demoBedNumber: 'GW-104-B3',
      dailyRoomRentInr: 1600,
      totalEstimatedAccommodationInr: 4800,
      estimatedPatientPayableInr: 800,
      insuranceProvider: 'National JanSuraksha Assurance',
      policyNumber: 'POL-DEMO-000000',
      tpaName: 'Pending TPA Confirmation',
      preAuthStatus: 'Requested',
      eligibilityVerdict: 'Policy information incomplete',
      documents: buildDefaultRoomDocuments(false),
    },
  ];
}

export function getRoomCategoriesCount(): number {
  return BASE_ROOM_CATALOG.length;
}

export type { RoomCategoryName };
