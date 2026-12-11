import type {
  ClaimAnomalyFlag,
  ClaimRecord,
  ClaimStatus,
  ConsentStatus,
  JourneyStageRecord,
  PayerType,
  SubmissionChannel,
} from '../types/claims';

export type { SubmissionChannel };
export type AdjudicationMode = 'AI Straight-Through' | 'AI-Assisted TPA' | 'Manual TPA Review';
export type ClaimOutcome = 'Settled' | 'Partial' | 'Query Raised' | 'In Review';

// Legacy-compatible interface preserved for existing components
export interface ClaimDatasetRecord {
  claimId: string;
  patientName: string;
  abhaId: string;
  cityState: string;
  hospitalName: string;
  hospitalTier: string;
  insurerName: string;
  submissionChannel: SubmissionChannel;
  diagnosisGroup: string;
  icd10Code: string;
  procedureSummary: string;
  clinicalNote: string;
  adjudicationMode: AdjudicationMode;
  claimedInr: number;
  approvedInr: number;
  deductionReason: string;
  turnaroundHours: number;
  fwaFlag: string;
  abhaVerified: boolean;
  consentGranted: boolean;
  fhirValidated: boolean;
  outcome: ClaimOutcome;
}

export function buildJourneyStages(
  status: ClaimStatus,
  submissionDate: string,
  abhaLinked: boolean,
  consentStatus: ConsentStatus,
  missingDocs: string[]
): JourneyStageRecord[] {
  const isSettled = status === 'Settled';
  const isApprovedOrPartial = status === 'Approved' || status === 'Partially approved';
  const isRejected = status === 'Rejected';
  const isQuery = status === 'Query raised' || status === 'Additional documents required';
  const isUnderReview = status === 'Under review';

  const stage6Status =
    isSettled || isApprovedOrPartial || isRejected
      ? 'Completed'
      : isQuery
      ? 'Blocked'
      : isUnderReview
      ? 'In Progress'
      : 'Pending';

  const stage7Status =
    isSettled || isApprovedOrPartial || isRejected
      ? 'Completed'
      : isQuery
      ? 'Blocked'
      : 'Pending';

  const stage8Status = isSettled ? 'Completed' : isApprovedOrPartial ? 'In Progress' : 'Pending';

  return [
    {
      stageNumber: 1,
      stageName: 'Patient Registration',
      status: 'Completed',
      timestamp: `${submissionDate} 09:15`,
      responsibleDept: 'Hospital Front Desk',
      pendingAction: 'None',
      delayReason: 'None',
      nextRecommendedStep: 'Proceed to insurance & ABHA verification',
    },
    {
      stageNumber: 2,
      stageName: 'Insurance Verification',
      status: 'Completed',
      timestamp: `${submissionDate} 09:32`,
      responsibleDept: 'Hospital Insurance Desk',
      pendingAction: 'None',
      delayReason: abhaLinked ? 'None' : 'Manual KYC fallback (ABHA unlinked)',
      nextRecommendedStep: 'Request cashless pre-authorisation',
    },
    {
      stageNumber: 3,
      stageName: 'Pre-authorisation Request',
      status: 'Completed',
      timestamp: `${submissionDate} 10:10`,
      responsibleDept: 'TPA / Insurer Pre-Auth Desk',
      pendingAction: 'None',
      delayReason: 'None',
      nextRecommendedStep: 'Compile inpatient clinical records',
    },
    {
      stageNumber: 4,
      stageName: 'Clinical Documentation',
      status: missingDocs.length > 0 && isQuery ? 'Blocked' : 'Completed',
      timestamp: `${submissionDate} 14:40`,
      responsibleDept: 'Treating Physician & Medical Records',
      pendingAction:
        missingDocs.length > 0 ? `Attach: ${missingDocs.join(', ')}` : 'None',
      delayReason:
        consentStatus !== 'Granted'
          ? 'ABDM consent not yet granted'
          : missingDocs.length > 0
          ? 'Missing clinical attachment'
          : 'None',
      nextRecommendedStep:
        missingDocs.length > 0
          ? 'Upload missing diagnostic or bill document'
          : 'Submit final claim bundle',
    },
    {
      stageNumber: 5,
      stageName: 'Claim Submission',
      status: 'Completed',
      timestamp: `${submissionDate} 16:05`,
      responsibleDept: 'Hospital Billing Team',
      pendingAction: 'None',
      delayReason: 'None',
      nextRecommendedStep: 'Await insurer review',
    },
    {
      stageNumber: 6,
      stageName: 'Insurer Review',
      status: stage6Status,
      timestamp: isUnderReview ? `${submissionDate} 17:15` : `${submissionDate} 18:20`,
      responsibleDept: 'Insurer Claims Reviewer',
      pendingAction: isQuery
        ? `Resolve query (${missingDocs[0] || 'clarification needed'})`
        : isUnderReview
        ? 'Medical & tariff audit in progress'
        : 'None',
      delayReason: isQuery ? 'Deficiency query / missing record' : 'None',
      nextRecommendedStep: isQuery
        ? 'Submit missing document via Hospital Billing desk'
        : 'Record human review decision',
    },
    {
      stageNumber: 7,
      stageName: 'Approval, Query or Rejection',
      status: stage7Status,
      timestamp:
        isSettled || isApprovedOrPartial || isRejected ? `${submissionDate} 19:00` : 'Pending',
      responsibleDept: 'Authorised Insurer Reviewer',
      pendingAction:
        isQuery
          ? 'Respond to insurer query'
          : status === 'Submitted' || isUnderReview
          ? 'Final adjudication decision pending'
          : 'None',
      delayReason: isRejected ? 'Policy exclusion / waiting period' : 'None',
      nextRecommendedStep: isRejected
        ? 'Review denial reason with billing & grievance cell'
        : 'Initiate NEFT / cashless settlement',
    },
    {
      stageNumber: 8,
      stageName: 'Final Settlement',
      status: stage8Status,
      timestamp: isSettled ? `${submissionDate} 19:45` : 'Awaiting closure',
      responsibleDept: 'Insurer Finance & Hospital Accounts',
      pendingAction: isSettled ? 'None' : 'UTR payout & patient reconciliation',
      delayReason: 'None',
      nextRecommendedStep: isSettled
        ? 'Archive audit log & discharge summary'
        : 'Complete final disbursement',
    },
  ];
}

