import { useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  FilePlus2,
  FileSearch,
  FileSpreadsheet,
  GitBranch,
  HelpCircle,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { AbdmConsentSimulator } from './components/AbdmConsentSimulator';
import { AnomalyDetection } from './components/AnomalyDetection';
import { BackgroundGraphics } from './components/BackgroundGraphics';
import { ClaimsAnalyticsDashboard } from './components/ClaimsAnalyticsDashboard';
import { DocumentIntelligence } from './components/DocumentIntelligence';
import { HelpAndSettings } from './components/HelpAndSettings';
import { JourneyTracker } from './components/JourneyTracker';
import { NewClaimForm } from './components/NewClaimForm';
import { OverviewDashboard } from './components/OverviewDashboard';
import { ReadinessChecker } from './components/ReadinessChecker';
import { ReportsAndAudit } from './components/ReportsAndAudit';
import { SmartClaimsAssistant } from './components/SmartClaimsAssistant';
import type { ClinicalCasePreset } from './data/claimsData';
import {
  buildJourneyStages,
  detectClaimAnomalies,
  generateFull500ClaimsDataset,
  type ClaimDatasetRecord,
  type ClaimOutcome,
} from './data/claimsDataset';
import type {
  AuditLogEntry,
  ClaimRecord,
  ClaimStatus,
  ConsentStatus,
  HumanReviewDecision,
  NavModuleId,
  ReadinessWeights,
  UserRole,
} from './types/claims';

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

const NAV_ITEMS: {
  id: NavModuleId;
  group: 'Claim Workflow' | 'ABDM & AI Studio' | 'Insights & Care';
  label: string;
  subtitle: string;
  icon: typeof LayoutDashboard;
}[] = [
  {
    id: 'overview',
    group: 'Claim Workflow',
    label: 'Overview Dashboard',
    subtitle: 'Role workspace, live KPIs & quick actions',
    icon: LayoutDashboard,
  },
  {
    id: 'new-claim',
    group: 'Claim Workflow',
    label: 'New Claim',
    subtitle: 'Submit a structured cashless or reimbursement demo claim',
    icon: FilePlus2,
  },
  {
    id: 'readiness',
    group: 'Claim Workflow',
    label: 'Claim Readiness Checker',
    subtitle: '0–100 documentation completeness score & gap check',
    icon: ClipboardCheck,
  },
  {
    id: 'journey',
    group: 'Claim Workflow',
    label: 'Claim Journey Tracker',
    subtitle: 'Search by Claim ID across all 8 workflow stages',
    icon: GitBranch,
  },
  {
    id: 'consent',
    group: 'ABDM & AI Studio',
    label: 'ABDM / ABHA Consent Simulator',
    subtitle: 'Educational 7-step DEPA consent, NHCX flow & FHIR viewer',
    icon: ShieldCheck,
  },
  {
    id: 'assistant',
    group: 'ABDM & AI Studio',
    label: 'AI Claims Assistant',
    subtitle: 'Plain-language guidance for patients & hospital billing teams',
    icon: MessageSquareText,
  },
  {
    id: 'documents',
    group: 'ABDM & AI Studio',
    label: 'Document Intelligence',
    subtitle: 'Upload or test bills & discharge summaries with human review',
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
    id: 'analytics',
    group: 'Insights & Care',
    label: 'Claims Analytics',
    subtitle: '500 synthetic claims · 8 filters · 11 KPIs · 9 charts',
    icon: BarChart3,
  },
  {
    id: 'reports',
    group: 'Insights & Care',
    label: 'Reports and Audit Logs',
    subtitle: 'Download simulated reports & review compliance trail',
    icon: FileSpreadsheet,
  },
  {
    id: 'help',
    group: 'Insights & Care',
    label: 'Help and Settings',
    subtitle: 'Quick guide, abbreviations, role settings & preserved labs',
    icon: HelpCircle,
  },
];

const NAV_GROUPS: ('Claim Workflow' | 'ABDM & AI Studio' | 'Insights & Care')[] = [
  'Claim Workflow',
  'ABDM & AI Studio',
  'Insights & Care',
];

const ROLES: UserRole[] = [
  'Patient',
  'Hospital Billing Team',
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

export default function App() {
  const [claims, setClaims] = useState<ClaimRecord[]>(() => generateFull500ClaimsDataset());
  const [selectedClaimId, setSelectedClaimId] = useState<string>('CLM-IN-2026-0103');
  const [activeModule, setActiveModule] = useState<NavModuleId>('overview');
  const [role, setRole] = useState<UserRole>('Hospital Billing Team');
  const [weights, setWeights] = useState<ReadinessWeights>(DEFAULT_WEIGHTS);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedAdjudicatorPreset, setSelectedAdjudicatorPreset] =
    useState<ClinicalCasePreset | null>(null);
  const [docSampleId, setDocSampleId] = useState<string>('abdm-consent');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [reviewOverrides, setReviewOverrides] = useState<
    Record<string, { decision: HumanReviewDecision; note?: string }>
  >({});

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([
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
  ]);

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
      ...prev,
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

  const handleNavigate = (module: NavModuleId) => {
    setActiveModule(module);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChangeRole = (nextRole: UserRole) => {
    setRole(nextRole);
    recordAudit('Switched Demo Role', nextRole, `Workspace switched to ${nextRole} perspective.`, 'Role Switcher');
    showToast(`Switched active demo role to ${nextRole}`);
  };

  const handleCreateClaim = (newClaim: ClaimRecord) => {
    setClaims((prev) => [newClaim, ...prev]);
    setSelectedClaimId(newClaim.claimId);
    recordAudit(
      'Submitted New Claim',
      newClaim.claimId,
      `Created claim for ₹${newClaim.claimedInr.toLocaleString('en-IN')} via ${newClaim.submissionChannel}.`,
      'New Claim'
    );
    showToast(`Claim ${newClaim.claimId} added to live synthetic portfolio.`);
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
      `Claim status updated to "${newStatus}" in Journey Tracker.`,
      'Claim Journey Tracker'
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

  const currentNavMeta =
    NAV_ITEMS.find((n) => n.id === activeModule) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen flex app-canvas-bg text-slate-900 relative overflow-x-hidden">
      {/* Layered Healthcare Vector Background Graphics & Ambient Orbs */}
      <BackgroundGraphics />

      {/* Desktop Left Sidebar (256px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white/85 backdrop-blur-md border-r border-slate-200/80 z-30">
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100">
          <button
            type="button"
            onClick={() => handleNavigate('overview')}
            className="flex items-center gap-3 text-left cursor-pointer group"
          >
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 via-teal-500 to-emerald-500 text-white flex items-center justify-center shadow-xs shrink-0">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="w-5 h-5"
                aria-hidden="true"
              >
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
                ClaimPulse AI
              </div>
              <div className="text-[11px] text-emerald-700 font-medium leading-tight">
                ABDM · EHR · Smart Claims
              </div>
            </div>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main modules">
          {NAV_GROUPS.map((group) => {
            const items = NAV_ITEMS.filter((n) => n.group === group);
            const pendingAnomaliesCount = anomalies.filter(
              (a) => a.humanDecision === 'Pending Human Review'
            ).length;
            return (
              <div key={group} className="space-y-1">
                <div className="px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1.5">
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
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium transition-all text-left cursor-pointer ${
                        isActive
                          ? 'bg-gradient-to-r from-sky-50 to-emerald-50/70 text-sky-900 font-semibold border border-sky-200/70 shadow-[0_1px_2px_rgba(14,165,233,0.06)]'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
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
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 bg-gradient-to-br from-sky-50/50 to-emerald-50/40 space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-700">
            Active Claim Context
          </div>
          <div className="font-mono text-xs font-semibold text-sky-700 truncate">
            {selectedClaim.claimId}
          </div>
          <div className="text-[11px] text-slate-500 truncate">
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
                ClaimPulse AI Navigation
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
              {NAV_ITEMS.map((item) => {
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
        {/* Top Utility Header (64px) */}
        <header className="sticky top-0 z-20 h-16 bg-white/80 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-4">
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
                ClaimPulse AI / <span className="text-sky-700">{currentNavMeta.label}</span>
              </div>
              <h1 className="text-sm sm:text-base font-semibold text-slate-900 truncate font-editorial">
                {currentNavMeta.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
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
                    Role: {r}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => handleNavigate('assistant')}
              className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-200 bg-sky-50/60 text-xs font-semibold text-sky-800 hover:bg-sky-100/70 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-600" />
              AI Care Assistant
            </button>

            <button
              type="button"
              onClick={() => handleNavigate('new-claim')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-blue-600 text-white text-xs font-semibold hover:from-sky-700 hover:to-blue-700 shadow-xs transition-all whitespace-nowrap cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New Claim</span>
            </button>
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
                {r}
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
          {/* Sub-header context line */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
            <p className="text-xs sm:text-sm text-slate-600">{currentNavMeta.subtitle}</p>
            <button
              type="button"
              onClick={() => handleNavigate('help')}
              className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
            >
              Abbreviations & Quick Guide →
            </button>
          </div>

          {activeModule === 'overview' && (
            <OverviewDashboard
              role={role}
              claims={claims}
              selectedClaimId={selectedClaim.claimId}
              onSelectClaimId={(id) => setSelectedClaimId(id)}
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
                setSelectedClaimId(claimId);
                handleNavigate('documents');
              }}
            />
          )}

          {activeModule === 'new-claim' && (
            <NewClaimForm
              existingCount={claims.length}
              onCreateClaim={handleCreateClaim}
              onNavigate={handleNavigate}
            />
          )}

          {activeModule === 'readiness' && (
            <ReadinessChecker
              claims={claims}
              selectedClaimId={selectedClaim.claimId}
              onSelectClaimId={(id) => setSelectedClaimId(id)}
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
              claims={claims}
              selectedClaimId={selectedClaim.claimId}
              onSelectClaimId={(id) => setSelectedClaimId(id)}
              onUpdateClaimStatus={handleUpdateClaimStatus}
            />
          )}

          {activeModule === 'consent' && (
            <AbdmConsentSimulator
              claims={claims}
              selectedClaimId={selectedClaim.claimId}
              onSelectClaimId={(id) => setSelectedClaimId(id)}
              onUpdateConsent={handleUpdateConsent}
              onSendCaseToAdjudicator={handleSendCaseToAdjudicator}
            />
          )}

          {activeModule === 'assistant' && (
            <SmartClaimsAssistant role={role} selectedClaim={selectedClaim} />
          )}

          {activeModule === 'documents' && (
            <DocumentIntelligence
              claims={claims}
              selectedClaimId={selectedClaim.claimId}
              initialSampleId={docSampleId}
              onAttachVerifiedDocument={(claimId, documentCategory) => {
                setClaims((prev) =>
                  prev.map((c) => {
                    if (c.claimId !== claimId) return c;
                    const catLower = documentCategory.toLowerCase();
                    const remainingMissing = c.missingDocuments.filter((m) => {
                      const mLower = m.toLowerCase();
                      if (catLower.includes('consent') && mLower.includes('consent')) return false;
                      if (
                        (catLower.includes('implant') || catLower.includes('usg')) &&
                        (mLower.includes('implant') || mLower.includes('usg') || mLower.includes('investigation'))
                      ) {
                        return false;
                      }
                      if (catLower.includes('discharge') && mLower.includes('discharge')) return false;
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
                      (c.outcome === 'Additional documents required' || c.outcome === 'Query raised')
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
                recordAudit(
                  'Attached Verified Document',
                  claimId,
                  `Human-verified "${documentCategory}" attached to ${claimId}.`,
                  'Document Intelligence'
                );
                showToast(`Verified ${documentCategory} attached to ${claimId}.`);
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
                setSelectedClaimId(claimId);
                handleNavigate('journey');
              }}
            />
          )}

          {activeModule === 'analytics' && (
            <ClaimsAnalyticsDashboard
              claims={claims}
              legacyClaims={legacyClaims}
              onOpenClaimInHub={(claimId) => {
                setSelectedClaimId(claimId);
                handleNavigate('journey');
              }}
            />
          )}

          {activeModule === 'reports' && (
            <ReportsAndAudit
              claims={claims}
              anomalies={anomalies}
              selectedClaimId={selectedClaim.claimId}
              onSelectClaimId={(id) => setSelectedClaimId(id)}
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
              onSelectClaimId={(id) => setSelectedClaimId(id)}
              onUpdateLegacyClaim={handleUpdateLegacyClaim}
              onAddLegacyClaim={handleAddLegacyClaim}
              selectedAdjudicatorPreset={selectedAdjudicatorPreset}
            />
          )}
        </main>

        {/* Quiet Footer */}
        <footer className="bg-white/80 backdrop-blur-md border-t border-slate-200/80 px-6 py-4 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-3">
          <div>
            <strong className="text-slate-800">ClaimPulse AI</strong> · AI-Powered Health Insurance Claims Management Platform for India (ABDM · EHR · NHCX)
          </div>
          <div>Synthetic Demo Data – Not Actual Patient or Insurer Records.</div>
        </footer>
      </div>
    </div>
  );
}
