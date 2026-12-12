export type NavModuleId =
  | 'overview'
  | 'patient-profile'
  | 'new-claim'
  | 'room-selection'
  | 'policy-checker'
  | 'billing'
  | 'payments'
  | 'readiness'
  | 'journey'
  | 'consent'
  | 'assistant'
  | 'documents'
  | 'anomalies'
  | 'tasks'
  | 'analytics'
  | 'dataset'
  | 'reports'
  | 'help';

export type UserRole =
  | 'Patient'
  | 'Reception'
  | 'Admission Desk'
  | 'Doctor / Clinical Team'
  | 'Hospital Billing Team'
  | 'Insurance Desk'
  | 'Insurance Reviewer'
  | 'Hospital Administrator';

export type SubmissionChannel = 'NHCX FHIR R4' | 'ABDM Hybrid' | 'Legacy PDF';
export type AdjudicationMode = 'AI Straight-Through' | 'AI-Assisted TPA' | 'Manual TPA Review';

export type ClaimStatus =
  | 'Submitted'
  | 'Under review'
  | 'Query raised'
  | 'Additional documents required'
  | 'Approved'
  | 'Partially approved'
  | 'Rejected'
  | 'Settled';

export type PayerType =
  | 'Private Insurer'
  | 'PSU General Insurer'
  | 'PM-JAY / Govt Assurance'
  | 'Corporate Self-Funded';

export type ConsentStatus =
  | 'Granted'
  | 'Pending'
  | 'Denied'
  | 'Revoked'
  | 'Not Requested';

export interface JourneyStageRecord {
  stageNumber: number;
  stageName: string;
  status: 'Completed' | 'In Progress' | 'Pending' | 'Blocked';
  timestamp: string;
  responsibleDept: string;
  pendingAction: string;
  delayReason: string;
  nextRecommendedStep: string;
}

export type AnomalyRiskLevel = 'Low' | 'Medium' | 'High';
export type HumanReviewDecision =
  | 'Pending Human Review'
  | 'Cleared by Reviewer'
  | 'Escalated for Verification'
  | 'Confirmed Documentation Issue';

export interface ClaimAnomalyFlag {
  flagId: string;
  claimId: string;
  riskCategory:
    | 'Duplicate Claim ID'
    | 'High Billing Outlier'
    | 'Missing Supporting Documents'
    | 'Procedure–Diagnosis Mismatch'
    | 'Repeated Similar Claim'
    | 'Unusual Stay / Tariff Pattern';
  riskLevel: AnomalyRiskLevel;
  reason: string;
  relevantFields: string[];
  suggestedVerification: string;
  humanDecision: HumanReviewDecision;
  reviewerNote?: string;
}

export interface ClaimRecord {
  claimId: string;
  patientDemoId: string;
  patientName: string;
  abhaId: string;
  abhaLinked: boolean;
  consentStatus: ConsentStatus;
  consentGranted: boolean;
  fhirValidated: boolean;
  submissionDate: string; // YYYY-MM-DD
  state: string;
  cityState: string;
  hospitalName: string;
  hospitalTier: string;
  payerType: PayerType;
  insurerName: string;
  submissionChannel: SubmissionChannel;
  diagnosisGroup: string;
  icd10Code: string;
  procedureSummary: string;
  clinicalNote: string;
  adjudicationMode: AdjudicationMode;
  aiAssisted: boolean;
  claimedInr: number;
  approvedInr: number;
  estimatedOopInr: number;
  deductionReason: string;
  denialReason: string;
  preAuthHours: number;
  turnaroundHours: number;
  ehrCompletenessScore: number; // 0-100
  fwaFlag: string;
  outcome: ClaimStatus;
  preAuthReference: string;
  admissionDate: string;
  dischargeDate: string;
  missingDocuments: string[];
  journeyStages: JourneyStageRecord[];
}

export interface ReadinessWeights {
  patientPolicy: number;
  hospitalDetails: number;
  admissionDischarge: number;
  diagnosisProcedure: number;
  dischargeSummary: number;
  itemisedBill: number;
  investigationReports: number;
  preAuthReference: number;
  supportingDocs: number;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorRole: UserRole;
  module: string;
  action: string;
  targetId: string;
  details: string;
}

export interface ConsentEvent {
  id: string;
  timestamp: string;
  abhaId: string;
  action: 'Requested' | 'Granted' | 'Denied' | 'Exchanged' | 'Used in Claim' | 'Revoked';
  purpose: string;
  requestedRecords: string[];
  validityWindow: string;
  actor: string;
}

export interface PublishedBenchmarkItem {
  value: string;
  label: string;
  context: string;
}

export type SupportedWorksheetName =
  | 'Claims_Synthetic'
  | 'Published_Benchmarks'
  | 'Data_Dictionary'
  | 'Read_Me'
  | string;