// Seeded PRNG for deterministic 500-record synthetic dataset
function mulberry32(seed: number) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FLAGSHIP_18: ClaimDatasetRecord[] = [
  {
    claimId: 'CLM-IN-2026-0101',
    patientName: 'Ananya Rao (Demo)',
    abhaId: '91-4820-7319-5504',
    cityState: 'Bengaluru, Karnataka',
    hospitalName: 'Manipal Care Bengaluru',
    hospitalTier: 'Metro Tertiary',
    insurerName: 'NivaShield Health Insurance',
    submissionChannel: 'NHCX FHIR R4',
    diagnosisGroup: 'Infectious Disease',
    icd10Code: 'A91',
    procedureSummary: 'Dengue Haemorrhagic Fever · SDP Transfusion',
    clinicalNote:
      '4-day inpatient stay. NS1 positive, nadir platelets 16,000/cu.mm, 1 unit Single Donor Platelet transfused. IRDAI List I consumables ₹3,150 separated.',
    adjudicationMode: 'AI Straight-Through',
    claimedInr: 57250,
    approvedInr: 54100,
    deductionReason: 'IRDAI List I Consumables',
    turnaroundHours: 0.4,
    fwaFlag: 'Clear',
    abhaVerified: true,
    consentGranted: true,
    fhirValidated: true,
    outcome: 'Partial',
  },
  {
    claimId: 'CLM-IN-2026-0102',
    patientName: 'Rajesh Mehta (Demo)',
    abhaId: '91-7104-2938-1140',
    cityState: 'Mumbai, Maharashtra',
    hospitalName: 'Breach Bay Surgical Centre',
    hospitalTier: 'Corporate Surgical',
    insurerName: 'ApexCare General Insurance',
    submissionChannel: 'NHCX FHIR R4',
    diagnosisGroup: 'Surgical',
    icd10Code: 'K80.00',
    procedureSummary: 'Laparoscopic Cholecystectomy',
    clinicalNote:
      'Elective 4-port laparoscopic gallstone surgery. Deluxe room occupied (₹8,500/day vs ₹5,000/day cap) triggering proportionate deduction + 10% co-pay.',
    adjudicationMode: 'AI-Assisted TPA',
    claimedInr: 143000,
    approvedInr: 96400,
    deductionReason: 'Room-Rent Sub-limit & Co-pay',
    turnaroundHours: 1.2,
    fwaFlag: 'Unbundling Checked',
    abhaVerified: true,
    consentGranted: true,
    fhirValidated: true,
    outcome: 'Partial',
  },
  {
    claimId: 'CLM-IN-2026-0103',
    patientName: 'Vikram Sharma (Demo)',
    abhaId: '91-3395-8821-6072',
    cityState: 'New Delhi, Delhi NCR',
    hospitalName: 'Indraprastha Heart Institute',
    hospitalTier: 'Cardiac Super-Specialty',
    insurerName: 'Bharati MedProtect',
    submissionChannel: 'Legacy PDF',
    diagnosisGroup: 'Cardiac',
    icd10Code: 'I21.09',
    procedureSummary: 'Anterior STEMI · Primary PTCA (DES)',
    clinicalNote:
      'Emergency angioplasty with 1 Drug-Eluting Stent billed at ₹62,000 (above ₹38,260 NPPA statutory ceiling). ABDM DEPA consent pending from patient.',
    adjudicationMode: 'Manual TPA Review',
    claimedInr: 324000,
    approvedInr: 288500,
    deductionReason: 'NPPA Stent Cap & Missing Consent',
    turnaroundHours: 19.5,
    fwaFlag: 'Implant Cap Alert',
    abhaVerified: false,
    consentGranted: false,
    fhirValidated: false,
    outcome: 'Query Raised',
  },
  {
    claimId: 'CLM-IN-2026-0104',
    patientName: 'Meenakshi Sundaram (Demo)',
    abhaId: '91-6021-4490-3318',
    cityState: 'Chennai, Tamil Nadu',
    hospitalName: 'Apollo Metro Ortho Wing',
    hospitalTier: 'Metro Tertiary',
    insurerName: 'NivaShield Health Insurance',
    submissionChannel: 'NHCX FHIR R4',
    diagnosisGroup: 'Orthopedic',
    icd10Code: 'M17.11',
    procedureSummary: 'Unilateral Total Knee Replacement',
    clinicalNote:
      'Structured FHIR surgical bundle with implant barcode verified within NPPA ceiling. Non-medical dressing & admission kit ₹5,600 excluded.',
    adjudicationMode: 'AI Straight-Through',
    claimedInr: 218000,
    approvedInr: 212400,
    deductionReason: 'IRDAI List I Consumables',
    turnaroundHours: 0.7,
    fwaFlag: 'Clear',
    abhaVerified: true,
    consentGranted: true,
    fhirValidated: true,
    outcome: 'Settled',
  },
  {
    claimId: 'CLM-IN-2026-0105',
    patientName: 'Srinivas Reddy (Demo)',
    abhaId: '91-5582-1904-8821',
    cityState: 'Hyderabad, Telangana',
    hospitalName: 'KIMS Jubilee Care',
    hospitalTier: 'Metro Tertiary',
    insurerName: 'ApexCare General Insurance',
    submissionChannel: 'ABDM Hybrid',
    diagnosisGroup: 'Respiratory',
    icd10Code: 'J18.9',
    procedureSummary: 'Community-Acquired Pneumonia · Ward Care',
    clinicalNote:
      'Chest X-ray & CRP LOINC diagnostic reports linked via ABHA. IV antibiotics for 4 days; minor non-medical kit deducted.',
    adjudicationMode: 'AI-Assisted TPA',
    claimedInr: 48500,
    approvedInr: 46200,
    deductionReason: 'IRDAI List I Consumables',
    turnaroundHours: 2.3,
    fwaFlag: 'Clear',
    abhaVerified: true,
    consentGranted: true,
    fhirValidated: false,
    outcome: 'Settled',
  },
  {
    claimId: 'CLM-IN-2026-0106',
    patientName: 'Priya Kulkarni (Demo)',
    abhaId: '91-8430-2219-7745',
    cityState: 'Pune, Maharashtra',
    hospitalName: 'Sahyadri Women & Care',
    hospitalTier: 'Tier-2 Multi-Specialty',
    insurerName: 'Bharati MedProtect',
    submissionChannel: 'NHCX FHIR R4',
    diagnosisGroup: 'Maternity',
    icd10Code: 'O82',
    procedureSummary: 'Elective Lower Segment Caesarean Section',
    clinicalNote:
      'Maternity rider sub-limit ₹75,000 applied cleanly via NHCX policy rule engine without manual intervention.',
    adjudicationMode: 'AI Straight-Through',
    claimedInr: 86000,
    approvedInr: 75000,
    deductionReason: 'Maternity Package Sub-limit',
    turnaroundHours: 0.5,
    fwaFlag: 'Clear',
    abhaVerified: true,
    consentGranted: true,
    fhirValidated: true,
    outcome: 'Partial',
  },
  {
    claimId: 'CLM-IN-2026-0107',
    patientName: 'Harshvardhan Rathore (Demo)',
    abhaId: '91-2910-6642-1190',
    cityState: 'Jaipur, Rajasthan',
    hospitalName: 'Pink City Surgical Hospital',
    hospitalTier: 'Tier-2 Multi-Specialty',
    insurerName: 'ApexCare General Insurance',
    submissionChannel: 'Legacy PDF',
    diagnosisGroup: 'Surgical',
    icd10Code: 'K35.80',
    procedureSummary: 'Laparoscopic Appendectomy',
    clinicalNote:
      'Scanned PDF missed ultrasound confirmation page; TPA raised deficiency query delaying discharge by 24 hours.',
    adjudicationMode: 'Manual TPA Review',
    claimedInr: 92400,
    approvedInr: 74200,
    deductionReason: 'Missing USG Report & Consumables',
    turnaroundHours: 24.0,
    fwaFlag: 'Deficiency Hold',
    abhaVerified: false,
    consentGranted: false,
    fhirValidated: false,
    outcome: 'Query Raised',
  },
  {
    claimId: 'CLM-IN-2026-0108',
    patientName: 'Lakshmi Nair (Demo)',
    abhaId: '91-9941-3302-4410',
    cityState: 'Kochi, Kerala',
    hospitalName: 'Amrita Vision & Multi-Specialty',
    hospitalTier: 'Metro Tertiary',
    insurerName: 'NivaShield Health Insurance',
    submissionChannel: 'NHCX FHIR R4',
    diagnosisGroup: 'Ophthalmology',
    icd10Code: 'H25.1',
    procedureSummary: 'Phacoemulsification + Foldable IOL (Daycare)',
    clinicalNote:
      'Daycare cataract procedure settled in 18 minutes via automated NHCX pre-auth and discharge bundle.',
    adjudicationMode: 'AI Straight-Through',
    claimedInr: 38000,
    approvedInr: 36800,
    deductionReason: 'IRDAI List I Consumables',
    turnaroundHours: 0.3,
    fwaFlag: 'Clear',
    abhaVerified: true,
    consentGranted: true,
    fhirValidated: true,
    outcome: 'Settled',
  },
  {
    claimId: 'CLM-IN-2026-0109',
    patientName: 'Devendra Patel (Demo)',
    abhaId: '91-4102-8874-9032',
    cityState: 'Ahmedabad, Gujarat',
    hospitalName: 'U.N. Heart Care Centre',
    hospitalTier: 'Cardiac Super-Specialty',
    insurerName: 'Bharati MedProtect',
    submissionChannel: 'NHCX FHIR R4',
    diagnosisGroup: 'Cardiac',
    icd10Code: 'I25.10',
    procedureSummary: 'Coronary Angiography + Medical Management',
    clinicalNote:
      'ECG and Troponin LOINC telemetry attached in FHIR bundle. Approved under 40 minutes.',
    adjudicationMode: 'AI Straight-Through',
    claimedInr: 44500,
    approvedInr: 43100,
    deductionReason: 'IRDAI List I Consumables',
    turnaroundHours: 0.6,
    fwaFlag: 'Clear',
    abhaVerified: true,
    consentGranted: true,
    fhirValidated: true,
    outcome: 'Settled',
  },
  {
    claimId: 'CLM-IN-2026-0110',
    patientName: 'Subhashis Chatterjee (Demo)',
    abhaId: '91-7752-1093-6620',
    cityState: 'Kolkata, West Bengal',
    hospitalName: 'Medica East Surgical',
    hospitalTier: 'Corporate Surgical',
    insurerName: 'ApexCare General Insurance',
    submissionChannel: 'ABDM Hybrid',
    diagnosisGroup: 'Renal',
    icd10Code: 'N20.0',
    procedureSummary: 'Ureteroscopy (URS) + DJ Stenting',
    clinicalNote:
      'CT KUB stone confirmation attached; 10% senior-citizen co-pay applied automatically.',
    adjudicationMode: 'AI-Assisted TPA',
    claimedInr: 79500,
    approvedInr: 71800,
    deductionReason: 'Co-pay Applied & Non-Medical Kit',
    turnaroundHours: 2.8,
    fwaFlag: 'Clear',
    abhaVerified: true,
    consentGranted: true,
    fhirValidated: false,
    outcome: 'Partial',
  },
  {
    claimId: 'CLM-IN-2026-0111',
    patientName: 'Alok Verma (Demo)',
    abhaId: '91-3180-5529-4019',
    cityState: 'Lucknow, Uttar Pradesh',
    hospitalName: 'Gomti Nagar PolyCare',
    hospitalTier: 'Tier-2 Multi-Specialty',
    insurerName: 'Bharati MedProtect',
    submissionChannel: 'Legacy PDF',
    diagnosisGroup: 'Infectious Disease',
    icd10Code: 'A01.0',
    procedureSummary: 'Enteric Fever · 6-Day Inpatient Care',
    clinicalNote:
      'AI/TPA flagged 6-day inpatient stay for uncomplicated typhoid; requested daily vitals chart via manual query.',
    adjudicationMode: 'Manual TPA Review',
    claimedInr: 54000,
    approvedInr: 41200,
    deductionReason: 'Length-of-Stay Justification Query',
    turnaroundHours: 28.5,
    fwaFlag: 'LOS Outlier Check',
    abhaVerified: false,
    consentGranted: false,
    fhirValidated: false,
    outcome: 'Query Raised',
  },
  {
    claimId: 'CLM-IN-2026-0112',
    patientName: 'Kavita Deshpande (Demo)',
    abhaId: '91-6612-9043-2281',
    cityState: 'Bengaluru, Karnataka',
    hospitalName: 'HCG Comprehensive Cancer Care',
    hospitalTier: 'Oncology Centre',
    insurerName: 'NivaShield Health Insurance',
    submissionChannel: 'NHCX FHIR R4',
    diagnosisGroup: 'Oncology',
    icd10Code: 'C50.9',
    procedureSummary: 'Adjuvant Chemotherapy Cycle (Daycare)',
    clinicalNote:
      'Recurring cycle linked to prior DEPA consent; zero query straight-through settlement in 24 minutes.',
    adjudicationMode: 'AI Straight-Through',
    claimedInr: 64000,
    approvedInr: 62900,
    deductionReason: 'IRDAI List I Consumables',
    turnaroundHours: 0.4,
    fwaFlag: 'Clear',
    abhaVerified: true,
    consentGranted: true,
    fhirValidated: true,
    outcome: 'Settled',
  },
  {
    claimId: 'CLM-IN-2026-0113',
    patientName: 'Manish Tiwari (Demo)',
    abhaId: '91-5092-7410-8834',
    cityState: 'Indore, Madhya Pradesh',
    hospitalName: 'CHL Central Hospital',
    hospitalTier: 'Tier-2 Multi-Specialty',
    insurerName: 'ApexCare General Insurance',
    submissionChannel: 'ABDM Hybrid',
    diagnosisGroup: 'Surgical',
    icd10Code: 'K40.90',
    procedureSummary: 'Inguinal Hernia Mesh Repair',
    clinicalNote:
      'Prolene mesh invoice verified with batch serial number; non-medical kit deducted.',
    adjudicationMode: 'AI-Assisted TPA',
    claimedInr: 72000,
    approvedInr: 68400,
    deductionReason: 'IRDAI List I Consumables',
    turnaroundHours: 1.9,
    fwaFlag: 'Clear',
    abhaVerified: true,
    consentGranted: true,
    fhirValidated: false,
    outcome: 'Settled',
  },
  {
    claimId: 'CLM-IN-2026-0114',
    patientName: 'Savitri Joshi (Demo)',
    abhaId: '91-8840-1267-5592',
    cityState: 'Mumbai, Maharashtra',
    hospitalName: 'Lilavati Metro Care',
    hospitalTier: 'Metro Tertiary',
    insurerName: 'NivaShield Health Insurance',
    submissionChannel: 'Legacy PDF',
    diagnosisGroup: 'Orthopedic',
    icd10Code: 'S72.00',
    procedureSummary: 'Femoral Neck Fracture · Bipolar Hemiarthroplasty',
    clinicalNote:
      'Missing implant manufacturer invoice in scanned PDF plus room rent upgrade caused partial settlement.',
    adjudicationMode: 'Manual TPA Review',
    claimedInr: 245000,
    approvedInr: 196000,
    deductionReason: 'Room-Rent Cap & Implant Invoice Query',
    turnaroundHours: 21.0,
    fwaFlag: 'Implant Markup Alert',
    abhaVerified: false,
    consentGranted: false,
    fhirValidated: false,
    outcome: 'Partial',
  },
  {
    claimId: 'CLM-IN-2026-0115',
    patientName: 'Farhan Merchant (Demo)',
    abhaId: '91-4471-9820-1105',
    cityState: 'Surat, Gujarat',
    hospitalName: 'Kiran Multi-Specialty',
    hospitalTier: 'Tier-2 Multi-Specialty',
    insurerName: 'Bharati MedProtect',
    submissionChannel: 'NHCX FHIR R4',
    diagnosisGroup: 'Respiratory',
    icd10Code: 'J44.1',
    procedureSummary: 'COPD Acute Exacerbation · NIV Support',
    clinicalNote:
      'ABG lab values in LOINC format proved respiratory acidosis requiring NIV; settled within 84 minutes.',
    adjudicationMode: 'AI-Assisted TPA',
    claimedInr: 61500,
    approvedInr: 58900,
    deductionReason: 'IRDAI List I Consumables',
    turnaroundHours: 1.4,
    fwaFlag: 'Clear',
    abhaVerified: true,
    consentGranted: true,
    fhirValidated: true,
    outcome: 'Settled',
  },
  {
    claimId: 'CLM-IN-2026-0116',
    patientName: 'Gopalakrishna Naidu (Demo)',
    abhaId: '91-2290-4156-7730',
    cityState: 'Nagpur, Maharashtra',
    hospitalName: 'Govt Medical College & Hospital',
    hospitalTier: 'Public Medical College',
    insurerName: 'PM-JAY / State Health Assurance',
    submissionChannel: 'NHCX FHIR R4',
    diagnosisGroup: 'Renal',
    icd10Code: 'N18.5',
    procedureSummary: 'Maintenance Haemodialysis + AV Fistula',
    clinicalNote:
      'Standardized package tariff matched 100% under ABDM + NHCX; settled in 18 minutes with zero deduction.',
    adjudicationMode: 'AI Straight-Through',
    claimedInr: 34000,
    approvedInr: 34000,
    deductionReason: 'Zero Deduction (PM-JAY / NHCX Tariff)',
    turnaroundHours: 0.3,
    fwaFlag: 'Clear',
    abhaVerified: true,
    consentGranted: true,
    fhirValidated: true,
    outcome: 'Settled',
  },
  {
    claimId: 'CLM-IN-2026-0117',
    patientName: 'Harpreet Kaur (Demo)',
    abhaId: '91-6309-7124-9901',
    cityState: 'Chandigarh, Punjab',
    hospitalName: 'Fortis Tricity Heart Centre',
    hospitalTier: 'Metro Tertiary',
    insurerName: 'ApexCare General Insurance',
    submissionChannel: 'ABDM Hybrid',
    diagnosisGroup: 'Cardiac',
    icd10Code: 'I48.91',
    procedureSummary: 'Atrial Fibrillation · Cardioversion & Monitoring',
    clinicalNote: 'ECG strip and telemetry verified; minor disposable pads deducted.',
    adjudicationMode: 'AI-Assisted TPA',
    claimedInr: 88000,
    approvedInr: 82500,
    deductionReason: 'IRDAI List I Consumables',
    turnaroundHours: 2.1,
    fwaFlag: 'Clear',
    abhaVerified: true,
    consentGranted: true,
    fhirValidated: false,
    outcome: 'Settled',
  },
  {
    claimId: 'CLM-IN-2026-0118',
    patientName: 'Neha Kumari (Demo)',
    abhaId: '91-1940-8372-6150',
    cityState: 'Patna, Bihar',
    hospitalName: 'Paras Regional Care',
    hospitalTier: 'Tier-2 Multi-Specialty',
    insurerName: 'Bharati MedProtect',
    submissionChannel: 'Legacy PDF',
    diagnosisGroup: 'Maternity',
    icd10Code: 'O80',
    procedureSummary: 'Normal Delivery · 3-Day Hospitalization',
    clinicalNote:
      'Hospital unbundled nursery charges outside fixed delivery package; manual TPA audit applied package cap.',
    adjudicationMode: 'Manual TPA Review',
    claimedInr: 52000,
    approvedInr: 39000,
    deductionReason: 'Unbundled Nursery & Sub-limit Cap',
    turnaroundHours: 16.5,
    fwaFlag: 'Unbundling Alert',
    abhaVerified: false,
    consentGranted: false,
    fhirValidated: false,
    outcome: 'Partial',
  },
];

