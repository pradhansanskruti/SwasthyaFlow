import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BedDouble,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Database,
  FilePlus2,
  FileSearch,
  FileSpreadsheet,
  GitBranch,
  HelpCircle,
  LayoutDashboard,
  Lock,
  Menu,
  MessageSquareText,
  Receipt,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserSquare2,
  X,
} from 'lucide-react';
import { AbdmConsentSimulator } from './components/AbdmConsentSimulator';
import { AnomalyDetection } from './components/AnomalyDetection';
import { BackgroundGraphics } from './components/BackgroundGraphics';
import { BillingAndQueriesModule } from './components/BillingAndQueriesModule';
import { ClaimsAnalyticsDashboard } from './components/ClaimsAnalyticsDashboard';
import { DatasetManagement } from './components/DatasetManagement';
import { DocumentIntelligence, type ExtractedFields } from './components/DocumentIntelligence';
import { HelpAndSettings } from './components/HelpAndSettings';
import { JourneyTracker } from './components/JourneyTracker';
import { MasterPatientProfileView } from './components/MasterPatientProfileView';
import { NewClaimForm } from './components/NewClaimForm';
import { OverviewDashboard } from './components/OverviewDashboard';
import { PaymentsAndBillingModule } from './components/PaymentsAndBillingModule';
import { PolicyEligibilityChecker } from './components/PolicyEligibilityChecker';
import { ReadinessChecker } from './components/ReadinessChecker';
import { ReportsAndAudit } from './components/ReportsAndAudit';
import { RoomSelectionModule } from './components/RoomSelectionModule';
import { SmartClaimsAssistant } from './components/SmartClaimsAssistant';
import { TaskNotificationCentre } from './components/TaskNotificationCentre';
import type { ClinicalCasePreset } from './data/claimsData';
import { buildInitialSyntheticRoomAdmissions } from './data/roomSelectionData';
import {
  buildJourneyStages,
  detectClaimAnomalies,
  generateFull500ClaimsDataset,
  type ClaimDatasetRecord,
  type ClaimOutcome,
} from './data/claimsDataset';
import type {
  ActiveDatasetMeta,
  AuditLogEntry,
  BillingChargeCategory,
  ClaimBillingLedger,
  ClaimRecord,
  ClaimStatus,
  ConsentStatus,
  GatewayConfigState,
  HumanReviewDecision,
  ImportHistoryEntry,
  InsurerQueryRecord,
  MasterPatientProfile,
  MasterPolicyProfile,
  NavModuleId,
  PaymentTransactionRecord,
  PublishedBenchmarkItem,
  ReadinessWeights,
  RefundRecord,
  RoomDocumentItem,
  SavedRoomAdmissionRecord,
  UserRole,
  WorkflowTaskItem,
} from './types/claims';
import {
  clearImportedDatasetFromBrowser,
  DEFAULT_DATASET_META,
  getActiveBenchmarks,
  loadPersistedDatasetState,
  saveImportedBenchmarksToBrowser,
  saveImportedClaimsToBrowser,
} from './utils/datasetRepository';
import {
  buildDefaultBillingLedger,
  buildDefaultMasterPolicy,
  buildInitialInsurerQueries,
  buildInitialMasterPatients,
  findDuplicatePatient,
  syncWorkflowTasks,
} from './utils/masterStore';
import {
  buildInitialPaymentTransactions,
  buildInitialRefunds,
  DEFAULT_GATEWAY_CONFIG,
} from './utils/paymentEngine';
import { ROLE_PERMISSIONS } from './utils/rbac';

const DEFAULT_WEIGHTS: ReadinessWeights = {
  patientPolicy: 10,
  hospitalDetails: 10,
  admissionDischarge: 10,
  diagnosisProcedure: 15,
  dischargeSummary: 15,
  itemisedBill: 15,
  investigationReports: 10,
  preAuthReference: 8,
  supportingDocs: 7,
};

type NavGroupName =
  | 'Patient & Admission'
  | 'Claims & Revenue Cycle'
  | 'ABDM & AI Studio'
  | 'Insights & Governance';

const NAV_ITEMS: {
  id: NavModuleId;
  group: NavGroupName;
  label: string;
  subtitle: string;
  icon: typeof LayoutDashboard;
}[] = [
  {
    id: 'overview',
    group: 'Patient & Admission',
    label: 'Overview Dashboard',
    subtitle: 'Unified 15-KPI command centre, role workspace & live ecosystem filters',
    icon: LayoutDashboard,
  },
  {
    id: 'patient-profile',
    group: 'Patient & Admission',
    label: 'Master Patient Profile',
    subtitle: 'Single-source-of-truth Patient 360°, duplicate protection & audit trail',
    icon: UserSquare2,
  },
  {
    id: 'policy-checker',
    group: 'Patient & Admission',
    label: 'Policy Eligibility Checker',
    subtitle: 'Verify policy wording, sum insured, sub-limits & supporting clauses',
    icon: ShieldCheck,
  },
  {
    id: 'room-selection',
    group: 'Patient & Admission',
    label: 'Hospital Room & Coverage',
    subtitle: '18 room categories, insurance rent cap check, impact calculator & admission',
    icon: BedDouble,
  },
  {
    id: 'new-claim',
    group: 'Claims & Revenue Cycle',
    label: 'New Claim',
    subtitle: 'Submit a structured cashless or reimbursement demo claim',
    icon: FilePlus2,
  },
  {
    id: 'billing',
    group: 'Claims & Revenue Cycle',
    label: 'Billing & Insurer Queries',
    subtitle: '13-category itemised billing ledger, settlement UTR & TPA query resolution',
    icon: Receipt,
  },
  {
    id: 'payments',
    group: 'Claims & Revenue Cycle',
    label: 'Payments & Billing',
    subtitle: 'UPI, Card, Net Banking, Cash, Split Payment, gateway verification, receipts & refunds',
    icon: CheckCircle2,
  },
  {
    id: 'readiness',
    group: 'Claims & Revenue Cycle',
    label: 'Claim Readiness Checker',
    subtitle: '0–100 documentation completeness score & gap check',
    icon: ClipboardCheck,
  },
  {
    id: 'journey',
    group: 'Claims & Revenue Cycle',
    label: '16-Stage Claim Journey',
    subtitle: 'Condition-gated lifecycle tracking across registration, clinical review & payout',
    icon: GitBranch,
  },
  {
    id: 'consent',
    group: 'ABDM & AI Studio',
    label: 'ABDM / ABHA Consent Simulator',
    subtitle: 'Simulated 7-step DEPA opt-in consent, NHCX flow & FHIR viewer',
    icon: ShieldCheck,
  },
  {
    id: 'assistant',
    group: 'ABDM & AI Studio',
    label: 'AI Assistant & Investigation',
    subtitle: 'Plain-language guidance plus evidence-backed dossier investigation report',
    icon: MessageSquareText,
  },
  {
    id: 'documents',
    group: 'ABDM & AI Studio',
    label: 'Document Intelligence',
    subtitle: 'Upload bills, discharge summaries & lab reports with human verification',
    icon: FileSearch,
  },
  {
    id: 'anomalies',
    group: 'ABDM & AI Studio',
    label: 'AI Anomaly Detection',
    subtitle: 'Human-reviewed risk flags for duplicate, outlier & coding checks',
    icon: ShieldAlert,
  },
  {
    id: 'tasks',
    group: 'Insights & Governance',
    label: 'Task & Notification Centre',
    subtitle: 'Cross-team action inbox across 9 categories with overdue tracking',
    icon: Bell,
  },
  {
    id: 'analytics',
    group: 'Insights & Governance',
    label: 'Claims Analytics',
    subtitle: 'Synthetic claims portfolio · 8 filters · operational KPIs & charts',
    icon: BarChart3,
  },
  {
    id: 'dataset',
    group: 'Insights & Governance',
    label: 'Dataset Management',
    subtitle: 'Upload .xlsx / .csv workbooks, validate columns & manage imports',
    icon: Database,
  },
  {
    id: 'reports',
    group: 'Insights & Governance',
    label: 'Reports and Audit Logs',
    subtitle: 'Download .txt / .xlsx / PDF reports & review compliance audit trail',
    icon: FileSpreadsheet,
  },
  {
    id: 'help',
    group: 'Insights & Governance',
    label: 'Help and Settings',
    subtitle: 'Quick guide, 8 role permissions, readiness weights & preserved labs',
    icon: HelpCircle,
  },
];

const NAV_GROUPS: NavGroupName[] = [
  'Patient & Admission',
  'Claims & Revenue Cycle',
  'ABDM & AI Studio',
  'Insights & Governance',
];

const ROLES: UserRole[] = [
  'Patient',
  'Reception',
  'Admission Desk',
  'Doctor / Clinical Team',
  'Hospital Billing Team',
  'Insurance Desk',
  'Insurance Reviewer',
  'Hospital Administrator',
];

