import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '12mb' }));

interface ClaimLineItem {
  category: string;
  description: string;
  amountInr: number;
}

interface ClaimAnalysisRequest {
  patientSummary: string;
  diagnosis: string;
  icd10Code: string;
  hospitalCategory: string;
  lengthOfStayDays: number;
  clinicalNotes: string;
  abdmConsentVerified: boolean;
  fhirStructured: boolean;
  policyTerms: {
    sumInsuredInr: number;
    roomRentCapPercent: number;
    copayPercent: number;
    waitingPeriodCleared: boolean;
  };
  lineItems: ClaimLineItem[];
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseGeminiJsonSafe<T>(rawText: string | undefined): T {
  if (!rawText || !rawText.trim()) {
    throw new Error('AI engine returned an empty response.');
  }
  let cleaned = rawText.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
  }
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    throw new Error('AI engine returned malformed JSON. Please retry.');
  }
}

app.post('/api/analyze-claim', async (req, res) => {
  try {
    const payload = req.body as ClaimAnalysisRequest;

    if (!payload || !payload.diagnosis || !Array.isArray(payload.lineItems) || payload.lineItems.length === 0) {
      return res.status(400).json({
        error: 'Please provide a valid diagnosis and at least one itemized billing entry.',
      });
    }

    const claimedTotalInr = payload.lineItems.reduce(
      (sum, item) => sum + (Number(item.amountInr) || 0),
      0
    );

    const ai = getGeminiClient();

    const prompt = `
You are an expert Indian health insurance AI claims adjudicator operating on the National Health Claims Exchange (NHCX) under ABDM and IRDAI Master Circular 2024 guidelines.

Analyze the following health insurance claim submission thoroughly and produce a structured adjudication assessment:

1. Claim Context:
- Patient Summary: ${payload.patientSummary}
- Primary Diagnosis: ${payload.diagnosis} (ICD-10: ${payload.icd10Code || 'Not coded'})
- Hospital Tier: ${payload.hospitalCategory}
- Length of Stay: ${payload.lengthOfStayDays} days
- ABDM DEPA Consent Verified: ${payload.abdmConsentVerified ? 'Yes (Signed Consent Artefact)' : 'No (Missing Patient Consent)'}
- EHR Format: ${payload.fhirStructured ? 'HL7 FHIR R4 Structured Bundle (NRCeS Profile)' : 'Unstructured Scanned PDF / Handwritten Notes'}

2. Policy Terms:
- Sum Insured: INR ${payload.policyTerms.sumInsuredInr}
- Room Rent Sub-limit: ${payload.policyTerms.roomRentCapPercent}% of Sum Insured per day (i.e., INR ${Math.round((payload.policyTerms.sumInsuredInr * payload.policyTerms.roomRentCapPercent) / 100)}/day)
- Co-pay: ${payload.policyTerms.copayPercent}%
- Waiting Period Status: ${payload.policyTerms.waitingPeriodCleared ? 'Cleared' : 'Active / Under Waiting Period'}

3. Clinical Notes & Discharge Summary:
${payload.clinicalNotes}

4. Itemized Hospital Bill (Total Claimed: INR ${claimedTotalInr}):
${payload.lineItems.map((item, idx) => `${idx + 1}. [${item.category}] ${item.description}: INR ${item.amountInr}`).join('\n')}

Adjudication Rules to Apply:
- Check IRDAI List I non-medical / non-payable consumables (e.g., gloves, masks, thermometer, admission/registration kits, dietitian charges, non-medical toiletries).
- Check Room Rent Proportionate Deduction ONLY if applicable to the entered policy wording; state the calculation transparently.
- Check NPPA (National Pharmaceutical Pricing Authority) price ceilings if cardiac stents (DES cap ~INR 38,260) or orthopedic implants appear.
- Check Clinical Appropriateness & FWA signals for human verification (never accuse fraud automatically).
- Calculate numbers consistently so that claimedTotalInr - nonPayableDeductionInr - roomRentProportionateDeductionInr - copayDeductionInr = recommendedPayableInr.
`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a precise Indian health insurance claims adjudicator and clinical auditor. Be realistic, mathematically consistent with INR figures, grounded in IRDAI, NHCX, ABDM, and NPPA regulations, and concise.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            decision: {
              type: Type.STRING,
              description: 'Must be exactly one of: APPROVED, PARTIAL_APPROVAL, QUERY_RAISED',
            },
            decisionSummary: { type: Type.STRING },
            claimedTotalInr: { type: Type.NUMBER },
            nonPayableDeductionInr: { type: Type.NUMBER },
            roomRentProportionateDeductionInr: { type: Type.NUMBER },
            copayDeductionInr: { type: Type.NUMBER },
            recommendedPayableInr: { type: Type.NUMBER },
            estimatedTurnaroundMinutes: { type: Type.NUMBER },
            clinicalCodingAudit: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  checkName: { type: Type.STRING },
                  status: { type: Type.STRING },
                  finding: { type: Type.STRING },
                },
                required: ['checkName', 'status', 'finding'],
              },
            },
            fwaSignals: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  signalTitle: { type: Type.STRING },
                  severity: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                },
                required: ['signalTitle', 'severity', 'explanation'],
              },
            },
            abdmFhirReadiness: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  artefact: { type: Type.STRING },
                  present: { type: Type.BOOLEAN },
                  note: { type: Type.STRING },
                },
                required: ['artefact', 'present', 'note'],
              },
            },
            irdaiComplianceNotes: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: [
            'decision',
            'decisionSummary',
            'claimedTotalInr',
            'nonPayableDeductionInr',
            'roomRentProportionateDeductionInr',
            'copayDeductionInr',
            'recommendedPayableInr',
            'estimatedTurnaroundMinutes',
            'clinicalCodingAudit',
            'fwaSignals',
            'abdmFhirReadiness',
            'irdaiComplianceNotes',
          ],
        },
      },
    });

    const parsed = parseGeminiJsonSafe<Record<string, unknown>>(response.text);
    return res.json(parsed);
  } catch (err: unknown) {
    console.error('Claim analysis error:', err);
    const message =
      err instanceof Error ? err.message : 'Unexpected error while analyzing the claim.';
    return res.status(500).json({ error: message });
  }
});