export interface CellValidationIssue {
  rowIndex: number; // 0-based index into rawRows
  excelRowNumber: number; // 1-based Excel row (header = row 1, first data = row 2)
  column: string;
  rawValue: string;
  severity: 'error' | 'warning';
  message: string;
}

export interface DatasetPreviewAnalysis {
  fileName: string;
  fileType: 'xlsx' | 'csv';
  worksheetName: string;
  totalRecords: number;
  totalColumns: number;
  columns: string[];
  rawRows: Record<string, unknown>[];
  missingValueCells: number;
  missingByColumn: Record<string, number>;
  duplicateClaimIds: string[];
  duplicateFullRows: number;
  errors: CellValidationIssue[];
  warnings: CellValidationIssue[];
  parsedClaims: ClaimRecord[];
  parsedBenchmarks: PublishedBenchmarkItem[];
}

export interface ActiveDatasetMeta {
  source: 'built-in' | 'imported';
  fileName: string;
  worksheetName: string;
  uploadedAt: string;
  recordCount: number;
  columnCount: number;
  isDuplicateUpload?: boolean;
}

export interface ImportHistoryEntry {
  id: string;
  timestamp: string;
  fileName: string;
  fileType: 'xlsx' | 'csv';
  worksheetName: string;
  recordCount: number;
  columnCount: number;
  warningsCount: number;
  duplicateCount: number;
  action: 'Imported' | 'Replaced' | 'Merged' | 'Removed';
  notes?: string;
}

export type RoomGroup =
  | 'General Accommodation'
  | 'Critical Care Accommodation'
  | 'Special Accommodation';

export type RoomCategoryName =
  | 'General Ward'
  | 'Shared Ward'
  | 'Semi-Private Room'
  | 'Private Room'
  | 'Single Occupancy Room'
  | 'Deluxe Room'
  | 'Suite Room'
  | 'ICU – Intensive Care Unit'
  | 'HDU – High Dependency Unit'
  | 'CCU – Coronary Care Unit'
  | 'NICU – Neonatal Intensive Care Unit'
  | 'PICU – Paediatric Intensive Care Unit'
  | 'SICU – Surgical Intensive Care Unit'
  | 'Isolation Room'
  | 'Day Care Bed'
  | 'Emergency Observation Bed'
  | 'Labour and Delivery Room'
  | 'Post-Operative Recovery Bed';

export type RoomAvailabilityStatus =
  | 'Available'
  | 'Limited'
  | 'Unavailable (Demo Occupied)';

export interface HospitalRoomSpec {
  id: RoomCategoryName;
  group: RoomGroup;
  shortExplanation: string;
  demoRoomNumber: string;
  demoBedNumber: string;
  availabilityStatus: RoomAvailabilityStatus;
  bedsInRoom: number;
  totalSimulatedBeds: number;
  occupiedSimulatedBeds: number;
  occupancyType: string;
  dailyRoomRentInr: number;
  nursingChargesPerDayInr: number;
  housekeepingChargesPerDayInr: number;
  otherChargesPerDayInr: number;
  isCriticalCare: boolean;
}

export interface HospitalFacilityOption {
  id: string;
  name: string;
  location: string;
  state: string;
  tier: string;
  tariffMultiplier: number;
}

export type ProportionateClauseOption =
  | 'None / Not Applicable'
  | 'Proportionate Deduction Applies (Per Policy Wording)'
  | 'Unknown / Verify Policy Wording';

export interface PolicyRoomTerms {
  insurerName: string;
  policyName: string;
  policyNumber: string;
  tpaName: string;
  sumInsuredInr: number | '';
  roomRentLimitPerDayInr: number | '';
  roomCategoryEligibility: string;
  singlePrivateRoomEligible: 'Yes' | 'No' | 'Unknown';
  icuCoverageLimitPerDayInr: number | '';
  copaymentPercent: number | '';
  deductibleInr: number | '';
  subLimitsNote: string;
  policyExclusionsNote: string;
  proportionateDeductionClause: ProportionateClauseOption;
  nonRoomMedicalEstimateInr: number;
}

export type RoomEligibilityVerdict =
  | 'Within stated room rent limit'
  | 'Above stated room rent limit'
  | 'Policy information incomplete'
  | 'Manual policy verification required';

export type RoomEligibilityBadgeStatus =
  | 'Eligible according to entered policy details'
  | 'Not within entered limit'
  | 'Information missing'
  | 'Pending manual verification';

export interface RoomEligibilityEvaluation {
  verdict: RoomEligibilityVerdict;
  indicator: RoomEligibilityBadgeStatus;
  coverageConfirmed: boolean;
  headline: string;
  explanation: string;
  applicableDailyLimitInr: number | null;
  categoryRestricted: boolean;
}

