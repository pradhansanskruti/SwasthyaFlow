import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FilePlus2,
  FileSearch,
  GitBranch,
  Info,
  MessageSquareText,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { NATIONAL_BENCHMARKS } from '../data/claimsData';
import type { ClaimRecord, NavModuleId, UserRole } from '../types/claims';

interface OverviewDashboardProps {
  role: UserRole;
  claims: ClaimRecord[];
  selectedClaimId: string;
  onSelectClaimId: (id: string) => void;
  onNavigate: (module: NavModuleId) => void;
  onOpenMissingDoc?: (docName: string, claimId: string) => void;
}

export function OverviewDashboard({
  role,
  claims,
  selectedClaimId,
  onSelectClaimId,
  onNavigate,
  onOpenMissingDoc,
}: OverviewDashboardProps) {
  const totalClaims = claims.length;
  const settledOrApproved = claims.filter(
    (c) => c.outcome === 'Settled' || c.outcome === 'Approved' || c.outcome === 'Partially approved'
  ).length;
  const queryOrDocs = claims.filter(
    (c) => c.outcome === 'Query raised' || c.outcome === 'Additional documents required'
  ).length;
  const rejectedCount = claims.filter((c) => c.outcome === 'Rejected').length;
  const avgSettlementHrs = (
    claims.reduce((sum, c) => sum + c.turnaroundHours, 0) / Math.max(1, totalClaims)
  ).toFixed(1);
  const avgEhrScore = Math.round(
    claims.reduce((sum, c) => sum + c.ehrCompletenessScore, 0) / Math.max(1, totalClaims)
  );

  const selectedClaim = claims.find((c) => c.claimId === selectedClaimId) ?? claims[0];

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
      headline: 'Track your cashless claim & manage ABDM health record consent',
      summary:
        'Review your claim progress across all 8 hospital-to-insurer stages, check if any documents are missing, and control consent for sharing your health records.',
      primaryAction: { label: 'Track My Claim Journey', module: 'journey' },
      secondaryAction: { label: 'Ask AI Claims Assistant', module: 'assistant' },
      checklist: [
        'Verify your ABHA linkage and consent status before discharge',
        'Check missing documents or query reasons in simple language',
        'Understand estimated out-of-pocket expenses vs. covered amount',
      ],
    },
    'Hospital Billing Team': {
      headline: 'Submit clean claims, verify readiness & resolve insurer queries',
      summary:
        'Use the Readiness Checker before submission, extract fields from scanned bills with Document Intelligence, and respond rapidly to insurer queries.',
      primaryAction: { label: 'Submit New Claim', module: 'new-claim' },
      secondaryAction: { label: 'Run Readiness Checker', module: 'readiness' },
      checklist: [
        'Run 0–100 documentation readiness scoring prior to NHCX upload',
        'Review AI-extracted bill & discharge fields before marking verified',
        'Track pre-authorisation status and clear query holds quickly',
      ],
    },
    'Insurance Reviewer': {
      headline: 'Inspect documentation gaps & review AI anomaly flags with human oversight',
      summary:
        'Examine claim completeness, evaluate AI-flagged billing or coding anomalies, and record final human adjudication decisions with full audit logs.',
      primaryAction: { label: 'Review AI Anomaly Flags', module: 'anomalies' },
      secondaryAction: { label: 'Inspect Claim Journey', module: 'journey' },
      checklist: [
        'Verify missing supporting documents and ABDM consent artefacts',
        'Examine Low / Medium / High anomaly flags (human decision required)',
        'Record final reviewer clearance or verification hold in Audit Logs',
      ],
    },
    'Hospital Administrator': {
      headline: 'Monitor hospital turnaround bottlenecks & download executive reports',
      summary:
        'Analyze 500 synthetic claims across payers, states, and EHR completeness tiers, track discharge turnaround times, and export management briefings.',
      primaryAction: { label: 'Open Claims Analytics', module: 'analytics' },
      secondaryAction: { label: 'Generate Management Report', module: 'reports' },
      checklist: [
        'Compare NHCX FHIR vs. Legacy PDF settlement turnaround hours',
        'Track EHR completeness impact on claim denial & query rates',
        'Export management KPI summary and audit trail logs',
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
            <strong>Synthetic Demo Data – Not Actual Patient or Insurer Records.</strong>{' '}
            All {totalClaims} claim-level records and AI simulations are for academic and product demonstration only.
          </span>
        </div>
        <span className="text-xs font-medium text-sky-800">
          Demo Role: {role}
        </span>
      </div>

      {/* Role-Aware Welcome + Interactive 4-Actor Ecosystem Loop */}
      <div className="bg-gradient-to-br from-white/90 via-white/85 to-sky-50/70 backdrop-blur-sm border border-slate-200/80 rounded-2xl p-6 shadow-[0_2px_10px_rgba(14,165,233,0.04)] grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-2.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-700">
            <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
            Active Workspace · {role}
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

        {/* Interactive 4-Actor Loop Card */}
        <div className="lg:col-span-5 bg-white/90 border border-sky-100 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
            <span>Connected Claims Ecosystem</span>
            <span className="text-emerald-700">Click any actor to explore</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('consent')}
              className="p-3 rounded-xl bg-sky-50/70 border border-sky-100 hover:border-sky-300 text-left transition-all cursor-pointer"
            >
              <div className="text-[11px] font-mono font-semibold text-sky-700">01 · Patient</div>
              <div className="text-xs font-semibold text-slate-900 mt-0.5">ABHA & Consent</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Opt-in DEPA control</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('new-claim')}
              className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-100 hover:border-emerald-300 text-left transition-all cursor-pointer"
            >
              <div className="text-[11px] font-mono font-semibold text-emerald-700">02 · Hospital</div>
              <div className="text-xs font-semibold text-slate-900 mt-0.5">Billing & EHR</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Clean FHIR submissions</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('documents')}
              className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-100 hover:border-indigo-300 text-left transition-all cursor-pointer"
            >
              <div className="text-[11px] font-mono font-semibold text-indigo-700">03 · Tech + AI</div>
              <div className="text-xs font-semibold text-slate-900 mt-0.5">Docs & Anomalies</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Extraction & verification</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('journey')}
              className="p-3 rounded-xl bg-amber-50/70 border border-amber-100 hover:border-amber-300 text-left transition-all cursor-pointer"
            >
              <div className="text-[11px] font-mono font-semibold text-amber-700">04 · Insurer</div>
              <div className="text-xs font-semibold text-slate-900 mt-0.5">Review & Payout</div>
              <div className="text-[11px] text-slate-500 mt-0.5">8-stage lifecycle track</div>
            </button>
          </div>
        </div>
      </div>

      {/* Synthetic Dataset Live KPI Strip + Portfolio Status Mix */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            Live Synthetic Portfolio KPIs ({totalClaims} Demo Claims)
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('analytics')}
            className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
          >
            View All 11 KPIs & 9 Charts →
          </button>
        </div>

        {/* Interactive Portfolio Status Mix Bar */}
        <div className="bg-white/86 backdrop-blur-sm border border-slate-200/80 rounded-2xl p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-800">Portfolio Outcome Distribution</span>
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                Approved / Settled ({settledOrApproved})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-sky-500" />
                Submitted / In Review ({Math.max(0, totalClaims - settledOrApproved - queryOrDocs - rejectedCount)})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
                Queries / Docs ({queryOrDocs})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
                Rejected ({rejectedCount})
              </span>
            </div>
          </div>
          <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden flex">
            <div
              className="bg-emerald-500 transition-all duration-300"
              style={{ width: `${(settledOrApproved / Math.max(1, totalClaims)) * 100}%` }}
            />
            <div
              className="bg-sky-500 transition-all duration-300"
              style={{
                width: `${(Math.max(0, totalClaims - settledOrApproved - queryOrDocs - rejectedCount) / Math.max(1, totalClaims)) * 100}%`,
              }}
            />
            <div
              className="bg-amber-400 transition-all duration-300"
              style={{ width: `${(queryOrDocs / Math.max(1, totalClaims)) * 100}%` }}
            />
            <div
              className="bg-rose-500 transition-all duration-300"
              style={{ width: `${(rejectedCount / Math.max(1, totalClaims)) * 100}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="bg-white/86 backdrop-blur-sm border border-slate-200/80 rounded-2xl p-4 overflow-hidden relative">
            <div className="h-1 bg-slate-300 -mx-4 -mt-4 mb-3" />
            <div className="text-xs text-slate-500">Total Demo Claims</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {totalClaims}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Synthetic dataset</div>
          </div>

          <div className="bg-white/86 backdrop-blur-sm border border-slate-200/80 rounded-2xl p-4 overflow-hidden">
            <div className="h-1 bg-emerald-500 -mx-4 -mt-4 mb-3" />
            <div className="text-xs text-slate-500">Approved / Settled</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-emerald-700 mt-1">
              {settledOrApproved}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              {Math.round((settledOrApproved / Math.max(1, totalClaims)) * 100)}% of claims
            </div>
          </div>

          <div className="bg-white/86 backdrop-blur-sm border border-slate-200/80 rounded-2xl p-4 overflow-hidden">
            <div className="h-1 bg-amber-400 -mx-4 -mt-4 mb-3" />
            <div className="text-xs text-slate-500">Queries / Docs Pending</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-amber-700 mt-1">
              {queryOrDocs}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Requires billing action</div>
          </div>

          <div className="bg-white/86 backdrop-blur-sm border border-slate-200/80 rounded-2xl p-4 overflow-hidden">
            <div className="h-1 bg-rose-500 -mx-4 -mt-4 mb-3" />
            <div className="text-xs text-slate-500">Rejected Claims</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-rose-700 mt-1">
              {rejectedCount}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              {((rejectedCount / Math.max(1, totalClaims)) * 100).toFixed(1)}% denial rate
            </div>
          </div>

          <div className="bg-white/86 backdrop-blur-sm border border-slate-200/80 rounded-2xl p-4 overflow-hidden">
            <div className="h-1 bg-sky-500 -mx-4 -mt-4 mb-3" />
            <div className="text-xs text-slate-500">Avg Settlement Time</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-sky-700 mt-1">
              {avgSettlementHrs}h
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Across all channels</div>
          </div>

          <div className="bg-white/86 backdrop-blur-sm border border-slate-200/80 rounded-2xl p-4 overflow-hidden">
            <div className="h-1 bg-indigo-500 -mx-4 -mt-4 mb-3" />
            <div className="text-xs text-slate-500">Avg EHR Completeness</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {avgEhrScore}/100
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Structured readiness</div>
          </div>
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
          onClick={() => onNavigate('consent')}
          className="text-left bg-white/86 backdrop-blur-sm border border-slate-200/80 hover:border-emerald-300 hover:shadow-sm rounded-2xl p-4 transition-all cursor-pointer group"
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
            <ShieldCheck className="w-4.5 h-4.5 text-emerald-600" />
          </div>
          <div className="text-sm font-semibold text-slate-900">ABDM / ABHA Consent Sim</div>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            Walk through the 7-step ABHA consent request, approval, exchange, and revocation trail.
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
            Upload bills or summaries, extract fields, flag discrepancies, and review before use.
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
                Recent Synthetic Claim Queue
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
              {claims.slice(0, 6).map((c) => {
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
              <span className="text-xs font-mono font-semibold text-blue-700">
                {selectedClaim.claimId}
              </span>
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
              Journey Tracker
            </button>
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
            >
              <MessageSquareText className="w-3.5 h-3.5" />
              Ask Assistant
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
              Macro industry context kept separate from the 500 synthetic claim-level demo records above.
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
