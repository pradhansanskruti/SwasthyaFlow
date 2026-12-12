import { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Network,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Users,
} from 'lucide-react';
import { AiClaimAdjudicator } from './AiClaimAdjudicator';
import { QuickGuide, type WorkspaceTab } from './QuickGuide';
import { StakeholderHub } from './StakeholderHub';
import type { ClinicalCasePreset } from '../data/claimsData';
import type { ClaimDatasetRecord } from '../data/claimsDataset';
import type { NavModuleId, ReadinessWeights, UserRole } from '../types/claims';

interface HelpAndSettingsProps {
  role: UserRole;
  onChangeRole: (role: UserRole) => void;
  weights: ReadinessWeights;
  onUpdateWeights: (weights: ReadinessWeights) => void;
  onResetWeights: () => void;
  onNavigate: (module: NavModuleId) => void;
  legacyClaims: ClaimDatasetRecord[];
  selectedClaimId: string;
  onSelectClaimId: (id: string) => void;
  onUpdateLegacyClaim: (
    claimId: string,
    updater: (prev: ClaimDatasetRecord) => ClaimDatasetRecord
  ) => void;
  onAddLegacyClaim: (claim: ClaimDatasetRecord) => void;
  selectedAdjudicatorPreset: ClinicalCasePreset | null;
}

const ROLE_CARDS: {
  role: UserRole;
  focus: string;
  capabilities: string[];
}[] = [
  {
    role: 'Patient',
    focus: 'Transparency, Consent Control & Simple Explanations',
    capabilities: [
      'View claim status across all 16 lifecycle stages',
      'Check policy eligibility, missing docs & estimated out-of-pocket charges',
      'Grant, inspect, or revoke ABDM health record consent',
      'Ask the AI Claims Assistant questions in plain English',
    ],
  },
  {
    role: 'Reception',
    focus: 'Front Desk Registration & Duplicate Record Prevention',
    capabilities: [
      'Register Master Patient Profiles with duplicate prevention',
      'Link demo ABHA identifiers and initiate consent requests',
      'Verify basic policy numbers and insurance schedule metadata',
      'Route registered patients cleanly to Admission Desk',
    ],
  },
  {
    role: 'Admission Desk',
    focus: 'Hospital Room Allocation & Room-Rent Coverage Guardrails',
    capabilities: [
      'Assign rooms across 18 General, Critical Care & Special categories',
      'Reuse Master Patient demographics & verified policy limits',
      'Compare 3 room options and explain financial implications transparently',
      'Attach admission notes and create linked cashless claims',
    ],
  },
  {
    role: 'Doctor / Clinical Team',
    focus: 'Clinical Sign-Off, ICD-10 Coding & Medical Documentation',
    capabilities: [
      'Verify clinical diagnoses, discharge summaries & lab reports',
      'Sign off Stage 7 clinical documentation before claim approval',
      'Preserve clinical-first priority on critical care bed decisions',
      'Review AI-extracted clinical fields before human verification',
    ],
  },
  {
    role: 'Hospital Billing Team',
    focus: 'Itemised Billing, Readiness & Settlement Reconciliation',
    capabilities: [
      'Manage 13-category itemised hospital billing ledgers',
      'Score documentation readiness (0–100) before NHCX submission',
      'Verify extracted hospital bills & implant invoices in Document Intelligence',
      'Record UTR payouts and reconcile patient balance statements',
    ],
  },
  {
    role: 'Insurance Desk',
    focus: 'Pre-Authorisation, Policy Clauses & TPA Query Coordination',
    capabilities: [
      'Upload policy documents and verify clauses without hallucination',
      'Initiate and track pre-authorisation references in Master Profile',
      'Submit hospital responses and evidence to open insurer queries',
      'Coordinate clean NHCX FHIR R4 claim packet transmission',
    ],
  },
  {
    role: 'Insurance Reviewer',
    focus: 'TPA Adjudication, Deficiency Queries & AI Investigation Oversight',
    capabilities: [
      'Inspect Stage 11 dossiers, clinical sign-off & consent artefacts',
      'Raise structured deficiency queries with requested documents & deadlines',
      'Run AI Claim Investigation Reports & review evidence/confidence',
      'Record final human claim approval, partial approval, or rejection',
    ],
  },
  {
    role: 'Hospital Administrator',
    focus: 'Unified Operations, Analytics, Dataset Management & Governance',
    capabilities: [
      'Monitor all 15 unified KPIs across bed occupancy, billing & claims',
      'Manage synthetic Excel/CSV workbooks in Dataset Management',
      'Track overdue tasks across all 8 roles in Task & Notification Centre',
      'Export management workbooks and audit platform-wide compliance logs',
    ],
  },
];

