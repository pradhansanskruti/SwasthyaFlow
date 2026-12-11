import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileWarning,
  Search,
  XCircle,
} from 'lucide-react';
import type { ClaimRecord, ClaimStatus } from '../types/claims';

interface JourneyTrackerProps {
  claims: ClaimRecord[];
  selectedClaimId: string;
  onSelectClaimId: (id: string) => void;
  onUpdateClaimStatus: (claimId: string, newStatus: ClaimStatus) => void;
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
  claims,
  selectedClaimId,
  onSelectClaimId,
  onUpdateClaimStatus,
}: JourneyTrackerProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ClaimStatus>('All');

  const matchingClaims = claims.filter((c) => {
    if (statusFilter !== 'All' && c.outcome !== statusFilter) return false;
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      c.claimId.toLowerCase().includes(q) ||
      c.patientName.toLowerCase().includes(q) ||
      c.hospitalName.toLowerCase().includes(q)
    );
  });

  const activeClaim =
    claims.find((c) => c.claimId === selectedClaimId) ?? matchingClaims[0] ?? claims[0];

  const renderStatusIndicator = (status: ClaimStatus) => {
    if (status === 'Settled' || status === 'Approved') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {status}
        </span>
      );
    }
    if (status === 'Partially approved' || status === 'Query raised' || status === 'Additional documents required') {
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
            End-to-End Lifecycle Visibility
          </p>
          <h2 className="text-2xl font-semibold text-slate-900">Claim Journey Tracker</h2>
          <p className="text-sm text-slate-600 mt-1">
            Search any Claim ID across the 500-claim demo store to inspect all 8 stages from registration to final settlement.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[230px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search Claim ID (e.g. 0103)..."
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

          <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-100">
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
                    onClick={() => onSelectClaimId(c.claimId)}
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

        {/* Right: 8-Stage Visual Timeline (8 cols) */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-base font-mono font-semibold text-slate-900">
                  {activeClaim.claimId}
                </span>
                {renderStatusIndicator(activeClaim.outcome)}
              </div>
              <div className="text-xs text-slate-600 mt-1">
                {activeClaim.patientName} · {activeClaim.hospitalName} ({activeClaim.cityState}) ·{' '}
                {activeClaim.insurerName}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="demo-status-update" className="text-xs text-slate-500">
                Simulate Stage Update:
              </label>
              <select
                id="demo-status-update"
                value={activeClaim.outcome}
                onChange={(e) =>
                  onUpdateClaimStatus(activeClaim.claimId, e.target.value as ClaimStatus)
                }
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

          <div className="space-y-4">
            {activeClaim.journeyStages.map((stage) => {
              const isCompleted = stage.status === 'Completed';
              const isBlocked = stage.status === 'Blocked';
              const isProgress = stage.status === 'In Progress';

              return (
                <div
                  key={stage.stageNumber}
                  className={`p-4 rounded-xl border ${
                    isBlocked
                      ? 'bg-amber-50/60 border-amber-200'
                      : isProgress
                      ? 'bg-blue-50/50 border-blue-200'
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
                        <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span className="text-sm font-semibold text-slate-900">
                        {stage.stageNumber}. {stage.stageName}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-xs">
                      <span className="font-mono text-slate-500">{stage.timestamp}</span>
                      <span
                        className={`font-semibold ${
                          isCompleted
                            ? 'text-emerald-700'
                            : isBlocked
                            ? 'text-amber-700'
                            : isProgress
                            ? 'text-blue-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {stage.status}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-2 border-t border-slate-200/70">
                    <div>
                      <div className="text-slate-500">Responsible Dept</div>
                      <div className="font-medium text-slate-800 mt-0.5">
                        {stage.responsibleDept}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Pending Action</div>
                      <div className="font-medium text-slate-800 mt-0.5">
                        {stage.pendingAction}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Delay Reason</div>
                      <div className="font-medium text-slate-800 mt-0.5">
                        {stage.delayReason}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Next Recommended Step</div>
                      <div className="font-medium text-blue-800 mt-0.5">
                        {stage.nextRecommendedStep}
                      </div>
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