export interface RoomImpactCalculation {
  stayDays: number;
  dailyRoomRentInr: number;
  dailyAncillaryChargesInr: number;
  estimatedTotalAccommodationInr: number;
  policyDailyLimitInr: number | null;
  estimatedEligibleRoomRentInr: number | null;
  estimatedNonCoveredRoomRentInr: number | null;
  estimatedCopayInr: number;
  estimatedDeductibleInr: number;
  estimatedProportionateDeductionInr: number;
  estimatedPatientPayableInr: number | null;
  calculationComplete: boolean;
}

export interface RoomDocumentItem {
  id: string;
  label: string;
  attached: boolean;
  fileName?: string;
  uploadedAt?: string;
}

export interface SavedRoomAdmissionRecord {
  id: string;
  linkedClaimId?: string;
  createdAt: string;
  patientDemoId: string;
  patientName: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  contactDemo: string;
  hospitalName: string;
  hospitalLocation: string;
  department: string;
  treatingDoctor: string;
  admissionType: 'Emergency' | 'Planned';
  admissionDate: string;
  checkInTime: string;
  expectedDischargeDate: string;
  stayDays: number;
  diagnosis: string;
  procedure: string;
  roomCategory: RoomCategoryName;
  roomGroup: RoomGroup;
  demoRoomNumber: string;
  demoBedNumber: string;
  dailyRoomRentInr: number;
  totalEstimatedAccommodationInr: number;
  estimatedPatientPayableInr: number;
  insuranceProvider: string;
  policyNumber: string;
  tpaName: string;
  preAuthStatus: 'Not Initiated' | 'Requested' | 'Approved' | 'Query Raised';
  eligibilityVerdict: RoomEligibilityVerdict;
  documents: RoomDocumentItem[];
}

export interface PolicyClauseRecord {
  topic: string;
  result: string;
  supportingClause: string;
  verificationStatus: 'Extracted' | 'Manual verification required';
}

export interface MasterPolicyProfile extends PolicyRoomTerms {
  policyValidity: string;
  availableBalanceInr: number | '';
  waitingPeriods: string;
  exclusions: string;
  diseaseSubLimits: string;
  preExistingClause: string;
  preAuthRequirement: string;
  networkHospitalStatus: 'Empanelled Network Hospital' | 'Non-Network / Out-of-Network' | 'Unknown';
  policyDocumentName?: string;
  clauses: PolicyClauseRecord[];
}

export type BillingChargeCategory =
  | 'Room rent'
  | 'Nursing'
  | 'Doctor consultation'
  | 'Procedures'
  | 'Surgery'
  | 'Medicines'
  | 'Diagnostics'
  | 'Laboratory'
  | 'Radiology'
  | 'Implants'
  | 'Consumables'
  | 'ICU charges'
  | 'Other hospital charges';

export interface BillingLineItem {
  id: string;
  category: BillingChargeCategory;
  description: string;
  quantity: number;
  unitAmountInr: number;
  totalInr: number;
  nonPayableFlag?: boolean;
  invoiceNumber?: string;
}

export interface ClaimBillingLedger {
  claimId: string;
  lineItems: BillingLineItem[];
  discountsInr: number;
  depositsInr: number;
  estimatedDeductionsInr: number;
  estimatedCopayInr: number;
  confirmedInsurerApprovedInr: number | null;
  settlementUtr?: string;
  settlementDate?: string;
  reconciled: boolean;
  lastUpdated: string;
}

export type QueryDeficiencyCategory =
  | 'Missing Discharge Summary'
  | 'Missing Diagnostic / Lab Report'
  | 'Missing Implant Invoice / Sticker'
  | 'Room Rent Cap Clarification'
  | 'Pre-Existing / Waiting Period Clarification'
  | 'ABDM Consent / KYC Missing'
  | 'Itemised Bill Discrepancy'
  | 'Clinical Necessity Clarification';

export interface InsurerQueryRecord {
  queryId: string;
  claimId: string;
  raisedAt: string;
  raisedByRole: UserRole;
  category: QueryDeficiencyCategory;
  explanation: string;
  requestedDocument: string;
  responseDeadline: string;
  status: 'Open' | 'Hospital Responded' | 'Resolved' | 'Escalated';
  hospitalResponseNote?: string;
  supportingEvidenceFile?: string;
  respondedAt?: string;
  resolvedAt?: string;
}

export interface PreAuthEvent {
  id: string;
  timestamp: string;
  referenceNo: string;
  requestedAmountInr: number;
  approvedAmountInr: number;
  status: 'Not Initiated' | 'Requested' | 'Approved' | 'Query Raised' | 'Rejected';
  note: string;
}

