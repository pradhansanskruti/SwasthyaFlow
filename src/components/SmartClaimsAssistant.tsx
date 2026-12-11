import { useState } from 'react';
import { Info, Loader2, MessageSquareText, Send, ShieldAlert } from 'lucide-react';
import type { ClaimRecord, UserRole } from '../types/claims';

interface AssistantReply {
  summaryAnswer: string;
  patientExplanation: string;
  hospitalAdminExplanation: string;
  stepByStepRecommendations: string[];
  verifiedFacts: string[];
  assumptionsMade: string[];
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

export function SmartClaimsAssistant({ role, selectedClaim }: SmartClaimsAssistantProps) {
  const [input, setInput] = useState('');
  const [includeClaimContext, setIncludeClaimContext] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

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
      const response = await fetch('/api/claims-assistant', {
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

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to get response from AI Claims Assistant.');
      }

      const structured = data as AssistantReply;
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

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3 text-xs text-blue-950">
        <Info className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
        <div>
          <strong>Guidance & Educational Support Only:</strong> This AI assistant explains Indian health insurance processes for patients and hospital billing teams. It never invents policy coverage or makes binding decisions—final claim outcomes belong solely to the authorised insurer or claims reviewer.
        </div>
      </div>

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
                  ClaimPulse AI Claims Assistant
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
    </div>
  );
}