export const CLAIMS_DATASET: ClaimDatasetRecord[] = FLAGSHIP_18;

const STATE_CATALOG: { state: string; city: string; hospital: string; tier: string }[] = [
  { state: 'Maharashtra', city: 'Mumbai', hospital: 'Sahyadri Metro Care', tier: 'Metro Tertiary' },
  { state: 'Karnataka', city: 'Bengaluru', hospital: 'Manipal Central Care', tier: 'Metro Tertiary' },
  { state: 'Delhi NCR', city: 'New Delhi', hospital: 'Indraprastha Clinical', tier: 'Cardiac Super-Specialty' },
  { state: 'Tamil Nadu', city: 'Chennai', hospital: 'Apollo South Wing', tier: 'Metro Tertiary' },
  { state: 'Telangana', city: 'Hyderabad', hospital: 'KIMS Jubilee Care', tier: 'Corporate Surgical' },
  { state: 'Gujarat', city: 'Ahmedabad', hospital: 'Kiran Heart & Multi', tier: 'Tier-2 Multi-Specialty' },
  { state: 'West Bengal', city: 'Kolkata', hospital: 'Medica East Surgical', tier: 'Corporate Surgical' },
  { state: 'Rajasthan', city: 'Jaipur', hospital: 'Pink City General', tier: 'Tier-2 Multi-Specialty' },
  { state: 'Kerala', city: 'Kochi', hospital: 'Amrita Coastal Care', tier: 'Metro Tertiary' },
  { state: 'Uttar Pradesh', city: 'Lucknow', hospital: 'Gomti PolyCare', tier: 'Tier-2 Multi-Specialty' },
  { state: 'Madhya Pradesh', city: 'Indore', hospital: 'CHL Central Hospital', tier: 'Tier-2 Multi-Specialty' },
  { state: 'Maharashtra', city: 'Nagpur', hospital: 'Govt Medical College', tier: 'Public Medical College' },
];

