import { computeBillingTotals } from './masterStore';
import type {
  ClaimBillingLedger,
  ClaimRecord,
  GatewayConfigState,
  MasterPatientProfile,
  PatientPaymentSummary,
  PaymentMethodType,
  PaymentStatus,
  PaymentTransactionRecord,
  RefundRecord,
  RefundStatus,
  SavedRoomAdmissionRecord,
} from '../types/claims';

export const DEFAULT_GATEWAY_CONFIG: GatewayConfigState = {
  activeProvider: 'sandbox',
  sandboxMode: true,
  enabledMethods: [
    'Health Insurance',
    'UPI',
    'Debit Card',
    'Credit Card',
    'Net Banking',
    'Cash',
    'Bank Transfer',
    'Split Payment',
  ],
  hospitalCounterEnabled: true,
  splitPaymentEnabled: true,
  lastConfiguredAt: '2026-12-12 09:00',
};

export interface SplitAllocationDraft {
  id: string;
  method: Exclude<PaymentMethodType, 'Split Payment'>;
  amountInr: number;
  subDetail?: string;
}

export interface SplitValidationResult {
  valid: boolean;
  error?: string;
  totalAllocatedInr: number;
  remainingAfterSplitInr: number;
}

export function validateSplitAllocations(
  allocations: SplitAllocationDraft[],
  outstandingInr: number
): SplitValidationResult {
  if (allocations.length < 2) {
    const total = allocations.reduce((s, a) => s + (Number(a.amountInr) || 0), 0);
    return {
      valid: false,
      error: 'Split payment requires at least 2 payment legs.',
      totalAllocatedInr: total,
      remainingAfterSplitInr: Math.max(0, outstandingInr - total),
    };
  }

  let totalAllocatedInr = 0;
  for (let i = 0; i < allocations.length; i += 1) {
    const amt = Number(allocations[i].amountInr);
    if (!Number.isFinite(amt) || amt <= 0) {
      return {
        valid: false,
        error: `Leg #${i + 1} (${allocations[i].method}) must have an amount greater than ₹0.`,
        totalAllocatedInr,
        remainingAfterSplitInr: Math.max(0, outstandingInr - totalAllocatedInr),
      };
    }
    totalAllocatedInr += Math.round(amt);
  }

  if (outstandingInr <= 0) {
    return {
      valid: false,
      error: 'No patient outstanding balance remains for this claim.',
      totalAllocatedInr,
      remainingAfterSplitInr: 0,
    };
  }

  if (totalAllocatedInr > outstandingInr) {
    return {
      valid: false,
      error: `Split total (₹${totalAllocatedInr.toLocaleString('en-IN')}) exceeds remaining payable balance (₹${outstandingInr.toLocaleString('en-IN')}). Reduce amounts to avoid overpayment.`,
      totalAllocatedInr,
      remainingAfterSplitInr: 0,
    };
  }

  return {
    valid: true,
    totalAllocatedInr,
    remainingAfterSplitInr: Math.max(0, outstandingInr - totalAllocatedInr),
  };
}

