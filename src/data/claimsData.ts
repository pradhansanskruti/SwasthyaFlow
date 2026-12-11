export interface ArchitectureStep {
  id: number;
  title: string;
  actorFrom: string;
  actorTo: string;
  fromNodeId: 'patient' | 'hospital' | 'consent' | 'nhcx' | 'insurer' | 'ai';
  toNodeId: 'patient' | 'hospital' | 'consent' | 'nhcx' | 'insurer' | 'ai';
  standard: string;
  digitalSummary: string;
  legacySummary: string;
  digitalLatency: string;
  legacyLatency: string;
  dataPayload: string;
}

export interface EcosystemNode {
  id: 'patient' | 'hospital' | 'consent' | 'nhcx' | 'insurer' | 'ai';
  label: string;
  role: string;
  abdmRegistry: string;
  x: number;
  y: number;
}

export interface ClaimLineItem {
  category: string;
  description: string;
  amountInr: number;
}

export interface FhirAnnotation {
  path: string;
  meaning: string;
  aiUsage: string;
}

export interface ClinicalCasePreset {
  id: string;
  title: string;
  city: string;
  hospitalCategory: string;
  patientSummary: string;
  abhaId: string;
  diagnosis: string;
  icd10Code: string;
  snomedCode: string;
  lengthOfStayDays: number;
  abdmConsentVerified: boolean;
  fhirStructured: boolean;
  policyTerms: {
    sumInsuredInr: number;
    roomRentCapPercent: number;
    copayPercent: number;
    waitingPeriodCleared: boolean;
  };
  clinicalNotes: string;
  legacyDocumentText: string;
  lineItems: ClaimLineItem[];
  fhirResources: {
    Patient: Record<string, unknown>;
    Condition: Record<string, unknown>;
    DiagnosticReport: Record<string, unknown>;
    Claim: Record<string, unknown>;
  };
  fhirAnnotations: FhirAnnotation[];
}

export interface RegulatoryMilestone {
  year: string;
  milestone: string;
  authority: string;
  impact: string;
}

export const NATIONAL_BENCHMARKS = [
  {
    value: '710M+',
    label: 'ABHA Health IDs Issued',
    context: 'ABDM National Registry',
  },
  {
    value: '45+',
    label: 'Insurers & TPAs on NHCX',
    context: 'National Health Claims Exchange',
  },
  {
    value: '74%',
    label: 'Faster Pre-Auth Settlement',
    context: 'FHIR R4 vs. PDF Manual Review',
  },
  {
    value: '₹1.1L Cr',
    label: 'Annual Health Claims Volume',
    context: 'IRDAI Industry Benchmark',
  },
];

export const ECOSYSTEM_NODES: EcosystemNode[] = [
  {
    id: 'patient',
    label: 'Patient (ABHA)',
    role: 'PHR App & Health Locker',
    abdmRegistry: '14-digit ABHA ID',
    x: 110,
    y: 95,
  },
  {
    id: 'consent',
    label: 'ABDM Consent Mgr',
    role: 'DEPA Artefact Broker',
    abdmRegistry: 'Electronic Consent Framework',
    x: 110,
    y: 265,
  },
  {
    id: 'hospital',
    label: 'Hospital (HIP)',
    role: 'HMIS & Clinical EHR',
    abdmRegistry: 'HFR & HPR Verified',
    x: 360,
    y: 95,
  },
  {
    id: 'nhcx',
    label: 'NHCX Gateway',
    role: 'Interoperable Claims Switch',
    abdmRegistry: 'HCX Open Protocol',
    x: 360,
    y: 265,
  },
  {
    id: 'insurer',
    label: 'Insurer / TPA (HIU)',
    role: 'Payer Policy Core',
    abdmRegistry: 'IRDAI Regulated Payer',
    x: 610,
    y: 95,
  },
  {
    id: 'ai',
    label: 'AI Adjudicator',
    role: 'Clinical & FWA Engine',
    abdmRegistry: 'FHIR + Policy Rules',
    x: 610,
    y: 265,
  },
];

