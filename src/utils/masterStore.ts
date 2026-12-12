import { DEMO_POLICY_PRESETS } from '../data/roomSelectionData';
import type {
  BillingChargeCategory,
  BillingLineItem,
  ClaimBillingLedger,
  ClaimRecord,
  InsurerQueryRecord,
  Journey16Stage,
  MasterPatientProfile,
  MasterPolicyProfile,
  SavedRoomAdmissionRecord,
  WorkflowTaskItem,
} from '../types/claims';

export const BILLING_CATEGORIES: BillingChargeCategory[] = [
  'Room rent',
  'Nursing',
  'Doctor consultation',
  'Procedures',
  'Surgery',
  'Medicines',
  'Diagnostics',
  'Laboratory',
  'Radiology',
  'Implants',
  'Consumables',
  'ICU charges',
  'Other hospital charges',
];

export function buildDefaultMasterPolicy(
  insurerName: string,
  policyNumber = 'POL-DEMO-502819',
  presetIdx = 0
): MasterPolicyProfile {
  const preset = DEMO_POLICY_PRESETS[presetIdx % DEMO_POLICY_PRESETS.length].terms;
  return {
    ...preset,
    insurerName: insurerName || preset.insurerName,
    policyNumber: policyNumber || preset.policyNumber,
    policyValidity: '2026-04-01 to 2027-03-31',
    availableBalanceInr: typeof preset.sumInsuredInr === 'number' ? preset.sumInsuredInr : 500000,
    waitingPeriods: '30-day initial waiting period cleared; 24-month specific illness waiting period subject to policy start date.',
    exclusions: preset.policyExclusionsNote || 'IRDAI List I non-medical consumables & cosmetic/experimental treatments excluded.',
    diseaseSubLimits: preset.subLimitsNote || 'Standard package / room-rent sub-limit per policy schedule.',
    preExistingClause: '36-month PED waiting period applicable if declared at proposal.',
    preAuthRequirement: 'Mandatory within 24 hours for emergency admission; 48 hours prior for planned admission.',
    networkHospitalStatus: 'Empanelled Network Hospital',
    clauses: [
      {
        topic: 'Daily Room Rent Cap',
        result:
          preset.roomRentLimitPerDayInr !== ''
            ? `Up to ₹${Number(preset.roomRentLimitPerDayInr).toLocaleString('en-IN')}/day`
            : 'Manual verification required',
        supportingClause:
          preset.roomRentLimitPerDayInr !== ''
            ? `Section 2.1: ${preset.roomCategoryEligibility}`
            : 'Policy schedule not uploaded — wording unavailable.',
        verificationStatus:
          preset.roomRentLimitPerDayInr !== '' ? 'Extracted' : 'Manual verification required',
      },
      {
        topic: 'ICU Coverage Limit',
        result:
          preset.icuCoverageLimitPerDayInr !== ''
            ? `Up to ₹${Number(preset.icuCoverageLimitPerDayInr).toLocaleString('en-IN')}/day`
            : 'Manual verification required',
        supportingClause:
          preset.icuCoverageLimitPerDayInr !== ''
            ? 'Section 2.2: Intensive Care / Critical Care Unit schedule limit.'
            : 'ICU clause missing from policy metadata.',
        verificationStatus:
          preset.icuCoverageLimitPerDayInr !== '' ? 'Extracted' : 'Manual verification required',
      },
      {
        topic: 'Co-payment & Deductible',
        result: `Co-pay: ${preset.copaymentPercent || 0}% · Deductible: ₹${Number(preset.deductibleInr || 0).toLocaleString('en-IN')}`,
        supportingClause: 'Section 4.1: Standard schedule co-payment & voluntary deductible.',
        verificationStatus: 'Extracted',
      },
    ],
  };
}

