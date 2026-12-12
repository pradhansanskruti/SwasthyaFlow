import { useState } from 'react';
import {
  CheckCircle2,
  FileSearch,
  Info,
  Loader2,
  MessageSquareText,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type {
  ClaimBillingLedger,
  ClaimRecord,
  InsurerQueryRecord,
  MasterPatientProfile,
  SavedRoomAdmissionRecord,
  UserRole,
} from '../types/claims';
import { safeJsonFetch } from '../utils/safeFetch';

interface AssistantReply {
  summaryAnswer: string;
  patientExplanation: string;
  hospitalAdminExplanation: string;
  stepByStepRecommendations: string[];
  verifiedFacts: string[];
  assumptionsMade: string[];
  disclaimer: string;
}

interface InvestigationFinding {
  category: string;
  severity: 'Low' | 'Medium' | 'High' | string;
  evidence: string;
  sourceDocument: string;
  explanation: string;
  confidenceOrUncertainty: string;
  suggestedReviewQuestion: string;
}

interface ClaimInvestigationReport {
  claimSummary: string;
  missingDocumentsIdentified: string[];
  potentialDeductionExplanation: string;
  findings: InvestigationFinding[];
  disclaimer: string;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  structured?: AssistantReply;
}

interface SmartClaimsAssistantProps {
  role: UserRole;
  selectedClaim: ClaimRecord;
  activePatient?: MasterPatientProfile;
  activeAdmission?: SavedRoomAdmissionRecord;
  activeLedger?: ClaimBillingLedger;
  claimQueries?: InsurerQueryRecord[];
  onRecordAudit?: (action: string, targetId: string, details: string) => void;
}

const STARTER_QUESTIONS = [
  'Why was my claim rejected?',
  'Which documents are missing?',
  'What does pre-authorisation mean?',
  'What is the difference between a claim query and rejection?',
  'What happens after claim submission?',
  'Why is my claim delayed?',
  'What is out-of-pocket expenditure?',
];

export function SmartClaimsAssistant({
  role,
  selectedClaim,
  activePatient,
  activeAdmission,
  activeLedger,
  claimQueries = [],
  onRecordAudit,
}: SmartClaimsAssistantProps) {
  const [tab, setTab] = useState<'qa' | 'investigation'>('qa');
  const [input, setInput] = useState('');
  const [includeClaimContext, setIncludeClaimContext] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  // Investigation Assistant state
  const [focusQuestion, setFocusQuestion] = useState('');
  const [invLoading, setInvLoading] = useState(false);
  const [invError, setInvError] = useState<string | null>(null);
  const [invReport, setInvReport] = useState<ClaimInvestigationReport | null>(null);
  const [reviewedFindings, setReviewedFindings] = useState<Record<number, boolean>>({});

  const handleAsk = async (questionText?: string) => {
    const q = (questionText ?? input).trim();
    if (!q || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: q,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!questionText) setInput('');
    setLoading(true);
    setErrorMsg(null);

    try {
      const apiRes = await safeJsonFetch<AssistantReply>('/api/claims-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          role,
          claimContext: includeClaimContext
            ? {
                claimId: selectedClaim.claimId,
                status: selectedClaim.outcome,
                diagnosis: selectedClaim.procedureSummary,
                claimedInr: selectedClaim.claimedInr,
                approvedInr: selectedClaim.approvedInr,
                consentStatus: selectedClaim.consentStatus,
                missingDocuments: selectedClaim.missingDocuments,
                deductionReason: selectedClaim.deductionReason,
              }
            : undefined,
          history: messages.map((m) => ({ sender: m.sender, text: m.text })),
        }),
      });

      if (!apiRes.ok) {
        throw new Error(apiRes.message);
      }

      const structured = apiRes.data;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: structured.summaryAnswer,
          structured,
        },
      ]);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach AI assistant.');
    } finally {
      setLoading(false);
    }
  };

  const handleRunInvestigation = async () => {
    setInvLoading(true);
    setInvError(null);
    setReviewedFindings({});

    const dossier = {
      claim: {
        claimId: selectedClaim.claimId,
        patientDemoId: selectedClaim.patientDemoId,
        patientName: selectedClaim.patientName,
        insurerName: selectedClaim.insurerName,
        hospitalName: selectedClaim.hospitalName,
        diagnosisGroup: selectedClaim.diagnosisGroup,
        icd10Code: selectedClaim.icd10Code,
        procedureSummary: selectedClaim.procedureSummary,
        admissionDate: selectedClaim.admissionDate,
        dischargeDate: selectedClaim.dischargeDate,
        claimedInr: selectedClaim.claimedInr,
        approvedInr: selectedClaim.approvedInr,
        consentStatus: selectedClaim.consentStatus,
        ehrCompletenessScore: selectedClaim.ehrCompletenessScore,
        missingDocuments: selectedClaim.missingDocuments,
        deductionReason: selectedClaim.deductionReason,
        outcome: selectedClaim.outcome,
      },
      policy: activePatient?.policy,
      roomAdmission: activeAdmission,
      billingLineItems: activeLedger?.lineItems,
      insurerQueries: claimQueries,
    };

    try {
      const apiRes = await safeJsonFetch<ClaimInvestigationReport>('/api/claim-investigate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dossier,
          focusQuestion: focusQuestion.trim() || undefined,
        }),
      });

      if (!apiRes.ok) {
        throw new Error(apiRes.message);
      }
      setInvReport(apiRes.data);
      onRecordAudit?.(
        'Generated AI Claim Investigation Report',
        selectedClaim.claimId,
        `Produced ${apiRes.data.findings?.length || 0} evidence-backed review findings for human verification.`
      );
    } catch (err: unknown) {
      setInvError(
        err instanceof Error ? err.message : 'Unable to generate AI claim investigation report.'
      );
    } finally {
      setInvLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3 text-xs text-blue-950">
        <Info className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
        <div>
          <strong>Guidance & Decision-Support Only:</strong> This assistant explains Indian health insurance workflows and highlights evidence-backed review points. It never invents coverage guarantees, never accuses fraud independently, and never makes binding medical or claim decisions.
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="inline-flex p-1 bg-slate-100 border border-slate-200 rounded-xl gap-1">
        <button
          type="button"
          onClick={() => setTab('qa')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
            tab === 'qa' ? 'bg-sky-700 text-white' : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          <MessageSquareText className="w-3.5 h-3.5" />
          Conversational Claims Assistant
        </button>
        <button
          type="button"
          onClick={() => setTab('investigation')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
            tab === 'investigation' ? 'bg-sky-700 text-white' : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          <FileSearch className="w-3.5 h-3.5" />
          AI Claim Investigation Report ({selectedClaim.claimId})
        </button>
      </div>

      {tab === 'qa' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Starter Questions & Context Controls (4 cols) */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Common Questions</h3>
              <p className="text-xs text-slate-500 mt-1">
                Click any question for separate patient and hospital billing guidance.
              </p>
            </div>

            <div className="space-y-2">
              {STARTER_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleAsk(q)}
                  disabled={loading}
                  className="w-full text-left px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-xs font-medium text-slate-800 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-200 space-y-2 text-xs">
              <label className="flex items-start gap-2 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeClaimContext}
                  onChange={(e) => setIncludeClaimContext(e.target.checked)}
                  className="accent-blue-700 mt-0.5"
                />
                <span>
                  Include active demo claim (<strong className="font-mono">{selectedClaim.claimId}</strong> · {selectedClaim.outcome}) as context
                </span>
              </label>
            </div>
          </div>

          {/* Right: Conversational Thread (8 cols) */}
          <div className="lg:col-span-8 bg-white border border-slate-200/80 rounded-2xl p-6 flex flex-col min-h-[560px] shadow-[0_1px_4px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-100 to-emerald-100 flex items-center justify-center shrink-0">
                  <MessageSquareText className="w-4 h-4 text-sky-700" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    SwasthyaFlow Claims Assistant
                  </h3>
                  <div className="text-[11px] text-slate-500">{role} Perspective</div>
                </div>
              </div>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  Clear Conversation
                </button>
              )}
            </div>

            <div className="flex-1 py-5 space-y-5 overflow-y-auto max-h-[520px]">
              {messages.length === 0 && !loading && (
                <div className="py-12 text-center max-w-md mx-auto space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-50 to-emerald-50 border border-sky-100 flex items-center justify-center mx-auto">
                    <MessageSquareText className="w-6 h-6 text-sky-600" />
                  </div>
                  <div className="text-sm font-semibold text-slate-900">
                    Ask any health insurance claims question
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Select a common question on the left or type your own below. Every answer separates verified facts from assumptions and gives tailored steps for both patients and hospital teams.
                  </p>
                </div>
              )}

              {messages.map((msg) => (
                <div key={msg.id} className={msg.sender === 'user' ? 'flex justify-end' : 'space-y-3'}>
                  {msg.sender === 'user' ? (
                    <div className="max-w-lg px-4 py-2.5 rounded-2xl rounded-tr-sm bg-gradient-to-r from-sky-600 to-blue-600 text-white text-xs font-medium shadow-xs">
                      {msg.text}
                    </div>
                  ) : (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
                      <div className="text-sm font-semibold text-slate-900 leading-relaxed">
                        {msg.structured?.summaryAnswer || msg.text}
                      </div>

                      {msg.structured && (
                        <>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            <div className="p-3.5 rounded-lg bg-white border border-slate-200">
                              <div className="font-semibold text-blue-800 mb-1">
                                For the Patient (Simple Language)
                              </div>
                              <p className="text-slate-700 leading-relaxed">
                                {msg.structured.patientExplanation}
                              </p>
                            </div>

                            <div className="p-3.5 rounded-lg bg-white border border-slate-200">
                              <div className="font-semibold text-emerald-800 mb-1">
                                For Hospital Billing & Admin Team
                              </div>
                              <p className="text-slate-700 leading-relaxed">
                                {msg.structured.hospitalAdminExplanation}
                              </p>
                            </div>
                          </div>

                          <div>
                            <div className="font-semibold text-slate-900 mb-1.5">
                              Step-by-Step Recommendations
                            </div>
                            <ol className="list-decimal pl-4 space-y-1 text-slate-700">
                              {msg.structured.stepByStepRecommendations.map((step, idx) => (
                                <li key={idx}>{step}</li>
                              ))}
                            </ol>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-2 border-t border-slate-200">
                            <div>
                              <div className="font-semibold text-slate-800 mb-1">
                                Information / Facts Referenced
                              </div>
                              <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                                {msg.structured.verifiedFacts.map((fact, idx) => (
                                  <li key={idx}>{fact}</li>
                                ))}
                              </ul>
                            </div>
                            <div>
                              <div className="font-semibold text-slate-800 mb-1">
                                Assumptions Noted
                              </div>
                              <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                                {msg.structured.assumptionsMade.map((a, idx) => (
                                  <li key={idx}>{a}</li>
                                ))}
                              </ul>
                            </div>
                          </div>

                          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                            <strong>Disclaimer:</strong> {msg.structured.disclaimer}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}

              {loading && (
                <div className="flex items-center gap-2 text-xs text-slate-600 p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <Loader2 className="w-4 h-4 text-blue-700 animate-spin" />
                  Preparing separate patient and hospital billing guidance...
                </div>
              )}

              {errorMsg && (
                <div className="flex items-center gap-2 text-xs text-rose-800 p-4 rounded-xl bg-rose-50 border border-rose-200">
                  <ShieldAlert className="w-4 h-4 text-rose-700 shrink-0" />
                  {errorMsg}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAsk();
              }}
              className="pt-4 border-t border-slate-200 flex gap-3"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about claim queries, pre-authorisation, missing documents, or out-of-pocket costs..."
                className="flex-1 px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Ask AI
              </button>
            </form>
          </div>
        </div>
      )}

      {tab === 'investigation' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-sky-600" />
                AI Claim Investigation Assistant — Master Dossier Review
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Inspects {selectedClaim.claimId} ({selectedClaim.patientName}) across policy clauses, room rent, clinical dates, billing items, and open queries.
              </p>
            </div>

            <button
              type="button"
              disabled={invLoading}
              onClick={handleRunInvestigation}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 disabled:opacity-50 cursor-pointer"
            >
              {invLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileSearch className="w-4 h-4" />
              )}
              Run Claim Investigation
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 text-xs">
            <input
              type="text"
              value={focusQuestion}
              onChange={(e) => setFocusQuestion(e.target.value)}
              placeholder="Optional investigation focus (e.g. Check room rent proportionate deduction & stent pricing)..."
              className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
            />
          </div>

          {invError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-700 shrink-0" />
              <span>{invError}</span>
            </div>
          )}

          {invReport && (
            <div className="space-y-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="font-bold text-slate-900">Executive Claim Summary</div>
                <p className="text-slate-700 leading-relaxed">{invReport.claimSummary}</p>
                <div className="pt-2 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <div className="font-semibold text-slate-800">Missing Documents Flagged</div>
                    <div className="text-slate-600 mt-0.5">
                      {invReport.missingDocumentsIdentified.length > 0
                        ? invReport.missingDocumentsIdentified.join(', ')
                        : 'No missing documents identified.'}
                    </div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800">Potential Deductions Analysis</div>
                    <div className="text-slate-600 mt-0.5">
                      {invReport.potentialDeductionExplanation}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="font-bold text-slate-900">
                  Evidence-Backed Findings ({invReport.findings.length}) — Human Review Required
                </div>
                {invReport.findings.map((f, idx) => {
                  const checked = !!reviewedFindings[idx];
                  return (
                    <div
                      key={idx}
                      className={`p-4 rounded-xl border space-y-2 ${
                        f.severity === 'High'
                          ? 'bg-rose-50/60 border-rose-200'
                          : f.severity === 'Medium'
                          ? 'bg-amber-50/60 border-amber-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">{f.category}</span>
                          <span className="px-2 py-0.5 rounded bg-white border border-slate-300 font-semibold text-[11px]">
                            Severity: {f.severity}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setReviewedFindings((prev) => ({ ...prev, [idx]: !prev[idx] }))
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                            checked
                              ? 'bg-emerald-700 text-white'
                              : 'bg-white border border-slate-300 text-slate-700'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {checked ? 'Human Reviewed' : 'Mark Reviewed'}
                        </button>
                      </div>
                      <p className="text-slate-800">{f.explanation}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-700 bg-white/80 p-2.5 rounded-lg border border-slate-200/80">
                        <div>
                          <strong>Evidence:</strong> {f.evidence}
                        </div>
                        <div>
                          <strong>Source Document:</strong> {f.sourceDocument}
                        </div>
                        <div>
                          <strong>Confidence / Uncertainty:</strong> {f.confidenceOrUncertainty}
                        </div>
                        <div>
                          <strong>Suggested Human Review Question:</strong> {f.suggestedReviewQuestion}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                <strong>Decision Guardrail:</strong> {invReport.disclaimer}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