export function computePatientPaymentSummary(params: {
  claim: ClaimRecord;
  patient?: MasterPatientProfile;
  admission?: SavedRoomAdmissionRecord;
  ledger?: ClaimBillingLedger;
  transactions: PaymentTransactionRecord[];
  refunds: RefundRecord[];
}): PatientPaymentSummary {
  const { claim, patient, admission, ledger, transactions, refunds } = params;

  const totals = ledger ? computeBillingTotals(ledger) : null;
  const totalEstimatedBillInr =
    admission?.totalEstimatedAccommodationInr
      ? Math.max(claim.claimedInr, admission.totalEstimatedAccommodationInr + 50000)
      : claim.claimedInr;

  const finalHospitalBillInr = totals ? totals.netBillAfterDiscountInr : claim.claimedInr;
  const nonPayableChargesInr = totals ? totals.totalEstimatedDeductionsInr : claim.estimatedOopInr;

  const insuranceRequestedInr = claim.claimedInr;

  // CRITICAL: Only confirmed insurer adjudication counts as approved; never treat submitted claims as approved.
  const hasConfirmedApproval =
    ledger?.confirmedInsurerApprovedInr !== null && ledger?.confirmedInsurerApprovedInr !== undefined
      ? true
      : ['Approved', 'Partially approved', 'Settled'].includes(claim.outcome);

  const insuranceApprovedInr = hasConfirmedApproval
    ? ledger?.confirmedInsurerApprovedInr !== null && ledger?.confirmedInsurerApprovedInr !== undefined
      ? Math.max(0, ledger.confirmedInsurerApprovedInr)
      : Math.max(0, claim.approvedInr)
    : 0;

  const claimTransactions = transactions.filter((t) => t.claimId === claim.claimId);
  const claimRefunds = refunds.filter((r) => r.claimId === claim.claimId);

  const insurerTxReceivedInr = claimTransactions
    .filter((t) => t.payerKind === 'Insurer' && t.status === 'Successful')
    .reduce((s, t) => s + t.amountInr, 0);

  const insuranceReceivedInr =
    claim.outcome === 'Settled' || ledger?.reconciled
      ? Math.max(insuranceApprovedInr, insurerTxReceivedInr)
      : insurerTxReceivedInr;

  const pendingInsurerReceivableInr = Math.max(0, insuranceApprovedInr - insuranceReceivedInr);

  // If insurer hasn't approved yet (Submitted/Under review/Query), patient payable shows bill minus deposit/confirmed insurer (0)
  // OR if insurer approved/rejected, exact balance is Final Bill - Confirmed Insurer Approved.
  const patientPayableInr = Math.max(0, finalHospitalBillInr - insuranceApprovedInr);

  // Deposits stored on ledger + verified online/offline patient transactions recorded after admission advance
  const postAdvancePatientPaidInr = claimTransactions
    .filter(
      (t) =>
        t.payerKind === 'Patient' &&
        t.status === 'Successful' &&
        !t.transactionId.startsWith('TXN-ADV-')
    )
    .reduce((s, t) => s + t.amountInr, 0);

  const patientGrossPaidInr = (ledger?.depositsInr ?? 0) + postAdvancePatientPaidInr;

  const completedRefundsInr = claimRefunds
    .filter((r) => r.status === 'Completed')
    .reduce((s, r) => s + r.amountInr, 0);

  const patientPaidAmountInr = Math.max(0, patientGrossPaidInr - completedRefundsInr);
  const outstandingBalanceInr = Math.max(0, patientPayableInr - patientPaidAmountInr);

  // Determine overall PaymentStatus across all 9 required states
  let overallPaymentStatus: PaymentStatus = 'Not initiated';
  if (completedRefundsInr > 0) {
    overallPaymentStatus =
      patientGrossPaidInr > 0 && completedRefundsInr >= patientGrossPaidInr
        ? 'Refunded'
        : 'Partially refunded';
  } else if (patientPayableInr === 0 && (insuranceApprovedInr > 0 || finalHospitalBillInr === 0)) {
    overallPaymentStatus = 'Successful';
  } else if (patientPaidAmountInr >= patientPayableInr && patientPayableInr > 0) {
    overallPaymentStatus = 'Successful';
  } else if (patientPaidAmountInr > 0 && outstandingBalanceInr > 0) {
    overallPaymentStatus = 'Partially paid';
  } else {
    const latestPatientTx = [...claimTransactions]
      .filter((t) => t.payerKind === 'Patient')
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0];
    if (latestPatientTx) {
      if (latestPatientTx.status === 'Pending') overallPaymentStatus = 'Pending';
      else if (latestPatientTx.status === 'Initiated') overallPaymentStatus = 'Initiated';
      else if (latestPatientTx.status === 'Failed') overallPaymentStatus = 'Failed';
      else if (latestPatientTx.status === 'Cancelled') overallPaymentStatus = 'Cancelled';
    }
  }

  return {
    patientName: patient?.patientName || claim.patientName,
    patientId: patient?.patientId || claim.patientDemoId,
    admissionId: admission?.id || `ADM-${claim.claimId.slice(-4)}`,
    claimId: claim.claimId,
    hospitalName: admission?.hospitalName || claim.hospitalName,
    roomNumber: admission?.demoRoomNumber || 'Pending Allocation',
    roomCategory: admission?.roomCategory || 'Standard Ward',
    totalEstimatedBillInr,
    finalHospitalBillInr,
    insuranceRequestedInr,
    insuranceApprovedInr,
    insuranceReceivedInr,
    pendingInsurerReceivableInr,
    nonPayableChargesInr,
    patientPayableInr,
    patientPaidAmountInr,
    refundedAmountInr: completedRefundsInr,
    outstandingBalanceInr,
    overallPaymentStatus,
  };
}