interface PortfolioClaimSummary {
  claimId: string;
  cityState: string;
  submissionChannel: string;
  diagnosisGroup: string;
  claimedInr: number;
  approvedInr: number;
  turnaroundHours: number;
  fwaFlag: string;
  outcome: string;
  deductionReason: string;
}

app.post('/api/claims-intelligence', async (req, res) => {
  try {
    const { question, claims } = req.body as {
      question?: string;
      claims?: PortfolioClaimSummary[];
    };

    if (!Array.isArray(claims) || claims.length === 0) {
      return res.status(400).json({ error: 'Claims dataset array is required.' });
    }

    const ai = getGeminiClient();

    const prompt = `
You are an AI Health Insurance Claims Intelligence Director analyzing live Indian health claims flowing across ABDM, NHCX, hospitals, and insurers.

Here is the current live claims portfolio (${claims.length} claims):
${claims
  .slice(0, 120)
  .map(
    (c) =>
      `${c.claimId} | ${c.cityState} | ${c.submissionChannel} | ${c.diagnosisGroup} | Claimed: INR ${c.claimedInr} | Approved: INR ${c.approvedInr} | Turnaround: ${c.turnaroundHours}h | FWA: ${c.fwaFlag} | Outcome: ${c.outcome} | Reason: ${c.deductionReason}`
  )
  .join('\n')}

User Intelligence Question: ${question?.trim() || 'Provide an executive diagnostic of turnaround bottlenecks, leakage risks, and ABDM/FHIR impact across this claims portfolio.'}

Respond with structured, quantitative insights grounded strictly in the numbers above.
`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are an analytical Indian health insurance intelligence engine. Cite exact Claim IDs, INR figures, and turnaround hours from the dataset provided.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            executiveAnswer: { type: Type.STRING },
            keyPatterns: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  detail: { type: Type.STRING },
                },
                required: ['title', 'detail'],
              },
            },
            recommendedActions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  stakeholder: { type: Type.STRING },
                  action: { type: Type.STRING },
                },
                required: ['stakeholder', 'action'],
              },
            },
          },
          required: ['headline', 'executiveAnswer', 'keyPatterns', 'recommendedActions'],
        },
      },
    });

    const parsed = parseGeminiJsonSafe<Record<string, unknown>>(response.text);
    return res.json(parsed);
  } catch (err: unknown) {
    console.error('Claims intelligence error:', err);
    const message =
      err instanceof Error ? err.message : 'Unexpected error while generating claims intelligence.';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/claims-assistant', async (req, res) => {
  try {
    const { question, role, claimContext, history } = req.body as {
      question?: string;
      role?: string;
      claimContext?: Record<string, unknown>;
      history?: { sender: string; text: string }[];
    };

    if (!question || !question.trim()) {
      return res.status(400).json({ error: 'Please enter a question for the AI Claims Assistant.' });
    }

    const ai = getGeminiClient();

    const conversationHistory = Array.isArray(history)
      ? history
          .slice(-6)
          .map((m) => `${m.sender === 'user' ? 'User' : 'Assistant'}: ${m.text}`)
          .join('\n')
      : '';

    const prompt = `
You are an educational and operational AI Health Insurance Claims Assistant for Indian hospitals and patients.
Active User Role: ${role || 'Patient'}
${claimContext ? `Optional Selected Demo Claim Context: ${JSON.stringify(claimContext)}` : ''}
${conversationHistory ? `Recent Conversation:\n${conversationHistory}` : ''}

User Question: "${question.trim()}"

Guidelines:
- Explain complex Indian health insurance concepts clearly.
- Provide BOTH a Patient Explanation AND a Hospital Billing Team Explanation.
- Provide concrete step-by-step recommendations.
- Clearly distinguish verified facts from assumptions.
- NEVER invent policy coverage guarantees, declare fraud, or guarantee claim approval/rejection decisions.
- Always include a clear disclaimer stating that final claim decisions belong solely to the authorised insurer or claims reviewer.
`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a careful, transparent Indian healthcare claims assistant. Never hallucinate policy terms or guarantee claim approval.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summaryAnswer: { type: Type.STRING },
            patientExplanation: { type: Type.STRING },
            hospitalAdminExplanation: { type: Type.STRING },
            stepByStepRecommendations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            verifiedFacts: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            assumptionsMade: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            disclaimer: { type: Type.STRING },
          },
          required: [
            'summaryAnswer',
            'patientExplanation',
            'hospitalAdminExplanation',
            'stepByStepRecommendations',
            'verifiedFacts',
            'assumptionsMade',
            'disclaimer',
          ],
        },
      },
    });

    const parsed = parseGeminiJsonSafe<Record<string, unknown>>(response.text);
    return res.json(parsed);
  } catch (err: unknown) {
    console.error('Claims assistant error:', err);
    const message =
      err instanceof Error ? err.message : 'Unexpected error in AI Claims Assistant.';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/document-extract', async (req, res) => {
  try {
    const { documentCategory, fileName, textContent, inlineBase64, mimeType } = req.body as {
      documentCategory?: string;
      fileName?: string;
      textContent?: string;
      inlineBase64?: string;
      mimeType?: string;
    };

    if (!textContent && !inlineBase64) {
      return res.status(400).json({
        error: 'Please provide document text or upload a supported file to extract fields.',
      });
    }

    const ai = getGeminiClient();

    const instructionText = `
You are a Healthcare Document Intelligence extractor for Indian health insurance claims.
Document Category Hint: ${documentCategory || 'Auto-detect'}
File Name: ${fileName || 'uploaded-document'}

Recognise one of: Health insurance card, Policy document, Prescription, Discharge summary, Investigation report, USG report, Laboratory report, Implant invoice, Hospital bill, Pharmacy bill, Pre-authorisation form, Claim form, Consent record.

Extract structured fields for human review (NEVER treat extracted data as verified—only extract and flag issues):
- patientName (use demo-safe wording or extract as shown in demo document)
- demoIdentifier (Patient ID / Demo ID)
- abhaId (14-digit ABHA identifier if present, else "")
- hospitalName
- admissionDate (YYYY-MM-DD if available, else "")
- dischargeDate (YYYY-MM-DD if available, else "")
- diagnosis
- procedure
- invoiceNumber
- lineItems: array of { description, quantity, amountInr }
- billAmountInr (total bill number or 0 if not present)
- insurerName
- policyNumber
- documentDate
- extractionConfidence: exactly "High", "Medium", or "Low"
- missingInformation (list of missing key fields)
- inconsistentDates (list of date anomalies)
- duplicateIndicators (list of duplicate line items or duplicate document clues)
- unreadableOrAmbiguousFields (list)
- extractionNote (brief note reminding user to review and edit before confirming)
${textContent ? `\nDocument Content:\n${textContent.slice(0, 14000)}` : ''}
`;

    const contents =
      inlineBase64 && mimeType
        ? {
            parts: [
              { inlineData: { mimeType, data: inlineBase64 } },
              { text: instructionText },
            ],
          }
        : instructionText;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction:
          'Extract Indian healthcare claim document fields accurately and flag every missing, inconsistent, duplicate, or unclear detail for human review. Never fabricate unseen values.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            documentType: { type: Type.STRING },
            patientName: { type: Type.STRING },
            demoIdentifier: { type: Type.STRING },
            abhaId: { type: Type.STRING },
            hospitalName: { type: Type.STRING },
            admissionDate: { type: Type.STRING },
            dischargeDate: { type: Type.STRING },
            diagnosis: { type: Type.STRING },
            procedure: { type: Type.STRING },
            invoiceNumber: { type: Type.STRING },
            lineItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  description: { type: Type.STRING },
                  quantity: { type: Type.NUMBER },
                  amountInr: { type: Type.NUMBER },
                },
                required: ['description', 'quantity', 'amountInr'],
              },
            },
            billAmountInr: { type: Type.NUMBER },
            insurerName: { type: Type.STRING },
            policyNumber: { type: Type.STRING },
            documentDate: { type: Type.STRING },
            extractionConfidence: { type: Type.STRING },
            missingInformation: { type: Type.ARRAY, items: { type: Type.STRING } },
            inconsistentDates: { type: Type.ARRAY, items: { type: Type.STRING } },
            duplicateIndicators: { type: Type.ARRAY, items: { type: Type.STRING } },
            unreadableOrAmbiguousFields: { type: Type.ARRAY, items: { type: Type.STRING } },
            extractionNote: { type: Type.STRING },
          },
          required: [
            'documentType',
            'patientName',
            'demoIdentifier',
            'abhaId',
            'hospitalName',
            'admissionDate',
            'dischargeDate',
            'diagnosis',
            'procedure',
            'invoiceNumber',
            'lineItems',
            'billAmountInr',
            'insurerName',
            'policyNumber',
            'documentDate',
            'extractionConfidence',
            'missingInformation',
            'inconsistentDates',
            'duplicateIndicators',
            'unreadableOrAmbiguousFields',
            'extractionNote',
          ],
        },
      },
    });

    const parsed = parseGeminiJsonSafe<Record<string, unknown>>(response.text);
    return res.json(parsed);
  } catch (err: unknown) {
    console.error('Document extraction error:', err);
    const message =
      err instanceof Error ? err.message : 'Unexpected error while analyzing document.';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/policy-extract', async (req, res) => {
  try {
    const { fileName, textContent, inlineBase64, mimeType } = req.body as {
      fileName?: string;
      textContent?: string;
      inlineBase64?: string;
      mimeType?: string;
    };

    if (!textContent && !inlineBase64) {
      return res.status(400).json({ error: 'Please provide policy document text or file.' });
    }

    const ai = getGeminiClient();
    const instructionText = `
You are an Indian health insurance policy schedule parser.
File Name: ${fileName || 'policy-document'}

Extract ONLY explicit facts present in the uploaded policy wording.
CRITICAL RULE: NEVER invent coverage rules, limits, or exclusions. If any field or wording is missing or unclear, mark its status as "Manual verification required" and leave the quote empty or note it explicitly.

Extract:
- insurerName, policyName, policyNumber, tpaName, policyValidity, networkHospitalStatus
- sumInsuredInr (number or null), availableBalanceInr (number or null)
- roomRentLimitPerDayInr (number or null), icuCoverageLimitPerDayInr (number or null)
- copaymentPercent (number or null), deductibleInr (number or null)
- roomCategoryEligibility, waitingPeriods, exclusions, diseaseSubLimits, preExistingClause, preAuthRequirement, proportionateDeductionClause
- clauses: array of { topic, result, supportingClause, verificationStatus } where verificationStatus is "Extracted" or "Manual verification required".
${textContent ? `\nPolicy Document Content:\n${textContent.slice(0, 14000)}` : ''}
`;

    const contents =
      inlineBase64 && mimeType
        ? { parts: [{ inlineData: { mimeType, data: inlineBase64 } }, { text: instructionText }] }
        : instructionText;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction:
          'Extract only explicitly stated insurance policy terms and cite the supporting clause. When unavailable or ambiguous, state "Manual verification required".',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            insurerName: { type: Type.STRING },
            policyName: { type: Type.STRING },
            policyNumber: { type: Type.STRING },
            tpaName: { type: Type.STRING },
            policyValidity: { type: Type.STRING },
            networkHospitalStatus: { type: Type.STRING },
            sumInsuredInr: { type: Type.NUMBER },
            availableBalanceInr: { type: Type.NUMBER },
            roomRentLimitPerDayInr: { type: Type.NUMBER },
            icuCoverageLimitPerDayInr: { type: Type.NUMBER },
            copaymentPercent: { type: Type.NUMBER },
            deductibleInr: { type: Type.NUMBER },
            roomCategoryEligibility: { type: Type.STRING },
            waitingPeriods: { type: Type.STRING },
            exclusions: { type: Type.STRING },
            diseaseSubLimits: { type: Type.STRING },
            preExistingClause: { type: Type.STRING },
            preAuthRequirement: { type: Type.STRING },
            proportionateDeductionClause: { type: Type.STRING },
            clauses: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  topic: { type: Type.STRING },
                  result: { type: Type.STRING },
                  supportingClause: { type: Type.STRING },
                  verificationStatus: { type: Type.STRING },
                },
                required: ['topic', 'result', 'supportingClause', 'verificationStatus'],
              },
            },
          },
          required: [
            'insurerName',
            'policyName',
            'policyNumber',
            'tpaName',
            'policyValidity',
            'networkHospitalStatus',
            'roomCategoryEligibility',
            'waitingPeriods',
            'exclusions',
            'diseaseSubLimits',
            'preExistingClause',
            'preAuthRequirement',
            'proportionateDeductionClause',
            'clauses',
          ],
        },
      },
    });

    const parsed = parseGeminiJsonSafe<Record<string, unknown>>(response.text);
    return res.json(parsed);
  } catch (err: unknown) {
    console.error('Policy extraction error:', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Unexpected error parsing policy document.',
    });
  }
});