export function buildInitialMasterPatients(
  claims: ClaimRecord[],
  admissions: SavedRoomAdmissionRecord[]
): MasterPatientProfile[] {
  const byDemoId = new Map<string, MasterPatientProfile>();

  admissions.forEach((adm, idx) => {
    const matchingClaim = claims.find(
      (c) => c.claimId === adm.linkedClaimId || c.patientDemoId === adm.patientDemoId
    );
    const patientId = `PT-2026-${String(1001 + idx).padStart(4, '0')}`;
    const presetIdx = idx === 4 ? 3 : idx % 3;
    const policy = buildDefaultMasterPolicy(adm.insuranceProvider, adm.policyNumber, presetIdx);
    byDemoId.set(adm.patientDemoId, {
      patientId,
      patientDemoId: adm.patientDemoId,
      patientName: adm.patientName,
      age: adm.age,
      gender: adm.gender,
      contactPhone: adm.contactDemo || '+91-98XXX-11021',
      contactEmail: `${adm.patientDemoId.toLowerCase()}@demo-patient.in`,
      cityState: matchingClaim?.cityState || adm.hospitalLocation,
      abhaId: matchingClaim?.abhaId || `91-${4400 + idx}-8821-6072`,
      abhaLinked: matchingClaim?.abhaLinked ?? true,
      clinicalVerified: (matchingClaim?.missingDocuments.length ?? 0) === 0,
      clinicalVerifiedBy:
        (matchingClaim?.missingDocuments.length ?? 0) === 0 ? adm.treatingDoctor : undefined,
      clinicalVerifiedAt:
        (matchingClaim?.missingDocuments.length ?? 0) === 0 ? adm.admissionDate : undefined,
      policy,
      linkedClaimIds: matchingClaim ? [matchingClaim.claimId] : [],
      linkedAdmissionIds: [adm.id],
      preAuthHistory: [
        {
          id: `PA-EVT-${idx + 1}`,
          timestamp: `${adm.admissionDate} 10:15`,
          referenceNo: matchingClaim?.preAuthReference || `PA-${adm.id}`,
          requestedAmountInr: adm.totalEstimatedAccommodationInr + 50000,
          approvedAmountInr:
            adm.preAuthStatus === 'Approved' ? adm.totalEstimatedAccommodationInr + 42000 : 0,
          status: adm.preAuthStatus,
          note: `Cashless pre-auth for ${adm.roomCategory} (${adm.procedure}).`,
        },
      ],
      updatedAt: adm.createdAt,
    });
  });

  // Also ensure first 35 claims in portfolio have master patient profiles
  claims.slice(0, 35).forEach((c, idx) => {
    const existing = byDemoId.get(c.patientDemoId);
    if (existing) {
      if (!existing.linkedClaimIds.includes(c.claimId)) {
        existing.linkedClaimIds.push(c.claimId);
      }
      return;
    }
    const patientId = `PT-2026-${String(2001 + idx).padStart(4, '0')}`;
    const policy = buildDefaultMasterPolicy(c.insurerName, `POL-DEMO-${510000 + idx}`, idx % 3);
    byDemoId.set(c.patientDemoId, {
      patientId,
      patientDemoId: c.patientDemoId,
      patientName: c.patientName,
      age: 28 + ((idx * 7) % 45),
      gender: idx % 2 === 0 ? 'Female' : 'Male',
      contactPhone: `+91-98XXX-${String(10100 + idx * 17).slice(0, 5)}`,
      contactEmail: `${c.patientDemoId.toLowerCase()}@demo-patient.in`,
      cityState: c.cityState,
      abhaId: c.abhaId,
      abhaLinked: c.abhaLinked,
      clinicalVerified: c.missingDocuments.length === 0 && c.ehrCompletenessScore >= 80,
      clinicalVerifiedBy:
        c.missingDocuments.length === 0 ? 'Treating Clinician (Demo)' : undefined,
      clinicalVerifiedAt: c.missingDocuments.length === 0 ? c.admissionDate : undefined,
      policy,
      linkedClaimIds: [c.claimId],
      linkedAdmissionIds: [],
      preAuthHistory: [
        {
          id: `PA-CLM-${idx + 1}`,
          timestamp: `${c.admissionDate} 10:00`,
          referenceNo: c.preAuthReference,
          requestedAmountInr: c.claimedInr,
          approvedAmountInr: c.outcome === 'Rejected' ? 0 : Math.round(c.claimedInr * 0.75),
          status:
            c.outcome === 'Query raised'
              ? 'Query Raised'
              : c.preAuthReference === 'Pending'
              ? 'Not Initiated'
              : 'Approved',
          note: `${c.procedureSummary} (${c.submissionChannel})`,
        },
      ],
      updatedAt: c.submissionDate,
    });
  });

  return Array.from(byDemoId.values());
}

export function findDuplicatePatient(
  profiles: MasterPatientProfile[],
  candidate: { abhaId?: string; patientName: string; policyNumber?: string; excludePatientId?: string }
): MasterPatientProfile | undefined {
  const cleanAbha = (candidate.abhaId || '').trim().toLowerCase();
  const cleanName = candidate.patientName.trim().toLowerCase();
  const cleanPol = (candidate.policyNumber || '').trim().toLowerCase();

  return profiles.find((p) => {
    if (candidate.excludePatientId && p.patientId === candidate.excludePatientId) return false;
    if (cleanAbha && cleanAbha !== 'not linked' && p.abhaId.trim().toLowerCase() === cleanAbha) {
      return true;
    }
    if (
      cleanName &&
      cleanPol &&
      p.patientName.trim().toLowerCase() === cleanName &&
      p.policy.policyNumber.trim().toLowerCase() === cleanPol
    ) {
      return true;
    }
    return false;
  });
}