function createSeededRng(seedStr: string) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = (h >>> 0) || 123456789;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function realisticTime(rng: () => number, minHour = 8, maxHour = 21): string {
  const hr = minHour + Math.floor(rng() * (maxHour - minHour + 1));
  const min = Math.floor(rng() * 60);
  return `${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

export function buildInitialPaymentTransactions(
  claims: ClaimRecord[],
  patients: MasterPatientProfile[],
  admissions: SavedRoomAdmissionRecord[],
  ledgersByClaim: Record<string, ClaimBillingLedger>
): PaymentTransactionRecord[] {
  const txns: PaymentTransactionRecord[] = [];
  const activeSlice = claims.slice(0, 36);

  const upiHandles = ['@okicici', '@okaxis', '@ybl', '@oksbi', '@okhdfcbank'] as const;
  const upiApps = ['Google Pay', 'PhonePe', 'Paytm', 'BHIM UPI'] as const;
  const debitCards = [
    'HDFC Visa Debit •••• 4821',
    'SBI Global RuPay •••• 3319',
    'ICICI Mastercard Debit •••• 6042',
    'Axis Visa Debit •••• 1974',
  ] as const;
  const creditCards = [
    'HDFC Regalia Credit •••• 9104',
    'ICICI Coral Credit •••• 7742',
    'SBI SimplyCLICK •••• 5288',
    'Axis Magnus Credit •••• 8410',
  ] as const;
  const banks = ['HDFC Bank', 'State Bank of India', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank'] as const;
  const failureReasons = [
    'Issuing bank 3DS OTP authentication timed out.',
    'UPI collect request expired after 5 minutes.',
    'Daily UPI transfer limit exceeded — retry with Debit/NetBanking.',
    'Card issuer declined international/e-comm limit temporarily.',
  ] as const;

  activeSlice.forEach((clm, idx) => {
    const rng = createSeededRng(`${clm.claimId}-${idx}`);
    const pt = patients.find(
      (p) => p.patientDemoId === clm.patientDemoId || p.linkedClaimIds.includes(clm.claimId)
    );
    const adm = admissions.find(
      (a) => a.linkedClaimId === clm.claimId || a.patientDemoId === clm.patientDemoId
    );
    const ledger = ledgersByClaim[clm.claimId];
    const patientId = pt?.patientId || clm.patientDemoId;
    const cleanSlug = clm.patientName
      .replace(/\(Demo\)/gi, '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z]+/g, '.')
      .replace(/^\.+|\.+$/g, '') || 'patient';

    const advRoll = rng();
    const advMethod: PaymentMethodType =
      advRoll < 0.44 ? 'UPI' : advRoll < 0.72 ? 'Debit Card' : advRoll < 0.9 ? 'Cash' : 'Net Banking';

    // 1. Admission advance counter/online deposit (reconciled exactly with ledger.depositsInr)
    if (ledger && ledger.depositsInr > 0) {
      const advTime = realisticTime(rng, 8, 13);
      const advSub =
        advMethod === 'UPI'
          ? rng() < 0.5
            ? `Admission Advance (UPI Dynamic QR)`
            : `Admission Advance (${pick(upiApps, rng)} · ${cleanSlug}${pick(upiHandles, rng)})`
          : advMethod === 'Debit Card'
          ? `Admission Advance (${pick(debitCards, rng)})`
          : advMethod === 'Net Banking'
          ? `Admission Advance (${pick(banks, rng)} NetBanking)`
          : `Admission Advance (Counter #${1 + Math.floor(rng() * 3)} Cash Scroll)`;

      txns.push({
        transactionId: `TXN-ADV-${clm.claimId}`,
        orderId: `ORD-ADV-${1000 + Math.floor(rng() * 8900)}`,
        idempotencyKey: `IDEM-ADV-${clm.claimId}`,
        claimId: clm.claimId,
        patientId,
        admissionId: adm?.id,
        timestamp: `${clm.admissionDate} ${advTime}`,
        method: advMethod,
        subDetail: advSub,
        payerKind: 'Patient',
        amountInr: ledger.depositsInr,
        status: 'Successful',
        gatewayProvider: 'sandbox',
        gatewayPaymentId:
          advMethod === 'Cash'
            ? `CTR-CASH-${String(1040 + idx * 17)}`
            : `pay_sbx_${Math.floor(100000 + rng() * 899999)}`,
        signatureVerified: advMethod !== 'Cash',
        receiptNumber: `RCPT-SF-${260100 + idx * 13 + Math.floor(rng() * 9)}`,
        recordedByRole: advMethod === 'Cash' ? (idx % 2 === 0 ? 'Reception' : 'Admission Desk') : 'Patient',
        isSandbox: true,
      });
    }

    // 2. Insurer remittance record for Settled claims with realistic timestamps
    if (clm.outcome === 'Settled' && clm.approvedInr > 0) {
      txns.push({
        transactionId: `TXN-INS-${clm.claimId}`,
        orderId: `ORD-INS-${2000 + Math.floor(rng() * 7900)}`,
        idempotencyKey: `IDEM-INS-${clm.claimId}`,
        claimId: clm.claimId,
        patientId,
        admissionId: adm?.id,
        timestamp: `${clm.dischargeDate} ${realisticTime(rng, 14, 18)}`,
        method: 'Health Insurance',
        subDetail: `Cashless NEFT (${clm.insurerName}) · UTR ${ledger?.settlementUtr || `HDFCR52026${100000 + idx}`}`,
        payerKind: 'Insurer',
        amountInr: clm.approvedInr,
        status: 'Successful',
        gatewayProvider: 'sandbox',
        gatewayPaymentId: ledger?.settlementUtr || `HDFCR52026${100000 + idx}`,
        signatureVerified: true,
        receiptNumber: `RCPT-INS-${265100 + idx * 11}`,
        recordedByRole: 'Hospital Billing Team',
        isSandbox: true,
      });
    }

    // 3. Post-admission discharge / co-pay / split / realistic non-success patient payments
    const totals = computePatientPaymentSummary({
      claim: clm,
      patient: pt,
      admission: adm,
      ledger,
      transactions: [],
      refunds: [],
    });
    const remaining = totals.outstandingBalanceInr;

    if (remaining >= 3000) {
      const behavior = rng();

      if (behavior < 0.22) {
        // Realistic full or partial co-pay via UPI / Card / Cash / NetBanking / Bank Transfer
        const payRatio = rng() < 0.55 ? 1 : 0.45 + rng() * 0.4;
        const rawAmt = Math.round((remaining * payRatio) / 10) * 10;
        const payAmt = Math.max(1200, Math.min(remaining, rawAmt));
        const methodChoice: PaymentMethodType = pick(
          ['UPI', 'Debit Card', 'Credit Card', 'Net Banking', 'Cash', 'Bank Transfer'] as const,
          rng
        );
        const sub =
          methodChoice === 'UPI'
            ? `${pick(upiApps, rng)} (${cleanSlug}${pick(upiHandles, rng)})`
            : methodChoice === 'Debit Card'
            ? pick(debitCards, rng)
            : methodChoice === 'Credit Card'
            ? pick(creditCards, rng)
            : methodChoice === 'Net Banking'
            ? `${pick(banks, rng)} NetBanking`
            : methodChoice === 'Cash'
            ? `IPD Billing Counter #${1 + Math.floor(rng() * 2)} Cash Receipt`
            : `IMPS Ref ${Math.floor(6000000000 + rng() * 3999999999)}`;

        txns.push({
          transactionId: `TXN-PAY-${clm.claimId}`,
          orderId: `ORD-SF-${Math.floor(30000 + rng() * 69000)}`,
          idempotencyKey: `IDEM-PAY-${clm.claimId}`,
          claimId: clm.claimId,
          patientId,
          admissionId: adm?.id,
          timestamp: `${clm.dischargeDate} ${realisticTime(rng, 11, 20)}`,
          method: methodChoice,
          subDetail: sub,
          payerKind: 'Patient',
          amountInr: payAmt,
          status: 'Successful',
          gatewayProvider: 'sandbox',
          gatewayPaymentId:
            methodChoice === 'Cash'
              ? `CTR-IPD-${200 + idx}`
              : `pay_sbx_${Math.floor(200000 + rng() * 799999)}`,
          signatureVerified: methodChoice !== 'Cash',
          receiptNumber: `RCPT-SF-${268100 + idx * 19}`,
          recordedByRole: methodChoice === 'Cash' ? 'Hospital Billing Team' : 'Patient',
          isSandbox: true,
        });
      } else if (behavior >= 0.22 && behavior < 0.34 && remaining >= 6000) {
        // Realistic Split Payment (2 legs sharing splitGroupId)
        const splitTotal = Math.min(remaining, Math.round((remaining * (0.6 + rng() * 0.4)) / 100) * 100);
        const leg1Amt = Math.round((splitTotal * (0.4 + rng() * 0.25)) / 50) * 50;
        const leg2Amt = splitTotal - leg1Amt;
        const splitGroupId = `SPL-${clm.claimId.slice(-4)}-${10 + idx}`;
        const splitTime = realisticTime(rng, 12, 19);

        txns.push({
          transactionId: `TXN-SPL1-${clm.claimId}`,
          orderId: `ORD-SPL1-${300 + idx}`,
          idempotencyKey: `IDEM-SPL1-${clm.claimId}`,
          claimId: clm.claimId,
          patientId,
          admissionId: adm?.id,
          timestamp: `${clm.dischargeDate} ${splitTime}`,
          method: 'UPI',
          subDetail: `${pick(upiApps, rng)} (${cleanSlug}${pick(upiHandles, rng)}) · Split Leg 1/2`,
          payerKind: 'Patient',
          amountInr: leg1Amt,
          status: 'Successful',
          gatewayProvider: 'sandbox',
          gatewayPaymentId: `pay_sbx_${Math.floor(300000 + rng() * 699999)}`,
          signatureVerified: true,
          receiptNumber: `RCPT-SF-${269100 + idx * 7}`,
          recordedByRole: 'Patient',
          splitGroupId,
          isSandbox: true,
        });
        txns.push({
          transactionId: `TXN-SPL2-${clm.claimId}`,
          orderId: `ORD-SPL2-${300 + idx}`,
          idempotencyKey: `IDEM-SPL2-${clm.claimId}`,
          claimId: clm.claimId,
          patientId,
          admissionId: adm?.id,
          timestamp: `${clm.dischargeDate} ${splitTime}`,
          method: idx % 2 === 0 ? 'Debit Card' : 'Credit Card',
          subDetail: `${idx % 2 === 0 ? pick(debitCards, rng) : pick(creditCards, rng)} · Split Leg 2/2`,
          payerKind: 'Patient',
          amountInr: leg2Amt,
          status: 'Successful',
          gatewayProvider: 'sandbox',
          gatewayPaymentId: `pay_sbx_${Math.floor(300000 + rng() * 699999)}`,
          signatureVerified: true,
          receiptNumber: `RCPT-SF-${269101 + idx * 7}`,
          recordedByRole: 'Patient',
          splitGroupId,
          isSandbox: true,
        });
      } else if (behavior >= 0.34 && behavior < 0.44) {
        // Realistic Failed attempt (never leaves fake receipt)
        const failAmt = Math.min(remaining, Math.round((3500 + rng() * 14000) / 50) * 50);
        const failMethod: PaymentMethodType = rng() < 0.5 ? 'Debit Card' : 'UPI';
        txns.push({
          transactionId: `TXN-FAIL-${clm.claimId}`,
          orderId: `ORD-FAIL-${clm.claimId.slice(-4)}-${idx}`,
          idempotencyKey: `IDEM-FAIL-${clm.claimId}`,
          claimId: clm.claimId,
          patientId,
          admissionId: adm?.id,
          timestamp: `${clm.dischargeDate} ${realisticTime(rng, 10, 20)}`,
          method: failMethod,
          subDetail:
            failMethod === 'Debit Card'
              ? `${pick(debitCards, rng)} (Declined)`
              : `${pick(upiApps, rng)} Collect Timed Out`,
          payerKind: 'Patient',
          amountInr: failAmt,
          status: 'Failed',
          gatewayProvider: 'sandbox',
          signatureVerified: false,
          recordedByRole: 'Patient',
          failureReason: pick(failureReasons, rng),
          isSandbox: true,
        });
      } else if (behavior >= 0.44 && behavior < 0.52) {
        // Realistic Pending Bank / UPI switch confirmation
        const pendAmt = Math.min(remaining, Math.round((4200 + rng() * 11000) / 50) * 50);
        txns.push({
          transactionId: `TXN-PEND-${clm.claimId}`,
          orderId: `ORD-PEND-${clm.claimId.slice(-4)}-${idx}`,
          idempotencyKey: `IDEM-PEND-${clm.claimId}`,
          claimId: clm.claimId,
          patientId,
          admissionId: adm?.id,
          timestamp: `${clm.dischargeDate} ${realisticTime(rng, 13, 21)}`,
          method: rng() < 0.5 ? 'Bank Transfer' : 'Net Banking',
          subDetail: `${pick(banks, rng)} · Awaiting Bank Webhook Confirmation`,
          payerKind: 'Patient',
          amountInr: pendAmt,
          status: 'Pending',
          gatewayProvider: 'sandbox',
          signatureVerified: false,
          recordedByRole: 'Patient',
          isSandbox: true,
        });
      } else if (behavior >= 0.52 && behavior < 0.56) {
        // Occasional Cancelled session
        const cancelAmt = Math.min(remaining, Math.round((2500 + rng() * 6000) / 100) * 100);
        txns.push({
          transactionId: `TXN-CANC-${clm.claimId}`,
          orderId: `ORD-CANC-${clm.claimId.slice(-4)}-${idx}`,
          idempotencyKey: `IDEM-CANC-${clm.claimId}`,
          claimId: clm.claimId,
          patientId,
          admissionId: adm?.id,
          timestamp: `${clm.dischargeDate} ${realisticTime(rng, 10, 18)}`,
          method: 'Credit Card',
          subDetail: `${pick(creditCards, rng)} (Cancelled before 3DS OTP)`,
          payerKind: 'Patient',
          amountInr: cancelAmt,
          status: 'Cancelled',
          gatewayProvider: 'sandbox',
          signatureVerified: false,
          recordedByRole: 'Patient',
          failureReason: 'Payer closed checkout before OTP verification.',
          isSandbox: true,
        });
      }
    }
  });

  return txns;
}