const PAYER_CATALOG: { payerType: PayerType; insurer: string }[] = [
  { payerType: 'Private Insurer', insurer: 'NivaShield Health Insurance' },
  { payerType: 'Private Insurer', insurer: 'ApexCare General Insurance' },
  { payerType: 'Corporate Self-Funded', insurer: 'Bharati MedProtect' },
  { payerType: 'PSU General Insurer', insurer: 'National JanSuraksha Assurance' },
  { payerType: 'PM-JAY / Govt Assurance', insurer: 'PM-JAY / State Health Assurance' },
];

const PROCEDURE_CATALOG: {
  group: string;
  icd10: string;
  summary: string;
  baseCost: number;
}[] = [
  { group: 'Cardiac', icd10: 'I21.09', summary: 'Primary PTCA with Stent', baseCost: 225000 },
  { group: 'Surgical', icd10: 'K80.00', summary: 'Laparoscopic Cholecystectomy', baseCost: 112000 },
  { group: 'Infectious Disease', icd10: 'A91', summary: 'Dengue Fever Inpatient Care', baseCost: 54000 },
  { group: 'Orthopedic', icd10: 'M17.11', summary: 'Total Knee Replacement', baseCost: 198000 },
  { group: 'Maternity', icd10: 'O82', summary: 'Caesarean Delivery', baseCost: 82000 },
  { group: 'Respiratory', icd10: 'J18.9', summary: 'Pneumonia Inpatient Care', baseCost: 62000 },
  { group: 'Renal', icd10: 'N18.5', summary: 'Haemodialysis & AV Access', baseCost: 39000 },
  { group: 'Oncology', icd10: 'C50.9', summary: 'Daycare Chemotherapy Cycle', baseCost: 68000 },
  { group: 'Ophthalmology', icd10: 'H25.1', summary: 'Cataract Phaco + IOL', baseCost: 36000 },
];