app.post('/api/claim-investigate', async (req, res) => {
  try {
    const { dossier, focusQuestion } = req.body as {
      dossier?: Record<string, unknown>;
      focusQuestion?: string;
    };

    if (!dossier) {
      return res.status(400).json({ error: 'Master claim dossier is required for investigation.' });
    }

    const ai = getGeminiClient();

    const prompt = `
You are an AI Claim Investigation Assistant supporting human hospital billing and insurer/TPA reviewers in India.
Review this Master Patient & Claim Profile JSON strictly:
${JSON.stringify(dossier).slice(0, 14000)}

Focus Question: ${focusQuestion?.trim() || 'Produce a complete structured claim investigation report covering missing documents, policy mismatches, date/amount consistency, duplicate invoices, unusual patterns, potential deductions, and review questions.'}

Rules:
- Every finding MUST include: category, severity ("Low" | "Medium" | "High"), evidence, sourceDocument, explanation, confidenceOrUncertainty, suggestedReviewQuestion.
- NEVER declare fraud independently, NEVER guarantee claim approval, and NEVER make final medical or insurance decisions.
`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'Generate evidence-backed claim investigation findings for human review. State uncertainty transparently and never declare fraud or make binding claim decisions.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            claimSummary: { type: Type.STRING },
            missingDocumentsIdentified: { type: Type.ARRAY, items: { type: Type.STRING } },
            potentialDeductionExplanation: { type: Type.STRING },
            findings: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  severity: { type: Type.STRING },
                  evidence: { type: Type.STRING },
                  sourceDocument: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                  confidenceOrUncertainty: { type: Type.STRING },
                  suggestedReviewQuestion: { type: Type.STRING },
                },
                required: [
                  'category',
                  'severity',
                  'evidence',
                  'sourceDocument',
                  'explanation',
                  'confidenceOrUncertainty',
                  'suggestedReviewQuestion',
                ],
              },
            },
            disclaimer: { type: Type.STRING },
          },
          required: [
            'claimSummary',
            'missingDocumentsIdentified',
            'potentialDeductionExplanation',
            'findings',
            'disclaimer',
          ],
        },
      },
    });

    const parsed = parseGeminiJsonSafe<Record<string, unknown>>(response.text);
    return res.json(parsed);
  } catch (err: unknown) {
    console.error('Claim investigation error:', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Unexpected error generating investigation report.',
    });
  }
});

