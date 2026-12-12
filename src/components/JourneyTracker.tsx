import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileWarning,
  Lock,
  Search,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type {
  ClaimBillingLedger,
  ClaimRecord,
  ClaimStatus,
  InsurerQueryRecord,
  MasterPatientProfile,
  NavModuleId,
  SavedRoomAdmissionRecord,
  UserRole,
} from '../types/claims';
import { build16StageClaimJourney } from '../utils/masterStore';
import { ROLE_PERMISSIONS } from '../utils/rbac';

interface JourneyTrackerProps {
  role?: UserRole;
  claims: ClaimRecord[];
  patients?: MasterPatientProfile[];
  roomAdmissions?: SavedRoomAdmissionRecord[];
  ledgersByClaim?: Record<string, ClaimBillingLedger>;
  queries?: InsurerQueryRecord[];
  selectedClaimId: string;
  onSelectClaimId: (id: string) => void;
  onUpdateClaimStatus: (claimId: string, newStatus: ClaimStatus) => void;
  onNavigate?: (module: NavModuleId) => void;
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

export function JourneyTracker({
  role = 'Hospital Administrator',
  claims,
  patients = [],
  roomAdmissions = [],
  ledgersByClaim = {},
  queries = [],
  selectedClaimId,
  onSelectClaimId,
  onUpdateClaimStatus,
  onNavigate,
}: JourneyTrackerProps) {
  const perms = ROLE_PERMISSIONS[role];
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ClaimStatus>('All');
  const [stageError, setStageError] = useState<string | null>(null);

  const matchingClaims = claims.filter((c) => {
    if (statusFilter !== 'All' && c.outcome !== statusFilter) return false;
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      c.claimId.toLowerCase().includes(q) ||
      c.patientName.toLowerCase().includes(q) ||
      c.hospitalName.toLowerCase().includes(q) ||
      c.insurerName.toLowerCase().includes(q)
    );
  });

  const activeClaim =
    claims.find((c) => c.claimId === selectedClaimId) ?? matchingClaims[0] ?? claims[0];

  const linkedPatient = useMemo(
    () =>
      patients.find(
        (p) =>
          p.linkedClaimIds.includes(activeClaim.claimId) ||
          p.patientDemoId === activeClaim.patientDemoId
      ),
    [patients, activeClaim]
  );

  const linkedAdmission = useMemo(
    () =>
      roomAdmissions.find(
        (a) =>
          a.linkedClaimId === activeClaim.claimId ||
          a.patientDemoId === activeClaim.patientDemoId
      ),
    [roomAdmissions, activeClaim]
  );

  const stages16 = useMemo(
    () =>
      build16StageClaimJourney({
        claim: activeClaim,
        patient: linkedPatient,
        admission: linkedAdmission,
        ledger: ledgersByClaim[activeClaim.claimId],
        queries,
      }),
    [activeClaim, linkedPatient, linkedAdmission, ledgersByClaim, queries]
  );

  const completedCount = stages16.filter((s) => s.status === 'Completed').length;
  const blockedCount = stages16.filter((s) => s.status === 'Blocked').length;

