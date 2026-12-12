import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BedDouble,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FilePlus2,
  FileSearch,
  GitBranch,
  Info,
  MessageSquareText,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { NATIONAL_BENCHMARKS } from '../data/claimsData';
import { BASE_ROOM_CATALOG, DEMO_HOSPITALS } from '../data/roomSelectionData';
import type {
  ClaimBillingLedger,
  ClaimRecord,
  ClaimStatus,
  InsurerQueryRecord,
  MasterPatientProfile,
  NavModuleId,
  SavedRoomAdmissionRecord,
  UserRole,
  WorkflowTaskItem,
} from '../types/claims';
import { computeBillingTotals } from '../utils/masterStore';
import { ROLE_PERMISSIONS } from '../utils/rbac';

interface OverviewDashboardProps {
  role: UserRole;
  claims: ClaimRecord[];
  patients?: MasterPatientProfile[];
  roomAdmissions?: SavedRoomAdmissionRecord[];
  ledgersByClaim?: Record<string, ClaimBillingLedger>;
  insurerQueries?: InsurerQueryRecord[];
  workflowTasks?: WorkflowTaskItem[];
  selectedClaimId: string;
  onSelectClaimId: (id: string) => void;
  onSelectPatientId?: (patientId: string) => void;
  onNavigate: (module: NavModuleId) => void;
  onOpenMissingDoc?: (docName: string, claimId: string) => void;
}

const ALL_STATUSES: ClaimStatus[] = [
  'Submitted',
  'Under review',
  'Query raised',
  'Additional documents required',
  'Approved',
  'Partially approved',
  'Rejected',
  'Settled',
];