// ---------------------------------------------------------------------------
// SwasthyaFlow Patient Payment Gateway & Refund Endpoints (Server-Side)
// ---------------------------------------------------------------------------
type ServerGatewayProvider = 'sandbox' | 'razorpay' | 'cashfree' | 'payu';

interface ServerPaymentOrder {
  orderId: string;
  idempotencyKey: string;
  claimId: string;
  patientId: string;
  method: string;
  subDetail?: string;
  amountInr: number;
  provider: ServerGatewayProvider;
  status: 'Initiated' | 'Pending' | 'Successful' | 'Failed' | 'Cancelled';
  gatewayPaymentId?: string;
  createdAt: string;
  settledAt?: string;
}

interface ServerRefundLedgerItem {
  refundId: string;
  transactionId: string;
  claimId: string;
  patientId: string;
  originalAmountInr: number;
  amountInr: number;
  reason: string;
  status: 'Refund requested' | 'Under review' | 'Approved' | 'Processing' | 'Completed' | 'Rejected';
  gatewayRefundRef?: string;
}

const EPHEMERAL_SANDBOX_HMAC_SECRET =
  process.env.PAYMENT_SANDBOX_HMAC_SECRET || crypto.randomBytes(32).toString('hex');

const serverPaymentOrders = new Map<string, ServerPaymentOrder>();
const orderIdByIdempotency = new Map<string, string>();
const serverRefunds = new Map<string, ServerRefundLedgerItem>();