function toLegacyClaim(c: ClaimRecord): ClaimDatasetRecord {
  const outcomeMap: Record<ClaimStatus, ClaimOutcome> = {
    Settled: 'Settled',
    Approved: 'Settled',
    'Partially approved': 'Partial',
    'Query raised': 'Query Raised',
    'Additional documents required': 'Query Raised',
    Rejected: 'Query Raised',
    Submitted: 'In Review',
    'Under review': 'In Review',
  };

  return {
    claimId: c.claimId,
    patientName: c.patientName,
    abhaId: c.abhaId,
    cityState: c.cityState,
    hospitalName: c.hospitalName,
    hospitalTier: c.hospitalTier,
    insurerName: c.insurerName,
    submissionChannel: c.submissionChannel,
    diagnosisGroup: c.diagnosisGroup,
    icd10Code: c.icd10Code,
    procedureSummary: c.procedureSummary,
    clinicalNote: c.clinicalNote,
    adjudicationMode: c.adjudicationMode,
    claimedInr: c.claimedInr,
    approvedInr: c.approvedInr,
    deductionReason: c.deductionReason,
    turnaroundHours: c.turnaroundHours,
    fwaFlag: c.fwaFlag,
    abhaVerified: c.abhaLinked,
    consentGranted: c.consentGranted,
    fhirValidated: c.fhirValidated,
    outcome: outcomeMap[c.outcome],
  };
}

function loadJsonStorage<T>(key: string, fallback: () => T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      return JSON.parse(raw) as T;
    }
  } catch {
    // Ignore storage read error
  }
  return fallback();
}

function saveJsonStorage(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors in browser demo storage
  }
}