export function buildInitialRefunds(
  claims: ClaimRecord[],
  seededTransactions?: PaymentTransactionRecord[]
): RefundRecord[] {
  const candidates = (seededTransactions || []).filter(
    (t) => t.payerKind === 'Patient' && t.status === 'Successful' && t.amountInr >= 3000
  );

  const list: RefundRecord[] = [];
  const specs: {
    status: RefundStatus;
    reason: string;
    pct: number;
    time: string;
    gwRef?: string;
    rcpt?: string;
    reviewedBy?: RefundRecord['reviewedByRole'];
  }[] = [
    {
      status: 'Refund requested',
      reason: 'Excess admission security advance refundable after cashless final TPA approval',
      pct: 0.32,
      time: '17:45',
    },
    {
      status: 'Completed',
      reason: 'Duplicate pharmacy & non-medical consumables advance adjustment',
      pct: 0.22,
      time: '15:18',
      gwRef: 'rfnd_sbx_884120',
      rcpt: 'RFD-RCPT-2026-102',
      reviewedBy: 'Hospital Administrator',
    },
    {
      status: 'Under review',
      reason: 'Unused ICU security deposit after step-down room transfer',
      pct: 0.4,
      time: '12:34',
      reviewedBy: 'Hospital Billing Team',
    },
    {
      status: 'Approved',
      reason: 'Co-payment recalculation credit after revised insurer settlement letter',
      pct: 0.28,
      time: '16:05',
      reviewedBy: 'Hospital Billing Team',
    },
  ];

  if (candidates.length > 0) {
    specs.forEach((sp, i) => {
      const tx = candidates[(i * 3) % candidates.length];
      if (!tx) return;
      const amt = Math.max(500, Math.round((tx.amountInr * sp.pct) / 50) * 50);
      const safeAmt = Math.min(tx.amountInr, amt);
      const dateStr = tx.timestamp.slice(0, 10);
      list.push({
        refundId: `RFD-2026-${String(101 + i)}`,
        transactionId: tx.transactionId,
        claimId: tx.claimId,
        patientId: tx.patientId,
        requestedAt: `${dateStr} ${sp.time}`,
        requestedByRole: 'Hospital Billing Team',
        reason: sp.reason,
        amountInr: safeAmt,
        status: sp.status,
        gatewayRefundRef: sp.gwRef,
        reviewedByRole: sp.reviewedBy,
        completedAt: sp.status === 'Completed' ? `${dateStr} 18:10` : undefined,
        receiptNumber: sp.rcpt,
      });
    });
    return list;
  }

  // Fallback when called without seededTransactions
  const first = claims[0];
  const second = claims[2];
  if (first) {
    list.push({
      refundId: 'RFD-2026-101',
      transactionId: `TXN-ADV-${first.claimId}`,
      claimId: first.claimId,
      patientId: first.patientDemoId,
      requestedAt: `${first.dischargeDate} 17:45`,
      requestedByRole: 'Hospital Billing Team',
      reason: specs[0].reason,
      amountInr: 2350,
      status: 'Refund requested',
    });
  }
  if (second) {
    list.push({
      refundId: 'RFD-2026-102',
      transactionId: `TXN-ADV-${second.claimId}`,
      claimId: second.claimId,
      patientId: second.patientDemoId,
      requestedAt: `${second.dischargeDate} 15:18`,
      requestedByRole: 'Hospital Billing Team',
      reason: specs[1].reason,
      amountInr: 1450,
      status: 'Completed',
      gatewayRefundRef: 'rfnd_sbx_884120',
      reviewedByRole: 'Hospital Administrator',
      completedAt: `${second.dischargeDate} 18:10`,
      receiptNumber: 'RFD-RCPT-2026-102',
    });
  }
  return list;
}

