import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  AnomalyRiskLevel,
  ClaimAnomalyFlag,
  HumanReviewDecision,
} from '../types/claims';

interface AnomalyDetectionProps {
  anomalies: ClaimAnomalyFlag[];
  onRecordHumanDecision: (flagId: string, decision: HumanReviewDecision, note?: string) => void;
  onInspectClaimJourney: (claimId: string) => void;
}

export function AnomalyDetection({
  anomalies,
  onRecordHumanDecision,
  onInspectClaimJourney,
}: AnomalyDetectionProps) {
  const [riskFilter, setRiskFilter] = useState<'All' | AnomalyRiskLevel>('All');
  const [decisionFilter, setDecisionFilter] = useState<'All' | HumanReviewDecision>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredFlags = anomalies.filter((f) => {
    if (riskFilter !== 'All' && f.riskLevel !== riskFilter) return false;
    if (decisionFilter !== 'All' && f.humanDecision !== decisionFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      f.claimId.toLowerCase().includes(q) ||
      f.riskCategory.toLowerCase().includes(q) ||
      f.reason.toLowerCase().includes(q)
    );
  });

  const highCount = anomalies.filter((a) => a.riskLevel === 'High').length;
  const mediumCount = anomalies.filter((a) => a.riskLevel === 'Medium').length;
  const clearedCount = anomalies.filter(
    (a) => a.humanDecision === 'Cleared by Reviewer'
  ).length;
  const verificationCount = anomalies.filter(
    (a) => a.humanDecision === 'Escalated for Verification'
  ).length;
  const confirmedCount = anomalies.filter(
    (a) => a.humanDecision === 'Confirmed Documentation Issue'
  ).length;
  const pendingReviewCount = anomalies.filter(
    (a) => a.humanDecision === 'Pending Human Review'
  ).length;

  const renderRiskBadge = (level: AnomalyRiskLevel) => {
    if (level === 'High') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          High Risk
        </span>
      );
    }
    if (level === 'Medium') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          Medium Risk
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700">
        <Info className="w-4 h-4 shrink-0" />
        Low Risk
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Mandatory Human-in-the-Loop Governance Notice */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-amber-950">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <strong>Human Oversight Mandate:</strong> AI anomaly flags highlight statistical or documentation irregularities for verification only.{' '}
          <strong>AI flags never automatically result in fraud accusations, claim rejection, or denial.</strong> All adverse or final decisions require an authorised human reviewer.
        </div>
      </div>

      {/* Summary Counts */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4">
          <div className="text-[11px] text-slate-500">High / Medium Risk</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-rose-700 mt-1">
            {highCount} <span className="text-xs font-normal text-amber-700">/ {mediumCount} med</span>
          </div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4">
          <div className="text-[11px] text-slate-500">Pending Review</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
            {pendingReviewCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4">
          <div className="text-[11px] text-slate-500">Cleared Flags</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-emerald-700 mt-1">
            {clearedCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4">
          <div className="text-[11px] text-slate-500">Verification Requested</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-amber-700 mt-1">
            {verificationCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4">
          <div className="text-[11px] text-slate-500">Confirmed Discrepancy</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-rose-700 mt-1">
            {confirmedCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4">
          <div className="text-[11px] text-slate-500">Total Flags</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-sky-700 mt-1">
            {anomalies.length}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
            {(['All', 'High', 'Medium', 'Low'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setRiskFilter(level)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  riskFilter === level
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {level === 'All' ? `All Risk (${anomalies.length})` : `${level} Risk`}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by human review decision"
            value={decisionFilter}
            onChange={(e) => setDecisionFilter(e.target.value as 'All' | HumanReviewDecision)}
            className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
          >
            <option value="All">All Review Decisions</option>
            <option value="Pending Human Review">Pending Human Review ({pendingReviewCount})</option>
            <option value="Cleared by Reviewer">Cleared by Reviewer ({clearedCount})</option>
            <option value="Escalated for Verification">Request Verification ({verificationCount})</option>
            <option value="Confirmed Documentation Issue">Confirm Discrepancy ({confirmedCount})</option>
          </select>
        </div>

        <div className="relative min-w-[230px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Claim ID or pattern..."
            className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600"
          />
        </div>
      </div>

      {/* Anomaly Flag Cards */}
      <div className="space-y-4">
        {filteredFlags.length === 0 ? (
          <div className="bg-white border border-slate-200/80 rounded-2xl p-10 text-center text-sm text-slate-500">
            No anomaly flags match your current filter.
          </div>
        ) : (
          filteredFlags.map((flag) => {
            const isCleared = flag.humanDecision === 'Cleared by Reviewer';
            const isVerification = flag.humanDecision === 'Escalated for Verification';
            const isConfirmed = flag.humanDecision === 'Confirmed Documentation Issue';

            return (
              <div
                key={flag.flagId}
                className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      {renderRiskBadge(flag.riskLevel)}
                      <span className="text-sm font-semibold text-slate-900">
                        {flag.riskCategory}
                      </span>
                      <button
                        type="button"
                        onClick={() => onInspectClaimJourney(flag.claimId)}
                        className="text-xs font-mono font-semibold text-sky-700 hover:underline cursor-pointer"
                      >
                        {flag.claimId} →
                      </button>
                    </div>
                    <p className="text-xs text-slate-700 mt-1.5 leading-relaxed">{flag.reason}</p>
                  </div>

                  <div className="text-xs font-medium shrink-0">
                    {isCleared ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                        <CheckCircle2 className="w-4 h-4" />
                        Cleared by Reviewer
                      </span>
                    ) : isVerification ? (
                      <span className="inline-flex items-center gap-1.5 text-amber-700 font-semibold">
                        <ShieldCheck className="w-4 h-4" />
                        Verification Requested
                      </span>
                    ) : isConfirmed ? (
                      <span className="inline-flex items-center gap-1.5 text-rose-700 font-semibold">
                        <ShieldAlert className="w-4 h-4" />
                        Confirmed Discrepancy
                      </span>
                    ) : (
                      <span className="text-slate-500">Pending Human Review</span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <div className="text-slate-500 mb-1">Relevant Fields Inspected</div>
                    <div className="font-mono text-slate-800">
                      {flag.relevantFields.join(' · ')}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 mb-1">Suggested Human Verification</div>
                    <div className="text-slate-800">{flag.suggestedVerification}</div>
                  </div>
                </div>

                {flag.reviewerNote && (
                  <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700">
                    <span className="font-semibold text-slate-900">Reviewer Note: </span>
                    {flag.reviewerNote}
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[11px] text-slate-500">
                    Authorised Human Reviewer Decision (recorded in Audit Log):
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onRecordHumanDecision(
                          flag.flagId,
                          'Cleared by Reviewer',
                          'Human reviewer verified billing/coding and cleared anomaly flag.'
                        )
                      }
                      className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        isCleared
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      }`}
                    >
                      Clear Flag
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onRecordHumanDecision(
                          flag.flagId,
                          'Escalated for Verification',
                          'Sent to hospital billing team for supporting document verification.'
                        )
                      }
                      className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        isVerification
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                      }`}
                    >
                      Request Verification
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onRecordHumanDecision(
                          flag.flagId,
                          'Confirmed Documentation Issue',
                          'Confirmed discrepancy requiring formal claim adjustment/query.'
                        )
                      }
                      className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        isConfirmed
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'border-rose-200 bg-rose-50/70 text-rose-800 hover:bg-rose-100'
                      }`}
                    >
                      Confirm Discrepancy
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