export default function App() {
  const [initialPersisted] = useState(() => loadPersistedDatasetState());
  const [claims, setClaims] = useState<ClaimRecord[]>(
    () => initialPersisted.importedClaims ?? generateFull500ClaimsDataset()
  );
  const [importedBenchmarks, setImportedBenchmarks] = useState<PublishedBenchmarkItem[] | null>(
    () => initialPersisted.importedBenchmarks
  );
  const [datasetMeta, setDatasetMeta] = useState<ActiveDatasetMeta>(
    () => initialPersisted.meta
  );
  const [importHistory, setImportHistory] = useState<ImportHistoryEntry[]>(
    () => initialPersisted.history
  );

  const [roomAdmissions, setRoomAdmissions] = useState<SavedRoomAdmissionRecord[]>(() =>
    loadJsonStorage('swasthyaflow_room_admissions_v1', () => {
      const init = buildInitialSyntheticRoomAdmissions();
      return init;
    })
  );

  const [patients, setPatients] = useState<MasterPatientProfile[]>(() =>
    loadJsonStorage('swasthyaflow_master_patients_v1', () =>
      buildInitialMasterPatients(
        initialPersisted.importedClaims ?? generateFull500ClaimsDataset(),
        loadJsonStorage('swasthyaflow_room_admissions_v1', buildInitialSyntheticRoomAdmissions)
      )
    )
  );

  const [customLedgers, setCustomLedgers] = useState<Record<string, ClaimBillingLedger>>(() =>
    loadJsonStorage('swasthyaflow_billing_ledgers_v1', () => ({}))
  );

  const [insurerQueries, setInsurerQueries] = useState<InsurerQueryRecord[]>(() =>
    loadJsonStorage('swasthyaflow_insurer_queries_v1', () =>
      buildInitialInsurerQueries(
        initialPersisted.importedClaims ?? generateFull500ClaimsDataset()
      )
    )
  );

  const [workflowTasks, setWorkflowTasks] = useState<WorkflowTaskItem[]>(() =>
    loadJsonStorage('swasthyaflow_workflow_tasks_v1', () => [])
  );

  const [paymentTransactions, setPaymentTransactions] = useState<PaymentTransactionRecord[]>(() =>
    loadJsonStorage('swasthyaflow_payment_transactions_v2', () => {
      const initClaims = initialPersisted.importedClaims ?? generateFull500ClaimsDataset();
      const initAdmissions = loadJsonStorage(
        'swasthyaflow_room_admissions_v1',
        buildInitialSyntheticRoomAdmissions
      );
      const initPatients = loadJsonStorage('swasthyaflow_master_patients_v1', () =>
        buildInitialMasterPatients(initClaims, initAdmissions)
      );
      const initLedgers: Record<string, ClaimBillingLedger> = {};
      initClaims.slice(0, 40).forEach((c) => {
        const adm = initAdmissions.find(
          (a) => a.linkedClaimId === c.claimId || a.patientDemoId === c.patientDemoId
        );
        initLedgers[c.claimId] = buildDefaultBillingLedger(c, adm);
      });
      const seeded = buildInitialPaymentTransactions(
        initClaims,
        initPatients,
        initAdmissions,
        initLedgers
      );
      const priorV1 = loadJsonStorage<PaymentTransactionRecord[]>(
        'swasthyaflow_payment_transactions_v1',
        () => []
      ).filter((t) => t.transactionId.startsWith('TXN-GW-') || t.transactionId.startsWith('TXN-CTR-'));
      return [...priorV1, ...seeded];
    })
  );

  const [refunds, setRefunds] = useState<RefundRecord[]>(() =>
    loadJsonStorage('swasthyaflow_payment_refunds_v2', () =>
      buildInitialRefunds(
        initialPersisted.importedClaims ?? generateFull500ClaimsDataset(),
        paymentTransactions
      )
    )
  );

  const [gatewayConfig, setGatewayConfig] = useState<GatewayConfigState>(() =>
    loadJsonStorage('swasthyaflow_payment_gateway_config_v1', () => DEFAULT_GATEWAY_CONFIG)
  );

  const [selectedClaimId, setSelectedClaimId] = useState<string>(
    () => initialPersisted.importedClaims?.[0]?.claimId ?? 'CLM-IN-2026-0103'
  );
  const [selectedPatientId, setSelectedPatientId] = useState<string>(
    () => patients[0]?.patientId ?? 'PT-2026-1001'
  );

  const [activeModule, setActiveModule] = useState<NavModuleId>('overview');
  const [role, setRole] = useState<UserRole>('Hospital Administrator');
  const [weights, setWeights] = useState<ReadinessWeights>(DEFAULT_WEIGHTS);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedAdjudicatorPreset, setSelectedAdjudicatorPreset] =
    useState<ClinicalCasePreset | null>(null);
  const [docSampleId, setDocSampleId] = useState<string>('abdm-consent');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);

  const [reviewOverrides, setReviewOverrides] = useState<
    Record<string, { decision: HumanReviewDecision; note?: string }>
  >({});

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() =>
    loadJsonStorage('swasthyaflow_audit_logs_v1', () => [
      {
        id: 'AUD-INIT-01',
        timestamp: '2026-12-11 09:10:00',
        actorRole: 'Hospital Billing Team',
        module: 'Overview Dashboard',
        action: 'Initialized Synthetic Demo Dataset',
        targetId: 'PORTFOLIO-500',
        details: 'Loaded 500 synthetic Indian health insurance claim records for demonstration.',
      },
      {
        id: 'AUD-INIT-02',
        timestamp: '2026-12-11 09:14:22',
        actorRole: 'Insurance Reviewer',
        module: 'AI Anomaly Detection',
        action: 'Queued Anomaly Flags for Human Review',
        targetId: 'CLM-IN-2026-0103',
        details: 'NPPA cardiac stent ceiling and ABDM consent check marked pending human review.',
      },
    ])
  );

  // Sync live workflow tasks whenever claims, patients, or queries update
  useEffect(() => {
    setWorkflowTasks((prev) => {
      const next = syncWorkflowTasks({
        claims,
        patients,
        queries: insurerQueries,
        existingTasks: prev,
      });
      saveJsonStorage('swasthyaflow_workflow_tasks_v1', next);
      return next;
    });
  }, [claims, patients, insurerQueries]);

  // Persist operational stores cleanly
  useEffect(() => saveJsonStorage('swasthyaflow_master_patients_v1', patients), [patients]);
  useEffect(() => saveJsonStorage('swasthyaflow_billing_ledgers_v1', customLedgers), [customLedgers]);
  useEffect(() => saveJsonStorage('swasthyaflow_insurer_queries_v1', insurerQueries), [insurerQueries]);
  useEffect(() => saveJsonStorage('swasthyaflow_audit_logs_v1', auditLogs), [auditLogs]);
  useEffect(
    () => saveJsonStorage('swasthyaflow_payment_transactions_v2', paymentTransactions),
    [paymentTransactions]
  );
  useEffect(() => saveJsonStorage('swasthyaflow_payment_refunds_v2', refunds), [refunds]);
  useEffect(
    () => saveJsonStorage('swasthyaflow_payment_gateway_config_v1', gatewayConfig),
    [gatewayConfig]
  );

  const rolePerms = ROLE_PERMISSIONS[role];
  const isModuleAllowed = rolePerms.allowedModules.includes(activeModule);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const recordAudit = (
    action: string,
    targetId: string,
    details: string,
    moduleLabel?: string
  ) => {
    const modName =
      moduleLabel ??
      NAV_ITEMS.find((item) => item.id === activeModule)?.label ??
      'Platform';
    const now = new Date();
    const ts = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 8)}`;
    setAuditLogs((prev) => [
      {
        id: `AUD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: ts,
        actorRole: role,
        module: modName,
        action,
        targetId,
        details,
      },
      ...prev.slice(0, 299),
    ]);
  };

  const anomalies = useMemo(() => {
    const detected = detectClaimAnomalies(claims);
    return detected.map((flag) => {
      const override = reviewOverrides[flag.flagId];
      if (!override) return flag;
      return {
        ...flag,
        humanDecision: override.decision,
        reviewerNote: override.note,
      };
    });
  }, [claims, reviewOverrides]);

  const legacyClaims = useMemo(() => claims.map(toLegacyClaim), [claims]);

  const selectedClaim = useMemo(
    () => claims.find((c) => c.claimId === selectedClaimId) ?? claims[0],
    [claims, selectedClaimId]
  );

  const activePatient = useMemo(() => {
    return (
      patients.find((p) => p.patientId === selectedPatientId) ??
      patients.find(
        (p) =>
          p.linkedClaimIds.includes(selectedClaim.claimId) ||
          p.patientDemoId === selectedClaim.patientDemoId
      ) ??
      patients[0]
    );
  }, [patients, selectedPatientId, selectedClaim]);

  // Complete ledger map merging persisted edits with derived defaults
  const ledgersByClaim = useMemo(() => {
    const map: Record<string, ClaimBillingLedger> = { ...customLedgers };
    claims.slice(0, 60).forEach((c) => {
      if (!map[c.claimId]) {
        const adm = roomAdmissions.find(
          (a) => a.linkedClaimId === c.claimId || a.patientDemoId === c.patientDemoId
        );
        map[c.claimId] = buildDefaultBillingLedger(c, adm);
      }
    });
    if (!map[selectedClaim.claimId]) {
      const adm = roomAdmissions.find(
        (a) =>
          a.linkedClaimId === selectedClaim.claimId ||
          a.patientDemoId === selectedClaim.patientDemoId
      );
      map[selectedClaim.claimId] = buildDefaultBillingLedger(selectedClaim, adm);
    }
    return map;
  }, [claims, roomAdmissions, customLedgers, selectedClaim]);

  // Global search across Patient ID, Claim ID, ABHA (where permitted), Hospital, Insurer & Admission ID
  const globalSearchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return { patients: [], claims: [], admissions: [] };

    const ptHits = patients
      .filter(
        (p) =>
          p.patientId.toLowerCase().includes(q) ||
          p.patientDemoId.toLowerCase().includes(q) ||
          p.patientName.toLowerCase().includes(q) ||
          (rolePerms.canViewFullContactPii && p.abhaId.toLowerCase().includes(q)) ||
          p.policy.insurerName.toLowerCase().includes(q)
      )
      .slice(0, 4);

    const clmHits = claims
      .filter(
        (c) =>
          c.claimId.toLowerCase().includes(q) ||
          c.patientName.toLowerCase().includes(q) ||
          c.hospitalName.toLowerCase().includes(q) ||
          c.insurerName.toLowerCase().includes(q) ||
          (rolePerms.canViewFullContactPii && c.abhaId.toLowerCase().includes(q))
      )
      .slice(0, 5);

    const admHits = roomAdmissions
      .filter(
        (a) =>
          a.id.toLowerCase().includes(q) ||
          a.patientName.toLowerCase().includes(q) ||
          a.hospitalName.toLowerCase().includes(q)
      )
      .slice(0, 3);

    return { patients: ptHits, claims: clmHits, admissions: admHits };
  }, [globalSearch, patients, claims, roomAdmissions, rolePerms.canViewFullContactPii]);

  const handleNavigate = (module: NavModuleId) => {
    if (!rolePerms.allowedModules.includes(module)) {
      recordAudit(
        'Blocked Restricted Module Navigation',
        module,
        `Role "${role}" attempted to open restricted module "${module}".`,
        'Access Control'
      );
      showToast(`Restricted for role "${role}". Redirecting or showing access notice.`);
    }
    setActiveModule(module);
    setMobileMenuOpen(false);
    setSearchOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectClaimAndSyncPatient = (claimId: string) => {
    setSelectedClaimId(claimId);
    const matchingClaim = claims.find((c) => c.claimId === claimId);
    const matchingPt = patients.find(
      (p) =>
        p.linkedClaimIds.includes(claimId) ||
        (matchingClaim && p.patientDemoId === matchingClaim.patientDemoId)
    );
    if (matchingPt) setSelectedPatientId(matchingPt.patientId);
  };

  const handleImportClaims = (
    importedClaims: ClaimRecord[],
    meta: ActiveDatasetMeta,
    warningsCount: number,
    duplicateCount: number,
    actionMode: 'Imported' | 'Replaced' | 'Merged'
  ) => {
    const historyEntry: ImportHistoryEntry = {
      id: `IMP-${Date.now()}`,
      timestamp: meta.uploadedAt,
      fileName: meta.fileName,
      fileType: meta.fileName.toLowerCase().endsWith('.csv') ? 'csv' : 'xlsx',
      worksheetName: meta.worksheetName,
      recordCount: importedClaims.length,
      columnCount: meta.columnCount,
      warningsCount,
      duplicateCount,
      action: actionMode,
      notes:
        actionMode === 'Merged'
          ? 'Merged newly uploaded file(s) with existing active claims in browser storage.'
          : actionMode === 'Replaced'
          ? 'Replaced previous imported dataset in browser storage.'
          : 'Connected imported Claims_Synthetic dataset to Analytics Dashboard.',
    };
    const nextHistory = [historyEntry, ...importHistory];
    const saveRes = saveImportedClaimsToBrowser(importedClaims, meta, nextHistory);
    setClaims(importedClaims);
    setDatasetMeta(meta);
    setImportHistory(nextHistory);
    setPatients(buildInitialMasterPatients(importedClaims, roomAdmissions));
    setInsurerQueries(buildInitialInsurerQueries(importedClaims));
    if (importedClaims[0]) {
      setSelectedClaimId(importedClaims[0].claimId);
    }
    recordAudit(
      `${actionMode} Claims Dataset`,
      meta.worksheetName,
      `${actionMode} ${importedClaims.length} records from ${meta.fileName} (${meta.worksheetName}).`,
      'Dataset Management'
    );
    if (saveRes.ok) {
      showToast(
        `${actionMode} ${importedClaims.length} claims successfully and synced Claims Analytics.`
      );
    } else {
      showToast(saveRes.error);
    }
  };

  const handleImportBenchmarks = (
    benchmarksList: PublishedBenchmarkItem[],
    fileName: string,
    warningsCount: number
  ) => {
    const nowFormatted = new Date().toLocaleString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const historyEntry: ImportHistoryEntry = {
      id: `IMP-BM-${Date.now()}`,
      timestamp: nowFormatted,
      fileName,
      fileType: fileName.toLowerCase().endsWith('.csv') ? 'csv' : 'xlsx',
      worksheetName: 'Published_Benchmarks',
      recordCount: benchmarksList.length,
      columnCount: 3,
      warningsCount,
      duplicateCount: 0,
      action: 'Imported',
      notes: 'Updated Published Aggregate Benchmarks separately from claim-level records.',
    };
    const nextHistory = [historyEntry, ...importHistory];
    saveImportedBenchmarksToBrowser(benchmarksList, nextHistory);
    setImportedBenchmarks(benchmarksList);
    setImportHistory(nextHistory);
    recordAudit(
      'Imported Published Benchmarks',
      'Published_Benchmarks',
      `Updated ${benchmarksList.length} aggregate benchmark indicators from ${fileName}.`,
      'Dataset Management'
    );
    showToast(`Updated ${benchmarksList.length} published aggregate benchmarks.`);
  };

  const handleRemoveImportedDataset = () => {
    const nowFormatted = new Date().toLocaleString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const historyEntry: ImportHistoryEntry = {
      id: `IMP-REM-${Date.now()}`,
      timestamp: nowFormatted,
      fileName: datasetMeta.fileName,
      fileType: datasetMeta.fileName.toLowerCase().endsWith('.csv') ? 'csv' : 'xlsx',
      worksheetName: datasetMeta.worksheetName,
      recordCount: claims.length,
      columnCount: datasetMeta.columnCount,
      warningsCount: 0,
      duplicateCount: 0,
      action: 'Removed',
      notes: 'Removed imported dataset and restored built-in 500-record synthetic portfolio.',
    };
    const nextHistory = [historyEntry, ...importHistory];
    clearImportedDatasetFromBrowser(nextHistory);
    const defaultClaims = generateFull500ClaimsDataset();
    setClaims(defaultClaims);
    setPatients(buildInitialMasterPatients(defaultClaims, roomAdmissions));
    setInsurerQueries(buildInitialInsurerQueries(defaultClaims));
    setImportedBenchmarks(null);
    setDatasetMeta(DEFAULT_DATASET_META);
    setImportHistory(nextHistory);
    setSelectedClaimId('CLM-IN-2026-0103');
    recordAudit(
      'Removed Imported Dataset',
      'PORTFOLIO-500',
      'Cleared imported browser dataset and restored default 500 synthetic claims.',
      'Dataset Management'
    );
    showToast('Imported dataset removed. Restored built-in 500-record synthetic dataset.');
  };

  const handleChangeRole = (nextRole: UserRole) => {
    setRole(nextRole);
    recordAudit(
      'Switched Demo Role',
      nextRole,
      `Workspace switched to ${ROLE_PERMISSIONS[nextRole].label} (${ROLE_PERMISSIONS[nextRole].department}).`,
      'Role Switcher'
    );
    showToast(`Switched active role to ${ROLE_PERMISSIONS[nextRole].label}`);
  };

  const handleRegisterPatient = (profile: MasterPatientProfile) => {
    setPatients((prev) => [profile, ...prev]);
    setSelectedPatientId(profile.patientId);
    recordAudit(
      'Registered Master Patient Profile',
      profile.patientId,
      `Created single-source-of-truth patient profile for ${profile.patientName} (${profile.policy.insurerName}).`,
      'Master Patient Profile'
    );
    showToast(`Registered Master Profile ${profile.patientId}.`);
  };

  const handleUpdatePatient = (
    patientId: string,
    updater: (prev: MasterPatientProfile) => MasterPatientProfile,
    auditDetails: string
  ) => {
    setPatients((prev) => prev.map((p) => (p.patientId === patientId ? updater(p) : p)));
    recordAudit('Updated Master Patient Profile', patientId, auditDetails, 'Master Patient Profile');
    showToast(`Saved updates for ${patientId}.`);
  };

  const handleUpdatePolicy = (
    patientId: string,
    nextPolicy: MasterPolicyProfile,
    auditDetails: string
  ) => {
    setPatients((prev) =>
      prev.map((p) =>
        p.patientId === patientId
          ? {
              ...p,
              policy: nextPolicy,
              updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
            }
          : p
      )
    );
    recordAudit('Updated Policy Terms', patientId, auditDetails, 'Policy Eligibility Checker');
    showToast(`Synced verified policy terms to ${patientId}.`);
  };

  const handleCreateClaim = (newClaim: ClaimRecord) => {
    // Prevent accidental duplicate Claim ID
    if (claims.some((c) => c.claimId.toLowerCase() === newClaim.claimId.toLowerCase())) {
      showToast(`Duplicate Claim ID ${newClaim.claimId} prevented.`);
      return;
    }

    setClaims((prev) => [newClaim, ...prev]);
    setSelectedClaimId(newClaim.claimId);

    // Link claim to matching or new Master Patient Profile automatically
    const existingPt = findDuplicatePatient(patients, {
      abhaId: newClaim.abhaId,
      patientName: newClaim.patientName,
    });
    if (existingPt) {
      setPatients((prev) =>
        prev.map((p) =>
          p.patientId === existingPt.patientId
            ? {
                ...p,
                linkedClaimIds: p.linkedClaimIds.includes(newClaim.claimId)
                  ? p.linkedClaimIds
                  : [newClaim.claimId, ...p.linkedClaimIds],
              }
            : p
        )
      );
      setSelectedPatientId(existingPt.patientId);
    } else {
      const nextSeq = 1001 + patients.length;
      const newPt: MasterPatientProfile = {
        patientId: `PT-2026-${nextSeq}`,
        patientDemoId: newClaim.patientDemoId,
        patientName: newClaim.patientName,
        age: 42,
        gender: 'Female',
        contactPhone: '+91-98XXX-72010',
        contactEmail: `${newClaim.patientDemoId.toLowerCase()}@demo-patient.in`,
        cityState: newClaim.cityState,
        abhaId: newClaim.abhaId,
        abhaLinked: newClaim.abhaLinked,
        clinicalVerified: newClaim.missingDocuments.length === 0,
        policy: buildDefaultMasterPolicy(newClaim.insurerName),
        linkedClaimIds: [newClaim.claimId],
        linkedAdmissionIds: [],
        preAuthHistory: [
          {
            id: `PA-${Date.now()}`,
            timestamp: `${newClaim.submissionDate} 10:00`,
            referenceNo: newClaim.preAuthReference,
            requestedAmountInr: newClaim.claimedInr,
            approvedAmountInr: 0,
            status: newClaim.preAuthReference === 'Pending' ? 'Not Initiated' : 'Requested',
            note: newClaim.procedureSummary,
          },
        ],
        updatedAt: newClaim.submissionDate,
      };
      setPatients((prev) => [newPt, ...prev]);
      setSelectedPatientId(newPt.patientId);
    }

    recordAudit(
      'Submitted New Claim',
      newClaim.claimId,
      `Created claim for ₹${newClaim.claimedInr.toLocaleString('en-IN')} via ${newClaim.submissionChannel}.`,
      'New Claim'
    );
    showToast(`Claim ${newClaim.claimId} added and linked to Master Patient Profile.`);
  };

  const handleSaveRoomAdmission = (
    record: SavedRoomAdmissionRecord,
    options: { createLinkedClaim: boolean }
  ) => {
    setRoomAdmissions((prev) => {
      const next = [record, ...prev];
      saveJsonStorage('swasthyaflow_room_admissions_v1', next);
      return next;
    });

    if (options.createLinkedClaim && record.linkedClaimId) {
      const missingDocs = record.documents.filter((d) => !d.attached).map((d) => d.label);
      const linkedClaim: ClaimRecord = {
        claimId: record.linkedClaimId,
        patientDemoId: record.patientDemoId,
        patientName: record.patientName,
        abhaId: activePatient?.abhaId || '91-4410-2093-8812',
        abhaLinked: activePatient?.abhaLinked ?? true,
        consentStatus: 'Granted',
        consentGranted: true,
        fhirValidated: true,
        submissionDate: record.admissionDate,
        state: record.hospitalLocation.split(',').pop()?.trim() || 'Karnataka',
        cityState: record.hospitalLocation,
        hospitalName: record.hospitalName,
        hospitalTier: 'Metro Tertiary',
        payerType: 'Private Insurer',
        insurerName: record.insuranceProvider,
        submissionChannel: 'NHCX FHIR R4',
        diagnosisGroup: record.department,
        icd10Code: 'K80.20',
        procedureSummary: `${record.procedure} (${record.roomCategory})`,
        clinicalNote: `Room Assignment: ${record.roomCategory} (${record.demoRoomNumber} / ${record.demoBedNumber}). Policy Verdict: ${record.eligibilityVerdict}.`,
        adjudicationMode: 'AI-Assisted TPA',
        aiAssisted: true,
        claimedInr: record.totalEstimatedAccommodationInr + 65000,
        approvedInr: 0,
        estimatedOopInr: record.estimatedPatientPayableInr,
        deductionReason:
          record.eligibilityVerdict === 'Above stated room rent limit'
            ? 'Room rent above policy limit (check policy wording)'
            : 'Pending Insurer Review',
        denialReason: 'None',
        preAuthHours: 1.2,
        turnaroundHours: 0.5,
        ehrCompletenessScore: Math.max(60, 100 - missingDocs.length * 8),
        fwaFlag:
          record.eligibilityVerdict === 'Above stated room rent limit'
            ? 'Room Rent Cap Review'
            : 'Clean',
        outcome: record.preAuthStatus === 'Query Raised' ? 'Query raised' : 'Submitted',
        preAuthReference: `PA-${record.id}`,
        admissionDate: record.admissionDate,
        dischargeDate: record.expectedDischargeDate,
        missingDocuments: missingDocs,
        journeyStages: buildJourneyStages(
          record.preAuthStatus === 'Query Raised' ? 'Query raised' : 'Submitted',
          record.admissionDate,
          true,
          'Granted',
          missingDocs
        ),
      };
      setClaims((prev) => [linkedClaim, ...prev]);
      setSelectedClaimId(linkedClaim.claimId);
    }

    // Sync admission to matching Master Patient Profile
    setPatients((prev) =>
      prev.map((p) => {
        if (p.patientDemoId !== record.patientDemoId && p.patientId !== activePatient?.patientId) {
          return p;
        }
        return {
          ...p,
          linkedAdmissionIds: [record.id, ...p.linkedAdmissionIds],
          linkedClaimIds:
            record.linkedClaimId && !p.linkedClaimIds.includes(record.linkedClaimId)
              ? [record.linkedClaimId, ...p.linkedClaimIds]
              : p.linkedClaimIds,
        };
      })
    );

    recordAudit(
      'Confirmed Room & Patient Admission',
      record.id,
      `Assigned ${record.roomCategory} (${record.demoRoomNumber}) for ${record.patientName}. Policy verdict: ${record.eligibilityVerdict}.`,
      'Hospital Room & Coverage'
    );
    showToast(`Admission ${record.id} saved (${record.roomCategory}).`);
  };

  const handleUpdateAdmissionDocuments = (admissionId: string, docs: RoomDocumentItem[]) => {
    setRoomAdmissions((prev) => {
      const next = prev.map((adm) => (adm.id === admissionId ? { ...adm, documents: docs } : adm));
      saveJsonStorage('swasthyaflow_room_admissions_v1', next);
      return next;
    });
    recordAudit(
      'Updated Admission Room Documentation',
      admissionId,
      'Attached or updated supporting room/billing document in admission checklist.',
      'Hospital Room & Coverage'
    );
    showToast(`Updated documentation for ${admissionId}.`);
  };

  const handleUpdateClaimStatus = (claimId: string, newStatus: ClaimStatus) => {
    setClaims((prev) =>
      prev.map((c) => {
        if (c.claimId !== claimId) return c;
        const approvedInr =
          newStatus === 'Settled' || newStatus === 'Approved'
            ? Math.max(c.approvedInr, Math.round(c.claimedInr * 0.94))
            : newStatus === 'Rejected'
            ? 0
            : c.approvedInr;
        return {
          ...c,
          outcome: newStatus,
          approvedInr,
          journeyStages: buildJourneyStages(
            newStatus,
            c.submissionDate,
            c.abhaLinked,
            c.consentStatus,
            c.missingDocuments
          ),
        };
      })
    );
    recordAudit(
      'Updated Claim Status',
      claimId,
      `Claim status updated to "${newStatus}" in 16-Stage Journey Tracker.`,
      '16-Stage Claim Journey'
    );
    showToast(`${claimId} status updated to ${newStatus}`);
  };

  const handleUpdateConsent = (
    claimId: string,
    newStatus: ConsentStatus,
    actionLabel: string
  ) => {
    setClaims((prev) =>
      prev.map((c) => {
        if (c.claimId !== claimId) return c;
        const consentGranted = newStatus === 'Granted';
        return {
          ...c,
          abhaLinked: true,
          consentStatus: newStatus,
          consentGranted,
          journeyStages: buildJourneyStages(
            c.outcome,
            c.submissionDate,
            true,
            newStatus,
            c.missingDocuments
          ),
        };
      })
    );
    recordAudit(
      `ABDM Consent: ${actionLabel}`,
      claimId,
      `Simulated ABHA consent status updated to ${newStatus}.`,
      'ABDM / ABHA Consent Simulator'
    );
    showToast(`ABDM consent simulation (${claimId}): ${actionLabel}`);
  };

  const handleRecordHumanDecision = (
    flagId: string,
    decision: HumanReviewDecision,
    note?: string
  ) => {
    setReviewOverrides((prev) => ({
      ...prev,
      [flagId]: { decision, note },
    }));
    const targetFlag = anomalies.find((a) => a.flagId === flagId);
    recordAudit(
      'Recorded Human Anomaly Review',
      targetFlag?.claimId ?? flagId,
      `Flag ${flagId} (${targetFlag?.riskCategory ?? 'Anomaly'}) marked "${decision}".`,
      'AI Anomaly Detection'
    );
    showToast(`Reviewer decision saved: ${decision}`);
  };

  const handleUpdateBillingLedger = (
    claimId: string,
    nextLedger: ClaimBillingLedger,
    auditDetails: string
  ) => {
    setCustomLedgers((prev) => ({ ...prev, [claimId]: nextLedger }));
    if (nextLedger.confirmedInsurerApprovedInr !== null || nextLedger.reconciled) {
      setClaims((prev) =>
        prev.map((c) => {
          if (c.claimId !== claimId) return c;
          return {
            ...c,
            approvedInr:
              nextLedger.confirmedInsurerApprovedInr !== null
                ? nextLedger.confirmedInsurerApprovedInr
                : c.approvedInr,
            outcome: nextLedger.reconciled ? 'Settled' : c.outcome,
          };
        })
      );
    }
    recordAudit('Updated Itemised Billing Ledger', claimId, auditDetails, 'Billing & Insurer Queries');
    showToast(auditDetails);
  };

  const handleRaiseQuery = (query: InsurerQueryRecord) => {
    setInsurerQueries((prev) => [query, ...prev]);
    setClaims((prev) =>
      prev.map((c) => (c.claimId === query.claimId ? { ...c, outcome: 'Query raised' } : c))
    );
    recordAudit(
      'Raised Insurer / TPA Query',
      query.claimId,
      `${query.queryId} (${query.category}): Requested "${query.requestedDocument}".`,
      'Billing & Insurer Queries'
    );
    showToast(`Raised query ${query.queryId} on ${query.claimId}.`);
  };

  const handleRespondQuery = (queryId: string, responseNote: string, evidenceFile: string) => {
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    let targetClaimId = selectedClaimId;
    setInsurerQueries((prev) =>
      prev.map((q) => {
        if (q.queryId !== queryId) return q;
        targetClaimId = q.claimId;
        return {
          ...q,
          status: 'Hospital Responded',
          hospitalResponseNote: responseNote,
          supportingEvidenceFile: evidenceFile,
          respondedAt: nowStr,
        };
      })
    );
    recordAudit(
      'Hospital Responded to Insurer Query',
      targetClaimId,
      `Submitted response and evidence (${evidenceFile}) for ${queryId}.`,
      'Billing & Insurer Queries'
    );
    showToast(`Response submitted for ${queryId}.`);
  };

  const handleDecideQuery = (queryId: string, nextStatus: 'Resolved' | 'Escalated') => {
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    let targetClaimId = selectedClaimId;
    const nextQueries = insurerQueries.map((q) => {
      if (q.queryId !== queryId) return q;
      targetClaimId = q.claimId;
      return {
        ...q,
        status: nextStatus,
        resolvedAt: nextStatus === 'Resolved' ? nowStr : undefined,
      };
    });
    setInsurerQueries(nextQueries);

    if (nextStatus === 'Resolved') {
      const stillOpen = nextQueries.some(
        (q) => q.claimId === targetClaimId && (q.status === 'Open' || q.status === 'Escalated')
      );
      if (!stillOpen) {
        setClaims((prev) =>
          prev.map((c) =>
            c.claimId === targetClaimId && c.outcome === 'Query raised'
              ? { ...c, outcome: 'Under review' }
              : c
          )
        );
      }
    }
    recordAudit(
      `Marked Query ${nextStatus}`,
      targetClaimId,
      `Query ${queryId} updated to ${nextStatus}.`,
      'Billing & Insurer Queries'
    );
    showToast(`Query ${queryId} marked ${nextStatus}.`);
  };

  const handleUpdateLegacyClaim = (
    claimId: string,
    updater: (prev: ClaimDatasetRecord) => ClaimDatasetRecord
  ) => {
    setClaims((prev) =>
      prev.map((c) => {
        if (c.claimId !== claimId) return c;
        const updatedLegacy = updater(toLegacyClaim(c));
        const mappedOutcome: ClaimStatus =
          updatedLegacy.outcome === 'Settled'
            ? 'Settled'
            : updatedLegacy.outcome === 'Partial'
            ? 'Partially approved'
            : updatedLegacy.outcome === 'Query Raised'
            ? 'Query raised'
            : 'Under review';
        const consentStatus: ConsentStatus = updatedLegacy.consentGranted
          ? 'Granted'
          : c.consentStatus === 'Granted'
          ? 'Revoked'
          : c.consentStatus;

        return {
          ...c,
          abhaLinked: updatedLegacy.abhaVerified,
          consentGranted: updatedLegacy.consentGranted,
          consentStatus,
          fhirValidated: updatedLegacy.fhirValidated,
          submissionChannel: updatedLegacy.submissionChannel,
          adjudicationMode: updatedLegacy.adjudicationMode,
          approvedInr: updatedLegacy.approvedInr,
          deductionReason: updatedLegacy.deductionReason,
          turnaroundHours: updatedLegacy.turnaroundHours,
          fwaFlag: updatedLegacy.fwaFlag,
          outcome: mappedOutcome,
          journeyStages: buildJourneyStages(
            mappedOutcome,
            c.submissionDate,
            updatedLegacy.abhaVerified,
            consentStatus,
            c.missingDocuments
          ),
        };
      })
    );
    recordAudit(
      'Updated Claim via 4-Stakeholder Hub',
      claimId,
      'Synchronized stakeholder hub action with live portfolio.',
      'Help and Settings'
    );
  };

  const handleAddLegacyClaim = (lc: ClaimDatasetRecord) => {
    const today = '2026-12-11';
    const consentStatus: ConsentStatus = lc.consentGranted ? 'Granted' : 'Pending';
    const status: ClaimStatus =
      lc.outcome === 'Settled'
        ? 'Settled'
        : lc.outcome === 'Partial'
        ? 'Partially approved'
        : lc.outcome === 'Query Raised'
        ? 'Query raised'
        : 'Submitted';

    const newRecord: ClaimRecord = {
      claimId: lc.claimId,
      patientDemoId: `DEMO-PT-${claims.length + 1001}`,
      patientName: lc.patientName,
      abhaId: lc.abhaId,
      abhaLinked: lc.abhaVerified,
      consentStatus,
      consentGranted: lc.consentGranted,
      fhirValidated: lc.fhirValidated,
      submissionDate: today,
      state: 'Karnataka',
      cityState: lc.cityState,
      hospitalName: lc.hospitalName,
      hospitalTier: lc.hospitalTier,
      payerType: 'Private Insurer',
      insurerName: lc.insurerName,
      submissionChannel: lc.submissionChannel,
      diagnosisGroup: lc.diagnosisGroup,
      icd10Code: lc.icd10Code,
      procedureSummary: lc.procedureSummary,
      clinicalNote: lc.clinicalNote,
      adjudicationMode: lc.adjudicationMode,
      aiAssisted: lc.adjudicationMode !== 'Manual TPA Review',
      claimedInr: lc.claimedInr,
      approvedInr: lc.approvedInr,
      estimatedOopInr: Math.max(0, lc.claimedInr - lc.approvedInr),
      deductionReason: lc.deductionReason,
      denialReason: 'None',
      preAuthHours: lc.fhirValidated ? 0.4 : 2.1,
      turnaroundHours: lc.turnaroundHours,
      ehrCompletenessScore: lc.fhirValidated ? 92 : 68,
      fwaFlag: lc.fwaFlag,
      outcome: status,
      preAuthReference: `PA-2026-${9300 + claims.length}`,
      admissionDate: today,
      dischargeDate: today,
      missingDocuments: [],
      journeyStages: buildJourneyStages(status, today, lc.abhaVerified, consentStatus, []),
    };
    handleCreateClaim(newRecord);
  };

  const handleSendCaseToAdjudicator = (preset: ClinicalCasePreset) => {
    setSelectedAdjudicatorPreset({ ...preset });
    setActiveModule('help');
    showToast('Loaded preset into AI Claim Adjudicator Lab under Help & Settings.');
  };

  const currentNavMeta = NAV_ITEMS.find((n) => n.id === activeModule) ?? NAV_ITEMS[0];
  const openTasksCount = workflowTasks.filter((t) => t.status !== 'Completed').length;

  return (
    <div className="min-h-screen flex app-canvas-bg text-slate-900 relative overflow-x-hidden">
      <BackgroundGraphics />

      {/* Desktop Left Sidebar (260px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white/82 backdrop-blur-md border-r border-slate-200/80 z-30">
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100">
          <button
            type="button"
            onClick={() => handleNavigate('overview')}
            className="flex items-center gap-3 text-left cursor-pointer group"
          >
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 via-teal-500 to-emerald-500 text-white flex items-center justify-center shadow-xs shrink-0">
              <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5" aria-hidden="true">
                <path
                  d="M12 20.5s-6.8-4.2-8.4-8.4C2.3 8.8 4.4 5.5 7.7 5.5c1.9 0 3.4 1 4.3 2.3.9-1.3 2.4-2.3 4.3-2.3 3.3 0 5.4 3.3 4.1 6.6-1.6 4.2-8.4 8.4-8.4 8.4Z"
                  fill="currentColor"
                  fillOpacity="0.22"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M6.5 12h2.4l1.5-2.6 2.2 5.2 1.6-2.6h3.3"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <div>
              <div className="text-base font-bold text-slate-900 leading-tight font-editorial tracking-tight">
                SwasthyaFlow
              </div>
              <div className="text-[11px] text-emerald-700 font-medium leading-tight">
                Unified Admissions & Claims
              </div>
            </div>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-4" aria-label="Main modules">
          {NAV_GROUPS.map((group) => {
            const items = NAV_ITEMS.filter(
              (n) => n.group === group && rolePerms.allowedModules.includes(n.id)
            );
            if (items.length === 0) return null;
            const pendingAnomaliesCount = anomalies.filter(
              (a) => a.humanDecision === 'Pending Human Review'
            ).length;
            return (
              <div key={group} className="space-y-1">
                <div className="px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">
                  {group}
                </div>
                {items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-all text-left cursor-pointer ${
                        isActive
                          ? 'bg-gradient-to-r from-sky-50 to-emerald-50/70 text-sky-900 font-semibold border border-sky-200/70 shadow-[0_1px_2px_rgba(14,165,233,0.06)]'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-sky-600' : 'text-slate-400'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.id === 'anomalies' && pendingAnomaliesCount > 0 && (
                        <span className="text-[10px] font-mono font-semibold text-amber-700 bg-amber-100/80 px-1.5 py-0.5 rounded-md shrink-0 tabular-nums">
                          {pendingAnomaliesCount}
                        </span>
                      )}
                      {item.id === 'tasks' && openTasksCount > 0 && (
                        <span className="text-[10px] font-mono font-semibold text-sky-800 bg-sky-100 px-1.5 py-0.5 rounded-md shrink-0 tabular-nums">
                          {openTasksCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-slate-100 bg-gradient-to-br from-sky-50/50 to-emerald-50/40 space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Active Master Context
          </div>
          <div className="font-mono text-xs font-semibold text-sky-700 truncate">
            {activePatient?.patientId || selectedClaim.patientDemoId} · {selectedClaim.claimId}
          </div>
          <div className="text-[11px] text-slate-600 truncate">
            {selectedClaim.hospitalName}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full border-r border-slate-200 flex flex-col z-10">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200">
              <span className="text-base font-bold text-slate-900 font-editorial">
                SwasthyaFlow Navigation
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {NAV_ITEMS.filter((n) => rolePerms.allowedModules.includes(n.id)).map((item) => {
                const Icon = item.icon;
                const isActive = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium text-left cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 text-blue-800 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-blue-700' : 'text-slate-400'
                      }`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 relative z-10">
        {/* Top Utility Header (64px) with Global Search + 8-Role Switcher */}
        <header className="sticky top-0 z-20 h-16 bg-white/80 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-500 truncate">
                SwasthyaFlow / <span className="text-sky-700">{currentNavMeta.label}</span>
              </div>
              <h1 className="text-sm sm:text-base font-semibold text-slate-900 truncate font-editorial">
                {currentNavMeta.label}
              </h1>
            </div>
          </div>

          {/* Global Search across Patient ID, Claim ID, ABHA (where permitted), Hospital, Insurer & Admission ID */}
          <div className="relative hidden xl:block w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={globalSearch}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search Patient ID, Claim, Hospital, Insurer..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
            />
            {searchOpen && globalSearch.trim().length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl p-2 z-50 max-h-80 overflow-y-auto text-xs space-y-2">
                <div className="flex items-center justify-between px-2 text-[10px] font-bold uppercase text-slate-400">
                  <span>Global Search Results</span>
                  <button
                    type="button"
                    onClick={() => setSearchOpen(false)}
                    className="text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                {globalSearchResults.patients.map((pt) => (
                  <button
                    key={pt.patientId}
                    type="button"
                    onClick={() => {
                      setSelectedPatientId(pt.patientId);
                      if (pt.linkedClaimIds[0]) setSelectedClaimId(pt.linkedClaimIds[0]);
                      handleNavigate('patient-profile');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-sky-50 flex justify-between gap-2 cursor-pointer"
                  >
                    <span className="truncate font-semibold text-slate-900">{pt.patientName}</span>
                    <span className="font-mono text-sky-700 shrink-0">{pt.patientId}</span>
                  </button>
                ))}
                {globalSearchResults.claims.map((clm) => (
                  <button
                    key={clm.claimId}
                    type="button"
                    onClick={() => {
                      handleSelectClaimAndSyncPatient(clm.claimId);
                      handleNavigate('journey');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-emerald-50 flex justify-between gap-2 cursor-pointer"
                  >
                    <span className="truncate text-slate-800">
                      {clm.patientName} · {clm.hospitalName}
                    </span>
                    <span className="font-mono text-emerald-700 shrink-0">{clm.claimId}</span>
                  </button>
                ))}
                {globalSearchResults.admissions.map((adm) => (
                  <button
                    key={adm.id}
                    type="button"
                    onClick={() => {
                      if (adm.linkedClaimId) handleSelectClaimAndSyncPatient(adm.linkedClaimId);
                      handleNavigate('room-selection');
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-amber-50 flex justify-between gap-2 cursor-pointer"
                  >
                    <span className="truncate text-slate-800">
                      {adm.roomCategory} · {adm.patientName}
                    </span>
                    <span className="font-mono text-amber-800 shrink-0">{adm.id}</span>
                  </button>
                ))}
                {globalSearchResults.patients.length === 0 &&
                  globalSearchResults.claims.length === 0 &&
                  globalSearchResults.admissions.length === 0 && (
                    <div className="px-2 py-3 text-center text-slate-500">
                      No matching patients, claims, or admissions.
                    </div>
                  )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
              <UserCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <label htmlFor="role-switcher" className="sr-only">
                Active Demo Role
              </label>
              <select
                id="role-switcher"
                value={role}
                onChange={(e) => handleChangeRole(e.target.value as UserRole)}
                className="text-xs font-medium text-slate-800 bg-transparent focus:outline-none cursor-pointer"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    Role: {ROLE_PERMISSIONS[r].label}
                  </option>
                ))}
              </select>
            </div>

            {rolePerms.allowedModules.includes('assistant') && (
              <button
                type="button"
                onClick={() => handleNavigate('assistant')}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-sky-200 bg-sky-50/60 text-xs font-semibold text-sky-800 hover:bg-sky-100/70 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                AI Assistant
              </button>
            )}

            {rolePerms.canSubmitClaim && (
              <button
                type="button"
                onClick={() => handleNavigate('new-claim')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-blue-600 text-white text-xs font-semibold hover:from-sky-700 hover:to-blue-700 shadow-xs transition-all whitespace-nowrap cursor-pointer"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">New Claim</span>
              </button>
            )}
          </div>
        </header>

        {/* Mobile Role Switcher Strip */}
        <div className="sm:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-500">Demo Role:</span>
          <select
            value={role}
            onChange={(e) => handleChangeRole(e.target.value as UserRole)}
            className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-md text-slate-800 font-medium"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_PERMISSIONS[r].label}
              </option>
            ))}
          </select>
        </div>

        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-xs max-w-sm">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Active Module Workspace */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
            <p className="text-xs sm:text-sm text-slate-600">{currentNavMeta.subtitle}</p>
            <button
              type="button"
              onClick={() => handleNavigate('help')}
              className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
            >
              Abbreviations & Role Permissions →
            </button>
          </div>

          {!isModuleAllowed ? (
            <div className="bg-white border border-amber-200 rounded-2xl p-8 text-center space-y-3 max-w-xl mx-auto">
              <Lock className="w-8 h-8 text-amber-600 mx-auto" />
              <h2 className="text-lg font-bold text-slate-900">
                Access Restricted for Role: {rolePerms.label}
              </h2>
              <p className="text-xs text-slate-600">
                The module <strong>{currentNavMeta.label}</strong> is restricted under role-based access control ({rolePerms.department}). Switch roles or return to your permitted workspace.
              </p>
              <button
                type="button"
                onClick={() => handleNavigate('overview')}
                className="px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 cursor-pointer"
              >
                Return to Overview Dashboard
              </button>
            </div>
          ) : (
            <>
              {activeModule === 'overview' && (
                <OverviewDashboard
                  role={role}
                  claims={claims}
                  patients={patients}
                  roomAdmissions={roomAdmissions}
                  ledgersByClaim={ledgersByClaim}
                  insurerQueries={insurerQueries}
                  workflowTasks={workflowTasks}
                  selectedClaimId={selectedClaim.claimId}
                  onSelectClaimId={handleSelectClaimAndSyncPatient}
                  onSelectPatientId={(id) => setSelectedPatientId(id)}
                  onNavigate={handleNavigate}
                  onOpenMissingDoc={(docName, claimId) => {
                    const lower = docName.toLowerCase();
                    if (lower.includes('consent')) setDocSampleId('abdm-consent');
                    else if (lower.includes('implant') || lower.includes('usg'))
                      setDocSampleId('implant-usg');
                    else if (lower.includes('discharge')) setDocSampleId('discharge');
                    else if (lower.includes('investigation')) setDocSampleId('investigation');
                    else if (lower.includes('bill')) setDocSampleId('bill');
                    else setDocSampleId('abdm-consent');
                    handleSelectClaimAndSyncPatient(claimId);
                    handleNavigate('documents');
                  }}
                />
              )}

              {activeModule === 'patient-profile' && (
                <MasterPatientProfileView
                  role={role}
                  patients={patients}
                  selectedPatientId={activePatient?.patientId || ''}
                  onSelectPatientId={(pid) => setSelectedPatientId(pid)}
                  claims={claims}
                  admissions={roomAdmissions}
                  ledgersByClaim={ledgersByClaim}
                  queries={insurerQueries}
                  auditLogs={auditLogs}
                  paymentTransactions={paymentTransactions}
                  refunds={refunds}
                  onRegisterPatient={handleRegisterPatient}
                  onUpdatePatient={handleUpdatePatient}
                  onSelectClaimId={handleSelectClaimAndSyncPatient}
                  onNavigate={handleNavigate}
                />
              )}

              {activeModule === 'policy-checker' && activePatient && (
                <PolicyEligibilityChecker
                  role={role}
                  patient={activePatient}
                  onUpdatePolicy={handleUpdatePolicy}
                  onRecordAudit={(action, targetId, details) =>
                    recordAudit(action, targetId, details, 'Policy Eligibility Checker')
                  }
                />
              )}

              {activeModule === 'new-claim' && (
                <NewClaimForm
                  existingCount={claims.length}
                  onCreateClaim={handleCreateClaim}
                  onNavigate={handleNavigate}
                />
              )}

              {activeModule === 'room-selection' && (
                <RoomSelectionModule
                  claims={claims}
                  activePatient={activePatient}
                  roomAdmissions={roomAdmissions}
                  onSaveRoomAdmission={handleSaveRoomAdmission}
                  onUpdateAdmissionDocuments={handleUpdateAdmissionDocuments}
                  onRecordAudit={(action, targetId, details) =>
                    recordAudit(action, targetId, details, 'Hospital Room & Coverage')
                  }
                  onNavigate={handleNavigate}
                />
              )}

              {activeModule === 'billing' && (
                <BillingAndQueriesModule
                  role={role}
                  claims={claims}
                  selectedClaimId={selectedClaim.claimId}
                  onSelectClaimId={handleSelectClaimAndSyncPatient}
                  ledgersByClaim={ledgersByClaim}
                  onUpdateLedger={handleUpdateBillingLedger}
                  queries={insurerQueries}
                  onRaiseQuery={handleRaiseQuery}
                  onRespondQuery={handleRespondQuery}
                  onDecideQuery={handleDecideQuery}
                />
              )}

              {activeModule === 'payments' && (
                <PaymentsAndBillingModule
                  role={role}
                  claims={claims}
                  patients={patients}
                  admissions={roomAdmissions}
                  ledgersByClaim={ledgersByClaim}
                  transactions={paymentTransactions}
                  refunds={refunds}
                  gatewayConfig={gatewayConfig}
                  selectedClaimId={selectedClaim.claimId}
                  onSelectClaimId={handleSelectClaimAndSyncPatient}
                  onAddTransaction={(tx, auditNote) => {
                    setPaymentTransactions((prev) => [tx, ...prev]);
                    recordAudit('Recorded Payment Transaction', tx.claimId, auditNote, 'Payments & Billing');
                    showToast(
                      tx.status === 'Successful'
                        ? `Payment verified (${tx.receiptNumber || tx.transactionId}).`
                        : `Payment status: ${tx.status}.`
                    );
                  }}
                  onUpdateTransaction={(txId, updater, auditNote) => {
                    setPaymentTransactions((prev) =>
                      prev.map((t) => (t.transactionId === txId ? updater(t) : t))
                    );
                    recordAudit('Updated Payment Transaction', txId, auditNote, 'Payments & Billing');
                    showToast('Transaction status updated.');
                  }}
                  onRecordRefund={(refundItem, auditNote, isUpdate) => {
                    setRefunds((prev) =>
                      isUpdate
                        ? prev.map((r) => (r.refundId === refundItem.refundId ? refundItem : r))
                        : [refundItem, ...prev]
                    );
                    recordAudit(
                      isUpdate ? `Refund ${refundItem.status}` : 'Initiated Refund Request',
                      refundItem.claimId,
                      auditNote,
                      'Payments & Billing'
                    );
                    showToast(auditNote);
                  }}
                  onUpdateGatewayConfig={(cfg, auditNote) => {
                    setGatewayConfig(cfg);
                    recordAudit('Updated Gateway Configuration', 'GATEWAY-CONFIG', auditNote, 'Payments & Billing');
                    showToast('Updated hospital payment method configuration.');
                  }}
                  onRecordInsurerSettlement={(claimId, approvedInr, utr) => {
                    const today = new Date().toISOString().slice(0, 10);
                    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
                    const curLedger =
                      ledgersByClaim[claimId] ?? buildDefaultBillingLedger(selectedClaim);
                    handleUpdateBillingLedger(
                      claimId,
                      {
                        ...curLedger,
                        confirmedInsurerApprovedInr: approvedInr,
                        settlementUtr: utr,
                        settlementDate: today,
                        reconciled: true,
                        lastUpdated: today,
                      },
                      `Confirmed insurer settlement ₹${approvedInr.toLocaleString('en-IN')} (UTR ${utr}) and reconciled claim ${claimId}.`
                    );
                    const clm = claims.find((c) => c.claimId === claimId);
                    const insTx: PaymentTransactionRecord = {
                      transactionId: `TXN-INS-${Date.now().toString(36).toUpperCase()}`,
                      orderId: `ORD-INS-${Date.now().toString(36).toUpperCase()}`,
                      idempotencyKey: `IDEM-INS-${claimId}-${utr}`,
                      claimId,
                      patientId: activePatient?.patientId || clm?.patientDemoId || claimId,
                      timestamp: nowStr,
                      method: 'Health Insurance',
                      subDetail: `Insurer NEFT UTR ${utr} (${clm?.insurerName || 'Insurer'})`,
                      payerKind: 'Insurer',
                      amountInr: approvedInr,
                      status: 'Successful',
                      gatewayProvider: 'sandbox',
                      gatewayPaymentId: utr,
                      signatureVerified: true,
                      receiptNumber: `RCPT-INS-${Date.now().toString().slice(-6)}`,
                      recordedByRole: role,
                      isSandbox: gatewayConfig.sandboxMode,
                    };
                    setPaymentTransactions((prev) => [insTx, ...prev]);
                  }}
                  onNavigate={handleNavigate}
                />
              )}

              {activeModule === 'readiness' && (
                <ReadinessChecker
                  claims={claims}
                  selectedClaimId={selectedClaim.claimId}
                  onSelectClaimId={handleSelectClaimAndSyncPatient}
                  weights={weights}
                  onUpdateWeights={(w) => {
                    setWeights(w);
                    showToast('Readiness weights updated.');
                  }}
                  onRecordAudit={(action, targetId, details) =>
                    recordAudit(action, targetId, details, 'Claim Readiness Checker')
                  }
                />
              )}

              {activeModule === 'journey' && (
                <JourneyTracker
                  role={role}
                  claims={claims}
                  patients={patients}
                  roomAdmissions={roomAdmissions}
                  ledgersByClaim={ledgersByClaim}
                  queries={insurerQueries}
                  selectedClaimId={selectedClaim.claimId}
                  onSelectClaimId={handleSelectClaimAndSyncPatient}
                  onUpdateClaimStatus={handleUpdateClaimStatus}
                  onNavigate={handleNavigate}
                />
              )}

              {activeModule === 'consent' && (
                <AbdmConsentSimulator
                  claims={claims}
                  selectedClaimId={selectedClaim.claimId}
                  onSelectClaimId={handleSelectClaimAndSyncPatient}
                  onUpdateConsent={handleUpdateConsent}
                  onSendCaseToAdjudicator={handleSendCaseToAdjudicator}
                />
              )}

              {activeModule === 'assistant' && (
                <SmartClaimsAssistant
                  role={role}
                  selectedClaim={selectedClaim}
                  activePatient={activePatient}
                  activeAdmission={roomAdmissions.find(
                    (a) =>
                      a.linkedClaimId === selectedClaim.claimId ||
                      a.patientDemoId === selectedClaim.patientDemoId
                  )}
                  activeLedger={ledgersByClaim[selectedClaim.claimId]}
                  claimQueries={insurerQueries.filter((q) => q.claimId === selectedClaim.claimId)}
                  onRecordAudit={(action, targetId, details) =>
                    recordAudit(action, targetId, details, 'AI Assistant & Investigation')
                  }
                />
              )}

              {activeModule === 'documents' && (
                <DocumentIntelligence
                  claims={claims}
                  selectedClaimId={selectedClaim.claimId}
                  initialSampleId={docSampleId}
                  onAttachVerifiedDocument={(
                    claimId,
                    documentCategory,
                    extracted?: ExtractedFields
                  ) => {
                    setClaims((prev) =>
                      prev.map((c) => {
                        if (c.claimId !== claimId) return c;
                        const catLower = documentCategory.toLowerCase();
                        const remainingMissing = c.missingDocuments.filter((m) => {
                          const mLower = m.toLowerCase();
                          if (catLower.includes('consent') && mLower.includes('consent'))
                            return false;
                          if (
                            (catLower.includes('implant') || catLower.includes('usg')) &&
                            (mLower.includes('implant') ||
                              mLower.includes('usg') ||
                              mLower.includes('investigation'))
                          ) {
                            return false;
                          }
                          if (catLower.includes('discharge') && mLower.includes('discharge'))
                            return false;
                          if (catLower.includes('bill') && mLower.includes('bill')) return false;
                          return mLower !== catLower;
                        });
                        const isConsentDoc = catLower.includes('consent');
                        const nextConsentStatus: ConsentStatus = isConsentDoc
                          ? 'Granted'
                          : c.consentStatus;
                        const nextConsentGranted = isConsentDoc ? true : c.consentGranted;
                        const nextOutcome: ClaimStatus =
                          remainingMissing.length === 0 &&
                          (c.outcome === 'Additional documents required' ||
                            c.outcome === 'Query raised')
                            ? 'Under review'
                            : c.outcome;

                        return {
                          ...c,
                          consentStatus: nextConsentStatus,
                          consentGranted: nextConsentGranted,
                          ehrCompletenessScore: Math.min(100, c.ehrCompletenessScore + 12),
                          missingDocuments: remainingMissing,
                          outcome: nextOutcome,
                          journeyStages: buildJourneyStages(
                            nextOutcome,
                            c.submissionDate,
                            c.abhaLinked,
                            nextConsentStatus,
                            remainingMissing
                          ),
                        };
                      })
                    );

                    // Sync extracted line items / bill totals to linked Billing Ledger if present
                    if (extracted && (extracted.billAmountInr > 0 || extracted.lineItems?.length > 0)) {
                      const currentLedger =
                        ledgersByClaim[claimId] ?? buildDefaultBillingLedger(selectedClaim);
                      const catLower = documentCategory.toLowerCase();
                      const mappedCategory: BillingChargeCategory = catLower.includes('implant')
                        ? 'Implants'
                        : catLower.includes('pharmacy')
                        ? 'Medicines'
                        : catLower.includes('lab') || catLower.includes('usg')
                        ? 'Diagnostics'
                        : 'Other hospital charges';

                      const newLineItems =
                        extracted.lineItems && extracted.lineItems.length > 0
                          ? extracted.lineItems.map((li, idx) => ({
                              id: `${claimId}-EXT-${Date.now()}-${idx}`,
                              category: mappedCategory,
                              description: `${li.description} (Verified Doc)`,
                              quantity: Math.max(1, Number(li.quantity) || 1),
                              unitAmountInr: Math.round(
                                (Number(li.amountInr) || 0) / Math.max(1, Number(li.quantity) || 1)
                              ),
                              totalInr: Number(li.amountInr) || 0,
                              invoiceNumber: extracted.invoiceNumber || undefined,
                            }))
                          : [
                              {
                                id: `${claimId}-EXT-${Date.now()}`,
                                category: mappedCategory,
                                description: `${documentCategory} — Verified Extract`,
                                quantity: 1,
                                unitAmountInr: extracted.billAmountInr,
                                totalInr: extracted.billAmountInr,
                                invoiceNumber: extracted.invoiceNumber || undefined,
                              },
                            ];

                      setCustomLedgers((prev) => ({
                        ...prev,
                        [claimId]: {
                          ...currentLedger,
                          lineItems: [...currentLedger.lineItems, ...newLineItems],
                          lastUpdated: new Date().toISOString().slice(0, 10),
                        },
                      }));
                    }

                    recordAudit(
                      'Attached Verified Document',
                      claimId,
                      `Human-verified "${documentCategory}" attached to ${claimId} and synced to claim & billing.`,
                      'Document Intelligence'
                    );
                    showToast(`Verified ${documentCategory} attached & synced to ${claimId}.`);
                  }}
                  onRecordAudit={(action, targetId, details) => {
                    recordAudit(action, targetId, details, 'Document Intelligence');
                    showToast(`${action} logged to Audit Trail.`);
                  }}
                />
              )}

              {activeModule === 'anomalies' && (
                <AnomalyDetection
                  anomalies={anomalies}
                  onRecordHumanDecision={handleRecordHumanDecision}
                  onInspectClaimJourney={(claimId) => {
                    handleSelectClaimAndSyncPatient(claimId);
                    handleNavigate('journey');
                  }}
                />
              )}

              {activeModule === 'tasks' && (
                <TaskNotificationCentre
                  role={role}
                  tasks={workflowTasks}
                  onUpdateTaskStatus={(taskId, status) => {
                    setWorkflowTasks((prev) =>
                      prev.map((t) => (t.id === taskId ? { ...t, status } : t))
                    );
                    recordAudit('Updated Task Status', taskId, `Task marked ${status}.`, 'Task Centre');
                  }}
                  onAssignTaskOwner={(taskId, assignedRole, assignedUser) => {
                    setWorkflowTasks((prev) =>
                      prev.map((t) =>
                        t.id === taskId ? { ...t, assignedRole, assignedUser } : t
                      )
                    );
                    recordAudit(
                      'Reassigned Task',
                      taskId,
                      `Assigned task to ${assignedRole}.`,
                      'Task Centre'
                    );
                  }}
                  onAddTaskComment={(taskId, text) => {
                    const ts = new Date().toISOString().slice(0, 16).replace('T', ' ');
                    setWorkflowTasks((prev) =>
                      prev.map((t) =>
                        t.id === taskId
                          ? {
                              ...t,
                              comments: [
                                ...t.comments,
                                { id: `CM-${Date.now()}`, timestamp: ts, authorRole: role, text },
                              ],
                            }
                          : t
                      )
                    );
                    recordAudit('Commented on Task', taskId, text, 'Task Centre');
                  }}
                  onCreateManualTask={(task) => {
                    setWorkflowTasks((prev) => [task, ...prev]);
                    recordAudit('Created Workflow Task', task.claimId, task.title, 'Task Centre');
                    showToast(`Task "${task.title}" created.`);
                  }}
                  onOpenTaskTarget={(claimId, targetModule) => {
                    handleSelectClaimAndSyncPatient(claimId);
                    handleNavigate(targetModule);
                  }}
                />
              )}

              {activeModule === 'analytics' && (
                <ClaimsAnalyticsDashboard
                  claims={claims}
                  legacyClaims={legacyClaims}
                  benchmarks={getActiveBenchmarks(importedBenchmarks)}
                  datasetMeta={datasetMeta}
                  roomAdmissions={roomAdmissions}
                  ledgersByClaim={ledgersByClaim}
                  queries={insurerQueries}
                  onOpenClaimInHub={(claimId) => {
                    handleSelectClaimAndSyncPatient(claimId);
                    handleNavigate('journey');
                  }}
                  onNavigateToDataset={() => handleNavigate('dataset')}
                />
              )}

              {activeModule === 'dataset' && (
                <DatasetManagement
                  claims={claims}
                  benchmarks={getActiveBenchmarks(importedBenchmarks)}
                  datasetMeta={datasetMeta}
                  importHistory={importHistory}
                  onImportClaims={handleImportClaims}
                  onImportBenchmarks={handleImportBenchmarks}
                  onRemoveImportedDataset={handleRemoveImportedDataset}
                  onNavigate={handleNavigate}
                />
              )}

              {activeModule === 'reports' && (
                <ReportsAndAudit
                  claims={claims}
                  anomalies={anomalies}
                  selectedClaimId={selectedClaim.claimId}
                  onSelectClaimId={handleSelectClaimAndSyncPatient}
                  auditLogs={auditLogs}
                  onRecordAudit={(action, targetId, details) => {
                    recordAudit(action, targetId, details, 'Reports and Audit Logs');
                    showToast(`${action} completed.`);
                  }}
                />
              )}

              {activeModule === 'help' && (
                <HelpAndSettings
                  role={role}
                  onChangeRole={handleChangeRole}
                  weights={weights}
                  onUpdateWeights={setWeights}
                  onResetWeights={() => {
                    setWeights(DEFAULT_WEIGHTS);
                    showToast('Readiness weights reset to defaults.');
                  }}
                  onNavigate={handleNavigate}
                  legacyClaims={legacyClaims}
                  selectedClaimId={selectedClaim.claimId}
                  onSelectClaimId={handleSelectClaimAndSyncPatient}
                  onUpdateLegacyClaim={handleUpdateLegacyClaim}
                  onAddLegacyClaim={handleAddLegacyClaim}
                  selectedAdjudicatorPreset={selectedAdjudicatorPreset}
                />
              )}
            </>
          )}
        </main>

        {/* Quiet Footer */}
        <footer className="bg-white/75 backdrop-blur-md border-t border-slate-200/80 px-6 py-4 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-3">
          <div>
            <strong className="text-slate-800">SwasthyaFlow</strong> · End-to-End Hospital Admission & Health Insurance Claims Platform for India (DEMO / SIMULATION)
          </div>
          <div>Synthetic Demo Data – Not Actual Patient or Insurer Records.</div>
        </footer>
      </div>
    </div>
  );
}