export interface Journey16Stage {
  stageNumber: number;
  stageName: string;
  status: 'Completed' | 'In Progress' | 'Pending' | 'Blocked';
  responsibleDept: string;
  assignedUser: string;
  requiredDocuments: string[];
  pendingTasks: string[];
  dueDate: string;
  completionDate: string;
  nextAction: string;
  conditionMet: boolean;
  blockerReason?: string;
}

export type TaskCategory =
  | 'Missing documents'
  | 'Pending consent'
  | 'Pre-authorisation'
  | 'Clinical verification'
  | 'Billing completion'
  | 'Insurer queries'
  | 'Claim review'
  | 'Settlement'
  | 'Overdue tasks';

export interface WorkflowTaskItem {
  id: string;
  claimId: string;
  patientId: string;
  category: TaskCategory;
  title: string;
  description: string;
  assignedRole: UserRole;
  assignedUser: string;
  priority: 'High' | 'Medium' | 'Low';
  status: 'Open' | 'In Progress' | 'Completed';
  dueDate: string;
  overdue: boolean;
  targetModule: NavModuleId;
  comments: { id: string; timestamp: string; authorRole: UserRole; text: string }[];
}

export interface MasterPatientProfile {
  patientId: string; // Unique internal patient ID e.g. PT-2026-1001
  patientDemoId: string; // DEMO-PT-XXXX
  patientName: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  contactPhone: string;
  contactEmail: string;
  cityState: string;
  abhaId: string;
  abhaLinked: boolean;
  clinicalVerified: boolean;
  clinicalVerifiedBy?: string;
  clinicalVerifiedAt?: string;
  policy: MasterPolicyProfile;
  linkedClaimIds: string[];
  linkedAdmissionIds: string[];
  preAuthHistory: PreAuthEvent[];
  updatedAt: string;
}

export type PaymentMethodType =
  | 'Health Insurance'
  | 'UPI'
  | 'Debit Card'
  | 'Credit Card'
  | 'Net Banking'
  | 'Cash'
  | 'Bank Transfer'
  | 'Split Payment';

export type InsurancePaymentSubMode =
  | 'Cashless'
  | 'Reimbursement'
  | 'Insurance + Patient Contribution';

export type PaymentStatus =
  | 'Not initiated'
  | 'Initiated'
  | 'Pending'
  | 'Successful'
  | 'Failed'
  | 'Cancelled'
  | 'Partially paid'
  | 'Refunded'
  | 'Partially refunded';

export type RefundStatus =
  | 'Refund requested'
  | 'Under review'
  | 'Approved'
  | 'Processing'
  | 'Completed'
  | 'Rejected';

export type GatewayProviderName = 'sandbox' | 'razorpay' | 'cashfree' | 'payu';

export interface GatewayConfigState {
  activeProvider: GatewayProviderName;
  sandboxMode: boolean;
  enabledMethods: PaymentMethodType[];
  hospitalCounterEnabled: boolean;
  splitPaymentEnabled: boolean;
  lastConfiguredAt: string;
}

export interface PaymentTransactionRecord {
  transactionId: string;
  orderId: string;
  idempotencyKey: string;
  claimId: string;
  patientId: string;
  admissionId?: string;
  timestamp: string;
  method: PaymentMethodType;
  subDetail?: string; // e.g. 'UPI QR', 'HDFC Net Banking', 'Card •••• 4242', 'Cash Counter #2'
  payerKind: 'Patient' | 'Insurer';
  amountInr: number;
  status: PaymentStatus;
  gatewayProvider: GatewayProviderName;
  gatewayPaymentId?: string;
  signatureVerified: boolean;
  receiptNumber?: string;
  recordedByRole: UserRole;
  splitGroupId?: string;
  failureReason?: string;
  isSandbox: boolean;
}

export interface RefundRecord {
  refundId: string;
  transactionId: string;
  claimId: string;
  patientId: string;
  requestedAt: string;
  requestedByRole: UserRole;
  reason: string;
  amountInr: number;
  status: RefundStatus;
  gatewayRefundRef?: string;
  reviewedByRole?: UserRole;
  completedAt?: string;
  receiptNumber?: string;
}

export interface PatientPaymentSummary {
  patientName: string;
  patientId: string;
  admissionId: string;
  claimId: string;
  hospitalName: string;
  roomNumber: string;
  roomCategory: string;
  totalEstimatedBillInr: number;
  finalHospitalBillInr: number;
  insuranceRequestedInr: number;
  insuranceApprovedInr: number;
  insuranceReceivedInr: number;
  pendingInsurerReceivableInr: number;
  nonPayableChargesInr: number;
  patientPayableInr: number;
  patientPaidAmountInr: number;
  refundedAmountInr: number;
  outstandingBalanceInr: number;
  overallPaymentStatus: PaymentStatus;
}