function resolveConfiguredProvider(): {
  provider: ServerGatewayProvider;
  sandboxMode: boolean;
  webhookConfigured: boolean;
} {
  const requested = (process.env.PAYMENT_GATEWAY_PROVIDER || 'sandbox').toLowerCase();
  if (
    requested === 'razorpay' &&
    process.env.RAZORPAY_KEY_ID &&
    process.env.RAZORPAY_KEY_SECRET
  ) {
    return {
      provider: 'razorpay',
      sandboxMode: false,
      webhookConfigured: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET),
    };
  }
  if (
    requested === 'cashfree' &&
    process.env.CASHFREE_APP_ID &&
    process.env.CASHFREE_SECRET_KEY
  ) {
    return {
      provider: 'cashfree',
      sandboxMode: false,
      webhookConfigured: Boolean(process.env.CASHFREE_SECRET_KEY),
    };
  }
  if (
    requested === 'payu' &&
    process.env.PAYU_MERCHANT_KEY &&
    process.env.PAYU_MERCHANT_SALT
  ) {
    return {
      provider: 'payu',
      sandboxMode: false,
      webhookConfigured: Boolean(process.env.PAYU_MERCHANT_SALT),
    };
  }
  return {
    provider: 'sandbox',
    sandboxMode: true,
    webhookConfigured: true,
  };
}

function getActiveHmacSecret(provider: ServerGatewayProvider): string {
  if (provider === 'razorpay' && process.env.RAZORPAY_KEY_SECRET) {
    return process.env.RAZORPAY_KEY_SECRET;
  }
  if (provider === 'cashfree' && process.env.CASHFREE_SECRET_KEY) {
    return process.env.CASHFREE_SECRET_KEY;
  }
  if (provider === 'payu' && process.env.PAYU_MERCHANT_SALT) {
    return process.env.PAYU_MERCHANT_SALT;
  }
  return EPHEMERAL_SANDBOX_HMAC_SECRET;
}