export function formatPaymentReceiptText(
  tx: PaymentTransactionRecord,
  summary: PatientPaymentSummary
): string {
  const lines = [
    '====================================================================',
    '                    SWASTHYAFLOW PAYMENT RECEIPT                    ',
    tx.isSandbox ? '         [SANDBOX / DEMO TRANSACTION - SYNTHETIC DATA]         ' : '                 [VERIFIED LIVE GATEWAY RECEIPT]                 ',
    '====================================================================',
    `Receipt Number     : ${tx.receiptNumber || 'PENDING (Unverified)'}`,
    `Transaction ID     : ${tx.transactionId}`,
    `Gateway Order ID   : ${tx.orderId}`,
    `Gateway Ref / UTR  : ${tx.gatewayPaymentId || '—'}`,
    `Payment Date/Time  : ${tx.timestamp}`,
    `Payment Status     : ${tx.status}`,
    `Signature Verified : ${tx.signatureVerified ? 'YES (HMAC-SHA256 Verified)' : 'NO / OFFLINE'}`,
    '--------------------------------------------------------------------',
    `Hospital Name      : ${summary.hospitalName}`,
    `Patient Name       : ${summary.patientName}`,
    `Patient ID         : ${summary.patientId}`,
    `Admission ID       : ${summary.admissionId}`,
    `Claim ID           : ${summary.claimId}`,
    `Room / Category    : ${summary.roomNumber} (${summary.roomCategory})`,
    '--------------------------------------------------------------------',
    `Payer Type         : ${tx.payerKind}`,
    `Payment Method     : ${tx.method}${tx.subDetail ? ` (${tx.subDetail})` : ''}`,
    `Recorded By Role   : ${tx.recordedByRole}`,
    `Amount Received    : INR ${tx.amountInr.toLocaleString('en-IN')}`,
    '--------------------------------------------------------------------',
    `Final Hospital Bill: INR ${summary.finalHospitalBillInr.toLocaleString('en-IN')}`,
    `Insurer Approved   : INR ${summary.insuranceApprovedInr.toLocaleString('en-IN')}`,
    `Total Patient Paid : INR ${summary.patientPaidAmountInr.toLocaleString('en-IN')}`,
    `Outstanding Balance: INR ${summary.outstandingBalanceInr.toLocaleString('en-IN')}`,
    `Overall Status     : ${summary.overallPaymentStatus}`,
    '====================================================================',
    'Generated by SwasthyaFlow Billing & Settlement Desk (India).',
  ];
  return lines.join('\n');
}