function formatCompactInr(amount: number): string {
  if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2)} Cr`;
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(2)} L`;
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function OverviewDashboard({
  role,
  claims,
  patients = [],
  roomAdmissions = [],
  ledgersByClaim = {},
  insurerQueries = [],
  workflowTasks = [],
  selectedClaimId,
  onSelectClaimId,
  onSelectPatientId,
  onNavigate,
  onOpenMissingDoc,
}: OverviewDashboardProps) {
  const perms = ROLE_PERMISSIONS[role];

  // Unified Dashboard Filters: date, hospital, department, insurer, claim status, role context
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [hospitalFilter, setHospitalFilter] = useState('All');
  const [deptFilter, setDeptFilter] = useState('All');
  const [insurerFilter, setInsurerFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | ClaimStatus>('All');

  const filterLists = useMemo(() => {
    const hospitals = Array.from(new Set(claims.map((c) => c.hospitalName))).sort();
    const depts = Array.from(new Set(claims.map((c) => c.diagnosisGroup))).sort();
    const insurers = Array.from(new Set(claims.map((c) => c.insurerName))).sort();
    return { hospitals, depts, insurers };
  }, [claims]);

  const filteredClaims = useMemo(() => {
    return claims.filter((c) => {
      if (dateFrom && c.submissionDate < dateFrom) return false;
      if (dateTo && c.submissionDate > dateTo) return false;
      if (hospitalFilter !== 'All' && c.hospitalName !== hospitalFilter) return false;
      if (deptFilter !== 'All' && c.diagnosisGroup !== deptFilter) return false;
      if (insurerFilter !== 'All' && c.insurerName !== insurerFilter) return false;
      if (statusFilter !== 'All' && c.outcome !== statusFilter) return false;
      return true;
    });
  }, [claims, dateFrom, dateTo, hospitalFilter, deptFilter, insurerFilter, statusFilter]);

  const filteredClaimIds = useMemo(
    () => new Set(filteredClaims.map((c) => c.claimId)),
    [filteredClaims]
  );

  // Compute all 15 Unified Dashboard KPIs
  const kpis = useMemo(() => {
    const totalClaims = filteredClaims.length;
    const uniquePatients = new Set(
      filteredClaims.map((c) => c.patientDemoId)
    ).size;
    const totalPatientsDisplay =
      patients.length > 0 &&
      hospitalFilter === 'All' &&
      deptFilter === 'All' &&
      insurerFilter === 'All' &&
      statusFilter === 'All' &&
      !dateFrom &&
      !dateTo
        ? Math.max(patients.length, uniquePatients)
        : uniquePatients;

    const activeAdmissionsCount = roomAdmissions.filter((a) => {
      if (hospitalFilter !== 'All' && a.hospitalName !== hospitalFilter) return false;
      if (insurerFilter !== 'All' && a.insuranceProvider !== insurerFilter) return false;
      return true;
    }).length;

    const totalCatalogBeds =
      BASE_ROOM_CATALOG.reduce((s, r) => s + r.totalSimulatedBeds, 0) *
      Math.max(1, hospitalFilter === 'All' ? DEMO_HOSPITALS.length : 1);
    const catalogOccupied =
      BASE_ROOM_CATALOG.reduce((s, r) => s + r.occupiedSimulatedBeds, 0) *
      Math.max(1, hospitalFilter === 'All' ? DEMO_HOSPITALS.length : 1);
    const occupiedBeds = Math.min(totalCatalogBeds, catalogOccupied + activeAdmissionsCount);
    const availableBeds = Math.max(0, totalCatalogBeds - occupiedBeds);

    const pendingClaims = filteredClaims.filter(
      (c) => c.outcome === 'Submitted' || c.outcome === 'Under review'
    ).length;
    const approvedClaims = filteredClaims.filter(
      (c) => c.outcome === 'Approved' || c.outcome === 'Settled' || c.outcome === 'Partially approved'
    ).length;
    const rejectedClaims = filteredClaims.filter((c) => c.outcome === 'Rejected').length;
    const docsRequiredClaims = filteredClaims.filter(
      (c) => c.missingDocuments.length > 0 || c.outcome === 'Additional documents required'
    ).length;
    const preAuthPending =
      filteredClaims.filter((c) => c.preAuthReference === 'Pending').length +
      roomAdmissions.filter(
        (a) => a.preAuthStatus === 'Not Initiated' || a.preAuthStatus === 'Requested'
      ).length;
    const queriesPending =
      insurerQueries.filter(
        (q) =>
          (q.status === 'Open' || q.status === 'Escalated') &&
          (filteredClaimIds.size === claims.length || filteredClaimIds.has(q.claimId))
      ).length;

    let totalBilled = 0;
    let totalApproved = 0;
    filteredClaims.forEach((c) => {
      const ledger = ledgersByClaim[c.claimId];
      const gross = ledger ? computeBillingTotals(ledger).grossBillInr : c.claimedInr;
      totalBilled += gross;
      totalApproved += c.approvedInr;
    });
    const totalOutstanding = Math.max(0, totalBilled - totalApproved);

    const avgTurnaroundHrs =
      totalClaims > 0
        ? (
            filteredClaims.reduce((s, c) => s + c.turnaroundHours, 0) / totalClaims
          ).toFixed(1)
        : '0.0';
    const avgReadiness =
      totalClaims > 0
        ? Math.round(
            filteredClaims.reduce((s, c) => s + c.ehrCompletenessScore, 0) / totalClaims
          )
        : 0;

    return {
      totalPatients: totalPatientsDisplay,
      activeAdmissionsCount,
      availableBeds,
      occupiedBeds,
      totalClaims,
      pendingClaims,
      approvedClaims,
      rejectedClaims,
      docsRequiredClaims,
      preAuthPending,
      queriesPending,
      totalBilled,
      totalApproved,
      totalOutstanding,
      avgTurnaroundHrs,
      avgReadiness,
    };
  }, [
    filteredClaims,
    patients.length,
    roomAdmissions,
    insurerQueries,
    filteredClaimIds,
    claims.length,
    ledgersByClaim,
    hospitalFilter,
    deptFilter,
    insurerFilter,
    statusFilter,
    dateFrom,
    dateTo,
  ]);

  const selectedClaim =
    filteredClaims.find((c) => c.claimId === selectedClaimId) ??
    claims.find((c) => c.claimId === selectedClaimId) ??
    claims[0];

  const myOpenTasksCount = workflowTasks.filter(
    (t) => t.assignedRole === role && t.status !== 'Completed'
  ).length;

  const roleGuidance: Record<
    UserRole,
    {
      headline: string;
      summary: string;
      primaryAction: { label: string; module: NavModuleId };
      secondaryAction: { label: string; module: NavModuleId };
      checklist: string[];
    }
  > = {
    Patient: {
      headline: 'Track your cashless claim, room costs & ABDM health record consent',
      summary:
        'Follow your claim across all 16 hospital-to-insurer stages, check policy room eligibility, and manage opt-in ABDM consent.',
      primaryAction: { label: 'Track My Claim Journey', module: 'journey' },
      secondaryAction: { label: 'Manage ABDM Consent', module: 'consent' },
      checklist: [
        'Review your ABHA consent request before record exchange',
        'Check room-rent differential estimates and out-of-pocket costs',
        'Ask the AI Claims Assistant any question in simple language',
      ],
    },
    Reception: {
      headline: 'Register patients cleanly & prevent duplicate medical records',
      summary:
        'Capture single-source-of-truth demographics, link ABHA identifiers, and initiate initial policy verification at front desk.',
      primaryAction: { label: 'Open Master Patient Profile', module: 'patient-profile' },
      secondaryAction: { label: 'Check Policy Eligibility', module: 'policy-checker' },
      checklist: [
        'Run duplicate check before registering a new Master Patient ID',
        'Verify ABHA identifier & policy schedule validity upfront',
        'Trigger ABDM consent request for inpatient records',
      ],
    },
    'Admission Desk': {
      headline: 'Allocate hospital beds & check insurance room-rent coverage upfront',
      summary:
        'Assign appropriate wards or critical-care beds across 18 categories, evaluate policy room-rent caps, and attach admission checklists.',
      primaryAction: { label: 'Hospital Room & Coverage', module: 'room-selection' },
      secondaryAction: { label: 'Open Master Patient Profile', module: 'patient-profile' },
      checklist: [
        'Reuse Master Patient demographics & policy terms in Room Selection',
        'Explain room-rent cap & proportionate deduction warnings to families',
        'Confirm bed availability without overriding clinical ICU priority',
      ],
    },
    'Doctor / Clinical Team': {
      headline: 'Verify clinical notes, ICD-10 coding & discharge summaries cleanly',
      summary:
        'Ensure medical necessity, discharge summaries, and diagnostic evidence are signed off so Stage 7 clinical documentation unlocks smoothly.',
      primaryAction: { label: 'Sign Off Clinical Profile', module: 'patient-profile' },
      secondaryAction: { label: 'Verify Extracted Docs', module: 'documents' },
      checklist: [
        'Confirm critical care beds based purely on clinical urgency',
        'Review AI-extracted diagnoses & discharge dates before sign-off',
        'Complete clinical verification to unlock billing & claim readiness',
      ],
    },
    'Hospital Billing Team': {
      headline: 'Complete itemised bills, verify readiness & reconcile insurer settlements',
      summary:
        'Maintain 13-category itemised ledgers, validate 0–100 claim readiness, respond to TPA queries with evidence, and reconcile final balances.',
      primaryAction: { label: 'Itemised Billing & Queries', module: 'billing' },
      secondaryAction: { label: 'Run Readiness Checker', module: 'readiness' },
      checklist: [
        'Verify AI-extracted hospital bills & implant invoices before attaching',
        'Check deductions, co-pay, and patient deposits on itemised ledger',
        'Respond to open insurer queries and record settlement UTRs',
      ],
    },
    'Insurance Desk': {
      headline: 'Coordinate pre-authorisations, policy clauses & NHCX claim packets',
      summary:
        'Verify policy exclusions & waiting periods with supporting clauses, submit pre-auth requests, and clear TPA deficiencies rapidly.',
      primaryAction: { label: 'Check Policy & Clauses', module: 'policy-checker' },
      secondaryAction: { label: '16-Stage Claim Journey', module: 'journey' },
      checklist: [
        'Upload policy wording and verify all "Manual verification required" items',
        'Submit pre-authorisation & track Stage 6 approval references',
        'Clear Stage 12/13 query responses with signed supporting evidence',
      ],
    },
    'Insurance Reviewer': {
      headline: 'Adjudicate dossiers, raise deficiency queries & review AI investigations',
      summary:
        'Inspect Stage 11 claim dossiers, review evidence-backed AI investigation findings, raise structured queries, and record final human decisions.',
      primaryAction: { label: 'AI Investigation & Queries', module: 'billing' },
      secondaryAction: { label: 'Review AI Anomaly Flags', module: 'anomalies' },
      checklist: [
        'Inspect Stage 7 clinical sign-off and ABDM consent before approving',
        'Raise deficiency queries with clear requested documents & deadlines',
        'Review evidence & confidence on AI investigation findings before ruling',
      ],
    },
    'Hospital Administrator': {
      headline: 'Oversee bed utilisation, revenue cycle KPIs, RBAC governance & audits',
      summary:
        'Monitor all 15 hospital & claims KPIs, manage synthetic Excel/CSV datasets, resolve overdue tasks, and export management reports.',
      primaryAction: { label: 'Open Claims Analytics', module: 'analytics' },
      secondaryAction: { label: 'Reports & Audit Logs', module: 'reports' },
      checklist: [
        'Monitor bed occupancy, turnaround times & outstanding revenue',
        'Track overdue cross-department action items in Task Centre',
        'Review role-based access controls and full compliance audit trail',
      ],
    },
  };

  const activeGuide = roleGuidance[role];

  return (
    <div className="space-y-6">
      {/* Persistent Synthetic Demo Data Banner */}
      <div className="bg-sky-50/80 border border-sky-200/80 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs text-sky-950">
          <Info className="w-4 h-4 text-sky-600 shrink-0" />
          <span>
            <strong>Synthetic Demo Data – DEMO / SIMULATION Platform.</strong>{' '}
            All {claims.length} claim-level records, room schedules, ABDM consents, and AI insights are for demonstration only.
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-sky-800">
          <UserCheck className="w-3.5 h-3.5" />
          <span>
            {perms.label} ({perms.department})
          </span>
          {myOpenTasksCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-semibold hover:bg-amber-200 cursor-pointer"
            >
              {myOpenTasksCount} Open Tasks →
            </button>
          )}
        </div>
      </div>

      {/* Role-Aware Welcome + Connected 4-Actor Loop */}
      <div className="bg-gradient-to-br from-white/90 via-white/85 to-sky-50/70 backdrop-blur-sm border border-slate-200/80 rounded-2xl p-6 shadow-[0_2px_10px_rgba(14,165,233,0.04)] grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-2.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-700">
            <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
            Unified Operations Workspace · {perms.label}
          </div>
          <h2 className="text-2xl sm:text-[26px] font-semibold text-slate-900 leading-snug text-balance">
            {activeGuide.headline}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">{activeGuide.summary}</p>
          <ul className="pt-1 space-y-1.5 text-xs text-slate-700">
            {activeGuide.checklist.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="pt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate(activeGuide.primaryAction.module)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-blue-600 text-white text-xs font-semibold hover:from-sky-700 hover:to-blue-700 shadow-xs transition-all whitespace-nowrap cursor-pointer"
            >
              {activeGuide.primaryAction.label}
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate(activeGuide.secondaryAction.module)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-sky-50/50 hover:border-sky-200 transition-colors whitespace-nowrap cursor-pointer"
            >
              {activeGuide.secondaryAction.label}
            </button>
          </div>
        </div>

        {/* Connected End-to-End Platform Loop */}
        <div className="lg:col-span-5 bg-white/90 border border-sky-100 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
            <span>Connected Admission-to-Settlement Platform</span>
            <span className="text-emerald-700">Jump to module</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('patient-profile')}
              className="p-3 rounded-xl bg-sky-50/70 border border-sky-100 hover:border-sky-300 text-left transition-all cursor-pointer"
            >
              <div className="text-[11px] font-mono font-semibold text-sky-700">01 · Patient 360°</div>
              <div className="text-xs font-semibold text-slate-900 mt-0.5">Master Profile</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Policy, rooms & consent</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('room-selection')}
              className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-100 hover:border-emerald-300 text-left transition-all cursor-pointer"
            >
              <div className="text-[11px] font-mono font-semibold text-emerald-700">02 · Hospital</div>
              <div className="text-xs font-semibold text-slate-900 mt-0.5">Rooms & Billing</div>
              <div className="text-[11px] text-slate-500 mt-0.5">18 beds & 13-cat ledger</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('documents')}
              className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-100 hover:border-indigo-300 text-left transition-all cursor-pointer"
            >
              <div className="text-[11px] font-mono font-semibold text-indigo-700">03 · Docs + AI</div>
              <div className="text-xs font-semibold text-slate-900 mt-0.5">Extract & Investigate</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Verified human workflow</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('journey')}
              className="p-3 rounded-xl bg-amber-50/70 border border-amber-100 hover:border-amber-300 text-left transition-all cursor-pointer"
            >
              <div className="text-[11px] font-mono font-semibold text-amber-700">04 · Insurer</div>
              <div className="text-xs font-semibold text-slate-900 mt-0.5">16-Stage & Queries</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Gated review to payout</div>
            </button>
          </div>
        </div>
      </div>

      {/* Unified Dashboard Filter Strip (Date, Hospital, Dept, Insurer, Status, Role) */}
      <div className="bg-white/90 border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            Unified Central Dashboard Filters (15 Live Platform KPIs)
          </h3>
          <button
            type="button"
            onClick={() => {
              setDateFrom('');
              setDateTo('');
              setHospitalFilter('All');
              setDeptFilter('All');
              setInsurerFilter('All');
              setStatusFilter('All');
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Filters
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">From Date</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">To Date</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Hospital</label>
            <select
              value={hospitalFilter}
              onChange={(e) => setHospitalFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
            >
              <option value="All">All Hospitals</option>
              {filterLists.hospitals.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Department</label>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
            >
              <option value="All">All Departments</option>
              {filterLists.depts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Insurer</label>
            <select
              value={insurerFilter}
              onChange={(e) => setInsurerFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
            >
              <option value="All">All Insurers</option>
              {filterLists.insurers.map((ins) => (
                <option key={ins} value={ins}>
                  {ins}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Claim Status ({role})</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | ClaimStatus)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
            >
              <option value="All">All Statuses</option>
              {ALL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 15 Live KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="bg-white/90 border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">1. Total Patients</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {kpis.totalPatients}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Unique patient profiles</div>
        </div>
        <div className="bg-white/90 border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">2. Active Admissions</div>
          <div className="text-xl font-bold font-mono tabular-nums text-sky-700 mt-1">
            {kpis.activeAdmissionsCount}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">IPD room allocations</div>
        </div>
        <div className="bg-white/90 border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">3. Beds Available / Occupied</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {kpis.availableBeds} / {kpis.occupiedBeds}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Simulated hospital capacity</div>
        </div>
        <div className="bg-white/90 border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">4. Claims Created</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {kpis.totalClaims}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Filtered portfolio</div>
        </div>
        <div className="bg-white/90 border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">5. Claims Pending</div>
          <div className="text-xl font-bold font-mono tabular-nums text-blue-700 mt-1">
            {kpis.pendingClaims}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Submitted / under review</div>
        </div>

        <div className="bg-white/90 border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">6. Claims Approved</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {kpis.approvedClaims}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Approved, partial & settled</div>
        </div>
        <div className="bg-white/90 border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">7. Claims Rejected</div>
          <div className="text-xl font-bold font-mono tabular-nums text-rose-700 mt-1">
            {kpis.rejectedClaims}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {((kpis.rejectedClaims / Math.max(1, kpis.totalClaims)) * 100).toFixed(1)}% denial rate
          </div>
        </div>
        <div className="bg-white/90 border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">8. Requiring Documents</div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            {kpis.docsRequiredClaims}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Pending upload / verify</div>
        </div>
        <div className="bg-white/90 border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">9. Pre-Auth Pending</div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            {kpis.preAuthPending}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Awaiting insurer response</div>
        </div>
        <div className="bg-white/90 border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">10. Insurer Queries Pending</div>
          <div className="text-xl font-bold font-mono tabular-nums text-rose-700 mt-1">
            {kpis.queriesPending}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Open / escalated TPA holds</div>
        </div>

        <div className="bg-white/90 border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">11. Total Billed Amount</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatCompactInr(kpis.totalBilled)}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Gross claimed & ledger</div>
        </div>
        <div className="bg-white/90 border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">12. Total Approved Amount</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {formatCompactInr(kpis.totalApproved)}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Confirmed insurer payouts</div>
        </div>
        <div className="bg-white/90 border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">13. Total Outstanding</div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            {formatCompactInr(kpis.totalOutstanding)}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Pending / deduction gap</div>
        </div>
        <div className="bg-white/90 border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">14. Avg Claim Turnaround</div>
          <div className="text-xl font-bold font-mono tabular-nums text-sky-700 mt-1">
            {kpis.avgTurnaroundHrs}h
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Across submission channels</div>
        </div>
        <div className="bg-white/90 border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500">15. Claim Readiness Score</div>
          <div className="text-xl font-bold font-mono tabular-nums text-indigo-700 mt-1">
            {kpis.avgReadiness}/100
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Structured EHR readiness</div>
        </div>
      </div>

      {/* Quick Module Launchers */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('readiness')}
          className="text-left bg-white/86 backdrop-blur-sm border border-slate-200/80 hover:border-sky-300 hover:shadow-sm rounded-2xl p-4 transition-all cursor-pointer group"
        >
          <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
            <ClipboardCheck className="w-4.5 h-4.5 text-sky-600" />
          </div>
          <div className="text-sm font-semibold text-slate-900">Claim Readiness Checker</div>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            Score documentation completeness (0–100) with configurable weights before submitting.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('room-selection')}
          className="text-left bg-white/86 backdrop-blur-sm border border-slate-200/80 hover:border-emerald-300 hover:shadow-sm rounded-2xl p-4 transition-all cursor-pointer group"
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
            <BedDouble className="w-4.5 h-4.5 text-emerald-600" />
          </div>
          <div className="text-sm font-semibold text-slate-900">Room & Bed Eligibility</div>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            Compare 18 hospital rooms against verified policy limits with transparent cost calculators.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('documents')}
          className="text-left bg-white/86 backdrop-blur-sm border border-slate-200/80 hover:border-indigo-300 hover:shadow-sm rounded-2xl p-4 transition-all cursor-pointer group"
        >
          <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
            <FileSearch className="w-4.5 h-4.5 text-indigo-600" />
          </div>
          <div className="text-sm font-semibold text-slate-900">Document Intelligence</div>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            Extract 15+ fields from bills, prescriptions & implant invoices with human verification.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('anomalies')}
          className="text-left bg-white/86 backdrop-blur-sm border border-slate-200/80 hover:border-amber-300 hover:shadow-sm rounded-2xl p-4 transition-all cursor-pointer group"
        >
          <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
            <ShieldAlert className="w-4.5 h-4.5 text-amber-600" />
          </div>
          <div className="text-sm font-semibold text-slate-900">AI Anomaly Detection</div>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            Inspect Low / Medium / High flags and record authorised human reviewer decisions.
          </p>
        </button>
      </div>

      {/* Active Claim Spotlight + Recent Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white/88 backdrop-blur-sm border border-slate-200/80 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                Filtered Synthetic Claim Queue ({filteredClaims.length})
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('new-claim')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                Create Claim
              </button>
            </div>

            <div className="divide-y divide-slate-100 mt-2">
              {filteredClaims.slice(0, 6).map((c) => {
                const isSelected = c.claimId === selectedClaim.claimId;
                return (
                  <div
                    key={c.claimId}
                    onClick={() => onSelectClaimId(c.claimId)}
                    className={`py-3 px-2 rounded-lg flex flex-wrap items-center justify-between gap-3 cursor-pointer transition-colors ${
                      isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-mono font-semibold text-slate-900">
                        {c.claimId} · <span className="font-sans font-medium">{c.patientName}</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {c.hospitalName} · {c.diagnosisGroup} ({c.icd10Code})
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-xs font-mono tabular-nums font-semibold text-slate-900">
                        ₹{c.claimedInr.toLocaleString('en-IN')}
                      </div>
                      <div className="text-[11px] font-medium text-blue-700 mt-0.5">
                        {c.outcome}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white/88 backdrop-blur-sm border border-slate-200/80 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">Selected Claim Snapshot</h3>
              <button
                type="button"
                onClick={() => {
                  const pt = patients.find(
                    (p) =>
                      p.linkedClaimIds.includes(selectedClaim.claimId) ||
                      p.patientDemoId === selectedClaim.patientDemoId
                  );
                  if (pt && onSelectPatientId) {
                    onSelectPatientId(pt.patientId);
                    onNavigate('patient-profile');
                  } else {
                    onNavigate('journey');
                  }
                }}
                className="text-xs font-mono font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                {selectedClaim.claimId} →
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Patient Demo ID</span>
                <span className="font-mono text-slate-900">{selectedClaim.patientDemoId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">ABHA & Consent</span>
                <span className="font-medium text-slate-900">
                  {selectedClaim.abhaLinked ? 'ABHA Linked' : 'Unlinked'} · {selectedClaim.consentStatus}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Status</span>
                <span className="font-semibold text-blue-700">{selectedClaim.outcome}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">EHR Completeness</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {selectedClaim.ehrCompletenessScore}/100
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Claimed / Approved</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  ₹{selectedClaim.claimedInr.toLocaleString('en-IN')} / ₹
                  {selectedClaim.approvedInr.toLocaleString('en-IN')}
                </span>
              </div>
              {selectedClaim.missingDocuments.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50/90 border border-amber-200 text-amber-950 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
                      Missing Documents
                    </div>
                    <span className="text-[11px] text-amber-700 font-medium">Click to open</span>
                  </div>
                  <div className="space-y-1.5">
                    {selectedClaim.missingDocuments.map((docName) => (
                      <button
                        key={docName}
                        type="button"
                        onClick={() =>
                          onOpenMissingDoc
                            ? onOpenMissingDoc(docName, selectedClaim.claimId)
                            : onNavigate('documents')
                        }
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/80 border border-amber-200/80 hover:border-sky-300 hover:bg-white text-left text-xs font-medium text-amber-950 transition-colors cursor-pointer"
                      >
                        <span className="truncate">{docName}</span>
                        <span className="text-[11px] font-semibold text-sky-700 shrink-0">
                          Open Doc →
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('journey')}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 cursor-pointer"
            >
              <GitBranch className="w-3.5 h-3.5" />
              16-Stage Journey
            </button>
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
            >
              <MessageSquareText className="w-3.5 h-3.5" />
              AI Assistant
            </button>
          </div>
        </div>
      </div>

      {/* Published Aggregate Benchmarks — Kept Strictly Separate from Synthetic Claim Data */}
      <div className="bg-white/88 backdrop-blur-sm border border-slate-200/80 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Published Indian Ecosystem Aggregate Benchmarks (Reference Context)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Macro industry context kept separate from the synthetic claim-level demo records above.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <Clock className="w-3.5 h-3.5" />
            NHA / IRDAI Public Context
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {NATIONAL_BENCHMARKS.map((stat) => (
            <div key={stat.label}>
              <div className="text-2xl font-semibold font-mono tabular-nums text-blue-700">
                {stat.value}
              </div>
              <div className="mt-1 text-sm font-semibold text-slate-900">{stat.label}</div>
              <div className="mt-0.5 text-xs text-slate-500">{stat.context}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
