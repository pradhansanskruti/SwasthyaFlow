import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Info,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { AbdmFlowSimulator } from './AbdmFlowSimulator';
import { FhirExplorer } from './FhirExplorer';
import type { ClinicalCasePreset } from '../data/claimsData';
import type { ClaimRecord, ConsentEvent, ConsentStatus } from '../types/claims';

interface AbdmConsentSimulatorProps {
  claims: ClaimRecord[];
  selectedClaimId: string;
  onSelectClaimId: (id: string) => void;
  onUpdateConsent: (claimId: string, newStatus: ConsentStatus, actionLabel: string) => void;
  onSendCaseToAdjudicator: (preset: ClinicalCasePreset) => void;
}

const SEVEN_JOURNEY_STEPS = [
  {
    step: 1,
    title: '1. Patient holds an ABHA identifier',
    detail:
      'Registration creates a 14-digit ABHA ID (synthetic demo format: 91-XXXX-XXXX-XXXX). Important: Having an ABHA ID alone NEVER grants record access.',
  },
  {
    step: 2,
    title: '2. Hospital requests access to relevant health info',
    detail:
      'Hospital (HIP) sends a time-bound, purpose-limited request specifying exact documents (e.g., Discharge Summary & Lab Reports).',
  },
  {
    step: 3,
    title: '3. Patient reviews the consent request',
    detail:
      'Patient inspects who is requesting data, the purpose (Claims Processing), date range, and expiry before deciding.',
  },
  {
    step: 4,
    title: '4. Patient grants or denies consent',
    detail:
      'Consent is strictly opt-in. Patient can approve or deny without affecting emergency stabilization.',
  },
  {
    step: 5,
    title: '5. Permitted information is exchanged',
    detail:
      'Only the approved HL7 FHIR artefacts are encrypted and transmitted; unrequested history remains private.',
  },
  {
    step: 6,
    title: '6. Relevant info is used in claims workflow',
    detail:
      'Authorised claims staff or AI readiness tools inspect the structured bundle to reduce manual queries.',
  },
  {
    step: 7,
    title: '7. Patient reviews or revokes consent',
    detail:
      'At any point, the patient can audit access logs and revoke future consent under the simulated consent framework.',
  },
];