export function formatConsolidatedStatementText(
  summary: PatientPaymentSummary,
  claimTransactions: PaymentTransactionRecord[],
  claimRefunds: RefundRecord[]
): string {
  const lines = [
    '====================================================================',
    '           SWASTHYAFLOW CONSOLIDATED PATIENT STATEMENT              ',
    '====================================================================',
    `Patient      : ${summary.patientName} (${summary.patientId})`,
    `Admission ID : ${summary.admissionId} | Claim ID: ${summary.claimId}`,
    `Hospital     : ${summary.hospitalName} | Room: ${summary.roomNumber} (${summary.roomCategory})`,
    '--------------------------------------------------------------------',
    `Estimated Bill              : INR ${summary.totalEstimatedBillInr.toLocaleString('en-IN')}`,
    `Final Net Hospital Bill     : INR ${summary.finalHospitalBillInr.toLocaleString('en-IN')}`,
    `Insurance Requested         : INR ${summary.insuranceRequestedInr.toLocaleString('en-IN')}`,
    `Confirmed Insurer Approved  : INR ${summary.insuranceApprovedInr.toLocaleString('en-IN')}`,
    `Insurer Amount Received     : INR ${summary.insuranceReceivedInr.toLocaleString('en-IN')}`,
    `Pending Insurer Receivable  : INR ${summary.pendingInsurerReceivableInr.toLocaleString('en-IN')}`,
    `Patient Payable Portion     : INR ${summary.patientPayableInr.toLocaleString('en-IN')}`,
    `Patient Paid (Net Refunds)  : INR ${summary.patientPaidAmountInr.toLocaleString('en-IN')}`,
    `Completed Refunds           : INR ${summary.refundedAmountInr.toLocaleString('en-IN')}`,
    `Remaining Patient Balance   : INR ${summary.outstandingBalanceInr.toLocaleString('en-IN')}`,
    `Overall Payment Status      : ${summary.overallPaymentStatus}`,
    '--------------------------------------------------------------------',
    'TRANSACTIONS:',
    ...claimTransactions.map(
      (t) =>
        `  - ${t.timestamp} | ${t.transactionId} | ${t.payerKind} | ${t.method} | INR ${t.amountInr.toLocaleString('en-IN')} | ${t.status}${t.receiptNumber ? ` | Receipt: ${t.receiptNumber}` : ''}`
    ),
    ...(claimRefunds.length > 0
      ? [
          '--------------------------------------------------------------------',
          'REFUNDS:',
          ...claimRefunds.map(
            (r) =>
              `  - ${r.requestedAt} | ${r.refundId} | INR ${r.amountInr.toLocaleString('en-IN')} | ${r.status}${r.gatewayRefundRef ? ` | Ref: ${r.gatewayRefundRef}` : ''} | ${r.reason}`
          ),
        ]
      : []),
    '====================================================================',
  ];
  return lines.join('\n');
}
