import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import type { ClaimRecord, ReadinessWeights } from '../types/claims';

interface ReadinessCheckerProps {
  claims: ClaimRecord[];
  selectedClaimId: string;
  onSelectClaimId: (id: string) => void;
  weights: ReadinessWeights;
  onUpdateWeights: (weights: ReadinessWeights) => void;
  onRecordAudit: (action: string, targetId: string, details: string) => void;
}

interface ReadinessCriterion {
  key: keyof ReadinessWeights;
  label: string;
  description: string;
  completed: boolean;
  inconsistency?: string;
  actionHint: string;
}

export function ReadinessChecker({
  claims,
  selectedClaimId,
  onSelectClaimId,
  weights,
  onUpdateWeights,
  onRecordAudit,
}: ReadinessCheckerProps) {
  const activeClaim = claims.find((c) => c.claimId === selectedClaimId) ?? claims[0];

  const [overrideChecks, setOverrideChecks] = useState<Partial<Record<keyof ReadinessWeights, boolean>>>({});
  const [showWeightsEditor, setShowWeightsEditor] = useState(false);

  const handleSelectClaim = (id: string) => {
    setOverrideChecks({});
    onSelectClaimId(id);
  };

  const criteria: ReadinessCriterion[] = useMemo(() => {
    const missingLower = activeClaim.missingDocuments.map((d) => d.toLowerCase());
    const hasDischarge = !missingLower.some((d) => d.includes('discharge'));
    const hasInvestigations = !missingLower.some(
      (d) => d.includes('investigation') || d.includes('usg') || d.includes('report')
    );
    const hasSupporting = activeClaim.missingDocuments.length === 0;
    const datesConsistent = activeClaim.dischargeDate >= activeClaim.admissionDate;

    const baseList: ReadinessCriterion[] = [
      {
        key: 'patientPolicy',
        label: 'Patient & Policy Information',
        description: `Demo ID ${activeClaim.patientDemoId} · ${activeClaim.insurerName}`,
        completed: overrideChecks.patientPolicy ?? Boolean(activeClaim.patientDemoId && activeClaim.insurerName),
        actionHint: 'Verify beneficiary policy ID and ABHA linkage status.',
      },
      {
        key: 'hospitalDetails',
        label: 'Hospital Details & Registry Metadata',
        description: `${activeClaim.hospitalName} (${activeClaim.cityState})`,
        completed: overrideChecks.hospitalDetails ?? Boolean(activeClaim.hospitalName && activeClaim.state),
        actionHint: 'Confirm hospital HFR / network empanelment details.',
      },
      {
        key: 'admissionDischarge',
        label: 'Admission & Discharge Dates',
        description: `${activeClaim.admissionDate} to ${activeClaim.dischargeDate}`,
        completed: overrideChecks.admissionDischarge ?? datesConsistent,
        inconsistency: !datesConsistent
          ? 'Discharge date appears earlier than admission date.'
          : undefined,
        actionHint: 'Align admission and discharge timestamps across bill and summary.',
      },
      {
        key: 'diagnosisProcedure',
        label: 'Diagnosis & Procedure Coding',
        description: `ICD-10: ${activeClaim.icd10Code} · ${activeClaim.procedureSummary}`,
        completed:
          overrideChecks.diagnosisProcedure ??
          (Boolean(activeClaim.icd10Code) &&
            !activeClaim.procedureSummary.toLowerCase().includes('mismatch')),
        inconsistency: activeClaim.procedureSummary.toLowerCase().includes('mismatch')
          ? 'Documented procedure conflicts with primary ICD-10 diagnosis category.'
          : undefined,
        actionHint: 'Confirm ICD-10 and SNOMED-CT coding with treating physician.',
      },
      {
        key: 'dischargeSummary',
        label: 'Signed Discharge Summary',
        description: 'Clinical course, vitals at discharge & follow-up advice',
        completed: overrideChecks.dischargeSummary ?? hasDischarge,
        actionHint: 'Upload physician-signed inpatient discharge summary.',
      },
      {
        key: 'itemisedBill',
        label: 'Itemised Hospital Bill',
        description: `Billed amount: ₹${activeClaim.claimedInr.toLocaleString('en-IN')}`,
        completed: overrideChecks.itemisedBill ?? activeClaim.claimedInr > 0,
        actionHint: 'Attach full itemised breakup separating non-medical consumables.',
      },
      {
        key: 'investigationReports',
        label: 'Investigation & Diagnostic Reports',
        description: 'Pathology, imaging (USG/ECG/CT) & lab attachments',
        completed: overrideChecks.investigationReports ?? hasInvestigations,
        actionHint: 'Attach diagnostic reports supporting inpatient admission.',
      },
      {
        key: 'preAuthReference',
        label: 'Pre-Authorisation Reference',
        description: `Reference: ${activeClaim.preAuthReference}`,
        completed:
          overrideChecks.preAuthReference ??
          (Boolean(activeClaim.preAuthReference) && activeClaim.preAuthReference !== 'Pending'),
        actionHint: 'Enter approved cashless pre-authorisation tracking number.',
      },
      {
        key: 'supportingDocs',
        label: 'Required Supporting Documents & Consent',
        description: `ABDM Consent: ${activeClaim.consentStatus}`,
        completed:
          overrideChecks.supportingDocs ?? (hasSupporting && activeClaim.consentStatus === 'Granted'),
        inconsistency:
          activeClaim.consentStatus !== 'Granted'
            ? `ABDM consent is "${activeClaim.consentStatus}" — record exchange requires patient approval.`
            : undefined,
        actionHint: 'Complete ABDM consent request and attach pending implant/ID proofs.',
      },
    ];

    return baseList;
  }, [activeClaim, overrideChecks]);

  const totalWeight = Object.values(weights).reduce((s, w) => s + w, 0) || 1;
  const weightedEarned = criteria.reduce(
    (s, item) => s + (item.completed ? weights[item.key] : 0),
    0
  );
  const readinessScore = Math.round((weightedEarned / totalWeight) * 100);

  const completedItems = criteria.filter((c) => c.completed);
  const missingItems = criteria.filter((c) => !c.completed);
  const inconsistencies = criteria.filter((c) => Boolean(c.inconsistency));

  const toggleItem = (key: keyof ReadinessWeights, currentVal: boolean) => {
    setOverrideChecks((prev) => ({ ...prev, [key]: !currentVal }));
  };

  return (
    <div className="space-y-6">
      {/* Important Disclaimer Banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3 text-xs text-blue-950">
        <Info className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
        <div>
          <strong>Documentation Readiness Only:</strong> This 0–100 score measures how complete and consistent your paperwork is prior to submission. It{' '}
          <strong>never represents the probability of claim approval</strong>; final coverage decisions belong solely to the authorised insurer.
        </div>
      </div>

      {/* Claim Selector & Weight Toggle */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <label htmlFor="readiness-claim-select" className="text-xs font-semibold text-slate-700 whitespace-nowrap">
            Select Claim to Assess
          </label>
          <select
            id="readiness-claim-select"
            value={activeClaim.claimId}
            onChange={(e) => handleSelectClaim(e.target.value)}
            className="w-full max-w-xl px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
          >
            {claims.slice(0, 60).map((c) => (
              <option key={c.claimId} value={c.claimId}>
                {c.claimId} · {c.patientName} · {c.procedureSummary} ({c.outcome})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowWeightsEditor((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {showWeightsEditor ? 'Hide Scoring Weights' : 'Configure Scoring Weights'}
          </button>
          <button
            type="button"
            onClick={() =>
              onRecordAudit(
                'Readiness Assessment Saved',
                activeClaim.claimId,
                `Documentation readiness score ${readinessScore}/100 (${missingItems.length} missing items).`
              )
            }
            className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 cursor-pointer"
          >
            Log Assessment
          </button>
        </div>
      </div>

      {/* Configurable Weights Editor */}
      {showWeightsEditor && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Configurable Documentation Scoring Weights
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Formula: Readiness Score = Round( (Sum of Completed Item Weights / Total Weight {totalWeight}) × 100 )
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {criteria.map((c) => (
              <div key={c.key} className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-800">{c.label}</span>
                  <span className="font-mono tabular-nums font-semibold text-blue-700">
                    Weight: {weights[c.key]}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={25}
                  step={1}
                  value={weights[c.key]}
                  onChange={(e) =>
                    onUpdateWeights({
                      ...weights,
                      [c.key]: Number(e.target.value),
                    })
                  }
                  className="w-full accent-blue-700 cursor-pointer"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Score Overview + Interactive Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Score Gauge & Breakdown (4 cols) */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="text-center pb-5 border-b border-slate-200">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              Documentation Readiness Score
            </div>
            <div className="relative w-32 h-32 mx-auto flex items-center justify-center">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" aria-hidden="true">
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="#F1F5F9"
                  strokeWidth="9"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke={
                    readinessScore >= 85
                      ? '#10B981'
                      : readinessScore >= 60
                      ? '#F59E0B'
                      : '#E11D48'
                  }
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 42}
                  strokeDashoffset={2 * Math.PI * 42 * (1 - readinessScore / 100)}
                  className="transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span
                  className={`text-3xl font-bold font-mono tabular-nums ${
                    readinessScore >= 85
                      ? 'text-emerald-700'
                      : readinessScore >= 60
                      ? 'text-amber-600'
                      : 'text-rose-700'
                  }`}
                >
                  {readinessScore}
                </span>
                <span className="text-[11px] text-slate-400 font-medium">/ 100</span>
              </div>
            </div>
            <div className="mt-3 text-xs font-medium text-slate-700">
              {readinessScore >= 85
                ? 'Documentation Complete for Pre-Submission'
                : readinessScore >= 60
                ? 'Partial Readiness · Action Recommended'
                : 'Incomplete Documentation · High Query Risk'}
            </div>
            <p className="mt-2 text-[11px] text-slate-500 font-mono tabular-nums">
              Earned {weightedEarned} / {totalWeight} weighted points
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">Completed Requirements</span>
              <span className="font-mono font-semibold text-emerald-700">
                {completedItems.length} / {criteria.length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Missing Requirements</span>
              <span className="font-mono font-semibold text-rose-700">
                {missingItems.length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Documentation Inconsistencies</span>
              <span className="font-mono font-semibold text-amber-700">
                {inconsistencies.length}
              </span>
            </div>
          </div>

          {missingItems.length > 0 && (
            <div className="pt-4 border-t border-slate-200 space-y-2">
              <div className="text-xs font-semibold text-slate-900">
                Recommended Corrective Actions
              </div>
              <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                {missingItems.map((m) => (
                  <li key={m.key}>{m.actionHint}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Right: 9-Point Evaluative Checklist (8 cols) */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">
              9-Point Documentation Readiness Audit (Click any row to simulate fix)
            </h3>
            <span className="text-xs text-slate-500">Transparent weighted checklist</span>
          </div>

          <div className="divide-y divide-slate-100">
            {criteria.map((item) => (
              <div
                key={item.key}
                onClick={() => toggleItem(item.key, item.completed)}
                className="py-3.5 px-2 rounded-lg hover:bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition-colors"
              >
                <div className="flex items-start gap-3">
                  {item.completed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="text-xs font-semibold text-slate-900">{item.label}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{item.description}</div>
                    {item.inconsistency && (
                      <div className="mt-1 inline-flex items-center gap-1.5 text-xs text-amber-800 font-medium">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        {item.inconsistency}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0 pl-7 sm:pl-0">
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    +{item.completed ? weights[item.key] : 0}/{weights[item.key]} pts
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      item.completed ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {item.completed ? 'Complete' : 'Missing'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