export function HelpAndSettings({
  role,
  onChangeRole,
  weights,
  onUpdateWeights,
  onResetWeights,
  onNavigate,
  legacyClaims,
  selectedClaimId,
  onSelectClaimId,
  onUpdateLegacyClaim,
  onAddLegacyClaim,
  selectedAdjudicatorPreset,
}: HelpAndSettingsProps) {
  const [subTab, setSubTab] = useState<'guide' | 'roles-weights' | 'stakeholder-hub' | 'ai-adjudicator'>(
    'guide'
  );

  const handleQuickGuideJump = (tab: WorkspaceTab) => {
    if (tab === 'hub') setSubTab('stakeholder-hub');
    else if (tab === 'ai') setSubTab('ai-adjudicator');
    else if (tab === 'abdm' || tab === 'fhir') onNavigate('consent');
    else if (tab === 'dataset' || tab === 'impact') onNavigate('analytics');
    else onNavigate('overview');
  };

  const weightFields: { key: keyof ReadinessWeights; label: string }[] = [
    { key: 'patientPolicy', label: 'Patient & Policy Details' },
    { key: 'hospitalDetails', label: 'Hospital Registry Details' },
    { key: 'admissionDischarge', label: 'Admission & Discharge Dates' },
    { key: 'diagnosisProcedure', label: 'Diagnosis & Procedure Coding' },
    { key: 'dischargeSummary', label: 'Signed Discharge Summary' },
    { key: 'itemisedBill', label: 'Itemised Hospital Bill' },
    { key: 'investigationReports', label: 'Investigation Reports' },
    { key: 'preAuthReference', label: 'Pre-Authorisation Reference' },
    { key: 'supportingDocs', label: 'Supporting Documents' },
  ];

  const totalWeight = Object.values(weights).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 p-1 bg-slate-100 border border-slate-200 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setSubTab('guide')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            subTab === 'guide' ? 'bg-blue-700 text-white' : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          Quick Guide & Abbreviations
        </button>
        <button
          type="button"
          onClick={() => setSubTab('roles-weights')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            subTab === 'roles-weights'
              ? 'bg-blue-700 text-white'
              : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Demo Roles & Scoring Weights
        </button>
        <button
          type="button"
          onClick={() => setSubTab('stakeholder-hub')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            subTab === 'stakeholder-hub'
              ? 'bg-blue-700 text-white'
              : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          <Network className="w-3.5 h-3.5" />
          4-Stakeholder Live Hub
        </button>
        <button
          type="button"
          onClick={() => setSubTab('ai-adjudicator')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            subTab === 'ai-adjudicator'
              ? 'bg-blue-700 text-white'
              : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          AI Claim Adjudicator Lab
        </button>
      </div>

      {subTab === 'guide' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-base font-semibold text-slate-900 mb-1">
              User Quick Start Guide & Healthcare Abbreviations
            </h3>
            <p className="text-xs text-slate-600 mb-4">
              Click “Open Guide & Abbreviations” below to view the 4-step interactive guide and all 12 Indian health insurance & ABDM abbreviations (ABDM, ABHA, NHCX, EHR, HL7 FHIR R4, DEPA, TPA, HIP/HIU, IRDAI, NPPA, ICD-10 & LOINC, STP & FWA).
            </p>
            <QuickGuide onSelectTab={handleQuickGuideJump} />
          </div>
        </div>
      )}

      {subTab === 'roles-weights' && (
        <div className="space-y-6">
          {/* Role Switcher Cards */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
              <Users className="w-4 h-4 text-blue-700" />
              <h3 className="text-sm font-semibold text-slate-900">
                Simulated Role-Based Access Profiles (Demo Switcher)
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ROLE_CARDS.map((card) => {
                const isActive = role === card.role;
                return (
                  <div
                    key={card.role}
                    className={`p-4 rounded-xl border ${
                      isActive ? 'border-blue-600 bg-blue-50/40' : 'border-slate-200 bg-white'
                    } flex flex-col justify-between space-y-3`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-sm font-semibold text-slate-900">{card.role}</span>
                        {isActive && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Active Role
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-medium text-blue-700 mb-2">{card.focus}</div>
                      <ul className="space-y-1 text-xs text-slate-600">
                        {card.capabilities.map((cap) => (
                          <li key={cap}>• {cap}</li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => onChangeRole(card.role)}
                      disabled={isActive}
                      className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 disabled:bg-slate-200 disabled:text-slate-600 cursor-pointer w-fit"
                    >
                      {isActive ? 'Currently Selected' : `Switch to ${card.role}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Configurable Readiness Weights */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Claim Readiness Checker Scoring Weights
                </h3>
                <p className="text-xs text-slate-500">
                  Scores measure documentation completeness only (normalized to 0–100) and never predict insurer approval probability.
                </p>
              </div>
              <button
                type="button"
                onClick={onResetWeights}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Defaults
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {weightFields.map((wf) => (
                <div key={wf.key} className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-800">{wf.label}</span>
                    <span className="font-mono font-semibold text-blue-700 tabular-nums">
                      {weights[wf.key]} pts
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={30}
                    step={1}
                    value={weights[wf.key]}
                    onChange={(e) =>
                      onUpdateWeights({
                        ...weights,
                        [wf.key]: Number(e.target.value),
                      })
                    }
                    className="w-full accent-blue-700 cursor-pointer"
                  />
                </div>
              ))}
            </div>

            <div className="text-xs text-slate-600">
              Raw Weight Sum: <strong className="font-mono tabular-nums">{totalWeight}</strong> (automatically normalized to a 0–100 scale in the Readiness Checker).
            </div>
          </div>
        </div>
      )}

      {subTab === 'stakeholder-hub' && (
        <StakeholderHub
          claims={legacyClaims}
          selectedClaimId={selectedClaimId}
          onSelectClaimId={onSelectClaimId}
          onUpdateClaim={onUpdateLegacyClaim}
          onAddClaim={onAddLegacyClaim}
        />
      )}

      {subTab === 'ai-adjudicator' && (
        <AiClaimAdjudicator externalPreset={selectedAdjudicatorPreset} />
      )}
    </div>
  );
}