const DENIAL_REASONS = [
  'Waiting Period Exclusion (2-Year Specified Illness)',
  'Non-Disclosure of Pre-Existing Condition',
  'Missing Diagnostic Confirmation & Discharge Note',
  'Treatment Outside Policy Scope (OPD / Cosmetic)',
  'Policy Lapsed / Inactive Coverage on Admission Date',
];

function mapLegacyOutcome(outcome: ClaimOutcome): ClaimStatus {
  switch (outcome) {
    case 'Settled':
      return 'Settled';
    case 'Partial':
      return 'Partially approved';
    case 'Query Raised':
      return 'Query raised';
    default:
      return 'Under review';
  }
}

export function generateFull500ClaimsDataset(): ClaimRecord[] {
  const rng = mulberry32(20261211);
  const records: ClaimRecord[] = [];

  // 1. Convert the 18 flagship records into full ClaimRecord entries
  FLAGSHIP_18.forEach((item, idx) => {
    const statePart = item.cityState.split(',')[1]?.trim() || 'India';
    const payerType: PayerType =
      item.insurerName.includes('PM-JAY')
        ? 'PM-JAY / Govt Assurance'
        : item.insurerName.includes('Bharati')
        ? 'Corporate Self-Funded'
        : idx % 4 === 0
        ? 'PSU General Insurer'
        : 'Private Insurer';
    const status = mapLegacyOutcome(item.outcome);
    const subDate = `2026-${String((idx % 11) + 1).padStart(2, '0')}-${String(
      (idx % 25) + 2
    ).padStart(2, '0')}`;
    const missingDocs =
      status === 'Query raised'
        ? ['Signed ABDM Consent Artefact', 'Itemised Implant / USG Report']
        : [];
    const consentStatus: ConsentStatus = item.consentGranted ? 'Granted' : 'Pending';

    records.push({
      claimId: item.claimId,
      patientDemoId: `DEMO-PT-${1001 + idx}`,
      patientName: item.patientName,
      abhaId: item.abhaId,
      abhaLinked: item.abhaVerified,
      consentStatus,
      consentGranted: item.consentGranted,
      fhirValidated: item.fhirValidated,
      submissionDate: subDate,
      state: statePart,
      cityState: item.cityState,
      hospitalName: item.hospitalName,
      hospitalTier: item.hospitalTier,
      payerType,
      insurerName: item.insurerName,
      submissionChannel: item.submissionChannel,
      diagnosisGroup: item.diagnosisGroup,
      icd10Code: item.icd10Code,
      procedureSummary: item.procedureSummary,
      clinicalNote: item.clinicalNote,
      adjudicationMode: item.adjudicationMode,
      aiAssisted: item.adjudicationMode !== 'Manual TPA Review',
      claimedInr: item.claimedInr,
      approvedInr: item.approvedInr,
      estimatedOopInr: Math.max(0, item.claimedInr - item.approvedInr),
      deductionReason: item.deductionReason,
      denialReason: status === 'Query raised' ? item.deductionReason : 'None',
      preAuthHours: item.fhirValidated ? 0.5 : 4.2,
      turnaroundHours: item.turnaroundHours,
      ehrCompletenessScore: item.fhirValidated ? 94 : item.abhaVerified ? 76 : 52,
      fwaFlag: item.fwaFlag,
      outcome: status,
      preAuthReference: `PA-2026-${8400 + idx}`,
      admissionDate: subDate,
      dischargeDate: subDate,
      missingDocuments: missingDocs,
      journeyStages: buildJourneyStages(
        status,
        subDate,
        item.abhaVerified,
        consentStatus,
        missingDocs
      ),
    });
  });

  // 2. Generate remaining 482 synthetic records (Total = 500 records)
  for (let i = 18; i < 500; i++) {
    const loc = STATE_CATALOG[Math.floor(rng() * STATE_CATALOG.length)];
    const payer = PAYER_CATALOG[Math.floor(rng() * PAYER_CATALOG.length)];
    const proc = PROCEDURE_CATALOG[Math.floor(rng() * PROCEDURE_CATALOG.length)];

    const channelRoll = rng();
    const channel: SubmissionChannel =
      channelRoll < 0.48
        ? 'NHCX FHIR R4'
        : channelRoll < 0.74
        ? 'ABDM Hybrid'
        : 'Legacy PDF';

    const abhaLinked = channel !== 'Legacy PDF' || rng() > 0.55;
    const consentStatus: ConsentStatus =
      channel === 'NHCX FHIR R4'
        ? rng() > 0.08
          ? 'Granted'
          : 'Pending'
        : channel === 'ABDM Hybrid'
        ? rng() > 0.25
          ? 'Granted'
          : 'Pending'
        : rng() > 0.7
        ? 'Denied'
        : 'Not Requested';

    const fhirValidated = channel === 'NHCX FHIR R4';
    const aiAssisted = channel !== 'Legacy PDF' || rng() > 0.6;

    const ehrCompletenessScore = Math.round(
      channel === 'NHCX FHIR R4'
        ? 84 + rng() * 16
        : channel === 'ABDM Hybrid'
        ? 64 + rng() * 24
        : 36 + rng() * 34
    );

    const costVariance = 0.78 + rng() * 0.65;
    // Inject deliberate synthetic billing outliers on a few records for Anomaly Detection
    const isHighOutlier = i === 42 || i === 137 || i === 289 || i === 412;
    const claimedInr = Math.round((proc.baseCost * costVariance * (isHighOutlier ? 2.8 : 1)) / 100) * 100;

    // Determine realistic status tied to EHR completeness & consent
    const statusRoll = rng();
    let outcome: ClaimStatus;
    if (ehrCompletenessScore < 55 && statusRoll < 0.35) {
      outcome = rng() < 0.45 ? 'Rejected' : 'Additional documents required';
    } else if (consentStatus !== 'Granted' && statusRoll < 0.42) {
      outcome = 'Query raised';
    } else if (statusRoll < 0.44) {
      outcome = 'Settled';
    } else if (statusRoll < 0.66) {
      outcome = 'Partially approved';
    } else if (statusRoll < 0.77) {
      outcome = 'Approved';
    } else if (statusRoll < 0.85) {
      outcome = 'Under review';
    } else if (statusRoll < 0.91) {
      outcome = 'Query raised';
    } else if (statusRoll < 0.95) {
      outcome = 'Submitted';
    } else {
      outcome = 'Rejected';
    }

    const approvedInr =
      outcome === 'Rejected'
        ? 0
        : outcome === 'Settled' || outcome === 'Approved'
        ? Math.round(claimedInr * (0.93 + rng() * 0.07))
        : outcome === 'Partially approved'
        ? Math.round(claimedInr * (0.68 + rng() * 0.2))
        : outcome === 'Query raised' || outcome === 'Additional documents required'
        ? Math.round(claimedInr * 0.72)
        : 0;

    const estimatedOopInr =
      outcome === 'Rejected'
        ? claimedInr
        : approvedInr > 0
        ? Math.max(0, claimedInr - approvedInr)
        : Math.round(claimedInr * 0.12);

    const preAuthHours = Number(
      (fhirValidated ? 0.3 + rng() * 0.8 : aiAssisted ? 1.2 + rng() * 2.5 : 3.5 + rng() * 6.5).toFixed(1)
    );
    const turnaroundHours = Number(
      (fhirValidated
        ? 0.4 + rng() * 2.2
        : aiAssisted
        ? 1.8 + rng() * 5.2
        : 8.5 + rng() * 24.0
      ).toFixed(1)
    );

    const month = String((i % 12) + 1).padStart(2, '0');
    const day = String((i % 27) + 1).padStart(2, '0');
    const submissionDate = `2026-${month}-${day}`;

    const missingDocuments: string[] =
      outcome === 'Additional documents required' || outcome === 'Query raised'
        ? ['Investigation Report', 'Itemised Consumable Breakup']
        : ehrCompletenessScore < 60
        ? ['Signed Discharge Summary']
        : [];

    const denialReason =
      outcome === 'Rejected'
        ? DENIAL_REASONS[i % DENIAL_REASONS.length]
        : outcome === 'Partially approved'
        ? 'IRDAI List I Consumables / Room-Rent Cap'
        : 'None';

    // Duplicate Claim ID pattern injected cleanly for Anomaly Detection demo on index 205
    const claimId =
      i === 205 ? 'CLM-IN-2026-0204' : `CLM-IN-2026-${String(101 + i).padStart(4, '0')}`;

    const isMismatch = i === 88 || i === 319;
    const finalProcedure = isMismatch
      ? 'Orthopedic Knee Arthroplasty (Mismatch with Cardiac ICD-10)'
      : proc.summary;

    records.push({
      claimId,
      patientDemoId: `DEMO-PT-${1001 + i}`,
      patientName: `Demo Beneficiary #${101 + i}`,
      abhaId: `91-${String(1000 + (i * 17) % 8999)}-${String(1000 + (i * 31) % 8999)}-${String(
        1000 + (i * 13) % 8999
      )}`,
      abhaLinked,
      consentStatus,
      consentGranted: consentStatus === 'Granted',
      fhirValidated,
      submissionDate,
      state: loc.state,
      cityState: `${loc.city}, ${loc.state}`,
      hospitalName: loc.hospital,
      hospitalTier: loc.tier,
      payerType: payer.payerType,
      insurerName: payer.insurer,
      submissionChannel: channel,
      diagnosisGroup: proc.group,
      icd10Code: proc.icd10,
      procedureSummary: finalProcedure,
      clinicalNote: `Synthetic demo claim (${proc.group} · ${proc.icd10}) processed via ${channel}. EHR completeness ${ehrCompletenessScore}/100.`,
      adjudicationMode:
        fhirValidated && consentStatus === 'Granted'
          ? 'AI Straight-Through'
          : aiAssisted
          ? 'AI-Assisted TPA'
          : 'Manual TPA Review',
      aiAssisted,
      claimedInr,
      approvedInr,
      estimatedOopInr,
      deductionReason:
        outcome === 'Rejected'
          ? denialReason
          : outcome === 'Settled'
          ? 'Zero / Minimal Non-Medical Deduction'
          : 'IRDAI List I / Sub-limit Applied',
      denialReason,
      preAuthHours,
      turnaroundHours,
      ehrCompletenessScore,
      fwaFlag: isHighOutlier
        ? 'High Billing Outlier'
        : isMismatch
        ? 'Procedure-Diagnosis Mismatch'
        : i === 205
        ? 'Duplicate Claim ID'
        : missingDocuments.length > 0
        ? 'Missing Documents'
        : 'Clear',
      outcome,
      preAuthReference: `PA-2026-${8400 + i}`,
      admissionDate: submissionDate,
      dischargeDate: submissionDate,
      missingDocuments,
      journeyStages: buildJourneyStages(
        outcome,
        submissionDate,
        abhaLinked,
        consentStatus,
        missingDocuments
      ),
    });
  }

  return records;
}

