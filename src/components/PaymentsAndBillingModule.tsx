import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileText,
  IndianRupee,
  Landmark,
  Layers,
  Lock,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Wallet,
  XCircle,
} from 'lucide-react';
import type {
  ClaimBillingLedger,
  ClaimRecord,
  GatewayConfigState,
  InsurancePaymentSubMode,
  MasterPatientProfile,
  NavModuleId,
  PaymentMethodType,
  PaymentStatus,
  PaymentTransactionRecord,
  RefundRecord,
  RefundStatus,
  SavedRoomAdmissionRecord,
  UserRole,
} from '../types/claims';
import {
  computePatientPaymentSummary,
  formatConsolidatedStatementText,
  formatPaymentReceiptText,
  type SplitAllocationDraft,
  validateSplitAllocations,
} from '../utils/paymentEngine';
import { maskPolicyNumber, ROLE_PERMISSIONS } from '../utils/rbac';
import { safeJsonFetch } from '../utils/safeFetch';

interface PaymentsAndBillingModuleProps {
  role: UserRole;
  claims: ClaimRecord[];
  patients: MasterPatientProfile[];
  admissions: SavedRoomAdmissionRecord[];
  ledgersByClaim: Record<string, ClaimBillingLedger>;
  transactions: PaymentTransactionRecord[];
  refunds: RefundRecord[];
  gatewayConfig: GatewayConfigState;
  selectedClaimId: string;
  onSelectClaimId: (claimId: string) => void;
  onAddTransaction: (tx: PaymentTransactionRecord, auditNote: string) => void;
  onUpdateTransaction: (
    txId: string,
    updater: (prev: PaymentTransactionRecord) => PaymentTransactionRecord,
    auditNote: string
  ) => void;
  onRecordRefund: (refund: RefundRecord, auditNote: string, isUpdate?: boolean) => void;
  onUpdateGatewayConfig: (config: GatewayConfigState, auditNote: string) => void;
  onRecordInsurerSettlement: (claimId: string, approvedInr: number, utr: string) => void;
  onNavigate: (module: NavModuleId) => void;
}

type PaymentModuleTab = 'checkout' | 'history' | 'refunds' | 'analytics' | 'config';

type SandboxOutcomeMode =
  | 'Success'
  | 'Pending'
  | 'Failed'
  | 'Cancelled'
  | 'AmountMismatch'
  | 'SignatureMismatch'
  | 'DuplicateCallback';

const ALL_PAYMENT_METHODS: {
  id: PaymentMethodType;
  label: string;
  caption: string;
  icon: typeof Smartphone;
}[] = [
  { id: 'Health Insurance', label: 'Health Insurance', caption: 'Cashless / Reimbursement / Hybrid', icon: ShieldCheck },
  { id: 'UPI', label: 'UPI / QR Code', caption: 'UPI apps & instant dynamic QR', icon: QrCode },
  { id: 'Debit Card', label: 'Debit Card', caption: 'RuPay / Visa / Mastercard', icon: CreditCard },
  { id: 'Credit Card', label: 'Credit Card', caption: 'Tokenised 3DS checkout', icon: Wallet },
  { id: 'Net Banking', label: 'Net Banking', caption: 'Major Indian banks (50+)', icon: Landmark },
  { id: 'Cash', label: 'Hospital Cash Counter', caption: 'Staff-recorded cash receipt', icon: Banknote },
  { id: 'Bank Transfer', label: 'NEFT / IMPS / RTGS', caption: 'Direct hospital bank transfer', icon: Building2 },
  { id: 'Split Payment', label: 'Split Payment', caption: 'Combine UPI + Card + Cash', icon: Layers },
];

const PAYMENT_STATUS_STYLE: Record<PaymentStatus, string> = {
  'Not initiated': 'bg-slate-100 text-slate-700 border-slate-200',
  Initiated: 'bg-sky-50 text-sky-700 border-sky-200',
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Successful: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Failed: 'bg-rose-50 text-rose-800 border-rose-200',
  Cancelled: 'bg-slate-100 text-slate-600 border-slate-300',
  'Partially paid': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  Refunded: 'bg-purple-50 text-purple-800 border-purple-200',
  'Partially refunded': 'bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200',
};

const REFUND_STATUS_STYLE: Record<RefundStatus, string> = {
  'Refund requested': 'bg-amber-50 text-amber-800 border-amber-200',
  'Under review': 'bg-sky-50 text-sky-800 border-sky-200',
  Approved: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  Processing: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-rose-50 text-rose-800 border-rose-200',
};