export const ARCHITECTURE_STEPS: ArchitectureStep[] = [
  {
    id: 1,
    title: '01. ABHA Discovery & Cashless Registration',
    actorFrom: 'Patient (ABHA)',
    actorTo: 'Hospital (HIP)',
    fromNodeId: 'patient',
    toNodeId: 'hospital',
    standard: 'ABDM M1 / Scan & Share',
    digitalSummary:
      'Patient scans hospital QR at admission desk. Verified 14-digit ABHA ID and active policy metadata populate the HMIS instantly without paper photocopies.',
    legacySummary:
      'Patient submits physical Aadhaar/PAN photocopies, insurance card printout, and handwritten admission form; clerk manually types details into TPA portal.',
    digitalLatency: '< 45 sec',
    legacyLatency: '25 – 40 min',
    dataPayload: 'ABHA: 91-4820-7319-5504 · HFR: IN2910004812',
  },
  {
    id: 2,
    title: '02. Granular DEPA Consent Artefact',
    actorFrom: 'Patient (ABHA)',
    actorTo: 'ABDM Consent Mgr',
    fromNodeId: 'patient',
    toNodeId: 'consent',
    standard: 'ABDM DEPA Framework',
    digitalSummary:
      'Insurer requests time-bound, purpose-specific access to current hospitalization EHRs. Patient approves digitally with one tap in their PHR app.',
    legacySummary:
      'Blanket physical declaration signed at admission without granular scope, expiry, or audit trail of which historical records were shared.',
    digitalLatency: '< 30 sec',
    legacyLatency: '15 – 30 min (Physical scan)',
    dataPayload: 'Purpose: CAREMGT / CLAIM · Expiry: 7 Days · Signed JWS',
  },
  {
    id: 3,
    title: '03. HL7 FHIR R4 Bundle via NHCX',
    actorFrom: 'Hospital (HIP)',
    actorTo: 'NHCX Gateway',
    fromNodeId: 'hospital',
    toNodeId: 'nhcx',
    standard: 'NRCeS FHIR R4 + HCX API',
    digitalSummary:
      'Hospital HMIS packages Diagnosis (ICD-10), Labs (LOINC), Medications (SNOMED-CT), and itemized tariff into an encrypted FHIR ClaimBundle over NHCX.',
    legacySummary:
      'Billing desk scans 18–35 pages of doctor notes, lab printouts, and summary bills into a 12 MB PDF emailed or uploaded to proprietary insurer portals.',
    digitalLatency: '4 sec (API push)',
    legacyLatency: '2 – 4 hours (Manual compilation)',
    dataPayload: 'Resource: Bundle (Claim + Condition + DiagnosticReport)',
  },
  {
    id: 4,
    title: '04. Automated Routing to Payer & AI Engine',
    actorFrom: 'NHCX Gateway',
    actorTo: 'AI Adjudicator',
    fromNodeId: 'nhcx',
    toNodeId: 'ai',
    standard: 'NHCX PreAuthRequest / ClaimSubmit',
    digitalSummary:
      'NHCX validates schema compliance and routes structured FHIR payloads directly into the insurer AI adjudication pipeline with zero OCR errors.',
    legacySummary:
      'TPA data-entry operators re-key PDF line items manually into core claims software, introducing 8–14% transcription errors and query loops.',
    digitalLatency: '1.2 sec',
    legacyLatency: '6 – 18 hours (Queue & OCR)',
    dataPayload: 'Schema Validated: NHCX v0.9 · Zero Manual Re-entry',
  },
  {
    id: 5,
    title: '05. Clinical Coding, Policy & FWA Audit',
    actorFrom: 'AI Adjudicator',
    actorTo: 'Insurer / TPA (HIU)',
    fromNodeId: 'ai',
    toNodeId: 'insurer',
    standard: 'IRDAI List I + NPPA + ICD-10',
    digitalSummary:
      'AI cross-checks ICD-10 diagnosis against LOINC lab markers, flags IRDAI non-medical consumables, applies room-rent math, and screens for FWA anomalies.',
    legacySummary:
      'Medical officer reads scanned handwriting, raises manual deficiency queries for missing lab sheets, delaying pre-auth by 1–2 days.',
    digitalLatency: '8 – 15 sec',
    legacyLatency: '12 – 36 hours (Query cycles)',
    dataPayload: 'STP Confidence: 96.4% · Deductions: Deterministic',
  },
  {
    id: 6,
    title: '06. Cashless Approval & 3-Hour Discharge',
    actorFrom: 'Insurer / TPA (HIU)',
    actorTo: 'Hospital (HIP)',
    fromNodeId: 'insurer',
    toNodeId: 'hospital',
    standard: 'IRDAI 2024 Master Circular',
    digitalSummary:
      'Signed PreAuthResponse / ClaimResponse returns via NHCX. Straight-through claims settle within minutes, meeting IRDAI 1-hour pre-auth & 3-hour discharge mandates.',
    legacySummary:
      'Patient and family wait 6–12 hours at discharge counter awaiting final TPA approval letter, or pay out-of-pocket for 14-day reimbursement.',
    digitalLatency: '12 – 45 min total',
    legacyLatency: '6 – 12 hours discharge wait',
    dataPayload: 'NHCX ClaimResponse: Approved · UTR Settlement Queued',
  },
];