function signGatewayPayload(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

function safeCompareSignature(expectedHex: string, providedHex: string): boolean {
  if (!expectedHex || !providedHex || expectedHex.length !== providedHex.length) {
    return false;
  }
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expectedHex, 'utf8'),
      Buffer.from(providedHex, 'utf8')
    );
  } catch {
    return false;
  }
}

app.get('/api/payments/config', (_req, res) => {
  const cfg = resolveConfiguredProvider();
  return res.json({
    provider: cfg.provider,
    sandboxMode: cfg.sandboxMode,
    webhookConfigured: cfg.webhookConfigured,
    supportedProviders: ['sandbox', 'razorpay', 'cashfree', 'payu'],
    supportedMethods: [
      'Health Insurance',
      'UPI',
      'Debit Card',
      'Credit Card',
      'Net Banking',
      'Cash',
      'Bank Transfer',
      'Split Payment',
    ],
  });
});

app.post('/api/payments/create-order', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;

  // Strictly reject sensitive credential fields if ever transmitted
  if ('cvv' in body || 'upiPin' in body || 'pin' in body || 'cardNumber' in body) {
    return res.status(400).json({
      error:
        'Security policy violation: Raw card numbers, CVV, or UPI PIN must never be transmitted or stored.',
    });
  }

  const claimId = String(body.claimId || '').trim();
  const patientId = String(body.patientId || '').trim();
  const method = String(body.method || '').trim();
  const subDetail = body.subDetail ? String(body.subDetail).slice(0, 120) : undefined;
  const amountInr = Number(body.amountInr);
  const remainingPayableInr = Number(body.remainingPayableInr);
  const idempotencyKey =
    String(body.idempotencyKey || '').trim() ||
    `IDEM-${claimId}-${Date.now()}`;

  if (!claimId || !patientId || !method) {
    return res.status(400).json({ error: 'claimId, patientId, and method are required.' });
  }
  if (!Number.isFinite(amountInr) || amountInr <= 0) {
    return res.status(400).json({ error: 'Payment amountInr must be greater than ₹0.' });
  }
  if (Number.isFinite(remainingPayableInr) && amountInr > remainingPayableInr) {
    return res.status(400).json({
      error: `Overpayment blocked: requested ₹${amountInr} exceeds remaining balance ₹${remainingPayableInr}.`,
    });
  }

  const existingOrderId = orderIdByIdempotency.get(idempotencyKey);
  if (existingOrderId) {
    const existingOrder = serverPaymentOrders.get(existingOrderId);
    if (existingOrder) {
      const challengeGatewayPaymentId =
        existingOrder.gatewayPaymentId || `pay_${existingOrder.provider}_${existingOrder.orderId.slice(-6)}`;
      const sig = signGatewayPayload(
        `${existingOrder.orderId}|${challengeGatewayPaymentId}|${existingOrder.amountInr}`,
        getActiveHmacSecret(existingOrder.provider)
      );
      return res.json({
        deduplicated: true,
        order: existingOrder,
        sandboxChallengeSignature: existingOrder.provider === 'sandbox' ? sig : undefined,
        challengeGatewayPaymentId:
          existingOrder.provider === 'sandbox' ? challengeGatewayPaymentId : undefined,
      });
    }
  }

  const cfg = resolveConfiguredProvider();
  const orderId = `ORD-SF-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const order: ServerPaymentOrder = {
    orderId,
    idempotencyKey,
    claimId,
    patientId,
    method,
    subDetail,
    amountInr: Math.round(amountInr),
    provider: cfg.provider,
    status: 'Initiated',
    createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
  };

  serverPaymentOrders.set(orderId, order);
  orderIdByIdempotency.set(idempotencyKey, orderId);

  const challengeGatewayPaymentId = `pay_sandbox_${crypto.randomBytes(4).toString('hex')}`;
  const sandboxChallengeSignature =
    cfg.provider === 'sandbox'
      ? signGatewayPayload(
          `${orderId}|${challengeGatewayPaymentId}|${order.amountInr}`,
          getActiveHmacSecret(cfg.provider)
        )
      : undefined;

  return res.json({
    deduplicated: false,
    sandboxMode: cfg.sandboxMode,
    provider: cfg.provider,
    order,
    challengeGatewayPaymentId: cfg.sandboxMode ? challengeGatewayPaymentId : undefined,
    sandboxChallengeSignature,
  });
});

app.post('/api/payments/verify', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const orderId = String(body.orderId || '').trim();
  const gatewayPaymentId = String(body.gatewayPaymentId || '').trim();
  const providedSignature = String(body.signature || '').trim();
  const paidAmountInr = Number(body.paidAmountInr);
  const simulateOutcome = body.simulateOutcome ? String(body.simulateOutcome) : 'Success';

  if (!orderId) {
    return res.status(400).json({ error: 'orderId is required for gateway verification.' });
  }

  const order = serverPaymentOrders.get(orderId);
  if (!order) {
    return res.status(404).json({ error: `Payment order ${orderId} not found.` });
  }

  // Prevent duplicate callback settlement
  if (order.status === 'Successful') {
    return res.json({
      duplicate: true,
      verified: true,
      status: 'Successful',
      order,
      message: 'Duplicate callback safely ignored; order was already settled.',
    });
  }

  if (simulateOutcome === 'Failed') {
    order.status = 'Failed';
    return res.status(402).json({
      verified: false,
      status: 'Failed',
      order,
      error: 'Gateway payment authorisation declined or timed out.',
    });
  }

  if (simulateOutcome === 'Cancelled') {
    order.status = 'Cancelled';
    return res.status(400).json({
      verified: false,
      status: 'Cancelled',
      order,
      error: 'Customer cancelled payment before gateway completion.',
    });
  }

  if (simulateOutcome === 'Pending') {
    order.status = 'Pending';
    return res.status(202).json({
      verified: false,
      status: 'Pending',
      order,
      message: 'Payment is awaiting bank settlement / UPI webhook confirmation.',
    });
  }

  // Reject amount mismatches cleanly
  if (!Number.isFinite(paidAmountInr) || Math.round(paidAmountInr) !== order.amountInr) {
    return res.status(400).json({
      verified: false,
      status: 'Failed',
      error: `Payment amount mismatch: order expects ₹${order.amountInr}, received ₹${paidAmountInr}.`,
    });
  }

  if (!gatewayPaymentId || !providedSignature) {
    return res.status(400).json({
      verified: false,
      error: 'gatewayPaymentId and HMAC signature are required.',
    });
  }

  const expectedSignature = signGatewayPayload(
    `${order.orderId}|${gatewayPaymentId}|${order.amountInr}`,
    getActiveHmacSecret(order.provider)
  );

  if (!safeCompareSignature(expectedSignature, providedSignature)) {
    return res.status(400).json({
      verified: false,
      status: 'Failed',
      error: 'Gateway signature verification failed (HMAC-SHA256 mismatch). Payment NOT marked Successful.',
    });
  }

  order.status = 'Successful';
  order.gatewayPaymentId = gatewayPaymentId;
  order.settledAt = new Date().toISOString().slice(0, 16).replace('T', ' ');

  return res.json({
    duplicate: false,
    verified: true,
    status: 'Successful',
    order,
    receiptNumber: `RCPT-SF-${Math.floor(2026100 + Math.random() * 899900)}`,
  });
});

app.post('/api/payments/webhook', (req, res) => {
  const cfg = resolveConfiguredProvider();
  const webhookSecret =
    (cfg.provider === 'razorpay' ? process.env.RAZORPAY_WEBHOOK_SECRET : undefined) ||
    getActiveHmacSecret(cfg.provider);
  const signatureHeader = String(
    req.headers['x-swasthyaflow-signature'] ||
      req.headers['x-razorpay-signature'] ||
      ''
  ).trim();
  const rawPayload = JSON.stringify(req.body || {});
  const expectedSig = signGatewayPayload(rawPayload, webhookSecret);

  if (!safeCompareSignature(expectedSig, signatureHeader)) {
    return res.status(401).json({
      verified: false,
      error: 'Webhook signature verification failed.',
    });
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const orderId = String(body.orderId || '').trim();
  const gatewayPaymentId = String(body.gatewayPaymentId || `wh_${Date.now()}`).trim();
  const eventStatus = String(body.status || 'Successful');
  const order = serverPaymentOrders.get(orderId);

  if (!order) {
    return res.status(404).json({ error: `Order ${orderId} not found.` });
  }

  if (order.status === 'Successful') {
    return res.json({ duplicate: true, status: 'Successful', order });
  }

  if (eventStatus === 'Successful') {
    order.status = 'Successful';
    order.gatewayPaymentId = gatewayPaymentId;
    order.settledAt = new Date().toISOString().slice(0, 16).replace('T', ' ');
  } else if (eventStatus === 'Failed') {
    order.status = 'Failed';
  }

  return res.json({ duplicate: false, verified: true, order });
});

app.post('/api/payments/record-offline', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const role = String(body.role || '').trim();
  const allowedRoles = [
    'Reception',
    'Admission Desk',
    'Hospital Billing Team',
    'Insurance Desk',
    'Hospital Administrator',
  ];

  if (!allowedRoles.includes(role)) {
    return res.status(403).json({
      error: `Role "${role || 'Unknown'}" is not authorised to record offline counter cash or bank transfer payments.`,
    });
  }

  const claimId = String(body.claimId || '').trim();
  const patientId = String(body.patientId || '').trim();
  const method = String(body.method || 'Cash').trim();
  const amountInr = Number(body.amountInr);
  const remainingPayableInr = Number(body.remainingPayableInr);
  const counterRef = String(body.counterRef || `CTR-${Date.now().toString().slice(-6)}`).trim();

  if (!claimId || !patientId) {
    return res.status(400).json({ error: 'claimId and patientId are required.' });
  }
  if (!Number.isFinite(amountInr) || amountInr <= 0) {
    return res.status(400).json({ error: 'Offline amountInr must be greater than ₹0.' });
  }
  if (Number.isFinite(remainingPayableInr) && amountInr > remainingPayableInr) {
    return res.status(400).json({
      error: `Overpayment blocked: ₹${amountInr} exceeds remaining balance ₹${remainingPayableInr}.`,
    });
  }

  const orderId = `ORD-OFF-${Date.now().toString(36).toUpperCase()}`;
  return res.json({
    verified: true,
    status: 'Successful',
    orderId,
    gatewayPaymentId: counterRef,
    receiptNumber: `RCPT-CTR-${Math.floor(2026100 + Math.random() * 899900)}`,
    recordedByRole: role,
    method,
    amountInr: Math.round(amountInr),
  });
});

app.post('/api/payments/refund', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const action = String(body.action || 'request').trim();
  const role = String(body.role || '').trim();

  const canInitiate = ['Hospital Billing Team', 'Insurance Desk', 'Hospital Administrator'].includes(role);
  const canApproveOrComplete = ['Hospital Billing Team', 'Hospital Administrator'].includes(role);

  if (action === 'request') {
    if (!canInitiate) {
      return res.status(403).json({
        error: `Role "${role}" is not authorised to initiate refund requests.`,
      });
    }
    const transactionId = String(body.transactionId || '').trim();
    const claimId = String(body.claimId || '').trim();
    const patientId = String(body.patientId || '').trim();
    const reason = String(body.reason || '').trim();
    const amountInr = Number(body.amountInr);
    const originalAmountInr = Number(body.originalAmountInr);
    const alreadyRefundedInr = Number(body.alreadyRefundedInr || 0);

    if (!transactionId || !claimId || !reason) {
      return res.status(400).json({ error: 'transactionId, claimId, and refund reason are required.' });
    }
    if (!Number.isFinite(amountInr) || amountInr <= 0) {
      return res.status(400).json({ error: 'Refund amountInr must be greater than ₹0.' });
    }
    if (
      Number.isFinite(originalAmountInr) &&
      amountInr + alreadyRefundedInr > originalAmountInr
    ) {
      return res.status(400).json({
        error: `Refund total (₹${amountInr + alreadyRefundedInr}) exceeds original verified transaction amount (₹${originalAmountInr}).`,
      });
    }

    const refundId = `RFD-2026-${Math.floor(100 + Math.random() * 899)}`;
    const item: ServerRefundLedgerItem = {
      refundId,
      transactionId,
      claimId,
      patientId,
      originalAmountInr: Number.isFinite(originalAmountInr) ? originalAmountInr : amountInr,
      amountInr: Math.round(amountInr),
      reason,
      status: 'Refund requested',
    };
    serverRefunds.set(refundId, item);
    return res.json({ refund: item });
  }

  if (!canApproveOrComplete) {
    return res.status(403).json({
      error: `Role "${role}" is not authorised to review, process, complete, or reject refunds.`,
    });
  }

  const refundId = String(body.refundId || '').trim();
  const nextStatus = String(body.nextStatus || '').trim() as ServerRefundLedgerItem['status'];
  const gatewayRefundRef = body.gatewayRefundRef ? String(body.gatewayRefundRef).trim() : undefined;

  if (!refundId || !nextStatus) {
    return res.status(400).json({ error: 'refundId and nextStatus are required.' });
  }
  if (nextStatus === 'Completed' && !gatewayRefundRef) {
    return res.status(400).json({
      error: 'Cannot mark refund Completed without confirmed gatewayRefundRef.',
    });
  }

  const existing = serverRefunds.get(refundId);
  if (existing) {
    existing.status = nextStatus;
    if (gatewayRefundRef) existing.gatewayRefundRef = gatewayRefundRef;
  }

  return res.json({
    refundId,
    status: nextStatus,
    gatewayRefundRef,
    receiptNumber:
      nextStatus === 'Completed' ? `RFD-RCPT-${Math.floor(10000 + Math.random() * 89999)}` : undefined,
  });
});

// Ensure unknown /api/* paths always return structured JSON (never HTML)
app.all('/api/*', (req, res) => {
  res.status(404).json({
    error: `API endpoint ${req.method} ${req.originalUrl} not found.`,
  });
});

// Structured JSON error handler for body parser / payload size / JSON syntax errors
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (req.path.startsWith('/api/')) {
    const e = err as { type?: string; status?: number; message?: string };
    if (e?.type === 'entity.too.large') {
      return res.status(413).json({
        error: 'Uploaded payload exceeds the 12 MB server request limit. Please upload a smaller file.',
      });
    }
    if (e?.type === 'entity.parse.failed') {
      return res.status(400).json({
        error: 'Malformed JSON request payload sent to API.',
      });
    }
    return res.status(e?.status || 500).json({
      error: e?.message || 'Internal server error handling API request.',
    });
  }
  return next(err);
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