export function buildDefaultBillingLedger(
  claim: ClaimRecord,
  admission?: SavedRoomAdmissionRecord
): ClaimBillingLedger {
  const total = Math.max(12000, claim.claimedInr);
  const roomAmt = admission
    ? admission.dailyRoomRentInr * admission.stayDays
    : Math.round(total * 0.16);
  const nursingAmt = admission ? Math.round(roomAmt * 0.2) : Math.round(total * 0.06);
  const icuAmt =
    admission?.roomGroup === 'Critical Care Accommodation'
      ? Math.round(roomAmt * 0.35)
      : 0;
  const surgeryAmt = Math.round(total * 0.32);
  const doctorAmt = Math.round(total * 0.14);
  const medsAmt = Math.round(total * 0.12);
  const labAmt = Math.round(total * 0.08);
  const consumableAmt = Math.max(
    1800,
    total - roomAmt - nursingAmt - icuAmt - surgeryAmt - doctorAmt - medsAmt - labAmt
  );

  const lineItems: BillingLineItem[] = [
    {
      id: `${claim.claimId}-LI-1`,
      category: 'Room rent',
      description: admission
        ? `${admission.roomCategory} (${admission.stayDays} days)`
        : 'Inpatient Room Accommodation',
      quantity: admission?.stayDays ?? 3,
      unitAmountInr: Math.round(roomAmt / Math.max(1, admission?.stayDays ?? 3)),
      totalInr: roomAmt,
      invoiceNumber: `INV-${claim.claimId.slice(-4)}-R1`,
    },
    {
      id: `${claim.claimId}-LI-2`,
      category: 'Nursing',
      description: 'Inpatient Ward Nursing Care',
      quantity: admission?.stayDays ?? 3,
      unitAmountInr: Math.round(nursingAmt / Math.max(1, admission?.stayDays ?? 3)),
      totalInr: nursingAmt,
      invoiceNumber: `INV-${claim.claimId.slice(-4)}-N2`,
    },
    {
      id: `${claim.claimId}-LI-3`,
      category: 'Doctor consultation',
      description: 'Treating Specialist & Rounds Fees',
      quantity: 1,
      unitAmountInr: doctorAmt,
      totalInr: doctorAmt,
      invoiceNumber: `INV-${claim.claimId.slice(-4)}-D3`,
    },
    {
      id: `${claim.claimId}-LI-4`,
      category: 'Surgery',
      description: claim.procedureSummary,
      quantity: 1,
      unitAmountInr: surgeryAmt,
      totalInr: surgeryAmt,
      invoiceNumber: `INV-${claim.claimId.slice(-4)}-S4`,
    },
    {
      id: `${claim.claimId}-LI-5`,
      category: 'Medicines',
      description: 'IPD Pharmacy & IV Medications',
      quantity: 1,
      unitAmountInr: medsAmt,
      totalInr: medsAmt,
      invoiceNumber: `INV-${claim.claimId.slice(-4)}-M5`,
    },
    {
      id: `${claim.claimId}-LI-6`,
      category: 'Laboratory',
      description: 'Biochemistry, CBC & Diagnostics',
      quantity: 1,
      unitAmountInr: labAmt,
      totalInr: labAmt,
      invoiceNumber: `INV-${claim.claimId.slice(-4)}-L6`,
    },
    {
      id: `${claim.claimId}-LI-7`,
      category: 'Consumables',
      description: 'IRDAI List I Non-Medical Admission Kit & Disposables',
      quantity: 1,
      unitAmountInr: consumableAmt,
      totalInr: consumableAmt,
      nonPayableFlag: true,
      invoiceNumber: `INV-${claim.claimId.slice(-4)}-C7`,
    },
  ];

  if (icuAmt > 0) {
    lineItems.splice(2, 0, {
      id: `${claim.claimId}-LI-ICU`,
      category: 'ICU charges',
      description: 'Critical Care Monitoring & Ventilator Support',
      quantity: admission?.stayDays ?? 2,
      unitAmountInr: Math.round(icuAmt / Math.max(1, admission?.stayDays ?? 2)),
      totalInr: icuAmt,
      invoiceNumber: `INV-${claim.claimId.slice(-4)}-I9`,
    });
  }

  const confirmedApproved =
    claim.outcome === 'Settled' ||
    claim.outcome === 'Approved' ||
    claim.outcome === 'Partially approved' ||
    claim.outcome === 'Rejected'
      ? claim.approvedInr
      : null;

  // Deterministic hash from claimId for varied realistic hospital advance deposits & discounts
  let hash = 2166136261;
  for (let i = 0; i < claim.claimId.length; i += 1) {
    hash ^= claim.claimId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const h = Math.abs(hash);
  const depositBuckets = [5000, 7500, 10000, 12000, 15000, 20000, 0, 8500, 12500, 25000];
  const rawDeposit = depositBuckets[h % depositBuckets.length];
  const depositsInr = Math.min(rawDeposit, Math.round(total * 0.25));
  const discountBuckets = [0, 0, 0, 0, 1200, 2500, 3500];
  const discountsInr = discountBuckets[(h >> 3) % discountBuckets.length];
  const bankCodes = ['HDFCR5', 'ICICR5', 'SBINR5', 'AXISR5', 'KKBKR5'];
  const bankPrefix = bankCodes[h % bankCodes.length];

  return {
    claimId: claim.claimId,
    lineItems,
    discountsInr,
    depositsInr,
    estimatedDeductionsInr: consumableAmt,
    estimatedCopayInr: claim.estimatedOopInr > consumableAmt ? Math.round((claim.estimatedOopInr - consumableAmt) * 0.5) : 0,
    confirmedInsurerApprovedInr: confirmedApproved,
    settlementUtr:
      claim.outcome === 'Settled'
        ? `${bankPrefix}2026${String(104820 + (h % 890000)).padStart(6, '0')}`
        : undefined,
    settlementDate: claim.outcome === 'Settled' ? claim.dischargeDate : undefined,
    reconciled: claim.outcome === 'Settled',
    lastUpdated: claim.dischargeDate,
  };
}

export function computeBillingTotals(ledger: ClaimBillingLedger) {
  const grossBillInr = ledger.lineItems.reduce((s, li) => s + (Number(li.totalInr) || 0), 0);
  const netBillAfterDiscountInr = Math.max(0, grossBillInr - (ledger.discountsInr || 0));
  const nonPayableConsumablesInr = ledger.lineItems
    .filter((li) => li.nonPayableFlag)
    .reduce((s, li) => s + (Number(li.totalInr) || 0), 0);
  const totalEstimatedDeductionsInr = Math.max(
    nonPayableConsumablesInr,
    ledger.estimatedDeductionsInr || 0
  );
  const copayInr = ledger.estimatedCopayInr || 0;
  const insurerPayableEstimateInr = Math.max(
    0,
    netBillAfterDiscountInr - totalEstimatedDeductionsInr - copayInr
  );
  const patientPayableEstimateInr = Math.max(
    0,
    netBillAfterDiscountInr - insurerPayableEstimateInr
  );
  const insurerReferenceAmount =
    ledger.confirmedInsurerApprovedInr !== null
      ? ledger.confirmedInsurerApprovedInr
      : insurerPayableEstimateInr;
  const finalBalanceDueInr = Math.max(
    0,
    netBillAfterDiscountInr - insurerReferenceAmount - (ledger.depositsInr || 0)
  );

  return {
    grossBillInr,
    netBillAfterDiscountInr,
    nonPayableConsumablesInr,
    totalEstimatedDeductionsInr,
    copayInr,
    insurerPayableEstimateInr,
    patientPayableEstimateInr,
    finalBalanceDueInr,
  };
}

export function buildInitialInsurerQueries(claims: ClaimRecord[]): InsurerQueryRecord[] {
  return claims
    .filter((c) => c.outcome === 'Query raised' || c.outcome === 'Additional documents required')
    .slice(0, 12)
    .map((c, idx) => ({
      queryId: `QRY-2026-${String(401 + idx)}`,
      claimId: c.claimId,
      raisedAt: `${c.submissionDate} 14:20`,
      raisedByRole: 'Insurance Reviewer',
      category:
        c.missingDocuments[0]?.toLowerCase().includes('discharge')
          ? 'Missing Discharge Summary'
          : c.missingDocuments[0]?.toLowerCase().includes('implant')
          ? 'Missing Implant Invoice / Sticker'
          : c.consentStatus !== 'Granted'
          ? 'ABDM Consent / KYC Missing'
          : 'Missing Diagnostic / Lab Report',
      explanation: `TPA review requires verified documentation for ${
        c.missingDocuments.join(', ') || c.deductionReason || 'clinical clarification'
      } prior to final adjudication.`,
      requestedDocument: c.missingDocuments[0] || 'Signed Clinical & Billing Clarification',
      responseDeadline: '2026-12-16',
      status: idx % 3 === 1 ? 'Hospital Responded' : 'Open',
      hospitalResponseNote:
        idx % 3 === 1
          ? 'Uploaded signed attachment from Medical Records Desk; awaiting reviewer clearance.'
          : undefined,
      supportingEvidenceFile:
        idx % 3 === 1 ? `evidence-${c.claimId.toLowerCase()}.pdf` : undefined,
      respondedAt: idx % 3 === 1 ? `${c.submissionDate} 17:45` : undefined,
    }));
}

export function build16StageClaimJourney(params: {
  claim: ClaimRecord;
  patient?: MasterPatientProfile;
  admission?: SavedRoomAdmissionRecord;
  ledger?: ClaimBillingLedger;
  queries: InsurerQueryRecord[];
}): Journey16Stage[] {
  const { claim, patient, admission, ledger, queries } = params;
  const openQueries = queries.filter(
    (q) => q.claimId === claim.claimId && (q.status === 'Open' || q.status === 'Escalated')
  );
  const respondedQueries = queries.filter(
    (q) => q.claimId === claim.claimId && q.status === 'Hospital Responded'
  );
  const allClaimQueries = queries.filter((q) => q.claimId === claim.claimId);

  const hasPatientReg = Boolean(claim.patientDemoId && claim.patientName);
  const policyOk = Boolean(
    claim.insurerName &&
      (!patient ||
        (patient.policy.roomRentLimitPerDayInr !== '' &&
          patient.policy.policyNumber.trim().length > 0))
  );
  const hasAdmission = Boolean(admission || claim.admissionDate);
  const hasRoom = Boolean(admission?.roomCategory || claim.submissionDate);
  const consentGranted = claim.consentStatus === 'Granted';
  const preAuthDone =
    Boolean(claim.preAuthReference && claim.preAuthReference !== 'Pending') &&
    admission?.preAuthStatus !== 'Not Initiated';
  const clinicalDocsComplete =
    claim.missingDocuments.length === 0 && (patient ? patient.clinicalVerified : true);
  const billingComplete = Boolean(
    ledger ? ledger.lineItems.length > 0 : claim.claimedInr > 0
  );
  const finalPrepared = clinicalDocsComplete && billingComplete && consentGranted;
  const submittedStatuses = [
    'Submitted',
    'Under review',
    'Query raised',
    'Additional documents required',
    'Approved',
    'Partially approved',
    'Rejected',
    'Settled',
  ];
  const isSubmitted = submittedStatuses.includes(claim.outcome);
  const isReviewedOrBeyond = [
    'Under review',
    'Query raised',
    'Additional documents required',
    'Approved',
    'Partially approved',
    'Rejected',
    'Settled',
  ].includes(claim.outcome);
  const hasDecision = ['Approved', 'Partially approved', 'Rejected', 'Settled'].includes(
    claim.outcome
  );
  const isSettled = claim.outcome === 'Settled';
  const isClosed = isSettled && (ledger ? ledger.reconciled : true);

  const d = claim.submissionDate || '2026-12-12';

  const stages: Journey16Stage[] = [
    {
      stageNumber: 1,
      stageName: 'Patient registration',
      status: hasPatientReg ? 'Completed' : 'Pending',
      responsibleDept: 'Reception',
      assignedUser: 'Front Desk Coordinator',
      requiredDocuments: ['Patient Demo ID & KYC'],
      pendingTasks: hasPatientReg ? [] : ['Complete patient registration & ABHA linking'],
      dueDate: d,
      completionDate: hasPatientReg ? d : '—',
      nextAction: hasPatientReg ? 'Verify insurance policy' : 'Register patient',
      conditionMet: hasPatientReg,
    },
    {
      stageNumber: 2,
      stageName: 'Insurance verification',
      status: policyOk ? 'Completed' : 'In Progress',
      responsibleDept: 'Insurance Desk',
      assignedUser: 'Cashless Executive',
      requiredDocuments: ['Insurance Card / Policy Schedule'],
      pendingTasks: policyOk ? [] : ['Enter room rent limit & verify policy schedule'],
      dueDate: d,
      completionDate: policyOk ? d : '—',
      nextAction: policyOk ? 'Confirm inpatient admission' : 'Verify policy coverage terms',
      conditionMet: policyOk,
      blockerReason: policyOk ? undefined : 'Policy schedule parameters incomplete',
    },
    {
      stageNumber: 3,
      stageName: 'Admission',
      status: hasAdmission && hasPatientReg ? 'Completed' : 'Pending',
      responsibleDept: 'Admission Desk',
      assignedUser: 'IPD Admission Officer',
      requiredDocuments: ['Admission Notes'],
      pendingTasks: hasAdmission ? [] : ['Record admission date & treating clinician'],
      dueDate: d,
      completionDate: hasAdmission ? claim.admissionDate : '—',
      nextAction: 'Allocate hospital room & bed',
      conditionMet: hasAdmission && hasPatientReg,
    },
    {
      stageNumber: 4,
      stageName: 'Room allocation',
      status: hasRoom ? 'Completed' : 'Pending',
      responsibleDept: 'Admission Desk',
      assignedUser: 'Bed Management Desk',
      requiredDocuments: ['Room Allocation Record'],
      pendingTasks: hasRoom ? [] : ['Confirm room category & bed assignment'],
      dueDate: d,
      completionDate: hasRoom ? claim.admissionDate : '—',
      nextAction: 'Obtain ABDM patient consent',
      conditionMet: hasRoom,
    },
    {
      stageNumber: 5,
      stageName: 'Consent management',
      status: consentGranted ? 'Completed' : claim.consentStatus === 'Denied' || claim.consentStatus === 'Revoked' ? 'Blocked' : 'In Progress',
      responsibleDept: 'Patient / ABDM Consent Desk',
      assignedUser: claim.patientName,
      requiredDocuments: ['Signed ABDM Consent Artefact'],
      pendingTasks: consentGranted ? [] : [`ABDM consent is "${claim.consentStatus}" — approval required`],
      dueDate: d,
      completionDate: consentGranted ? d : '—',
      nextAction: consentGranted ? 'Submit pre-authorisation' : 'Request & grant consent in Consent Centre',
      conditionMet: consentGranted,
      blockerReason: consentGranted ? undefined : `Consent status: ${claim.consentStatus}`,
    },
    {
      stageNumber: 6,
      stageName: 'Pre-authorisation',
      status: preAuthDone ? 'Completed' : 'In Progress',
      responsibleDept: 'Insurance Desk',
      assignedUser: 'TPA Liaison Lead',
      requiredDocuments: ['Pre-authorisation Form'],
      pendingTasks: preAuthDone ? [] : ['Submit cashless pre-authorisation request'],
      dueDate: d,
      completionDate: preAuthDone ? d : '—',
      nextAction: 'Complete inpatient clinical documentation',
      conditionMet: preAuthDone,
    },
    {
      stageNumber: 7,
      stageName: 'Clinical documentation',
      status: clinicalDocsComplete
        ? 'Completed'
        : claim.missingDocuments.length > 0
        ? 'Blocked'
        : 'In Progress',
      responsibleDept: 'Doctor / Clinical Team',
      assignedUser: admission?.treatingDoctor || 'Treating Clinician',
      requiredDocuments: ['Discharge Summary', 'Investigation / Lab Reports'],
      pendingTasks: [
        ...claim.missingDocuments.map((m) => `Missing document: ${m}`),
        ...(patient && !patient.clinicalVerified ? ['Treating team clinical sign-off pending'] : []),
      ],
      dueDate: claim.dischargeDate || d,
      completionDate: clinicalDocsComplete ? claim.dischargeDate || d : '—',
      nextAction: clinicalDocsComplete
        ? 'Proceed to itemised billing & discharge'
        : 'Upload missing docs in Document Intelligence & verify clinical record',
      conditionMet: clinicalDocsComplete,
      blockerReason:
        claim.missingDocuments.length > 0
          ? `Missing: ${claim.missingDocuments.join(', ')}`
          : patient && !patient.clinicalVerified
          ? 'Awaiting clinician verification'
          : undefined,
    },
    {
      stageNumber: 8,
      stageName: 'Billing and discharge',
      status: billingComplete && clinicalDocsComplete ? 'Completed' : billingComplete ? 'In Progress' : 'Pending',
      responsibleDept: 'Hospital Billing Team',
      assignedUser: 'IPD Billing Specialist',
      requiredDocuments: ['Final Itemised Hospital Bill'],
      pendingTasks: billingComplete ? [] : ['Generate itemised hospital bill'],
      dueDate: claim.dischargeDate || d,
      completionDate: billingComplete && clinicalDocsComplete ? claim.dischargeDate || d : '—',
      nextAction: 'Run final claim readiness preparation',
      conditionMet: billingComplete && clinicalDocsComplete,
    },
    {
      stageNumber: 9,
      stageName: 'Final claim preparation',
      status: finalPrepared ? 'Completed' : 'In Progress',
      responsibleDept: 'Hospital Billing Team',
      assignedUser: 'NHCX Submission Desk',
      requiredDocuments: ['Readiness Score Check', 'Signed Consent & Bill'],
      pendingTasks: finalPrepared
        ? []
        : [
            ...(!consentGranted ? ['Grant ABDM consent'] : []),
            ...(!clinicalDocsComplete ? ['Complete clinical documentation'] : []),
          ],
      dueDate: claim.dischargeDate || d,
      completionDate: finalPrepared ? d : '—',
      nextAction: finalPrepared ? 'Transmit claim bundle to insurer' : 'Resolve missing readiness prerequisites',
      conditionMet: finalPrepared,
    },
    {
      stageNumber: 10,
      stageName: 'Claim submission',
      status: isSubmitted && finalPrepared ? 'Completed' : isSubmitted ? 'In Progress' : 'Pending',
      responsibleDept: 'Insurance Desk',
      assignedUser: 'NHCX Gateway Operator',
      requiredDocuments: ['Claim Form / FHIR Bundle'],
      pendingTasks: isSubmitted ? [] : ['Submit claim packet'],
      dueDate: d,
      completionDate: isSubmitted ? d : '—',
      nextAction: 'Insurer / TPA medical & tariff review',
      conditionMet: isSubmitted && finalPrepared,
    },
    {
      stageNumber: 11,
      stageName: 'Insurer review',
      status:
        openQueries.length > 0 || claim.outcome === 'Query raised' || claim.outcome === 'Additional documents required'
          ? 'Blocked'
          : hasDecision
          ? 'Completed'
          : isReviewedOrBeyond
          ? 'In Progress'
          : 'Pending',
      responsibleDept: 'Insurance Reviewer',
      assignedUser: 'TPA Medical Adjudicator',
      requiredDocuments: ['Verified Claim Dossier & Policy Schedule'],
      pendingTasks:
        openQueries.length > 0
          ? openQueries.map((q) => `Open Query ${q.queryId}: ${q.category}`)
          : hasDecision
          ? []
          : ['Review billing deductions, room cap & clinical evidence'],
      dueDate: d,
      completionDate: hasDecision ? d : '—',
      nextAction:
        openQueries.length > 0
          ? 'Respond to insurer query'
          : hasDecision
          ? 'Proceed to settlement'
          : 'Record insurer adjudication decision',
      conditionMet: hasDecision,
      blockerReason:
        openQueries.length > 0
          ? `${openQueries.length} open insurer query(s)`
          : undefined,
    },
    {
      stageNumber: 12,
      stageName: 'Query and deficiency management',
      status:
        openQueries.length > 0
          ? 'Blocked'
          : allClaimQueries.length > 0 && respondedQueries.length === 0
          ? 'Completed'
          : allClaimQueries.length > 0
          ? 'In Progress'
          : hasDecision
          ? 'Completed'
          : 'Pending',
      responsibleDept: 'Insurance Reviewer',
      assignedUser: 'Query Desk',
      requiredDocuments: openQueries.map((q) => q.requestedDocument),
      pendingTasks: openQueries.map((q) => `Resolve ${q.queryId}: ${q.requestedDocument}`),
      dueDate: openQueries[0]?.responseDeadline || d,
      completionDate: openQueries.length === 0 && hasDecision ? d : '—',
      nextAction:
        openQueries.length > 0 ? 'Upload requested evidence in Query Centre' : 'No pending queries',
      conditionMet: openQueries.length === 0 && (allClaimQueries.length > 0 || hasDecision),
    },
    {
      stageNumber: 13,
      stageName: 'Query response',
      status:
        openQueries.length > 0
          ? 'In Progress'
          : respondedQueries.length > 0 || (allClaimQueries.length > 0 && openQueries.length === 0) || hasDecision
          ? 'Completed'
          : 'Pending',
      responsibleDept: 'Hospital Billing Team',
      assignedUser: 'Insurance Desk Coordinator',
      requiredDocuments: respondedQueries.map((q) => q.supportingEvidenceFile || q.requestedDocument),
      pendingTasks: openQueries.map((q) => `Submit response for ${q.queryId}`),
      dueDate: openQueries[0]?.responseDeadline || d,
      completionDate: openQueries.length === 0 && (respondedQueries.length > 0 || hasDecision) ? d : '—',
      nextAction: openQueries.length > 0 ? 'Submit query response & evidence' : 'Final approval / rejection',
      conditionMet: openQueries.length === 0 && (respondedQueries.length > 0 || hasDecision),
    },
    {
      stageNumber: 14,
      stageName: 'Approval or rejection',
      status: hasDecision ? 'Completed' : 'Pending',
      responsibleDept: 'Insurance Reviewer',
      assignedUser: 'Authorised Claims Signatory',
      requiredDocuments: ['Adjudication Decision Note'],
      pendingTasks: hasDecision ? [] : ['Issue Approved, Partially approved, or Rejected decision'],
      dueDate: d,
      completionDate: hasDecision ? d : '—',
      nextAction:
        claim.outcome === 'Rejected'
          ? 'Close claim or initiate grievance review'
          : 'Execute NEFT settlement',
      conditionMet: hasDecision,
    },
    {
      stageNumber: 15,
      stageName: 'Settlement',
      status: isSettled ? 'Completed' : hasDecision && claim.outcome !== 'Rejected' ? 'In Progress' : 'Pending',
      responsibleDept: 'Hospital Billing Team',
      assignedUser: 'Insurer Finance & Hospital Accounts',
      requiredDocuments: ['NEFT UTR / Remittance Advice'],
      pendingTasks: isSettled ? [] : ['Record UTR payout & reconcile patient balance'],
      dueDate: d,
      completionDate: isSettled ? ledger?.settlementDate || d : '—',
      nextAction: isSettled ? 'Archive & close claim' : 'Reconcile hospital bill & record settlement',
      conditionMet: isSettled,
    },
    {
      stageNumber: 16,
      stageName: 'Claim closure',
      status: isClosed ? 'Completed' : isSettled ? 'In Progress' : 'Pending',
      responsibleDept: 'Hospital Administrator',
      assignedUser: 'Revenue Cycle Lead',
      requiredDocuments: ['Reconciled Statement & Audit Archive'],
      pendingTasks: isClosed ? [] : ['Verify final balance & mark claim closed'],
      dueDate: d,
      completionDate: isClosed ? ledger?.settlementDate || d : '—',
      nextAction: isClosed ? 'Archived & audited' : 'Complete final reconciliation to close',
      conditionMet: isClosed,
    },
  ];

  return stages;
}

export function syncWorkflowTasks(params: {
  claims: ClaimRecord[];
  patients: MasterPatientProfile[];
  queries: InsurerQueryRecord[];
  existingTasks: WorkflowTaskItem[];
}): WorkflowTaskItem[] {
  const { claims, patients, queries, existingTasks } = params;
  const existingById = new Map(existingTasks.map((t) => [t.id, t]));
  const generated: WorkflowTaskItem[] = [];
  const today = '2026-12-12';

  // Preserve custom/manual tasks
  existingTasks
    .filter((t) => t.id.startsWith('TSK-MANUAL-'))
    .forEach((t) => generated.push(t));

  // Derive live tasks from top 25 active claims + open queries
  claims.slice(0, 25).forEach((c) => {
    const pt = patients.find(
      (p) => p.patientDemoId === c.patientDemoId || p.linkedClaimIds.includes(c.claimId)
    );
    const patientId = pt?.patientId || c.patientDemoId;

    if (c.missingDocuments.length > 0) {
      const id = `TSK-DOC-${c.claimId}`;
      const prev = existingById.get(id);
      generated.push({
        id,
        claimId: c.claimId,
        patientId,
        category: 'Missing documents',
        title: `Upload missing documents (${c.missingDocuments.length})`,
        description: `Missing for ${c.patientName}: ${c.missingDocuments.join(', ')}`,
        assignedRole: 'Hospital Billing Team',
        assignedUser: prev?.assignedUser || 'Medical Records Desk',
        priority: 'High',
        status: prev?.status === 'Completed' ? 'Completed' : prev?.status || 'Open',
        dueDate: c.dischargeDate || today,
        overdue: (c.dischargeDate || today) < today,
        targetModule: 'documents',
        comments: prev?.comments || [],
      });
    }

    if (c.consentStatus !== 'Granted') {
      const id = `TSK-CONS-${c.claimId}`;
      const prev = existingById.get(id);
      generated.push({
        id,
        claimId: c.claimId,
        patientId,
        category: 'Pending consent',
        title: `Obtain ABDM consent (${c.consentStatus})`,
        description: `Record exchange blocked until patient ${c.patientName} grants consent.`,
        assignedRole: 'Patient',
        assignedUser: prev?.assignedUser || c.patientName,
        priority: 'High',
        status: prev?.status || 'Open',
        dueDate: c.admissionDate || today,
        overdue: (c.admissionDate || today) < today,
        targetModule: 'consent',
        comments: prev?.comments || [],
      });
    }

    if (c.preAuthReference === 'Pending') {
      const id = `TSK-PA-${c.claimId}`;
      const prev = existingById.get(id);
      generated.push({
        id,
        claimId: c.claimId,
        patientId,
        category: 'Pre-authorisation',
        title: `Initiate cashless pre-authorisation`,
        description: `Pre-authorisation reference missing for ${c.procedureSummary}.`,
        assignedRole: 'Insurance Desk',
        assignedUser: prev?.assignedUser || 'TPA Liaison Desk',
        priority: 'High',
        status: prev?.status || 'Open',
        dueDate: c.admissionDate || today,
        overdue: (c.admissionDate || today) < today,
        targetModule: 'patient-profile',
        comments: prev?.comments || [],
      });
    }

    if (pt && !pt.clinicalVerified) {
      const id = `TSK-CLIN-${c.claimId}`;
      const prev = existingById.get(id);
      generated.push({
        id,
        claimId: c.claimId,
        patientId,
        category: 'Clinical verification',
        title: `Clinician sign-off on diagnosis & discharge notes`,
        description: `Verify ICD-10 ${c.icd10Code} and inpatient summary for ${c.patientName}.`,
        assignedRole: 'Doctor / Clinical Team',
        assignedUser: prev?.assignedUser || 'Treating Physician',
        priority: 'Medium',
        status: prev?.status || 'Open',
        dueDate: c.dischargeDate || today,
        overdue: false,
        targetModule: 'patient-profile',
        comments: prev?.comments || [],
      });
    }

    if (c.outcome === 'Submitted' || c.outcome === 'Under review') {
      const id = `TSK-REV-${c.claimId}`;
      const prev = existingById.get(id);
      generated.push({
        id,
        claimId: c.claimId,
        patientId,
        category: 'Claim review',
        title: `Insurer adjudication review (${c.outcome})`,
        description: `Review ₹${c.claimedInr.toLocaleString('en-IN')} claim for ${c.insurerName}.`,
        assignedRole: 'Insurance Reviewer',
        assignedUser: prev?.assignedUser || 'TPA Medical Reviewer',
        priority: 'Medium',
        status: prev?.status || 'In Progress',
        dueDate: today,
        overdue: false,
        targetModule: 'journey',
        comments: prev?.comments || [],
      });
    }

    if (c.outcome === 'Approved' || c.outcome === 'Partially approved') {
      const id = `TSK-SET-${c.claimId}`;
      const prev = existingById.get(id);
      generated.push({
        id,
        claimId: c.claimId,
        patientId,
        category: 'Settlement',
        title: `Reconcile bill & record NEFT settlement`,
        description: `Approved ₹${c.approvedInr.toLocaleString('en-IN')} of ₹${c.claimedInr.toLocaleString('en-IN')}.`,
        assignedRole: 'Hospital Billing Team',
        assignedUser: prev?.assignedUser || 'Accounts Receivable',
        priority: 'Medium',
        status: prev?.status || 'Open',
        dueDate: today,
        overdue: false,
        targetModule: 'billing',
        comments: prev?.comments || [],
      });
    }
  });

  queries
    .filter((q) => q.status === 'Open' || q.status === 'Escalated' || q.status === 'Hospital Responded')
    .forEach((q) => {
      const id = `TSK-QRY-${q.queryId}`;
      const prev = existingById.get(id);
      const overdue = q.responseDeadline < today;
      generated.push({
        id,
        claimId: q.claimId,
        patientId: q.claimId,
        category: overdue ? 'Overdue tasks' : 'Insurer queries',
        title: `${q.status === 'Hospital Responded' ? 'Verify query response' : 'Respond to insurer query'} (${q.queryId})`,
        description: `${q.category}: ${q.requestedDocument}`,
        assignedRole: q.status === 'Hospital Responded' ? 'Insurance Reviewer' : 'Insurance Desk',
        assignedUser: prev?.assignedUser || 'TPA Coordination Desk',
        priority: 'High',
        status: prev?.status || 'Open',
        dueDate: q.responseDeadline,
        overdue,
        targetModule: 'billing',
        comments: prev?.comments || [],
      });
    });

  return generated.slice(0, 60);
}