function triggerTextDownload(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function PaymentsAndBillingModule({
  role,
  claims,
  patients,
  admissions,
  ledgersByClaim,
  transactions,
  refunds,
  gatewayConfig,
  selectedClaimId,
  onSelectClaimId,
  onAddTransaction,
  onUpdateTransaction,
  onRecordRefund,
  onUpdateGatewayConfig,
  onRecordInsurerSettlement,
  onNavigate,
}: PaymentsAndBillingModuleProps) {
  const perms = ROLE_PERMISSIONS[role];
  const [activeTab, setActiveTab] = useState<PaymentModuleTab>('checkout');

  // Active claim/patient context
  const activeClaim = useMemo(
    () => claims.find((c) => c.claimId === selectedClaimId) ?? claims[0],
    [claims, selectedClaimId]
  );

  const activePatient = useMemo(
    () =>
      patients.find(
        (p) =>
          activeClaim &&
          (p.linkedClaimIds.includes(activeClaim.claimId) ||
            p.patientDemoId === activeClaim.patientDemoId)
      ),
    [patients, activeClaim]
  );

  const activeAdmission = useMemo(
    () =>
      admissions.find(
        (a) =>
          activeClaim &&
          (a.linkedClaimId === activeClaim.claimId || a.patientDemoId === activeClaim.patientDemoId)
      ),
    [admissions, activeClaim]
  );

  const activeLedger = activeClaim ? ledgersByClaim[activeClaim.claimId] : undefined;

  const summary = useMemo(() => {
    if (!activeClaim) return null;
    return computePatientPaymentSummary({
      claim: activeClaim,
      patient: activePatient,
      admission: activeAdmission,
      ledger: activeLedger,
      transactions,
      refunds,
    });
  }, [activeClaim, activePatient, activeAdmission, activeLedger, transactions, refunds]);

  // Checkout state
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodType>('UPI');
  const [insuranceSubMode, setInsuranceSubMode] = useState<InsurancePaymentSubMode>(
    'Insurance + Patient Contribution'
  );
  const [payAmountInput, setPayAmountInput] = useState<string>('');
  const [upiMode, setUpiMode] = useState<'QR' | 'App'>('QR');
  const [upiApp, setUpiApp] = useState<'Google Pay' | 'PhonePe' | 'Paytm' | 'BHIM UPI'>('Google Pay');
  const [upiVpa, setUpiVpa] = useState('patient.demo@okicici');
  const [cardLast4, setCardLast4] = useState('4242');
  const [cardNetwork, setCardNetwork] = useState<'Visa' | 'Mastercard' | 'RuPay'>('Visa');
  const [cardHolderName, setCardHolderName] = useState('Priya Sharma');
  const [netBankName, setNetBankName] = useState('HDFC Bank');
  const [bankTransferRef, setBankTransferRef] = useState('IMPS-2026-88120');
  const [cashCounterRef, setCashCounterRef] = useState('CTR-1-CASH');
  const [sandboxOutcome, setSandboxOutcome] = useState<SandboxOutcomeMode>('Success');
  const [showItemisedBreakdown, setShowItemisedBreakdown] = useState(false);

  // Split payment builder
  const [splitLegs, setSplitLegs] = useState<SplitAllocationDraft[]>([
    { id: 'LEG-1', method: 'UPI', amountInr: 5000, subDetail: 'UPI QR Scan' },
    { id: 'LEG-2', method: 'Debit Card', amountInr: 5000, subDetail: 'Visa Debit •••• 4242' },
  ]);

  // Execution & feedback state
  const [processing, setProcessing] = useState(false);
  const [checkoutBanner, setCheckoutBanner] = useState<{
    type: 'success' | 'warning' | 'error';
    title: string;
    message: string;
    txId?: string;
  } | null>(null);

  // Server gateway live info
  const [serverGatewayInfo, setServerGatewayInfo] = useState<{
    provider: string;
    sandboxMode: boolean;
    webhookConfigured: boolean;
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    safeJsonFetch<{ provider: string; sandboxMode: boolean; webhookConfigured: boolean }>(
      '/api/payments/config'
    )
      .then((res) => {
        if (mounted && res.ok && res.data) setServerGatewayInfo(res.data);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // Sync default payment amount when switching claim
  useEffect(() => {
    if (summary) {
      setPayAmountInput(String(summary.outstandingBalanceInr > 0 ? summary.outstandingBalanceInr : 0));
      if (summary.outstandingBalanceInr >= 2000) {
        const firstHalf = Math.round(summary.outstandingBalanceInr / 2);
        const secondHalf = summary.outstandingBalanceInr - firstHalf;
        setSplitLegs([
          { id: 'LEG-1', method: 'UPI', amountInr: firstHalf, subDetail: 'UPI QR Scan' },
          { id: 'LEG-2', method: 'Debit Card', amountInr: secondHalf, subDetail: 'Visa Debit •••• 4242' },
        ]);
      }
      setCheckoutBanner(null);
    }
  }, [activeClaim?.claimId, summary?.outstandingBalanceInr]);

  // Insurer UTR quick settlement form (Hospital Billing / Insurance Desk / Reviewer)
  const [insurerSettlementAmt, setInsurerSettlementAmt] = useState('');
  const [insurerUtrInput, setInsurerUtrInput] = useState('UTR-NEFT-2026-9942');
  useEffect(() => {
    if (activeClaim) {
      setInsurerSettlementAmt(
        String(activeClaim.approvedInr > 0 ? activeClaim.approvedInr : Math.round(activeClaim.claimedInr * 0.8))
      );
    }
  }, [activeClaim?.claimId]);

  // Receipt modal
  const [receiptModalTx, setReceiptModalTx] = useState<PaymentTransactionRecord | null>(null);

  // History filters & Staff Deposit form
  const [historyScope, setHistoryScope] = useState<'claim' | 'all'>('claim');
  const [historyStatusFilter, setHistoryStatusFilter] = useState<string>('ALL');
  const [depositAmt, setDepositAmt] = useState('5000');
  const [depositMethod, setDepositMethod] = useState<'Cash' | 'UPI' | 'Bank Transfer'>('Cash');

  // Refund management forms
  const [refundTxId, setRefundTxId] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('Excess deposit refundable after insurer settlement');
  const [refundActionNote, setRefundActionNote] = useState<string | null>(null);
  const [refundGatewayRefById, setRefundGatewayRefById] = useState<Record<string, string>>({});

  // Analytics filters
  const [anaHospital, setAnaHospital] = useState('ALL');
  const [anaDept, setAnaDept] = useState('ALL');
  const [anaInsurer, setAnaInsurer] = useState('ALL');
  const [anaStatus, setAnaStatus] = useState<string>('ALL');
  const [anaDateFrom, setAnaDateFrom] = useState('');
  const [anaDateTo, setAnaDateTo] = useState('');

  const availableMethods = useMemo(() => {
    return ALL_PAYMENT_METHODS.filter((m) => {
      if (!gatewayConfig.enabledMethods.includes(m.id)) return false;
      if (m.id === 'Cash' && !gatewayConfig.hospitalCounterEnabled) return false;
      if (m.id === 'Split Payment' && !gatewayConfig.splitPaymentEnabled) return false;
      return true;
    });
  }, [gatewayConfig]);

  const activeClaimTransactions = useMemo(
    () =>
      transactions
        .filter((t) => !activeClaim || t.claimId === activeClaim.claimId)
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [transactions, activeClaim]
  );

  const visibleHistoryTransactions = useMemo(() => {
    return transactions
      .filter((t) => (historyScope === 'claim' && activeClaim ? t.claimId === activeClaim.claimId : true))
      .filter((t) => (historyStatusFilter === 'ALL' ? true : t.status === historyStatusFilter))
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [transactions, historyScope, activeClaim, historyStatusFilter]);

  const splitValidation = useMemo(
    () => validateSplitAllocations(splitLegs, summary?.outstandingBalanceInr ?? 0),
    [splitLegs, summary?.outstandingBalanceInr]
  );

  const executeSingleGatewayLeg = async (params: {
    method: PaymentMethodType;
    amountInr: number;
    subDetail: string;
    remainingPayableInr: number;
    splitGroupId?: string;
    outcomeMode: SandboxOutcomeMode;
  }): Promise<{ ok: boolean; tx?: PaymentTransactionRecord; error?: string; warning?: string }> => {
    if (!activeClaim || !summary) return { ok: false, error: 'No active claim selected.' };
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const idempotencyKey = `IDEM-${activeClaim.claimId}-${params.method}-${Date.now()}-${Math.floor(Math.random() * 999)}`;

    // 1. Offline counter cash / direct hospital transfer
    if (params.method === 'Cash' || (params.method === 'Bank Transfer' && perms.canRecordOfflinePayment && params.outcomeMode === 'Success')) {
      const offlineRes = await safeJsonFetch<{
        verified?: boolean;
        status?: PaymentStatus;
        orderId?: string;
        gatewayPaymentId?: string;
        receiptNumber?: string;
      }>('/api/payments/record-offline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role,
          claimId: activeClaim.claimId,
          patientId: summary.patientId,
          method: params.method,
          amountInr: params.amountInr,
          remainingPayableInr: params.remainingPayableInr,
          counterRef: params.method === 'Cash' ? cashCounterRef : bankTransferRef,
        }),
      });

      if (!offlineRes.ok) {
        return { ok: false, error: offlineRes.message || 'Offline payment rejected by server RBAC or validation.' };
      }
      if (!offlineRes.data?.verified) {
        return { ok: false, error: 'Offline payment was not verified by server.' };
      }

      const tx: PaymentTransactionRecord = {
        transactionId: `TXN-CTR-${Date.now().toString(36).toUpperCase()}`,
        orderId: offlineRes.data.orderId || `ORD-CTR-${Date.now()}`,
        idempotencyKey,
        claimId: activeClaim.claimId,
        patientId: summary.patientId,
        admissionId: summary.admissionId,
        timestamp: nowStr,
        method: params.method,
        subDetail: params.subDetail,
        payerKind: 'Patient',
        amountInr: Math.round(params.amountInr),
        status: 'Successful',
        gatewayProvider: 'sandbox',
        gatewayPaymentId: offlineRes.data.gatewayPaymentId,
        signatureVerified: false,
        receiptNumber: offlineRes.data.receiptNumber,
        recordedByRole: role,
        splitGroupId: params.splitGroupId,
        isSandbox: gatewayConfig.sandboxMode,
      };
      return { ok: true, tx };
    }

    // 2. Online Gateway Order Creation
    const orderRes = await safeJsonFetch<{
      order?: { orderId: string; amountInr: number };
      challengeGatewayPaymentId?: string;
      sandboxChallengeSignature?: string;
    }>('/api/payments/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        claimId: activeClaim.claimId,
        patientId: summary.patientId,
        method: params.method,
        subDetail: params.subDetail,
        amountInr: params.amountInr,
        remainingPayableInr: params.remainingPayableInr,
        idempotencyKey,
      }),
    });

    if (!orderRes.ok) {
      return { ok: false, error: orderRes.message || 'Failed to initiate server payment order.' };
    }
    if (!orderRes.data?.order) {
      return { ok: false, error: 'Server returned invalid payment order payload.' };
    }

    const orderId = orderRes.data.order.orderId;
    const gwPaymentId = orderRes.data.challengeGatewayPaymentId || `pay_sim_${Date.now()}`;
    const validSig = orderRes.data.sandboxChallengeSignature || '';

    const paidAmountToSend =
      params.outcomeMode === 'AmountMismatch' ? params.amountInr + 500 : params.amountInr;
    const sigToSend =
      params.outcomeMode === 'SignatureMismatch' ? 'tampered_invalid_hmac_signature' : validSig;
    const serverOutcome =
      params.outcomeMode === 'AmountMismatch' ||
      params.outcomeMode === 'SignatureMismatch' ||
      params.outcomeMode === 'DuplicateCallback'
        ? 'Success'
        : params.outcomeMode;

    // 3. Server Signature Verification
    const verifyRes = await safeJsonFetch<{
      verified?: boolean;
      duplicate?: boolean;
      status?: PaymentStatus;
      receiptNumber?: string;
      message?: string;
    }>('/api/payments/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId,
        gatewayPaymentId: gwPaymentId,
        signature: sigToSend,
        paidAmountInr: paidAmountToSend,
        simulateOutcome: serverOutcome,
      }),
    });

    if (params.outcomeMode === 'DuplicateCallback' && verifyRes.ok) {
      const replayRes = await safeJsonFetch<{
        duplicate?: boolean;
        verified?: boolean;
        message?: string;
      }>('/api/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          gatewayPaymentId: gwPaymentId,
          signature: sigToSend,
          paidAmountInr: paidAmountToSend,
          simulateOutcome: 'Success',
        }),
      });
      const tx: PaymentTransactionRecord = {
        transactionId: `TXN-GW-${Date.now().toString(36).toUpperCase()}`,
        orderId,
        idempotencyKey,
        claimId: activeClaim.claimId,
        patientId: summary.patientId,
        admissionId: summary.admissionId,
        timestamp: nowStr,
        method: params.method,
        subDetail: params.subDetail,
        payerKind: 'Patient',
        amountInr: Math.round(params.amountInr),
        status: 'Successful',
        gatewayProvider: gatewayConfig.activeProvider,
        gatewayPaymentId: gwPaymentId,
        signatureVerified: true,
        receiptNumber: verifyRes.data?.receiptNumber,
        recordedByRole: role,
        splitGroupId: params.splitGroupId,
        isSandbox: gatewayConfig.sandboxMode,
      };
      return {
        ok: true,
        tx,
        warning:
          replayRes.ok && replayRes.data?.duplicate
            ? 'Payment succeeded once & duplicate gateway callback was safely deduplicated.'
            : undefined,
      };
    }

    if (!verifyRes.ok || !verifyRes.data?.verified) {
      const failStatus: PaymentStatus =
        (verifyRes.ok ? verifyRes.data?.status : undefined) ||
        (params.outcomeMode === 'Pending'
          ? 'Pending'
          : params.outcomeMode === 'Cancelled'
          ? 'Cancelled'
          : 'Failed');
      const reasonMsg = !verifyRes.ok
        ? verifyRes.message
        : verifyRes.data?.message || 'Verification rejected.';
      const failedTx: PaymentTransactionRecord = {
        transactionId: `TXN-GW-${Date.now().toString(36).toUpperCase()}`,
        orderId,
        idempotencyKey,
        claimId: activeClaim.claimId,
        patientId: summary.patientId,
        admissionId: summary.admissionId,
        timestamp: nowStr,
        method: params.method,
        subDetail: params.subDetail,
        payerKind: 'Patient',
        amountInr: Math.round(params.amountInr),
        status: failStatus,
        gatewayProvider: gatewayConfig.activeProvider,
        gatewayPaymentId: failStatus === 'Pending' ? gwPaymentId : undefined,
        signatureVerified: false,
        recordedByRole: role,
        splitGroupId: params.splitGroupId,
        failureReason: reasonMsg,
        isSandbox: gatewayConfig.sandboxMode,
      };
      onAddTransaction(
        failedTx,
        `Recorded ${failStatus} payment attempt ${failedTx.transactionId} (${params.method}) for ${activeClaim.claimId}: ${failedTx.failureReason}`
      );
      return {
        ok: false,
        error: failedTx.failureReason || 'Gateway verification rejected transaction.',
      };
    }

    const successTx: PaymentTransactionRecord = {
      transactionId: `TXN-GW-${Date.now().toString(36).toUpperCase()}`,
      orderId,
      idempotencyKey,
      claimId: activeClaim.claimId,
      patientId: summary.patientId,
      admissionId: summary.admissionId,
      timestamp: nowStr,
      method: params.method,
      subDetail: params.subDetail,
      payerKind: 'Patient',
      amountInr: Math.round(params.amountInr),
      status: 'Successful',
      gatewayProvider: gatewayConfig.activeProvider,
      gatewayPaymentId: gwPaymentId,
      signatureVerified: true,
      receiptNumber: verifyRes.data.receiptNumber || `RCPT-SF-${Date.now().toString().slice(-6)}`,
      recordedByRole: role,
      splitGroupId: params.splitGroupId,
      isSandbox: gatewayConfig.sandboxMode,
    };

    return { ok: true, tx: successTx };
  };

  const handleConfirmPayment = async () => {
    if (!activeClaim || !summary || processing) return;
    setCheckoutBanner(null);

    if (selectedMethod === 'Health Insurance') {
      setCheckoutBanner({
        type: 'warning',
        title: `Insurance Mode: ${insuranceSubMode}`,
        message:
          summary.outstandingBalanceInr > 0
            ? `Confirmed insurer coverage for this claim is ₹${summary.insuranceApprovedInr.toLocaleString('en-IN')}. Remaining ₹${summary.outstandingBalanceInr.toLocaleString('en-IN')} is patient responsibility—select UPI, Card, Cash, or Split Payment below to settle the patient balance.`
            : 'Full approved amount is covered by health insurance. No patient balance remains.',
      });
      return;
    }

    if (selectedMethod === 'Cash' && !perms.canRecordOfflinePayment) {
      setCheckoutBanner({
        type: 'error',
        title: 'Counter Cash Recording Restricted',
        message: `Role "${role}" cannot self-record counter cash. Authorised Reception, Admission, Billing, or Admin staff must record counter cash at the hospital billing desk.`,
      });
      return;
    }

    if (selectedMethod !== 'Cash' && !perms.canPayOnline) {
      setCheckoutBanner({
        type: 'error',
        title: 'Online Checkout Restricted',
        message: `Role "${role}" has view-only billing access and cannot initiate patient payments.`,
      });
      return;
    }

    if (summary.outstandingBalanceInr <= 0) {
      setCheckoutBanner({
        type: 'warning',
        title: 'Zero Outstanding Balance',
        message: 'Patient balance is already ₹0. If an excess deposit exists, process a refund in Refund Management.',
      });
      return;
    }

    setProcessing(true);
    try {
      if (selectedMethod === 'Split Payment') {
        if (!splitValidation.valid) {
          setCheckoutBanner({
            type: 'error',
            title: 'Invalid Split Allocation',
            message: splitValidation.error || 'Please adjust split payment amounts.',
          });
          setProcessing(false);
          return;
        }

        const splitGroupId = `SPL-${Date.now().toString(36).toUpperCase()}`;
        let runningRemaining = summary.outstandingBalanceInr;
        const completedIds: string[] = [];

        for (let i = 0; i < splitLegs.length; i += 1) {
          const leg = splitLegs[i];
          const res = await executeSingleGatewayLeg({
            method: leg.method,
            amountInr: leg.amountInr,
            subDetail: `${leg.subDetail || leg.method} (Split Leg ${i + 1}/${splitLegs.length})`,
            remainingPayableInr: runningRemaining,
            splitGroupId,
            outcomeMode: sandboxOutcome,
          });

          if (!res.ok || !res.tx) {
            setCheckoutBanner({
              type: 'error',
              title: `Split Leg #${i + 1} (${leg.method}) ${sandboxOutcome === 'Pending' ? 'Pending' : 'Failed'}`,
              message: res.error || 'Split leg did not complete.',
            });
            setProcessing(false);
            return;
          }

          onAddTransaction(
            res.tx,
            `Verified split payment leg ${i + 1}/${splitLegs.length} (${leg.method} ₹${res.tx.amountInr.toLocaleString('en-IN')}) for ${activeClaim.claimId}.`
          );
          completedIds.push(res.tx.transactionId);
          runningRemaining = Math.max(0, runningRemaining - res.tx.amountInr);
        }

        setCheckoutBanner({
          type: 'success',
          title: `Split Payment Completed (${splitLegs.length} Legs Verified)`,
          message: `Recorded ₹${splitValidation.totalAllocatedInr.toLocaleString('en-IN')} across ${splitLegs.map((l) => l.method).join(' + ')}. Receipts issued for each leg.`,
          txId: completedIds[0],
        });
        return;
      }

      const amt = Math.round(Number(payAmountInput) || 0);
      if (amt <= 0) {
        setCheckoutBanner({
          type: 'error',
          title: 'Invalid Amount',
          message: 'Enter a payment amount greater than ₹0.',
        });
        return;
      }
      if (amt > summary.outstandingBalanceInr) {
        setCheckoutBanner({
          type: 'error',
          title: 'Overpayment Blocked',
          message: `Entered amount ₹${amt.toLocaleString('en-IN')} exceeds remaining patient balance ₹${summary.outstandingBalanceInr.toLocaleString('en-IN')}.`,
        });
        return;
      }

      const subDetail =
        selectedMethod === 'UPI'
          ? upiMode === 'QR'
            ? 'UPI Dynamic QR Scan (Sandbox)'
            : `${upiApp} (${upiVpa})`
          : selectedMethod === 'Debit Card' || selectedMethod === 'Credit Card'
          ? `${cardNetwork} ${selectedMethod} •••• ${cardLast4.slice(-4) || '4242'} (${cardHolderName})`
          : selectedMethod === 'Net Banking'
          ? `${netBankName} NetBanking`
          : selectedMethod === 'Cash'
          ? `Hospital Cash Counter (${cashCounterRef})`
          : `Bank Transfer Ref ${bankTransferRef}`;

      const res = await executeSingleGatewayLeg({
        method: selectedMethod,
        amountInr: amt,
        subDetail,
        remainingPayableInr: summary.outstandingBalanceInr,
        outcomeMode: sandboxOutcome,
      });

      if (!res.ok || !res.tx) {
        setCheckoutBanner({
          type: sandboxOutcome === 'Pending' ? 'warning' : 'error',
          title:
            sandboxOutcome === 'Pending'
              ? 'Payment Pending Confirmation'
              : 'Payment Not Completed',
          message: res.error || 'Payment verification did not succeed.',
        });
        return;
      }

      onAddTransaction(
        res.tx,
        `Verified ${selectedMethod} payment ₹${res.tx.amountInr.toLocaleString('en-IN')} for ${activeClaim.claimId} (Receipt ${res.tx.receiptNumber}).`
      );
      setCheckoutBanner({
        type: res.warning ? 'warning' : 'success',
        title: res.warning ? 'Payment Verified (Duplicate Replay Blocked)' : 'Payment Verified & Receipt Issued',
        message:
          res.warning ||
          `Received ₹${res.tx.amountInr.toLocaleString('en-IN')} via ${selectedMethod}. Receipt ${res.tx.receiptNumber} is ready to view or download.`,
        txId: res.tx.transactionId,
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleRecordCounterDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClaim || !summary || !perms.canRecordOfflinePayment) return;
    const amt = Math.round(Number(depositAmt) || 0);
    if (amt <= 0 || amt > Math.max(summary.finalHospitalBillInr, summary.outstandingBalanceInr)) {
      setCheckoutBanner({
        type: 'error',
        title: 'Invalid Advance Amount',
        message: 'Deposit must be greater than ₹0 and within bill balance.',
      });
      return;
    }

    const res = await executeSingleGatewayLeg({
      method: depositMethod,
      amountInr: amt,
      subDetail: `Hospital Billing Advance Deposit (${depositMethod})`,
      remainingPayableInr: Math.max(summary.outstandingBalanceInr, amt),
      outcomeMode: 'Success',
    });

    if (res.ok && res.tx) {
      onAddTransaction(
        res.tx,
        `Staff (${role}) recorded advance deposit ₹${amt.toLocaleString('en-IN')} via ${depositMethod} for ${activeClaim.claimId}.`
      );
      setCheckoutBanner({
        type: 'success',
        title: 'Advance Deposit Recorded',
        message: `Receipt ${res.tx.receiptNumber} generated for ₹${amt.toLocaleString('en-IN')}.`,
        txId: res.tx.transactionId,
      });
    }
  };

  const handleConfirmPendingViaWebhook = (tx: PaymentTransactionRecord) => {
    const receiptNumber = `RCPT-WH-${Math.floor(2026100 + Math.random() * 899900)}`;
    onUpdateTransaction(
      tx.transactionId,
      (prev) => ({
        ...prev,
        status: 'Successful',
        signatureVerified: true,
        gatewayPaymentId: prev.gatewayPaymentId || `wh_confirmed_${Date.now().toString().slice(-6)}`,
        receiptNumber,
        subDetail: `${prev.subDetail || prev.method} · Settled via Webhook`,
      }),
      `Webhook confirmed pending transaction ${tx.transactionId} (₹${tx.amountInr.toLocaleString('en-IN')}); issued receipt ${receiptNumber}.`
    );
  };

  const handleSubmitRefundRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setRefundActionNote(null);
    if (!perms.canInitiateRefund) {
      setRefundActionNote('Your role cannot initiate refunds.');
      return;
    }

    const targetTx = transactions.find((t) => t.transactionId === refundTxId);
    if (!targetTx || targetTx.status !== 'Successful' || targetTx.payerKind !== 'Patient') {
      setRefundActionNote('Select a verified Successful patient payment transaction.');
      return;
    }

    const priorRefunded = refunds
      .filter((r) => r.transactionId === targetTx.transactionId && r.status !== 'Rejected')
      .reduce((s, r) => s + r.amountInr, 0);

    const amt = Math.round(Number(refundAmount) || 0);
    const res = await safeJsonFetch<{ refund?: RefundRecord }>('/api/payments/refund', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'request',
        role,
        transactionId: targetTx.transactionId,
        claimId: targetTx.claimId,
        patientId: targetTx.patientId,
        reason: refundReason,
        amountInr: amt,
        originalAmountInr: targetTx.amountInr,
        alreadyRefundedInr: priorRefunded,
      }),
    });

    if (!res.ok) {
      setRefundActionNote(res.message || 'Refund request validation failed.');
      return;
    }
    if (!res.data?.refund) {
      setRefundActionNote('Refund response missing record.');
      return;
    }

    const newRefund: RefundRecord = {
      ...res.data.refund,
      requestedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      requestedByRole: role,
    };

    onRecordRefund(
      newRefund,
      `Initiated refund request ${newRefund.refundId} for ₹${newRefund.amountInr.toLocaleString('en-IN')} against ${targetTx.transactionId}.`,
      false
    );
    setRefundAmount('');
    setRefundActionNote(`Created refund request ${newRefund.refundId} (Status: Refund requested).`);
  };

  const handleRefundStatusStep = async (rf: RefundRecord, nextStatus: RefundStatus) => {
    setRefundActionNote(null);
    const gwRef = (refundGatewayRefById[rf.refundId] || '').trim() || (nextStatus === 'Completed' ? `rfnd_gw_${Date.now().toString().slice(-6)}` : undefined);

    const res = await safeJsonFetch<{
      status?: RefundStatus;
      gatewayRefundRef?: string;
      receiptNumber?: string;
    }>('/api/payments/refund', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'transition',
        role,
        refundId: rf.refundId,
        nextStatus,
        gatewayRefundRef: gwRef,
      }),
    });

    if (!res.ok) {
      setRefundActionNote(res.message || 'Unable to transition refund status.');
      return;
    }

    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    onRecordRefund(
      {
        ...rf,
        status: nextStatus,
        reviewedByRole: role,
        gatewayRefundRef: gwRef || rf.gatewayRefundRef,
        completedAt: nextStatus === 'Completed' ? nowStr : rf.completedAt,
        receiptNumber: nextStatus === 'Completed' ? res.data?.receiptNumber : rf.receiptNumber,
      },
      `Updated refund ${rf.refundId} to "${nextStatus}"${gwRef ? ` (Gateway Ref: ${gwRef})` : ''}.`,
      true
    );
    setRefundActionNote(`Refund ${rf.refundId} updated to ${nextStatus}.`);
  };

  // Analytics Computations
  const analyticsData = useMemo(() => {
    const claimById = new Map(claims.map((c) => [c.claimId, c]));

    const filteredClaims = claims.filter((c) => {
      if (anaHospital !== 'ALL' && c.hospitalName !== anaHospital) return false;
      if (anaDept !== 'ALL' && c.diagnosisGroup !== anaDept) return false;
      if (anaInsurer !== 'ALL' && c.insurerName !== anaInsurer) return false;
      if (anaDateFrom && c.dischargeDate < anaDateFrom) return false;
      if (anaDateTo && c.dischargeDate > anaDateTo) return false;
      return true;
    });

    const filteredClaimIds = new Set(filteredClaims.map((c) => c.claimId));

    const filteredTx = transactions.filter((t) => {
      if (!filteredClaimIds.has(t.claimId)) return false;
      if (anaStatus !== 'ALL' && t.status !== anaStatus) return false;
      return true;
    });

    const successfulPatientTx = filteredTx.filter(
      (t) => t.payerKind === 'Patient' && t.status === 'Successful'
    );
    const failedTx = filteredTx.filter((t) => t.status === 'Failed');

    const completedRefundsTotalInr = refunds
      .filter((r) => filteredClaimIds.has(r.claimId) && r.status === 'Completed')
      .reduce((s, r) => s + r.amountInr, 0);

    const totalPatientCollectionsGrossInr = successfulPatientTx.reduce((s, t) => s + t.amountInr, 0);
    const totalPatientCollectionsNetInr = Math.max(0, totalPatientCollectionsGrossInr - completedRefundsTotalInr);

    const upiCollectionsInr = successfulPatientTx
      .filter((t) => t.method === 'UPI')
      .reduce((s, t) => s + t.amountInr, 0);
    const cardCollectionsInr = successfulPatientTx
      .filter((t) => t.method === 'Debit Card' || t.method === 'Credit Card')
      .reduce((s, t) => s + t.amountInr, 0);
    const cashCollectionsInr = successfulPatientTx
      .filter((t) => t.method === 'Cash')
      .reduce((s, t) => s + t.amountInr, 0);

    // Insurance approved vs actually received vs pending insurer receivable (strictly separated)
    let insuranceApprovedTotalInr = 0;
    let insuranceReceivedTotalInr = 0;
    let pendingInsurerReceivableInr = 0;
    let patientOutstandingTotalInr = 0;

    filteredClaims.slice(0, 60).forEach((clm) => {
      const s = computePatientPaymentSummary({
        claim: clm,
        ledger: ledgersByClaim[clm.claimId],
        transactions,
        refunds,
      });
      insuranceApprovedTotalInr += s.insuranceApprovedInr;
      insuranceReceivedTotalInr += s.insuranceReceivedInr;
      pendingInsurerReceivableInr += s.pendingInsurerReceivableInr;
      patientOutstandingTotalInr += s.outstandingBalanceInr;
    });

    // Method breakdown
    const byMethodMap = new Map<string, number>();
    successfulPatientTx.forEach((t) => {
      byMethodMap.set(t.method, (byMethodMap.get(t.method) || 0) + t.amountInr);
    });
    const methodDistribution = Array.from(byMethodMap.entries())
      .map(([method, amount]) => ({ method, amount }))
      .sort((a, b) => b.amount - a.amount);

    // Date trend
    const byDateMap = new Map<string, number>();
    successfulPatientTx.forEach((t) => {
      const d = t.timestamp.slice(0, 10);
      byDateMap.set(d, (byDateMap.get(d) || 0) + t.amountInr);
    });
    const dailyTrend = Array.from(byDateMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-10)
      .map(([date, amount]) => ({ date, amount }));

    const hospitals = Array.from(new Set(claims.map((c) => c.hospitalName))).slice(0, 20);
    const depts = Array.from(new Set(claims.map((c) => c.diagnosisGroup))).slice(0, 20);
    const insurers = Array.from(new Set(claims.map((c) => c.insurerName))).slice(0, 20);

    void claimById;
    return {
      totalPatientCollectionsNetInr,
      upiCollectionsInr,
      cardCollectionsInr,
      cashCollectionsInr,
      insuranceApprovedTotalInr,
      insuranceReceivedTotalInr,
      pendingInsurerReceivableInr,
      patientOutstandingTotalInr,
      failedCount: failedTx.length,
      failedAmountInr: failedTx.reduce((s, t) => s + t.amountInr, 0),
      completedRefundsTotalInr,
      methodDistribution,
      dailyTrend,
      hospitals,
      depts,
      insurers,
    };
  }, [claims, transactions, refunds, ledgersByClaim, anaHospital, anaDept, anaInsurer, anaStatus, anaDateFrom, anaDateTo]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white/90 backdrop-blur-sm border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-sky-700">
              Patient Payment & Insurance Settlement
            </span>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                gatewayConfig.sandboxMode
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}
            >
              {gatewayConfig.sandboxMode
                ? 'SANDBOX / DEMO GATEWAY MODE'
                : `LIVE GATEWAY: ${gatewayConfig.activeProvider.toUpperCase()}`}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 font-editorial">
            Payments, Checkout & Settlement Hub
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            One-place UPI, Card, Net Banking, Counter Cash, Split Payment, Health Insurance reconciliation,
            verifiable receipts, and refund governance.
          </p>
        </div>

        {/* Active Claim / Patient Switcher */}
        {activeClaim && (
          <div className="flex flex-col sm:items-end gap-1.5 min-w-[260px]">
            <label className="text-[11px] font-semibold text-slate-500">
              Active Patient / Claim Account
            </label>
            <select
              value={activeClaim.claimId}
              onChange={(e) => onSelectClaimId(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-sky-600 max-w-xs"
            >
              {claims.slice(0, 30).map((c) => (
                <option key={c.claimId} value={c.claimId}>
                  {c.patientName} · {c.claimId} ({c.outcome})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 bg-white/90 border border-slate-200 rounded-2xl p-2">
        {[
          { id: 'checkout' as const, label: 'Checkout & Patient Bill', icon: IndianRupee, show: true },
          { id: 'history' as const, label: `Receipts & History (${transactions.length})`, icon: Receipt, show: true },
          { id: 'refunds' as const, label: `Refund Management (${refunds.length})`, icon: RotateCcw, show: true },
          { id: 'analytics' as const, label: 'Payment Analytics', icon: BarChart3, show: perms.canViewPaymentAnalytics },
          { id: 'config' as const, label: 'Gateway & Role Access', icon: Settings, show: true },
        ]
          .filter((t) => t.show)
          .map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
      </div>

      {/* TAB 1: CHECKOUT & PATIENT BILL */}
      {activeTab === 'checkout' && activeClaim && summary && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (5 cols): Billing Summary + Insurance Integration */}
          <div className="lg:col-span-5 space-y-5">
            {/* Patient Billing Summary Card (Module 2) */}
            <div className="bg-white/95 border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Patient Billing Summary
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-0.5">
                    {summary.patientName}
                  </h3>
                  <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                    {summary.patientId} · {summary.admissionId} · {summary.claimId}
                  </div>
                </div>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border shrink-0 ${
                    PAYMENT_STATUS_STYLE[summary.overallPaymentStatus]
                  }`}
                >
                  {summary.overallPaymentStatus}
                </span>
              </div>

              <div className="text-xs bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
                <div className="font-semibold text-slate-800">{summary.hospitalName}</div>
                <div className="text-slate-600">
                  Room: <strong>{summary.roomNumber}</strong> ({summary.roomCategory})
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] text-slate-500">Total Estimated Bill</div>
                  <div className="font-mono font-bold text-slate-900 mt-0.5">
                    ₹{summary.totalEstimatedBillInr.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] text-slate-500">Final Hospital Bill</div>
                  <div className="font-mono font-bold text-slate-900 mt-0.5">
                    ₹{summary.finalHospitalBillInr.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] text-slate-500">Insurance Requested</div>
                  <div className="font-mono font-bold text-slate-800 mt-0.5">
                    ₹{summary.insuranceRequestedInr.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-[11px] text-emerald-700">Confirmed Insurer Approved</div>
                  <div className="font-mono font-bold text-emerald-800 mt-0.5">
                    ₹{summary.insuranceApprovedInr.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200">
                  <div className="text-[11px] text-emerald-700">Insurer Received (UTR)</div>
                  <div className="font-mono font-bold text-emerald-800 mt-0.5">
                    ₹{summary.insuranceReceivedInr.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                  <div className="text-[11px] text-amber-800">Pending Insurer Receivable</div>
                  <div className="font-mono font-bold text-amber-900 mt-0.5">
                    ₹{summary.pendingInsurerReceivableInr.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] text-slate-500">Patient Payable Portion</div>
                  <div className="font-mono font-bold text-slate-900 mt-0.5">
                    ₹{summary.patientPayableInr.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200">
                  <div className="text-[11px] text-sky-700">Patient Already Paid</div>
                  <div className="font-mono font-bold text-sky-900 mt-0.5">
                    ₹{summary.patientPaidAmountInr.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              {/* Outstanding Balance Highlight */}
              <div className="rounded-xl p-3.5 bg-slate-900 text-white flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] text-slate-300">Remaining Patient Outstanding</div>
                  <div className="text-xl font-mono font-bold">
                    ₹{summary.outstandingBalanceInr.toLocaleString('en-IN')}
                  </div>
                  {summary.refundedAmountInr > 0 && (
                    <div className="text-[11px] text-purple-300 mt-0.5">
                      Completed Refunds: ₹{summary.refundedAmountInr.toLocaleString('en-IN')}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    triggerTextDownload(
                      `SwasthyaFlow-Statement-${summary.claimId}.txt`,
                      formatConsolidatedStatementText(summary, activeClaimTransactions, refunds.filter((r) => r.claimId === summary.claimId))
                    )
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Statement
                </button>
              </div>

              {/* Itemised Charges Toggle (13 Categories integration) */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowItemisedBreakdown((v) => !v)}
                  className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
                >
                  {showItemisedBreakdown ? 'Hide 13-Category Itemised Breakdown ▲' : 'View 13-Category Itemised Breakdown ▼'}
                </button>
                {showItemisedBreakdown && activeLedger && (
                  <div className="mt-2.5 border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs max-h-56 overflow-y-auto">
                    {activeLedger.lineItems.map((li) => (
                      <div key={li.id} className="px-3 py-2 flex justify-between gap-2">
                        <div>
                          <span className="font-semibold text-slate-800">{li.category}</span>
                          {li.nonPayableFlag && (
                            <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                              Non-payable
                            </span>
                          )}
                          <div className="text-[11px] text-slate-500">{li.description}</div>
                        </div>
                        <span className="font-mono font-semibold text-slate-900 shrink-0">
                          ₹{li.totalInr.toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                    <div className="px-3 py-2 bg-slate-50 flex justify-between font-semibold">
                      <span>Discounts Applied</span>
                      <span className="font-mono text-emerald-700">
                        - ₹{activeLedger.discountsInr.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Insurance Integration Panel (Module 3) */}
            <div className="bg-white/95 border border-slate-200 rounded-2xl p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Insurance Settlement Integration
                </h4>
                <button
                  type="button"
                  onClick={() => onNavigate('billing')}
                  className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
                >
                  Open Billing & Queries →
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div>
                  <div className="text-[11px] text-slate-500">Insurer & TPA</div>
                  <div className="font-semibold text-slate-900">{activeClaim.insurerName}</div>
                  <div className="text-[11px] text-slate-500">{activePatient?.policy.tpaName || activeAdmission?.tpaName || 'TPA Desk'}</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Policy Number & Validity</div>
                  <div className="font-mono font-semibold text-slate-900">
                    {maskPolicyNumber(
                      activePatient?.policy.policyNumber || `POL-DEMO-${activeClaim.claimId.slice(-4)}`,
                      perms.canViewFullContactPii || perms.canManagePolicy
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {activePatient?.policy.policyValidity || '2026-04-01 to 2027-03-31'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Sum Insured / Available</div>
                  <div className="font-mono font-bold text-slate-900">
                    ₹{Number(activePatient?.policy.sumInsuredInr || 500000).toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-emerald-700">
                    Bal: ₹{Number(activePatient?.policy.availableBalanceInr || 500000).toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Pre-auth & Claim Status</div>
                  <div className="font-semibold text-slate-900">{activeClaim.preAuthReference}</div>
                  <div className="text-[11px] text-sky-800">{activeClaim.outcome}</div>
                </div>
              </div>

              {/* Staff Insurer Settlement Recorder */}
              {perms.canRecordSettlement && activeClaim.outcome !== 'Settled' && (
                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                  <div className="font-semibold text-emerald-900">
                    Record Confirmed Insurer Approval / NEFT Settlement
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="number"
                      min={0}
                      value={insurerSettlementAmt}
                      onChange={(e) => setInsurerSettlementAmt(e.target.value)}
                      placeholder="Approved ₹"
                      className="w-28 px-2.5 py-1.5 bg-white border border-emerald-300 rounded-lg font-mono"
                    />
                    <input
                      type="text"
                      value={insurerUtrInput}
                      onChange={(e) => setInsurerUtrInput(e.target.value)}
                      placeholder="NEFT UTR Reference"
                      className="flex-1 px-2.5 py-1.5 bg-white border border-emerald-300 rounded-lg font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const amt = Math.max(0, Math.round(Number(insurerSettlementAmt) || 0));
                        if (!insurerUtrInput.trim()) return;
                        onRecordInsurerSettlement(activeClaim.claimId, amt, insurerUtrInput.trim());
                        setCheckoutBanner({
                          type: 'success',
                          title: 'Insurer Settlement Recorded',
                          message: `Confirmed ₹${amt.toLocaleString('en-IN')} insurer NEFT settlement (UTR: ${insurerUtrInput.trim()}). Patient outstanding balance updated automatically.`,
                        });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold hover:bg-emerald-800 cursor-pointer"
                    >
                      Mark Settled
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column (7 cols): Interactive Payment Method Checkout */}
          <div className="lg:col-span-7 bg-white/95 border border-slate-200 rounded-2xl p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Select Payment Method
                </h3>
                <p className="text-xs text-slate-500">
                  Only hospital & gateway-enabled methods are shown below.
                </p>
              </div>
              <div className="text-[11px] font-mono text-slate-500">
                Gateway: <strong className="text-slate-800">{serverGatewayInfo?.provider || gatewayConfig.activeProvider}</strong>
              </div>
            </div>

            {/* 8 Method Cards Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {availableMethods.map((m) => {
                const Icon = m.icon;
                const active = selectedMethod === m.id;
                const disabledCounter = m.id === 'Cash' && !perms.canRecordOfflinePayment;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMethod(m.id)}
                    className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                      active
                        ? 'bg-sky-50 border-sky-600 ring-1 ring-sky-600'
                        : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <Icon className={`w-4 h-4 ${active ? 'text-sky-700' : 'text-slate-600'}`} />
                      {disabledCounter && <Lock className="w-3 h-3 text-slate-400" />}
                    </div>
                    <div className="text-xs font-bold text-slate-900">{m.label}</div>
                    <div className="text-[10px] text-slate-500 leading-tight mt-0.5">{m.caption}</div>
                  </button>
                );
              })}
            </div>

            {/* Method-Specific Interactive Details */}
            {selectedMethod === 'Health Insurance' && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
                <div className="font-bold text-slate-900">Choose Health Insurance Handling Mode</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(['Cashless', 'Reimbursement', 'Insurance + Patient Contribution'] as InsurancePaymentSubMode[]).map(
                    (mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setInsuranceSubMode(mode)}
                        className={`p-2.5 rounded-lg border text-left font-semibold cursor-pointer ${
                          insuranceSubMode === mode
                            ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        {mode}
                      </button>
                    )
                  )}
                </div>
                <p className="text-slate-600 leading-relaxed">
                  {insuranceSubMode === 'Cashless'
                    ? 'Hospital bills the insurer/TPA directly up to confirmed approved limits. Patient pays only non-payable consumables or proportionate deductions if applicable.'
                    : insuranceSubMode === 'Reimbursement'
                    ? 'Patient settles the hospital bill directly via UPI, Card, Net Banking, or Counter Cash and receives SwasthyaFlow certified receipts & discharge summaries to file reimbursement.'
                    : 'Confirmed insurer approval reduces the hospital bill first; the remaining patient co-payment, deductible, and non-payable balance is paid directly by the patient.'}
                </p>
              </div>
            )}

            {selectedMethod === 'UPI' && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setUpiMode('QR')}
                    className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                      upiMode === 'QR' ? 'bg-sky-700 text-white border-sky-700' : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    Scan Dynamic UPI QR
                  </button>
                  <button
                    type="button"
                    onClick={() => setUpiMode('App')}
                    className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                      upiMode === 'App' ? 'bg-sky-700 text-white border-sky-700' : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    Pay via UPI App / ID
                  </button>
                </div>

                {upiMode === 'QR' ? (
                  <div className="flex flex-wrap items-center gap-4 bg-white border border-slate-200 rounded-xl p-3">
                    <div className="w-24 h-24 rounded-lg bg-slate-900 text-white flex flex-col items-center justify-center p-2 shrink-0">
                      <QrCode className="w-12 h-12" />
                      <span className="text-[9px] font-mono mt-1">DEMO QR</span>
                    </div>
                    <div className="space-y-1">
                      <div className="font-bold text-slate-900">SwasthyaFlow Hospital Merchant VPA</div>
                      <div className="font-mono text-slate-600">swasthyaflow.hosp@okhdfcbank (Demo)</div>
                      <div className="text-slate-500">
                        Scan with Google Pay, PhonePe, Paytm, or BHIM. Never share your UPI PIN outside your UPI app.
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">UPI App</label>
                      <select
                        value={upiApp}
                        onChange={(e) => setUpiApp(e.target.value as typeof upiApp)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
                      >
                        <option value="Google Pay">Google Pay</option>
                        <option value="PhonePe">PhonePe</option>
                        <option value="Paytm">Paytm</option>
                        <option value="BHIM UPI">BHIM UPI</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Payer UPI ID (VPA)</label>
                      <input
                        type="text"
                        value={upiVpa}
                        onChange={(e) => setUpiVpa(e.target.value)}
                        placeholder="name@bank"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {(selectedMethod === 'Debit Card' || selectedMethod === 'Credit Card') && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
                <div className="flex items-center gap-2 text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    PCI-safe checkout: Only masked last-4 card digits are shown here. Full card numbers & CVV are handled exclusively on the gateway hosted token screen and never stored.
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Network</label>
                    <select
                      value={cardNetwork}
                      onChange={(e) => setCardNetwork(e.target.value as typeof cardNetwork)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
                    >
                      <option value="Visa">Visa</option>
                      <option value="Mastercard">Mastercard</option>
                      <option value="RuPay">RuPay</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Card Last 4 Digits</label>
                    <input
                      type="text"
                      maxLength={4}
                      value={cardLast4}
                      onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Cardholder Name</label>
                    <input
                      type="text"
                      value={cardHolderName}
                      onChange={(e) => setCardHolderName(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
              </div>
            )}

            {selectedMethod === 'Net Banking' && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs space-y-2">
                <label className="block font-semibold text-slate-700">Select Bank</label>
                <select
                  value={netBankName}
                  onChange={(e) => setNetBankName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
                >
                  <option value="HDFC Bank">HDFC Bank Retail / Corporate</option>
                  <option value="State Bank of India">State Bank of India (SBI)</option>
                  <option value="ICICI Bank">ICICI Bank NetBanking</option>
                  <option value="Axis Bank">Axis Bank</option>
                  <option value="Kotak Mahindra Bank">Kotak Mahindra Bank</option>
                </select>
              </div>
            )}

            {selectedMethod === 'Cash' && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs space-y-2">
                <div className="font-semibold text-slate-900">Hospital Counter Cash Recording</div>
                <p className="text-slate-600">
                  Authorised Reception, Admission, Billing, or Admin staff record physical cash received at the hospital counter and immediately generate a SwasthyaFlow cash receipt.
                </p>
                <label className="block font-semibold text-slate-700">Counter / Scroll Reference</label>
                <input
                  type="text"
                  value={cashCounterRef}
                  onChange={(e) => setCashCounterRef(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-mono"
                />
              </div>
            )}

            {selectedMethod === 'Bank Transfer' && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs space-y-2">
                <div className="font-semibold text-slate-900">Hospital Virtual Account NEFT / IMPS / RTGS</div>
                <div className="font-mono text-slate-600">
                  A/C: SWASTHYAFLOW-{activeClaim.claimId} · IFSC: HDFC0000240 (Demo Virtual Account)
                </div>
                <label className="block font-semibold text-slate-700">UTR / IMPS Reference Number</label>
                <input
                  type="text"
                  value={bankTransferRef}
                  onChange={(e) => setBankTransferRef(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-mono"
                />
              </div>
            )}

            {selectedMethod === 'Split Payment' && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">Multi-Method Split Payment Builder</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSplitLegs((prev) => [
                        ...prev,
                        {
                          id: `LEG-${prev.length + 1}`,
                          method: 'Credit Card',
                          amountInr: splitValidation.remainingAfterSplitInr,
                          subDetail: 'Split Addition',
                        },
                      ])
                    }
                    className="px-2.5 py-1 rounded-lg bg-sky-700 text-white font-semibold hover:bg-sky-800 cursor-pointer"
                  >
                    + Add Split Leg
                  </button>
                </div>

                <div className="space-y-2">
                  {splitLegs.map((leg, idx) => (
                    <div
                      key={leg.id}
                      className="flex flex-wrap items-center gap-2 bg-white p-2.5 rounded-lg border border-slate-200"
                    >
                      <span className="font-mono font-bold text-slate-500">#{idx + 1}</span>
                      <select
                        value={leg.method}
                        onChange={(e) => {
                          const val = e.target.value as Exclude<PaymentMethodType, 'Split Payment'>;
                          setSplitLegs((prev) =>
                            prev.map((l) => (l.id === leg.id ? { ...l, method: val, subDetail: val } : l))
                          );
                        }}
                        className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                      >
                        {(['UPI', 'Debit Card', 'Credit Card', 'Net Banking', 'Cash', 'Bank Transfer'] as Exclude<PaymentMethodType, 'Split Payment'>[]).map(
                          (opt) => (
                            <option key={opt} value={opt} disabled={opt === 'Cash' && !perms.canRecordOfflinePayment}>
                              {opt}
                            </option>
                          )
                        )}
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={leg.amountInr}
                        onChange={(e) => {
                          const v = Math.max(0, Number(e.target.value) || 0);
                          setSplitLegs((prev) => prev.map((l) => (l.id === leg.id ? { ...l, amountInr: v } : l)));
                        }}
                        className="w-32 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                      />
                      {splitLegs.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setSplitLegs((prev) => prev.filter((l) => l.id !== leg.id))}
                          className="text-rose-600 font-semibold hover:underline cursor-pointer ml-auto"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap justify-between gap-2 pt-1 font-semibold">
                  <span>
                    Allocated: <span className="font-mono">₹{splitValidation.totalAllocatedInr.toLocaleString('en-IN')}</span>
                  </span>
                  <span>
                    Remaining after Split:{' '}
                    <span className="font-mono text-sky-800">
                      ₹{splitValidation.remainingAfterSplitInr.toLocaleString('en-IN')}
                    </span>
                  </span>
                </div>
                {!splitValidation.valid && (
                  <div className="text-rose-700 font-medium">{splitValidation.error}</div>
                )}
              </div>
            )}

            {/* Amount & Gateway Simulation Controls */}
            {selectedMethod !== 'Health Insurance' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 text-xs">
                {selectedMethod !== 'Split Payment' && (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Payment Amount (INR) · Max ₹{summary.outstandingBalanceInr.toLocaleString('en-IN')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={payAmountInput}
                      onChange={(e) => setPayAmountInput(e.target.value)}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm font-bold text-slate-900"
                    />
                  </div>
                )}

                {gatewayConfig.sandboxMode && selectedMethod !== 'Cash' && (
                  <div className={selectedMethod === 'Split Payment' ? 'sm:col-span-2' : ''}>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Sandbox Verification Test Scenario
                    </label>
                    <select
                      value={sandboxOutcome}
                      onChange={(e) => setSandboxOutcome(e.target.value as SandboxOutcomeMode)}
                      className="w-full px-3 py-2.5 bg-amber-50 border border-amber-200 rounded-xl font-medium text-amber-950"
                    >
                      <option value="Success">Success (Server HMAC-SHA256 Verified)</option>
                      <option value="Pending">Pending Bank / Webhook Confirmation</option>
                      <option value="Failed">Failed (Bank Decline Simulation)</option>
                      <option value="Cancelled">Cancelled by Payer</option>
                      <option value="AmountMismatch">Test Security: Payment Amount Mismatch Rejection</option>
                      <option value="SignatureMismatch">Test Security: Gateway Signature Verification Failure</option>
                      <option value="DuplicateCallback">Test Security: Duplicate Callback Deduplication</option>
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Confirmation CTA */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="text-xs text-slate-500">
                Acting Role: <strong className="text-slate-800">{role}</strong>
              </div>
              <button
                type="button"
                disabled={processing}
                onClick={handleConfirmPayment}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-700 text-white text-xs sm:text-sm font-bold hover:bg-sky-800 disabled:opacity-50 cursor-pointer"
              >
                {processing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Verifying with Server...
                  </>
                ) : selectedMethod === 'Cash' ? (
                  'Record Counter Cash & Issue Receipt'
                ) : selectedMethod === 'Health Insurance' ? (
                  'Check Insurance Contribution Summary'
                ) : selectedMethod === 'Split Payment' ? (
                  `Pay Split Total ₹${splitValidation.totalAllocatedInr.toLocaleString('en-IN')}`
                ) : (
                  `Pay ₹${Math.max(0, Number(payAmountInput) || 0).toLocaleString('en-IN')} via ${selectedMethod}`
                )}
              </button>
            </div>

            {/* Result Banner */}
            {checkoutBanner && (
              <div
                className={`rounded-xl p-4 border text-xs space-y-2 ${
                  checkoutBanner.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : checkoutBanner.type === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                <div className="flex items-start gap-2">
                  {checkoutBanner.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  ) : checkoutBanner.type === 'warning' ? (
                    <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <div className="font-bold">{checkoutBanner.title}</div>
                    <div>{checkoutBanner.message}</div>
                  </div>
                </div>
                {checkoutBanner.txId && (
                  <div className="flex flex-wrap gap-2 pl-6">
                    <button
                      type="button"
                      onClick={() => {
                        const found = transactions.find((t) => t.transactionId === checkoutBanner.txId);
                        if (found) setReceiptModalTx(found);
                      }}
                      className="px-3 py-1 rounded-lg bg-emerald-700 text-white font-semibold hover:bg-emerald-800 cursor-pointer"
                    >
                      View / Print Receipt
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: RECEIPTS & PAYMENT HISTORY */}
      {activeTab === 'history' && summary && (
        <div className="space-y-5">
          {/* Status Legend */}
          <div className="bg-white/95 border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-700 mr-1">Tracked Payment States:</span>
            {(
              [
                'Not initiated',
                'Initiated',
                'Pending',
                'Successful',
                'Failed',
                'Cancelled',
                'Partially paid',
                'Refunded',
                'Partially refunded',
              ] as PaymentStatus[]
            ).map((st) => (
              <span
                key={st}
                className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${PAYMENT_STATUS_STYLE[st]}`}
              >
                {st}
              </span>
            ))}
          </div>

          {/* Authorised Staff Quick Advance Deposit */}
          {perms.canRecordOfflinePayment && activeClaim && (
            <form
              onSubmit={handleRecordCounterDeposit}
              className="bg-white/95 border border-slate-200 rounded-2xl p-4 flex flex-wrap items-end gap-3 text-xs"
            >
              <div>
                <div className="font-bold text-slate-900">Record Approved Hospital Advance / Deposit</div>
                <div className="text-slate-500">
                  Authorised billing/front-desk recording for {activeClaim.claimId}
                </div>
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Method</label>
                <select
                  value={depositMethod}
                  onChange={(e) => setDepositMethod(e.target.value as typeof depositMethod)}
                  className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="Cash">Cash Counter</option>
                  <option value="UPI">Hospital Desk UPI</option>
                  <option value="Bank Transfer">NEFT / IMPS</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Amount (INR)</label>
                <input
                  type="number"
                  min={100}
                  value={depositAmt}
                  onChange={(e) => setDepositAmt(e.target.value)}
                  className="w-28 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-sky-700 text-white font-semibold hover:bg-sky-800 cursor-pointer"
              >
                Record Deposit & Generate Receipt
              </button>
            </form>
          )}

          {/* Transactions Table */}
          <div className="bg-white/95 border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-900">
                Payment Timeline & Verifiable Receipts ({visibleHistoryTransactions.length})
              </h3>
              <div className="flex flex-wrap gap-2 text-xs">
                <select
                  value={historyScope}
                  onChange={(e) => setHistoryScope(e.target.value as 'claim' | 'all')}
                  className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="claim">Active Claim Only ({activeClaim?.claimId})</option>
                  <option value="all">All Claims</option>
                </select>
                <select
                  value={historyStatusFilter}
                  onChange={(e) => setHistoryStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="ALL">All Statuses</option>
                  {(
                    [
                      'Successful',
                      'Pending',
                      'Failed',
                      'Cancelled',
                      'Initiated',
                      'Partially paid',
                      'Refunded',
                    ] as PaymentStatus[]
                  ).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Date & Time</th>
                    <th className="py-2.5 px-3">Txn / Order ID</th>
                    <th className="py-2.5 px-3">Claim</th>
                    <th className="py-2.5 px-3">Payer & Method</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Receipt / Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleHistoryTransactions.map((tx) => {
                    const clm = claims.find((c) => c.claimId === tx.claimId) ?? activeClaim;
                    const rowSummary = clm
                      ? computePatientPaymentSummary({
                          claim: clm,
                          ledger: ledgersByClaim[clm.claimId],
                          transactions,
                          refunds,
                        })
                      : summary;
                    return (
                      <tr key={tx.transactionId} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                          {tx.timestamp}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-mono font-semibold text-slate-900">
                            {tx.transactionId}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500">
                            {tx.orderId}
                            {tx.splitGroupId ? ` · ${tx.splitGroupId}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-sky-800">{tx.claimId}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">
                            {tx.payerKind} · {tx.method}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate max-w-[220px]">
                            {tx.subDetail || tx.failureReason || tx.recordedByRole}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                          ₹{tx.amountInr.toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                              PAYMENT_STATUS_STYLE[tx.status]
                            }`}
                          >
                            {tx.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-2 whitespace-nowrap">
                          {tx.status === 'Successful' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setReceiptModalTx(tx)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold hover:bg-emerald-100 cursor-pointer"
                              >
                                <Printer className="w-3 h-3" />
                                Receipt
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  triggerTextDownload(
                                    `${tx.receiptNumber || tx.transactionId}.txt`,
                                    formatPaymentReceiptText(tx, rowSummary)
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 cursor-pointer"
                              >
                                <Download className="w-3 h-3" />
                                .txt
                              </button>
                            </>
                          ) : tx.status === 'Pending' && perms.canRecordOfflinePayment ? (
                            <button
                              type="button"
                              onClick={() => handleConfirmPendingViaWebhook(tx)}
                              className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 font-semibold hover:bg-amber-200 cursor-pointer"
                            >
                              Confirm Webhook Settlement
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">No Receipt</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: REFUND MANAGEMENT */}
      {activeTab === 'refunds' && (
        <div className="space-y-5">
          {perms.canInitiateRefund ? (
            <form
              onSubmit={handleSubmitRefundRequest}
              className="bg-white/95 border border-slate-200 rounded-2xl p-5 space-y-4 text-xs"
            >
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Initiate Patient Refund Request
                </h3>
                <p className="text-slate-500">
                  Refunds require billing review and confirmed gateway refund reference before marking Completed.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Verified Patient Transaction
                  </label>
                  <select
                    value={refundTxId}
                    onChange={(e) => {
                      setRefundTxId(e.target.value);
                      const tx = transactions.find((t) => t.transactionId === e.target.value);
                      if (tx) setRefundAmount(String(tx.amountInr));
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="">Select Successful Transaction...</option>
                    {transactions
                      .filter((t) => t.payerKind === 'Patient' && t.status === 'Successful')
                      .slice(0, 25)
                      .map((t) => (
                        <option key={t.transactionId} value={t.transactionId}>
                          {t.transactionId} · {t.claimId} · ₹{t.amountInr.toLocaleString('en-IN')} ({t.method})
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Refund Amount (INR)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Refund Reason</label>
                  <input
                    type="text"
                    required
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">{refundActionNote}</span>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-sky-700 text-white font-semibold hover:bg-sky-800 cursor-pointer"
                >
                  Submit Refund Request
                </button>
              </div>
            </form>
          ) : (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-700 flex items-center gap-2">
              <Lock className="w-4 h-4 text-slate-500" />
              Only authorised Hospital Billing, Insurance Desk, or Admin staff can create or process refunds.
            </div>
          )}

          {/* Refund Queue */}
          <div className="bg-white/95 border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Refund Governance Ledger ({refunds.length})
            </h3>
            <div className="space-y-3">
              {refunds.map((rf) => (
                <div
                  key={rf.refundId}
                  className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-slate-900 mr-2">{rf.refundId}</span>
                      <span className="font-mono text-sky-800 mr-2">{rf.claimId}</span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                          REFUND_STATUS_STYLE[rf.status]
                        }`}
                      >
                        {rf.status}
                      </span>
                    </div>
                    <span className="font-mono text-sm font-bold text-slate-900">
                      ₹{rf.amountInr.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="text-slate-700">
                    <strong>Reason:</strong> {rf.reason} · <strong>Original Txn:</strong>{' '}
                    <span className="font-mono">{rf.transactionId}</span>
                  </div>
                  {rf.gatewayRefundRef && (
                    <div className="text-emerald-800 font-mono text-[11px]">
                      Gateway Refund Ref: {rf.gatewayRefundRef} · Receipt: {rf.receiptNumber}
                    </div>
                  )}

                  {perms.canApproveRefund && rf.status !== 'Completed' && rf.status !== 'Rejected' && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        type="text"
                        placeholder="Gateway Refund Ref (required to Complete)"
                        value={refundGatewayRefById[rf.refundId] || ''}
                        onChange={(e) =>
                          setRefundGatewayRefById((prev) => ({
                            ...prev,
                            [rf.refundId]: e.target.value,
                          }))
                        }
                        className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg font-mono min-w-[240px]"
                      />
                      {rf.status === 'Refund requested' && (
                        <button
                          type="button"
                          onClick={() => handleRefundStatusStep(rf, 'Under review')}
                          className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-900 font-semibold cursor-pointer"
                        >
                          Mark Under Review
                        </button>
                      )}
                      {(rf.status === 'Refund requested' || rf.status === 'Under review') && (
                        <button
                          type="button"
                          onClick={() => handleRefundStatusStep(rf, 'Approved')}
                          className="px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-900 font-semibold cursor-pointer"
                        >
                          Approve
                        </button>
                      )}
                      {rf.status === 'Approved' && (
                        <button
                          type="button"
                          onClick={() => handleRefundStatusStep(rf, 'Processing')}
                          className="px-2.5 py-1 rounded-lg bg-cyan-100 text-cyan-900 font-semibold cursor-pointer"
                        >
                          Mark Processing
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRefundStatusStep(rf, 'Completed')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white font-semibold hover:bg-emerald-800 cursor-pointer"
                      >
                        Confirm Completed
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRefundStatusStep(rf, 'Rejected')}
                        className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 font-semibold cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  )}

                  {rf.status === 'Completed' && (
                    <button
                      type="button"
                      onClick={() =>
                        triggerTextDownload(
                          `${rf.receiptNumber || rf.refundId}.txt`,
                          `SWASTHYAFLOW REFUND RECEIPT\nRefund ID: ${rf.refundId}\nReceipt: ${rf.receiptNumber}\nClaim ID: ${rf.claimId}\nAmount Refunded: INR ${rf.amountInr.toLocaleString('en-IN')}\nGateway Ref: ${rf.gatewayRefundRef}\nCompleted At: ${rf.completedAt}\nReason: ${rf.reason}\n`
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      Download Refund Receipt
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PAYMENT ANALYTICS */}
      {activeTab === 'analytics' && perms.canViewPaymentAnalytics && (
        <div className="space-y-5">
          {/* Analytics Filters */}
          <div className="bg-white/95 border border-slate-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">From Date</label>
              <input
                type="date"
                value={anaDateFrom}
                onChange={(e) => setAnaDateFrom(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">To Date</label>
              <input
                type="date"
                value={anaDateTo}
                onChange={(e) => setAnaDateTo(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Hospital</label>
              <select
                value={anaHospital}
                onChange={(e) => setAnaHospital(e.target.value)}
                className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="ALL">All Hospitals</option>
                {analyticsData.hospitals.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Department / Dx</label>
              <select
                value={anaDept}
                onChange={(e) => setAnaDept(e.target.value)}
                className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="ALL">All Departments</option>
                {analyticsData.depts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Insurer</label>
              <select
                value={anaInsurer}
                onChange={(e) => setAnaInsurer(e.target.value)}
                className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="ALL">All Insurers</option>
                {analyticsData.insurers.map((i) => (
                  <option key={i} value={i}>
                    {i}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Txn Status</label>
              <select
                value={anaStatus}
                onChange={(e) => setAnaStatus(e.target.value)}
                className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="ALL">All Statuses</option>
                <option value="Successful">Successful</option>
                <option value="Pending">Pending</option>
                <option value="Failed">Failed</option>
              </select>
            </div>
          </div>

          {/* KPI Strip — Patient Collections strictly separated from Insurer Receivables */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
            <div className="bg-white/95 border border-slate-200 rounded-2xl p-4">
              <div className="text-slate-500">Patient Collections (Net)</div>
              <div className="text-lg font-mono font-bold text-slate-900 mt-1">
                ₹{analyticsData.totalPatientCollectionsNetInr.toLocaleString('en-IN')}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">Excludes pending insurer claims</div>
            </div>
            <div className="bg-white/95 border border-slate-200 rounded-2xl p-4">
              <div className="text-slate-500">UPI Collections</div>
              <div className="text-lg font-mono font-bold text-sky-800 mt-1">
                ₹{analyticsData.upiCollectionsInr.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-white/95 border border-slate-200 rounded-2xl p-4">
              <div className="text-slate-500">Card Collections</div>
              <div className="text-lg font-mono font-bold text-indigo-800 mt-1">
                ₹{analyticsData.cardCollectionsInr.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-white/95 border border-slate-200 rounded-2xl p-4">
              <div className="text-slate-500">Cash Counter Collections</div>
              <div className="text-lg font-mono font-bold text-emerald-800 mt-1">
                ₹{analyticsData.cashCollectionsInr.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-white/95 border border-slate-200 rounded-2xl p-4">
              <div className="text-slate-500">Patient Outstanding</div>
              <div className="text-lg font-mono font-bold text-rose-700 mt-1">
                ₹{analyticsData.patientOutstandingTotalInr.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4">
              <div className="text-emerald-800">Insurer Approved (Confirmed)</div>
              <div className="text-lg font-mono font-bold text-emerald-950 mt-1">
                ₹{analyticsData.insuranceApprovedTotalInr.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-emerald-50/40 border border-emerald-200 rounded-2xl p-4">
              <div className="text-emerald-800">Actual Insurer Receipts</div>
              <div className="text-lg font-mono font-bold text-emerald-900 mt-1">
                ₹{analyticsData.insuranceReceivedTotalInr.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
              <div className="text-amber-900">Pending Insurer Receivables</div>
              <div className="text-lg font-mono font-bold text-amber-950 mt-1">
                ₹{analyticsData.pendingInsurerReceivableInr.toLocaleString('en-IN')}
              </div>
              <div className="text-[10px] text-amber-800 mt-0.5">Tracked apart from patient cash</div>
            </div>
            <div className="bg-rose-50/70 border border-rose-200 rounded-2xl p-4">
              <div className="text-rose-800">Failed Transactions</div>
              <div className="text-lg font-mono font-bold text-rose-900 mt-1">
                {analyticsData.failedCount} (₹{analyticsData.failedAmountInr.toLocaleString('en-IN')})
              </div>
            </div>
            <div className="bg-purple-50/70 border border-purple-200 rounded-2xl p-4">
              <div className="text-purple-800">Completed Refunds</div>
              <div className="text-lg font-mono font-bold text-purple-900 mt-1">
                ₹{analyticsData.completedRefundsTotalInr.toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          {/* Method Distribution & Daily Collection Trend */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
            <div className="bg-white/95 border border-slate-200 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-bold text-slate-900">
                Patient Collection Distribution by Method
              </h4>
              {analyticsData.methodDistribution.length === 0 ? (
                <p className="text-slate-500">No verified patient payments match active filters.</p>
              ) : (
                <div className="space-y-2.5">
                  {analyticsData.methodDistribution.map((row) => {
                    const max = analyticsData.methodDistribution[0]?.amount || 1;
                    const pct = Math.max(8, Math.round((row.amount / max) * 100));
                    return (
                      <div key={row.method} className="space-y-1">
                        <div className="flex justify-between font-semibold">
                          <span>{row.method}</span>
                          <span className="font-mono">₹{row.amount.toLocaleString('en-IN')}</span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-sky-600 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white/95 border border-slate-200 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-bold text-slate-900">
                Daily Collections Trend
              </h4>
              {analyticsData.dailyTrend.length === 0 ? (
                <p className="text-slate-500">No daily entries match active filters.</p>
              ) : (
                <div className="space-y-2.5">
                  {analyticsData.dailyTrend.map((d) => {
                    const max = Math.max(...analyticsData.dailyTrend.map((x) => x.amount), 1);
                    const pct = Math.max(8, Math.round((d.amount / max) * 100));
                    return (
                      <div key={d.date} className="space-y-1">
                        <div className="flex justify-between font-semibold">
                          <span className="font-mono text-slate-600">{d.date}</span>
                          <span className="font-mono">₹{d.amount.toLocaleString('en-IN')}</span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: GATEWAY CONFIG & ROLE MATRIX */}
      {activeTab === 'config' && (
        <div className="space-y-5 text-xs">
          <div className="bg-white/95 border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Hospital Payment Gateway & Supported Methods Configuration
                </h3>
                <p className="text-slate-500">
                  Merchant secrets (Razorpay / Cashfree / PayU) are loaded strictly server-side from environment variables—never exposed in browser storage or UI.
                </p>
              </div>
              {!perms.canConfigureGateway && (
                <span className="text-[11px] px-2.5 py-1 rounded bg-slate-100 text-slate-700 font-semibold">
                  View Only (Admin Required to Edit)
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {ALL_PAYMENT_METHODS.map((m) => {
                const enabled = gatewayConfig.enabledMethods.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!perms.canConfigureGateway}
                    onClick={() => {
                      if (!perms.canConfigureGateway) return;
                      const nextMethods = enabled
                        ? gatewayConfig.enabledMethods.filter((x) => x !== m.id)
                        : [...gatewayConfig.enabledMethods, m.id];
                      onUpdateGatewayConfig(
                        {
                          ...gatewayConfig,
                          enabledMethods: nextMethods,
                          hospitalCounterEnabled: nextMethods.includes('Cash'),
                          splitPaymentEnabled: nextMethods.includes('Split Payment'),
                          lastConfiguredAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
                        },
                        `Administrator ${enabled ? 'disabled' : 'enabled'} payment method "${m.id}".`
                      );
                    }}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      enabled
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                    } ${perms.canConfigureGateway ? 'cursor-pointer' : 'opacity-80'}`}
                  >
                    <div className="font-bold">{m.label}</div>
                    <div className="text-[11px] mt-0.5">{enabled ? 'Enabled at Hospital' : 'Disabled'}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white/95 border border-slate-200 rounded-2xl p-5 space-y-3">
            <h4 className="text-sm font-bold text-slate-900">
              Role-Based Payment Access Control Matrix
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2 px-3">Role</th>
                    <th className="py-2 px-3">Online Checkout</th>
                    <th className="py-2 px-3">Counter Cash / Offline</th>
                    <th className="py-2 px-3">Insurer Settlement</th>
                    <th className="py-2 px-3">Initiate Refund</th>
                    <th className="py-2 px-3">Approve Refund</th>
                    <th className="py-2 px-3">Gateway Admin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(Object.keys(ROLE_PERMISSIONS) as UserRole[]).map((r) => {
                    const p = ROLE_PERMISSIONS[r];
                    const badge = (ok: boolean) =>
                      ok ? (
                        <span className="text-emerald-700 font-semibold">Allowed</span>
                      ) : (
                        <span className="text-slate-400">Restricted</span>
                      );
                    return (
                      <tr key={r}>
                        <td className="py-2 px-3 font-semibold text-slate-900">{r}</td>
                        <td className="py-2 px-3">{badge(p.canPayOnline)}</td>
                        <td className="py-2 px-3">{badge(p.canRecordOfflinePayment)}</td>
                        <td className="py-2 px-3">{badge(p.canRecordSettlement)}</td>
                        <td className="py-2 px-3">{badge(p.canInitiateRefund)}</td>
                        <td className="py-2 px-3">{badge(p.canApproveRefund)}</td>
                        <td className="py-2 px-3">{badge(p.canConfigureGateway)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Printable SwasthyaFlow Receipt Modal (uses window.print, never window.open) */}
      {receiptModalTx && summary && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-700">
                  SwasthyaFlow Official Payment Receipt
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {receiptModalTx.receiptNumber || receiptModalTx.transactionId}
                </h3>
              </div>
              {receiptModalTx.isSandbox && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                  SANDBOX DEMO
                </span>
              )}
            </div>

            <pre className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] font-mono text-slate-800 whitespace-pre-wrap max-h-80 overflow-y-auto">
              {formatPaymentReceiptText(
                receiptModalTx,
                computePatientPaymentSummary({
                  claim: claims.find((c) => c.claimId === receiptModalTx.claimId) ?? activeClaim!,
                  ledger: ledgersByClaim[receiptModalTx.claimId],
                  transactions,
                  refunds,
                })
              )}
            </pre>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReceiptModalTx(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerTextDownload(
                    `${receiptModalTx.receiptNumber || receiptModalTx.transactionId}.txt`,
                    formatPaymentReceiptText(receiptModalTx, summary)
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-300 bg-sky-50 text-sky-800 text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download .txt
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