  const canModifyStatusTo = (nextStatus: ClaimStatus): { allowed: boolean; reason?: string } => {
    if (nextStatus === 'Submitted') {
      if (!perms.canSubmitClaim) {
        return { allowed: false, reason: `Role "${role}" is not permitted to submit claims.` };
      }
      if (activeClaim.consentStatus !== 'Granted') {
        return {
          allowed: false,
          reason: 'Cannot complete claim submission until ABDM consent is Granted (Stage 5).',
        };
      }
    }
    if (
      nextStatus === 'Approved' ||
      nextStatus === 'Partially approved' ||
      nextStatus === 'Rejected' ||
      nextStatus === 'Query raised' ||
      nextStatus === 'Additional documents required' ||
      nextStatus === 'Under review'
    ) {
      if (!perms.canApproveOrRejectClaim && !perms.canRaiseOrDecideInsurerQuery) {
        return {
          allowed: false,
          reason: `Role "${role}" cannot record insurer adjudication decisions.`,
        };
      }
      if (
        (nextStatus === 'Approved' || nextStatus === 'Partially approved') &&
        (activeClaim.missingDocuments.length > 0 ||
          (linkedPatient && !linkedPatient.clinicalVerified))
      ) {
        return {
          allowed: false,
          reason:
            'Stage 7 Clinical Documentation is incomplete (missing documents or clinician sign-off). Resolve before approving.',
        };
      }
    }
    if (nextStatus === 'Settled') {
      if (!perms.canRecordSettlement && !perms.canApproveOrRejectClaim) {
        return { allowed: false, reason: `Role "${role}" cannot mark settlement.` };
      }
      const openQ = queries.filter(
        (q) => q.claimId === activeClaim.claimId && (q.status === 'Open' || q.status === 'Escalated')
      );
      if (openQ.length > 0) {
        return {
          allowed: false,
          reason: `Stage 11 Insurer Review is blocked by ${openQ.length} open query(s). Resolve queries before settlement.`,
        };
      }
    }
    return { allowed: true };
  };

  const handleStatusSelect = (nextStatus: ClaimStatus) => {
    const check = canModifyStatusTo(nextStatus);
    if (!check.allowed) {
      setStageError(check.reason || 'Condition not satisfied for this transition.');
      return;
    }
    setStageError(null);
    onUpdateClaimStatus(activeClaim.claimId, nextStatus);
  };