export function AbdmConsentSimulator({
  claims,
  selectedClaimId,
  onSelectClaimId,
  onUpdateConsent,
  onSendCaseToAdjudicator,
}: AbdmConsentSimulatorProps) {
  const activeClaim = claims.find((c) => c.claimId === selectedClaimId) ?? claims[0];

  const [subView, setSubView] = useState<'consent-sim' | 'nhcx-pipeline' | 'fhir-studio'>(
    'consent-sim'
  );
  const [currentStep, setCurrentStep] = useState<number>(
    activeClaim.consentStatus === 'Granted' ? 6 : 3
  );
  const [purpose, setPurpose] = useState('Health Insurance Claim Processing & Pre-Authorisation');
  const [validityDays, setValidityDays] = useState(7);
  const [requestedInfo, setRequestedInfo] = useState<string[]>([
    'Inpatient Discharge Summary',
    'Diagnostic & Pathology Reports',
    'Itemised Tariff & Medication List',
  ]);
  const [consentHistory, setConsentHistory] = useState<ConsentEvent[]>([
    {
      id: 'EVT-101',
      timestamp: '2026-12-11 09:18',
      abhaId: activeClaim.abhaId,
      action: 'Requested',
      purpose: 'Claims Processing',
      requestedRecords: ['Discharge Summary', 'Lab Reports'],
      validityWindow: '7 Days',
      actor: activeClaim.hospitalName,
    },
  ]);

  const appendHistory = (
    action: ConsentEvent['action'],
    actor: string
  ) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setConsentHistory((prev) => [
      {
        id: `EVT-${102 + prev.length}`,
        timestamp: now,
        abhaId: activeClaim.abhaId,
        action,
        purpose,
        requestedRecords: requestedInfo,
        validityWindow: `${validityDays} Days`,
        actor,
      },
      ...prev,
    ]);
  };

  const handleRequestConsent = () => {
    setCurrentStep(3);
    onUpdateConsent(activeClaim.claimId, 'Pending', 'Requested consent artefact');
    appendHistory('Requested', activeClaim.hospitalName);
  };

  const handleGrantConsent = () => {
    setCurrentStep(6);
    onUpdateConsent(activeClaim.claimId, 'Granted', 'Granted ABDM consent');
    appendHistory('Granted', `${activeClaim.patientName} (Demo Patient)`);
    appendHistory('Exchanged', 'Simulated ABDM Consent Manager');
  };

  const handleDenyConsent = () => {
    setCurrentStep(4);
    onUpdateConsent(activeClaim.claimId, 'Denied', 'Denied ABDM consent');
    appendHistory('Denied', `${activeClaim.patientName} (Demo Patient)`);
  };

  const handleRevokeConsent = () => {
    setCurrentStep(7);
    onUpdateConsent(activeClaim.claimId, 'Revoked', 'Revoked ABDM consent');
    appendHistory('Revoked', `${activeClaim.patientName} (Demo Patient)`);
  };

  const toggleRecordScope = (label: string) => {
    setRequestedInfo((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  return (
    <div className="space-y-6">
      {/* Mandatory Simulation Disclaimer */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3 text-xs text-blue-950">
        <Info className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
        <div>
          <strong>Educational Simulation Only — Not a Live ABDM Production Integration:</strong>{' '}
          This module demonstrates consent-first health information exchange using synthetic demo identifiers. Registering an ABHA ID{' '}
          <strong>does not automatically grant access</strong> to patient health records; explicit patient consent is required at every step.
        </div>
      </div>

      {/* Sub-navigation preserving existing ABDM Pipeline & FHIR Studio */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'consent-sim'}
            onClick={() => setSubView('consent-sim')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              subView === 'consent-sim'
                ? 'bg-blue-700 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            7-Step Consent Simulator
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'nhcx-pipeline'}
            onClick={() => setSubView('nhcx-pipeline')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              subView === 'nhcx-pipeline'
                ? 'bg-blue-700 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ABDM & NHCX Exchange Flow
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'fhir-studio'}
            onClick={() => setSubView('fhir-studio')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              subView === 'fhir-studio'
                ? 'bg-blue-700 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            HL7 FHIR R4 Record Studio
          </button>
        </div>

        {subView === 'consent-sim' && (
          <select
            aria-label="Select demo claim for ABDM consent simulation"
            value={activeClaim.claimId}
            onChange={(e) => onSelectClaimId(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 max-w-sm"
          >
            {claims.slice(0, 30).map((c) => (
              <option key={c.claimId} value={c.claimId}>
                {c.claimId} · {c.patientName} ({c.consentStatus})
              </option>
            ))}
          </select>
        )}
      </div>

      {subView === 'nhcx-pipeline' && <AbdmFlowSimulator />}
      {subView === 'fhir-studio' && (
        <FhirExplorer onSendCaseToAdjudicator={onSendCaseToAdjudicator} />
      )}

      {subView === 'consent-sim' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: 7-Step Journey Stepper (5 cols) */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-200">
              ABDM Consent Lifecycle (7 Stages)
            </h3>
            <div className="space-y-2.5">
              {SEVEN_JOURNEY_STEPS.map((item) => {
                const isDone = item.step < currentStep;
                const isCurrent = item.step === currentStep;
                return (
                  <button
                    key={item.step}
                    type="button"
                    onClick={() => setCurrentStep(item.step)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-blue-50 border-blue-300'
                        : isDone
                        ? 'bg-emerald-50/40 border-emerald-200'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">{item.title}</span>
                      {isDone ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : isCurrent ? (
                        <Clock className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                      ) : null}
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.detail}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Live Consent Artefact & Audit Trail (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Simulated Consent Artefact Inspector
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Demo Beneficiary: {activeClaim.patientDemoId} · Synthetic ABHA: {activeClaim.abhaId}
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs font-semibold">
                  {activeClaim.consentStatus === 'Granted' ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700">
                      <ShieldCheck className="w-4 h-4" />
                      Consent Granted
                    </span>
                  ) : activeClaim.consentStatus === 'Denied' ||
                    activeClaim.consentStatus === 'Revoked' ? (
                    <span className="inline-flex items-center gap-1.5 text-rose-700">
                      <XCircle className="w-4 h-4" />
                      Consent {activeClaim.consentStatus}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-amber-700">
                      <ShieldAlert className="w-4 h-4" />
                      Consent {activeClaim.consentStatus}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">ABHA Linkage Status</div>
                  <div className="font-semibold text-slate-900 mt-1">
                    {activeClaim.abhaLinked ? 'ABHA Linked (Demo)' : 'Not Linked'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Linkage alone ≠ record access
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Consent Validity</div>
                  <div className="font-semibold font-mono text-slate-900 mt-1">
                    {validityDays} Days (Time-bound)
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Read-only claim scope</div>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Requesting HIU / Hospital</div>
                  <div className="font-semibold text-slate-900 mt-1 truncate">
                    {activeClaim.insurerName}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Via {activeClaim.hospitalName}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Purpose of Data Access
                  </label>
                  <input
                    type="text"
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Validity Window (Days)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={validityDays}
                    onChange={(e) => setValidityDays(Math.max(1, Number(e.target.value) || 7))}
                    className="w-full px-3 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="text-xs">
                <div className="font-medium text-slate-700 mb-2">
                  Requested Information Scope (Patient Selects Permitted Records)
                </div>
                <div className="flex flex-wrap gap-3">
                  {[
                    'Inpatient Discharge Summary',
                    'Diagnostic & Pathology Reports',
                    'Itemised Tariff & Medication List',
                    'Prior Outpatient History',
                  ].map((item) => (
                    <label key={item} className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={requestedInfo.includes(item)}
                        onChange={() => toggleRecordScope(item)}
                        className="accent-blue-700"
                      />
                      {item}
                    </label>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleRequestConsent}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  2. Hospital Requests Consent
                </button>
                <button
                  type="button"
                  onClick={handleGrantConsent}
                  className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
                >
                  4. Patient Grants Consent
                </button>
                <button
                  type="button"
                  onClick={handleDenyConsent}
                  className="px-3.5 py-2 rounded-lg border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                >
                  Deny Consent
                </button>
                <button
                  type="button"
                  onClick={handleRevokeConsent}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-amber-200 text-xs font-semibold text-amber-800 hover:bg-amber-50 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  7. Revoke Consent
                </button>
              </div>
            </div>

            {/* Consent History & Audit Trail */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-200">
                Simulated Consent History & Exchange Audit Trail
              </h3>
              <div className="divide-y divide-slate-100 text-xs">
                {consentHistory.map((evt) => (
                  <div key={evt.id} className="py-3 flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">
                        {evt.action} · <span className="font-normal text-slate-600">{evt.actor}</span>
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        Scope: {evt.requestedRecords.join(', ')} · Validity: {evt.validityWindow}
                      </div>
                    </div>
                    <span className="font-mono text-slate-500">{evt.timestamp}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
