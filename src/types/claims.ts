export type NavModuleId =
  | 'overview'
  | 'new-claim'
  | 'readiness'
  | 'journey'
  | 'consent'
  | 'assistant'
  | 'documents'
  | 'anomalies'
  | 'analytics'
  | 'reports'
  | 'help';

export type UserRole =
  | 'Patient'
  | 'Hospital Billing Team'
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
