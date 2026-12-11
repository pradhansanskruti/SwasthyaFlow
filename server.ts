import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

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
- Check Room Rent Proportionate Deduction: if room rent per day exceeds the policy room rent cap, non-ICU variable charges (surgeon, nursing, diagnostics) are proportionally reduced unless exempted; ICU is typically exempt from room-rent proportionate deduction, or state the exact calculation clearly.
- Check NPPA (National Pharmaceutical Pricing Authority) price ceilings if cardiac stents (DES cap ~INR 38,260) or orthopedic implants appear.
- Check Clinical Appropriateness & Fraud/Waste/Abuse (FWA) signals: length-of-stay justification, diagnostic-to-diagnosis consistency, unbundling of surgical packages, or upcoding.
- Check ABDM / NHCX readiness: if consent is missing or EHR is unstructured, note impact on Straight-Through Processing (STP) and turnaround time.
- Calculate exact numbers consistently so that claimedTotalInr - nonPayableDeductionInr - roomRentProportionateDeductionInr - copayDeductionInr = recommendedPayableInr (or 0 if waiting period fails / rejected).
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
            decisionSummary: {
              type: Type.STRING,
              description: '2-3 sentence executive adjudication rationale.',
            },
            claimedTotalInr: { type: Type.NUMBER },
            nonPayableDeductionInr: { type: Type.NUMBER },
            roomRentProportionateDeductionInr: { type: Type.NUMBER },
            copayDeductionInr: { type: Type.NUMBER },
            recommendedPayableInr: { type: Type.NUMBER },
            estimatedTurnaroundMinutes: {
              type: Type.NUMBER,
              description: 'Estimated processing time in minutes based on FHIR readiness and complexity.',
            },
            clinicalCodingAudit: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  checkName: { type: Type.STRING },
                  status: { type: Type.STRING, description: 'PASS, WARNING, or FLAG' },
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
                  severity: { type: Type.STRING, description: 'LOW, MEDIUM, or HIGH' },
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

    const rawText = response.text;
    if (!rawText) {
      return res.status(502).json({
        error: 'The AI adjudication engine returned an empty response. Please retry.',
      });
    }

    const parsed = JSON.parse(rawText);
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
  .map(
    (c) =>
      `${c.claimId} | ${c.cityState} | ${c.submissionChannel} | ${c.diagnosisGroup} | Claimed: INR ${c.claimedInr} | Approved: INR ${c.approvedInr} | Turnaround: ${c.turnaroundHours}h | FWA: ${c.fwaFlag} | Outcome: ${c.outcome} | Reason: ${c.deductionReason}`
  )
  .join('\n')}

User Intelligence Question: ${question?.trim() || 'Provide an executive diagnostic of turnaround bottlenecks, fraud/leakage risks, and ABDM/FHIR impact across this claims portfolio.'}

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
                  stakeholder: {
                    type: Type.STRING,
                    description: 'Hospital, Patient, Insurer, or Technology System',
                  },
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

    const rawText = response.text;
    if (!rawText) {
      return res.status(502).json({
        error: 'The AI intelligence engine returned an empty response.',
      });
    }

    return res.json(JSON.parse(rawText));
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
- Explain complex Indian health insurance concepts (pre-authorisation, claim query vs rejection, out-of-pocket expenditure, IRDAI List I consumables, room-rent sub-limits, ABDM/ABHA consent) in clear, calm, plain English.
- Provide BOTH a Patient Explanation (empathetic, simple terms) AND a Hospital Billing Team Explanation (actionable documentation/coding guidance).
- Provide concrete step-by-step recommendations.
- Clearly distinguish verified general facts/context from assumptions (list assumptions explicitly).
- NEVER invent policy coverage guarantees or claim approval/rejection decisions.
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

    const rawText = response.text;
    if (!rawText) {
      return res.status(502).json({ error: 'Assistant returned an empty response.' });
    }
    return res.json(JSON.parse(rawText));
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
        error: 'Please provide document text or upload a file to extract fields.',
      });
    }

    const ai = getGeminiClient();

    const instructionText = `
You are a Healthcare Document Intelligence extractor for Indian health insurance claims.
Document Category Hint: ${documentCategory || 'Auto-detect'}
File Name: ${fileName || 'uploaded-document'}

Extract structured fields from this document for human review (NEVER treat extracted data as verified—only extract and flag issues).
Rules:
- Replace any real-looking personal identifiers with a patient-free demo identifier if needed, or extract the demo ID present.
- Extract: documentType, demoIdentifier, hospitalName, admissionDate, dischargeDate, diagnosis, procedure, billAmountInr (number or 0 if not present), documentDate.
- Carefully detect and highlight: missingInformation (list), inconsistentDates (list), duplicateIndicators (list), unreadableOrAmbiguousFields (list).
- Provide a brief extractionConfidenceNote reminding the user to review and edit before using.
${textContent ? `\nDocument Content:\n${textContent.slice(0, 12000)}` : ''}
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
          'Extract Indian healthcare claim document fields accurately and flag every missing, inconsistent, duplicate, or unclear detail for human review.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            documentType: { type: Type.STRING },
            demoIdentifier: { type: Type.STRING },
            hospitalName: { type: Type.STRING },
            admissionDate: { type: Type.STRING },
            dischargeDate: { type: Type.STRING },
            diagnosis: { type: Type.STRING },
            procedure: { type: Type.STRING },
            billAmountInr: { type: Type.NUMBER },
            documentDate: { type: Type.STRING },
            missingInformation: { type: Type.ARRAY, items: { type: Type.STRING } },
            inconsistentDates: { type: Type.ARRAY, items: { type: Type.STRING } },
            duplicateIndicators: { type: Type.ARRAY, items: { type: Type.STRING } },
            unreadableOrAmbiguousFields: { type: Type.ARRAY, items: { type: Type.STRING } },
            extractionNote: { type: Type.STRING },
          },
          required: [
            'documentType',
            'demoIdentifier',
            'hospitalName',
            'admissionDate',
            'dischargeDate',
            'diagnosis',
            'procedure',
            'billAmountInr',
            'documentDate',
            'missingInformation',
            'inconsistentDates',
            'duplicateIndicators',
            'unreadableOrAmbiguousFields',
            'extractionNote',
          ],
        },
      },
    });

    const rawText = response.text;
    if (!rawText) {
      return res.status(502).json({ error: 'Document extraction returned an empty response.' });
    }
    return res.json(JSON.parse(rawText));
  } catch (err: unknown) {
    console.error('Document extraction error:', err);
    const message =
      err instanceof Error ? err.message : 'Unexpected error while analyzing document.';
    return res.status(500).json({ error: message });
  }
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