export function detectClaimAnomalies(records: ClaimRecord[]): ClaimAnomalyFlag[] {
  const flags: ClaimAnomalyFlag[] = [];
  const seenIds = new Map<string, number>();
  const signatureCounts = new Map<string, string[]>();

  // Average by procedure group for outlier detection
  const groupTotals = new Map<string, { sum: number; count: number }>();
  records.forEach((r) => {
    const cur = groupTotals.get(r.diagnosisGroup) || { sum: 0, count: 0 };
    groupTotals.set(r.diagnosisGroup, { sum: cur.sum + r.claimedInr, count: cur.count + 1 });
    seenIds.set(r.claimId, (seenIds.get(r.claimId) || 0) + 1);
    const sig = `${r.hospitalName}|${r.icd10Code}|${r.claimedInr}`;
    const arr = signatureCounts.get(sig) || [];
    arr.push(r.claimId);
    signatureCounts.set(sig, arr);
  });

  records.forEach((r, idx) => {
    // 1. Duplicate Claim ID
    if ((seenIds.get(r.claimId) || 0) > 1) {
      flags.push({
        flagId: `ANOM-DUP-${idx}`,
        claimId: r.claimId,
        riskCategory: 'Duplicate Claim ID',
        riskLevel: 'High',
        reason: `Claim ID ${r.claimId} appears multiple times in the submission batch.`,
        relevantFields: ['claimId', 'submissionDate', 'claimedInr'],
        suggestedVerification:
          'Verify whether this is an accidental re-transmission from the hospital HMIS or a genuine duplicate entry.',
        humanDecision: 'Pending Human Review',
      });
    }

    // 2. High Billing Outlier (> 2.1x group mean)
    const grp = groupTotals.get(r.diagnosisGroup);
    const avg = grp ? grp.sum / grp.count : 100000;
    if (r.claimedInr > avg * 2.05) {
      flags.push({
        flagId: `ANOM-BILL-${idx}`,
        claimId: r.claimId,
        riskCategory: 'High Billing Outlier',
        riskLevel: 'High',
        reason: `Claimed ₹${r.claimedInr.toLocaleString('en-IN')} exceeds 2x the specialty mean (₹${Math.round(avg).toLocaleString('en-IN')}).`,
        relevantFields: ['claimedInr', 'diagnosisGroup', 'procedureSummary'],
        suggestedVerification:
          'Review itemised implant/ICU bills and NPPA price ceilings with hospital billing team before deciding.',
        humanDecision: 'Pending Human Review',
      });
    }

    // 3. Procedure-Diagnosis Mismatch
    if (
      r.procedureSummary.toLowerCase().includes('mismatch') ||
      (r.diagnosisGroup === 'Cardiac' && r.procedureSummary.toLowerCase().includes('knee'))
    ) {
      flags.push({
        flagId: `ANOM-MIS-${idx}`,
        claimId: r.claimId,
        riskCategory: 'Procedure–Diagnosis Mismatch',
        riskLevel: 'High',
        reason: `Documented procedure ("${r.procedureSummary}") does not align with ICD-10 diagnosis (${r.icd10Code} · ${r.diagnosisGroup}).`,
        relevantFields: ['icd10Code', 'diagnosisGroup', 'procedureSummary'],
        suggestedVerification:
          'Confirm correct ICD-10 / SNOMED code with treating clinician; clerical coding error may need correction.',
        humanDecision: 'Pending Human Review',
      });
    }

    // 4. Missing Supporting Documents
    if (r.missingDocuments.length > 0 && flags.length < 35) {
      flags.push({
        flagId: `ANOM-DOC-${idx}`,
        claimId: r.claimId,
        riskCategory: 'Missing Supporting Documents',
        riskLevel: 'Medium',
        reason: `Missing documentation detected: ${r.missingDocuments.join(', ')}.`,
        relevantFields: ['missingDocuments', 'ehrCompletenessScore'],
        suggestedVerification:
          'Request supporting diagnostic or itemised bill attachment via Hospital Billing Desk.',
        humanDecision: 'Pending Human Review',
      });
    }

    // 5. Repeated Similar Claims
    const sig = `${r.hospitalName}|${r.icd10Code}|${r.claimedInr}`;
    if ((signatureCounts.get(sig)?.length || 0) > 1) {
      flags.push({
        flagId: `ANOM-REP-${idx}`,
        claimId: r.claimId,
        riskCategory: 'Repeated Similar Claim',
        riskLevel: 'Medium',
        reason: `Multiple claims from ${r.hospitalName} share identical ICD-10 (${r.icd10Code}) and exact billed amount (₹${r.claimedInr.toLocaleString('en-IN')}).`,
        relevantFields: ['hospitalName', 'icd10Code', 'claimedInr'],
        suggestedVerification:
          'Verify whether standardized package tariffs explain identical amounts across separate beneficiaries.',
        humanDecision: 'Pending Human Review',
      });
    }

    // 6. Unusual Stay / Turnaround Pattern
    if (r.turnaroundHours > 26 && r.fwaFlag.includes('LOS')) {
      flags.push({
        flagId: `ANOM-LOS-${idx}`,
        claimId: r.claimId,
        riskCategory: 'Unusual Stay / Tariff Pattern',
        riskLevel: 'Low',
        reason: `Extended turnaround (${r.turnaroundHours}h) with Length-of-Stay clinical check flagged.`,
        relevantFields: ['turnaroundHours', 'clinicalNote'],
        suggestedVerification:
          'Review daily clinical progress notes to validate inpatient stay duration.',
        humanDecision: 'Pending Human Review',
      });
    }
  });

  // Assign a varied realistic mix of human reviewer decisions across the demo queue
  const decisionRng = mulberry32(90210);
  return flags.map((flag, i) => {
    // Keep a subset pending for active reviewer triage, distribute others across the 3 reviewer decisions
    const roll = decisionRng();
    if (i === 0 || roll < 0.28) {
      return flag; // Pending Human Review
    }
    if (roll < 0.54) {
      return {
        ...flag,
        humanDecision: 'Cleared by Reviewer',
        reviewerNote: 'Human reviewer verified tariffs and clinical documentation; flag cleared.',
      };
    }
    if (roll < 0.8) {
      return {
        ...flag,
        humanDecision: 'Escalated for Verification',
        reviewerNote: 'Sent to hospital billing team for supporting document verification.',
      };
    }
    return {
      ...flag,
      humanDecision: 'Confirmed Documentation Issue',
      reviewerNote: 'Confirmed discrepancy requiring formal claim query or adjustment.',
    };
  });
}