export const CLINICAL_CASE_PRESETS: ClinicalCasePreset[] = [
  {
    id: 'dengue',
    title: 'Acute Dengue Fever with Thrombocytopenia',
    city: 'Bengaluru',
    hospitalCategory: 'NABH Tertiary Multi-Specialty Hospital',
    patientSummary: '32-year-old female, ABHA verified, 4-day inpatient medical management',
    abhaId: '91-4820-7319-5504',
    diagnosis: 'Dengue Haemorrhagic Fever (Grade I) with Severe Thrombocytopenia',
    icd10Code: 'A91',
    snomedCode: '20927009',
    lengthOfStayDays: 4,
    abdmConsentVerified: true,
    fhirStructured: true,
    policyTerms: {
      sumInsuredInr: 500000,
      roomRentCapPercent: 1,
      copayPercent: 0,
      waitingPeriodCleared: true,
    },
    clinicalNotes:
      'Admitted via ER with 4-day high-grade fever (103.2 F), myalgia, retro-orbital pain, and petechiae. NS1 Antigen Positive, IgM Dengue Reactive. Baseline platelets 24,000/cu.mm dropping to 16,000/cu.mm on Day 2; 1 unit Single Donor Platelet (SDP) transfused alongside IV crystalloids (RL/NS) and antipyretics. Discharged afebrile on Day 4 with platelet recovery to 88,000/cu.mm.',
    legacyDocumentText: `DISCHARGE SUMMARY (SCANNED HANDWRITTEN/TYPED PDF)
Pt: Ananya R., 32F | IP No: BLR-8821 | DOA: 12-Nov | DOD: 16-Nov
Dx: Dengue w/ low plt (16k).
Inv: NS1 +ve, CBC x 5, LFT (SGOT 118).
Rx: Inj PCM 1gm IV SOS, IVF RL @ 100ml/hr, 1x SDP transfused.
Bill Summary (Unstructured):
- Twin Sharing Room (4 days): Rs. 18,000
- CBC/NS1/LFT Labs: Rs. 6,400
- Single Donor Platelet + Crossmatch: Rs. 14,500
- Pharmacy & IV Fluids: Rs. 7,200
- Admission Kit, Digital Thermometer, Gloves, Mask & Dietician: Rs. 3,150
- Physician Consultation (8 visits): Rs. 8,000
Total Claimed: Rs. 57,250 (Manual ICD coding missing)`,
    lineItems: [
      { category: 'Room & Nursing', description: 'Twin Sharing Room Rent (4 days @ ₹4,500/day)', amountInr: 18000 },
      { category: 'Diagnostics', description: 'Dengue NS1, IgM ELISA, Serial CBC (x5), LFT Panel', amountInr: 6400 },
      { category: 'Blood Bank', description: 'Single Donor Platelet (SDP) Apheresis & Crossmatch', amountInr: 14500 },
      { category: 'Pharmacy', description: 'IV Crystalloids, Paracetamol IV, Pantoprazole', amountInr: 7200 },
      { category: 'Doctor Fees', description: 'Internal Medicine Attending Visits (4 days)', amountInr: 8000 },
      { category: 'Consumables (Non-Medical)', description: 'Admission Kit, Thermometer, Gloves, Masks, Linen Pack', amountInr: 3150 },
    ],
    fhirResources: {
      Patient: {
        resourceType: 'Patient',
        id: 'pat-blr-914820',
        meta: { profile: ['https://nrces.in/ndhm/fhir/r4/StructureDefinition/Patient'] },
        identifier: [
          {
            type: { coding: [{ system: 'https://healthid.ndhm.gov.in', code: 'ABHA' }] },
            value: '91-4820-7319-5504',
          },
        ],
        gender: 'female',
        birthDate: '1994-06-14',
      },
      Condition: {
        resourceType: 'Condition',
        id: 'cond-dengue-a91',
        clinicalStatus: { coding: [{ code: 'resolved' }] },
        code: {
          coding: [
            { system: 'http://hl7.org/fhir/sid/icd-10', code: 'A91', display: 'Dengue haemorrhagic fever' },
            { system: 'http://snomed.info/sct', code: '20927009', display: 'Dengue hemorrhagic fever' },
          ],
        },
        subject: { reference: 'Patient/pat-blr-914820' },
        onsetDateTime: '2026-11-08',
      },
      DiagnosticReport: {
        resourceType: 'DiagnosticReport',
        id: 'diag-dengue-panel',
        status: 'final',
        code: {
          coding: [{ system: 'http://loinc.org', code: '75377-2', display: 'Dengue virus NS1 Ag & Platelet Panel' }],
        },
        conclusion: 'NS1 Antigen Positive; Nadir Platelet Count 16,000 /uL; Discharge Platelet Count 88,000 /uL.',
      },
      Claim: {
        resourceType: 'Claim',
        id: 'claim-nhcx-44102',
        status: 'active',
        use: 'claim',
        type: { coding: [{ code: 'institutional' }] },
        patient: { reference: 'Patient/pat-blr-914820' },
        insurer: { display: 'National Digital Health Insurer Ltd.' },
        total: { value: 57250, currency: 'INR' },
        item: [
          { sequence: 1, productOrService: { text: 'Twin Sharing Room (4d)' }, net: { value: 18000, currency: 'INR' } },
          { sequence: 2, productOrService: { text: 'SDP Platelet Transfusion' }, net: { value: 14500, currency: 'INR' } },
          { sequence: 3, productOrService: { text: 'IRDAI List I Consumables' }, net: { value: 3150, currency: 'INR' } },
        ],
      },
    },
    fhirAnnotations: [
      {
        path: 'Patient.identifier[ABHA]',
        meaning: '14-digit verified Ayushman Bharat Health Account identifier linked to DEPA consent.',
        aiUsage: 'Eliminates KYC mismatch and links prior longitudinal labs in < 1 second.',
      },
      {
        path: 'Condition.code[ICD-10: A91]',
        meaning: 'Standardized WHO ICD-10 and SNOMED-CT diagnosis code generated at clinician sign-off.',
        aiUsage: 'Maps directly to insurer clinical medical-necessity protocols for platelet transfusion (<20k/uL).',
      },
      {
        path: 'DiagnosticReport.code[LOINC: 75377-2]',
        meaning: 'Machine-readable NS1 & CBC nadir platelet evidence embedded inside the claim.',
        aiUsage: 'Proves hospitalization necessity without TPA raising manual deficiency queries.',
      },
      {
        path: 'Claim.item[3] (IRDAI List I)',
        meaning: 'Separately coded non-medical consumables line item.',
        aiUsage: 'Allows deterministic auto-deduction of ₹3,150 non-payable items while approving ₹54,100.',
      },
    ],
  },
  {
    id: 'cholecystectomy',
    title: 'Laparoscopic Cholecystectomy (Room-Rent Cap Case)',
    city: 'Mumbai',
    hospitalCategory: 'Corporate Surgical Hospital (Tier-1 Metro)',
    patientSummary: '46-year-old male, planned minimally invasive gallstone surgery',
    abhaId: '91-7104-2938-1140',
    diagnosis: 'Calculus of gallbladder with acute cholecystitis',
    icd10Code: 'K80.00',
    snomedCode: '235919008',
    lengthOfStayDays: 3,
    abdmConsentVerified: true,
    fhirStructured: true,
    policyTerms: {
      sumInsuredInr: 500000,
      roomRentCapPercent: 1,
      copayPercent: 10,
      waitingPeriodCleared: true,
    },
    clinicalNotes:
      'Elective admission for symptomatic cholelithiasis confirmed on USG Abdomen (multiple calculi, GB wall thickness 4.5 mm, positive Murphy sign). Underwent uneventful 4-port Laparoscopic Cholecystectomy under GA. Patient opted for a Deluxe Single Room (₹8,500/day) despite policy room rent sub-limit of 1% of ₹5,00,000 (₹5,000/day). Post-op recovery smooth; discharged Day 3 on oral antibiotics.',
    legacyDocumentText: `PRE-AUTH & FINAL BILL SUMMARY (SCANNED PDF)
Pt: Rajesh M., 46M | Mumbai Surgical Centre
Procedure: Lap Cholecystectomy (GA)
Room Occupied: Deluxe Single A/C @ Rs. 8,500/day x 3 days = Rs. 25,500
(Policy Limit: 1% of 5L SI = Rs. 5,000/day)
Itemized Charges:
- Room & Nursing: Rs. 25,500
- OT Charges & Anaesthesia: Rs. 32,000
- Surgeon Fee: Rs. 42,000
- Laparoscopic Harmonic Scalpel & Trocars (Unbundled): Rs. 18,500
- USG, Pre-op Bloods & Histopathology: Rs. 9,500
- Pharmacy & IV Meds: Rs. 11,500
- Non-Medical Consumables (Gloves/Gown Kit): Rs. 4,000
Total Claimed: Rs. 1,43,000`,
    lineItems: [
      { category: 'Room & Nursing', description: 'Deluxe Single Room (3 days @ ₹8,500/day)', amountInr: 25500 },
      { category: 'Surgery & OT', description: 'Operating Theatre, Gas & Anaesthesia Team', amountInr: 32000 },
      { category: 'Surgeon Fees', description: 'Lead Laparoscopic Surgeon & Assistant Fee', amountInr: 42000 },
      { category: 'Surgical Consumables', description: 'Harmonic Scalpel Probe & Disposable Trocars', amountInr: 18500 },
      { category: 'Diagnostics', description: 'USG Abdomen, Pre-Op Panel & GB Histopathology', amountInr: 9500 },
      { category: 'Pharmacy', description: 'Peri-operative Antibiotics & Analgesics', amountInr: 11500 },
      { category: 'Consumables (Non-Medical)', description: 'PPE Gown Kit, Gloves, Hygiene Pack', amountInr: 4000 },
    ],
    fhirResources: {
      Patient: {
        resourceType: 'Patient',
        id: 'pat-mum-917104',
        identifier: [{ value: '91-7104-2938-1140', system: 'https://healthid.ndhm.gov.in' }],
        gender: 'male',
        birthDate: '1980-03-22',
      },
      Condition: {
        resourceType: 'Condition',
        id: 'cond-chole-k80',
        code: {
          coding: [
            { system: 'http://hl7.org/fhir/sid/icd-10', code: 'K80.00', display: 'Calculus of gallbladder with acute cholecystitis' },
          ],
        },
        subject: { reference: 'Patient/pat-mum-917104' },
      },
      DiagnosticReport: {
        resourceType: 'DiagnosticReport',
        id: 'diag-usg-abdomen',
        status: 'final',
        code: { coding: [{ system: 'http://loinc.org', code: '24558-9', display: 'US Abdomen' }] },
        conclusion: 'Multiple echogenic calculi in gallbladder lumen; wall edema 4.5 mm; CBD normal.',
      },
      Claim: {
        resourceType: 'Claim',
        id: 'claim-nhcx-77219',
        status: 'active',
        use: 'claim',
        total: { value: 143000, currency: 'INR' },
        supportingInfo: [
          { category: { text: 'AccommodationTier' }, valueString: 'Deluxe Single Room (INR 8500/day)' },
          { category: { text: 'ProcedureSNOMED' }, valueString: '45595009 | Laparoscopic cholecystectomy' },
        ],
      },
    },
    fhirAnnotations: [
      {
        path: 'Claim.supportingInfo[AccommodationTier]',
        meaning: 'Explicit room tariff metadata captured in structured NHCX Claim.',
        aiUsage: 'AI detects ₹8,500/day vs ₹5,000/day policy cap (58.8% payable ratio) and computes proportionate deduction.',
      },
      {
        path: 'Condition.code[ICD-10: K80.00]',
        meaning: 'Distinguishes acute cholecystitis from cosmetic or excluded procedures.',
        aiUsage: 'Validates 2-year specific disease waiting period clearance before pre-auth.',
      },
      {
        path: 'DiagnosticReport[LOINC: 24558-9]',
        meaning: 'Ultrasound confirmation linked directly to surgical necessity.',
        aiUsage: 'Prevents surgical unbundling queries and confirms medical necessity in seconds.',
      },
      {
        path: 'Claim.item[Surgical Consumables]',
        meaning: 'Flags harmonic scalpel unbundling outside standard laparoscopic package tariffs.',
        aiUsage: 'Compares against SOC (Schedule of Charges) contracted rate with hospital.',
      },
    ],
  },
  {
    id: 'stemi',
    title: 'Acute Anterior STEMI — Emergency Angioplasty (PTCA)',
    city: 'Delhi NCR',
    hospitalCategory: 'Cardiac Super-Specialty Centre',
    patientSummary: '58-year-old male, emergency ICU admission & Drug-Eluting Stent (DES)',
    abhaId: '91-3395-8821-6072',
    diagnosis: 'Acute ST-elevation myocardial infarction of anterior wall (LAD Proximal 95%)',
    icd10Code: 'I21.09',
    snomedCode: '54329005',
    lengthOfStayDays: 5,
    abdmConsentVerified: false,
    fhirStructured: false,
    policyTerms: {
      sumInsuredInr: 1000000,
      roomRentCapPercent: 1.5,
      copayPercent: 0,
      waitingPeriodCleared: true,
    },
    clinicalNotes:
      'Emergency presentation with severe retrosternal chest pain (2 hrs). ECG showed ST elevation in V1-V4; Troponin-I elevated (4.8 ng/mL). Urgent Coronary Angiography + Primary PTCA to Proximal LAD using 1 Drug-Eluting Stent. 2 days Cardiac ICU + 3 days Step-down Ward. NOTE: Hospital billed DES at ₹62,000 (above NPPA statutory ceiling of ₹38,260), and ABDM patient consent artefact has not been signed yet.',
    legacyDocumentText: `EMERGENCY CARDIAC CLAIM (UNSTRUCTURED PDF + MISSING CONSENT)
Pt: Vikram S., 58M | Cardiac Centre Delhi NCR
Dx: AWSTEMI -> Primary PCI to LAD
- Cardiac ICU (2 days): Rs. 36,000
- Step-down Room (3 days @ 12,000): Rs. 36,000
- Cath Lab & PTCA Procedure Package: Rs. 1,15,000
- Drug-Eluting Stent (Imported DES - 1 unit): Rs. 62,000 [Check NPPA Cap!]
- Interventional Cardiologist Fee: Rs. 45,000
- Troponin-I, Echo, Angiogram CD & Meds: Rs. 24,500
- Non-Medical Admission & Hygiene Charges: Rs. 5,500
Total Claimed: Rs. 3,24,000 (Missing ABDM Consent & Stent Sticker Barcode)`,
    lineItems: [
      { category: 'ICU Charges', description: 'Cardiac ICU Stay (2 days @ ₹18,000/day)', amountInr: 36000 },
      { category: 'Room & Nursing', description: 'Step-Down Cardiac Room (3 days @ ₹12,000/day)', amountInr: 36000 },
      { category: 'Procedure & Cath Lab', description: 'Coronary Angiography + Primary PTCA Cath Lab', amountInr: 115000 },
      { category: 'Implants / Stent', description: 'Drug-Eluting Coronary Stent (1 unit billed above NPPA cap)', amountInr: 62000 },
      { category: 'Doctor Fees', description: 'Interventional Cardiologist & ICU Intensivist', amountInr: 45000 },
      { category: 'Diagnostics & Pharmacy', description: 'Troponin-I, 2D Echo, Antiplatelets, Heparin', amountInr: 24500 },
      { category: 'Consumables (Non-Medical)', description: 'Admission Kit, ECG Electrodes Pack, Non-Medical Items', amountInr: 5500 },
    ],
    fhirResources: {
      Patient: {
        resourceType: 'Patient',
        id: 'pat-del-913395',
        identifier: [{ value: '91-3395-8821-6072', system: 'https://healthid.ndhm.gov.in' }],
        gender: 'male',
        birthDate: '1968-09-03',
      },
      Condition: {
        resourceType: 'Condition',
        id: 'cond-stemi-i21',
        severity: { coding: [{ text: 'Emergency Life-Threatening' }] },
        code: {
          coding: [
            { system: 'http://hl7.org/fhir/sid/icd-10', code: 'I21.09', display: 'STEMI involving other coronary artery of anterior wall' },
          ],
        },
      },
      DiagnosticReport: {
        resourceType: 'DiagnosticReport',
        id: 'diag-trop-ecg',
        status: 'final',
        code: { coding: [{ system: 'http://loinc.org', code: '49563-0', display: 'Troponin I & 12-Lead ECG' }] },
        conclusion: 'ST-segment elevation V1-V4; Troponin-I 4.8 ng/mL; CAG 95% proximal LAD occlusion.',
      },
      Claim: {
        resourceType: 'Claim',
        id: 'claim-nhcx-90814',
        status: 'active',
        use: 'claim',
        priority: { coding: [{ code: 'stat' }] },
        total: { value: 324000, currency: 'INR' },
        item: [
          { sequence: 1, productOrService: { text: 'Cardiac ICU (2d)' }, net: { value: 36000, currency: 'INR' } },
          { sequence: 2, productOrService: { text: 'Drug-Eluting Stent (NPPA Regulated)' }, net: { value: 62000, currency: 'INR' } },
        ],
      },
    },
    fhirAnnotations: [
      {
        path: 'Claim.priority[stat]',
        meaning: 'Marks emergency life-saving cardiac intervention under IRDAI 1-hour emergency mandate.',
        aiUsage: 'Bypasses non-emergency queue; prioritizes immediate provisional cashless authorization.',
      },
      {
        path: 'Claim.item[2] (Drug-Eluting Stent)',
        meaning: 'Device implant line item subject to National Pharmaceutical Pricing Authority (NPPA) ceiling.',
        aiUsage: 'AI flags ₹62,000 DES charge vs ₹38,260 NPPA statutory cap, preventing ₹23,740 overbilling.',
      },
      {
        path: 'DiagnosticReport[LOINC: 49563-0]',
        meaning: 'Troponin-I & ECG telemetry attached directly to verify STEMI clinical criteria.',
        aiUsage: 'Confirms emergency medical necessity and waives routine room-rent cap on Cardiac ICU stay.',
      },
      {
        path: 'ConsentStatus [MISSING]',
        meaning: 'DEPA Consent Artefact is currently unverified in this preset.',
        aiUsage: 'Demonstrates how missing ABDM consent triggers a manual verification query rather than instant STP.',
      },
    ],
  },
];

export const REGULATORY_MILESTONES: RegulatoryMilestone[] = [
  {
    year: '2020',
    milestone: 'Ayushman Bharat Digital Mission (ABDM) Pilot',
    authority: 'National Health Authority (NHA)',
    impact: 'Introduced 14-digit ABHA IDs, Health Facility Registry (HFR), and Healthcare Professionals Registry (HPR).',
  },
  {
    year: '2023',
    milestone: 'National Health Claims Exchange (NHCX) & HCX Protocol',
    authority: 'NHA & IRDAI Joint Working Group',
    impact: 'Created a single interoperable API gateway replacing 40+ fragmented insurer/TPA upload portals.',
  },
  {
    year: '2024',
    milestone: 'Cashless Everywhere & 3-Hour Discharge Mandate',
    authority: 'IRDAI Master Circular (May 2024)',
    impact: 'Mandated 1-hour cashless pre-authorization decisions and 3-hour final discharge settlement.',
  },
  {
    year: '2025–26',
    milestone: 'Mandatory FHIR R4 Claims & AI Straight-Through Processing',
    authority: 'NHA / GIC / Network Hospitals',
    impact: 'Structured EHR bundles enable automated ICD-10 coding checks, FWA prevention, and sub-hour settlements.',
  },
];