  const renderStatusIndicator = (status: ClaimStatus) => {
    if (status === 'Settled' || status === 'Approved') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {status}
        </span>
      );
    }
    if (
      status === 'Partially approved' ||
      status === 'Query raised' ||
      status === 'Additional documents required'
    ) {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {status}
        </span>
      );
    }
    if (status === 'Rejected') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700">
          <XCircle className="w-4 h-4 shrink-0" />
          {status}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
        <Clock className="w-4 h-4 shrink-0" />
        {status}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 mb-1">
            Condition-Gated End-to-End Lifecycle · DEMO / SIMULATION
          </p>
          <h2 className="text-2xl font-semibold text-slate-900">
            16-Stage Claim Journey Tracker
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Connected across registration, insurance verification, room allocation, ABDM consent, Stage 7 clinical verification, billing, Stage 11 insurer review, queries, settlement, and closure.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[230px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search Claim ID, Patient, Insurer..."
              className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <select
            aria-label="Filter claims by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | ClaimStatus)}
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Claim Search Results List (4 cols) */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 pb-2 border-b border-slate-200">
            <span>Matching Claims</span>
            <span className="font-mono tabular-nums">{matchingClaims.length}</span>
          </div>

          <div className="max-h-[680px] overflow-y-auto divide-y divide-slate-100">
            {matchingClaims.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No claims match your search.
              </div>
            ) : (
              matchingClaims.slice(0, 30).map((c) => {
                const isSelected = c.claimId === activeClaim.claimId;
                return (
                  <button
                    key={c.claimId}
                    type="button"
                    onClick={() => {
                      setStageError(null);
                      onSelectClaimId(c.claimId);
                    }}
                    className={`w-full text-left py-3 px-2.5 rounded-lg transition-colors cursor-pointer ${
                      isSelected ? 'bg-blue-50 border border-blue-200' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-semibold text-slate-900">
                        {c.claimId}
                      </span>
                      {renderStatusIndicator(c.outcome)}
                    </div>
                    <div className="text-xs text-slate-700 mt-1 truncate">
                      {c.patientName} · {c.procedureSummary}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {c.hospitalName} · ₹{c.claimedInr.toLocaleString('en-IN')}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: 16-Stage Visual Timeline (8 cols) */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-base font-mono font-semibold text-slate-900">
                  {activeClaim.claimId}
                </span>
                {renderStatusIndicator(activeClaim.outcome)}
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                  {completedCount}/16 stages completed · {blockedCount} blocked
                </span>
              </div>
              <div className="text-xs text-slate-600 mt-1">
                {activeClaim.patientName} ({linkedPatient?.patientId || activeClaim.patientDemoId}) ·{' '}
                {activeClaim.hospitalName} · {activeClaim.insurerName}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="demo-status-update" className="text-xs text-slate-500">
                Workflow Transition ({role}):
              </label>
              <select
                id="demo-status-update"
                value={activeClaim.outcome}
                onChange={(e) => handleStatusSelect(e.target.value as ClaimStatus)}
                className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
              >
                {ALL_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {stageError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
              <div>
                <strong>Stage Gate Blocked:</strong> {stageError}
              </div>
            </div>
          )}

          <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200 text-[11px] text-sky-950 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Condition-Gated Rule:</strong> Stages never mark Complete automatically if consent, clinical sign-off (Stage 7), required docs, or insurer queries (Stage 11) remain incomplete.
            </span>
            {onNavigate && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('documents')}
                  className="font-semibold text-sky-800 hover:underline cursor-pointer"
                >
                  Open Docs →
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('billing')}
                  className="font-semibold text-sky-800 hover:underline cursor-pointer"
                >
                  Open Billing & Queries →
                </button>
              </div>
            )}
          </div>

          <div className="space-y-3.5">
            {stages16.map((stage) => {
              const isCompleted = stage.status === 'Completed';
              const isBlocked = stage.status === 'Blocked';
              const isProgress = stage.status === 'In Progress';

              return (
                <div
                  key={stage.stageNumber}
                  className={`p-4 rounded-xl border ${
                    isBlocked
                      ? 'bg-amber-50/70 border-amber-300'
                      : isProgress
                      ? 'bg-blue-50/50 border-blue-200'
                      : isCompleted
                      ? 'bg-emerald-50/30 border-emerald-200/80'
                      : 'bg-slate-50/60 border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2.5">
                      {isCompleted ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : isBlocked ? (
                        <FileWarning className="w-4 h-4 text-amber-600 shrink-0" />
                      ) : isProgress ? (
                        <Clock className="w-4 h-4 text-blue-600 shrink-0" />
                      ) : (
                        <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span className="text-sm font-semibold text-slate-900">
                        {stage.stageNumber}. {stage.stageName}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-xs">
                      <span className="font-mono text-slate-500">
                        Due {stage.dueDate} · Done {stage.completionDate}
                      </span>
                      <span
                        className={`font-semibold px-2 py-0.5 rounded ${
                          isCompleted
                            ? 'bg-emerald-100 text-emerald-800'
                            : isBlocked
                            ? 'bg-amber-100 text-amber-800'
                            : isProgress
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {stage.status}
                      </span>
                    </div>
                  </div>

                  {stage.blockerReason && (
                    <div className="mb-2 text-[11px] font-semibold text-amber-900 bg-amber-100/70 px-2.5 py-1 rounded">
                      Blocker: {stage.blockerReason}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-2 border-t border-slate-200/70">
                    <div>
                      <div className="text-slate-500">Responsible Dept / User</div>
                      <div className="font-medium text-slate-800 mt-0.5">
                        {stage.responsibleDept} ({stage.assignedUser})
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Required Documents</div>
                      <div className="font-medium text-slate-800 mt-0.5">
                        {stage.requiredDocuments.length > 0
                          ? stage.requiredDocuments.join(', ')
                          : 'None'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Pending Tasks</div>
                      <div className="font-medium text-slate-800 mt-0.5">
                        {stage.pendingTasks.length > 0 ? stage.pendingTasks.join('; ') : 'Cleared'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Next Action</div>
                      <div className="font-medium text-blue-800 mt-0.5">{stage.nextAction}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
