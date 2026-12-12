import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  IndianRupee,
  Lock,
  MessageSquareWarning,
  Plus,
  Printer,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  BillingChargeCategory,
  BillingLineItem,
  ClaimBillingLedger,
  ClaimRecord,
  InsurerQueryRecord,
  QueryDeficiencyCategory,
  UserRole,
} from '../types/claims';
import { BILLING_CATEGORIES, computeBillingTotals } from '../utils/masterStore';
import { ROLE_PERMISSIONS } from '../utils/rbac';

interface BillingAndQueriesModuleProps {
  role: UserRole;
  claims: ClaimRecord[];
  selectedClaimId: string;
  onSelectClaimId: (id: string) => void;
  ledgersByClaim: Record<string, ClaimBillingLedger>;
  onUpdateLedger: (claimId: string, nextLedger: ClaimBillingLedger, auditDetails: string) => void;
  queries: InsurerQueryRecord[];
  onRaiseQuery: (query: InsurerQueryRecord) => void;
  onRespondQuery: (queryId: string, responseNote: string, evidenceFile: string) => void;
  onDecideQuery: (queryId: string, nextStatus: 'Resolved' | 'Escalated') => void;
}

const DEFICIENCY_CATEGORIES: QueryDeficiencyCategory[] = [
  'Missing Discharge Summary',
  'Missing Diagnostic / Lab Report',
  'Missing Implant Invoice / Sticker',
  'Room Rent Cap Clarification',
  'Pre-Existing / Waiting Period Clarification',
  'ABDM Consent / KYC Missing',
  'Itemised Bill Discrepancy',
  'Clinical Necessity Clarification',
];

export function BillingAndQueriesModule({
  role,
  claims,
  selectedClaimId,
  onSelectClaimId,
  ledgersByClaim,
  onUpdateLedger,
  queries,
  onRaiseQuery,
  onRespondQuery,
  onDecideQuery,
}: BillingAndQueriesModuleProps) {
  const perms = ROLE_PERMISSIONS[role];
  const [subTab, setSubTab] = useState<'billing' | 'queries'>('billing');

  const activeClaim = claims.find((c) => c.claimId === selectedClaimId) ?? claims[0];
  const ledger = ledgersByClaim[activeClaim.claimId];
  const totals = useMemo(() => computeBillingTotals(ledger), [ledger]);

  // Add billing line item form
  const [newCategory, setNewCategory] = useState<BillingChargeCategory>('Diagnostics');
  const [newDesc, setNewDesc] = useState('');
  const [newQty, setNewQty] = useState('1');
  const [newUnitAmt, setNewUnitAmt] = useState('2500');
  const [newNonPayable, setNewNonPayable] = useState(false);

  // Settlement quick fields
  const [utrInput, setUtrInput] = useState(ledger.settlementUtr || '');
  const [confirmedAmtInput, setConfirmedAmtInput] = useState(
    ledger.confirmedInsurerApprovedInr !== null ? String(ledger.confirmedInsurerApprovedInr) : ''
  );

  // Raise Query form (Insurer / TPA Reviewer)
  const [qCategory, setQCategory] = useState<QueryDeficiencyCategory>('Missing Diagnostic / Lab Report');
  const [qExplanation, setQExplanation] = useState('');
  const [qReqDoc, setQReqDoc] = useState('');
  const [qDeadline, setQDeadline] = useState('2026-12-18');

  // Respond Query form (Hospital Billing / Insurance Desk)
  const [activeRespId, setActiveRespId] = useState<string | null>(null);
  const [respNote, setRespNote] = useState('');
  const [respFile, setRespFile] = useState('');

  const claimQueries = useMemo(
    () => queries.filter((q) => q.claimId === activeClaim.claimId),
    [queries, activeClaim.claimId]
  );

  const handleAddLineItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!perms.canManageBilling || !newDesc.trim()) return;
    const qty = Math.max(1, Number(newQty) || 1);
    const unit = Math.max(0, Number(newUnitAmt) || 0);
    const item: BillingLineItem = {
      id: `${activeClaim.claimId}-LI-${Date.now()}`,
      category: newCategory,
      description: newDesc.trim(),
      quantity: qty,
      unitAmountInr: unit,
      totalInr: qty * unit,
      nonPayableFlag: newNonPayable,
      invoiceNumber: `INV-${Math.floor(10000 + Math.random() * 89999)}`,
    };
    const next: ClaimBillingLedger = {
      ...ledger,
      lineItems: [...ledger.lineItems, item],
      lastUpdated: new Date().toISOString().slice(0, 10),
    };
    onUpdateLedger(
      activeClaim.claimId,
      next,
      `Added ${item.category} charge (₹${item.totalInr.toLocaleString('en-IN')}) to ${activeClaim.claimId}.`
    );
    setNewDesc('');
  };

  const handleRemoveLineItem = (itemId: string) => {
    if (!perms.canManageBilling) return;
    const next: ClaimBillingLedger = {
      ...ledger,
      lineItems: ledger.lineItems.filter((li) => li.id !== itemId),
      lastUpdated: new Date().toISOString().slice(0, 10),
    };
    onUpdateLedger(
      activeClaim.claimId,
      next,
      `Removed billing line item ${itemId} from ${activeClaim.claimId}.`
    );
  };

  const handleAdjustmentsChange = (patch: Partial<ClaimBillingLedger>, label: string) => {
    if (!perms.canManageBilling && !perms.canRecordSettlement) return;
    const next: ClaimBillingLedger = {
      ...ledger,
      ...patch,
      lastUpdated: new Date().toISOString().slice(0, 10),
    };
    onUpdateLedger(activeClaim.claimId, next, `${label} updated for ${activeClaim.claimId}.`);
  };

  const handleSaveConfirmedSettlement = () => {
    if (!perms.canRecordSettlement && !perms.canApproveOrRejectClaim) return;
    const parsedAmt = confirmedAmtInput.trim() === '' ? null : Math.max(0, Number(confirmedAmtInput));
    handleAdjustmentsChange(
      {
        confirmedInsurerApprovedInr: parsedAmt,
        settlementUtr: utrInput.trim() || undefined,
        settlementDate: utrInput.trim() ? new Date().toISOString().slice(0, 10) : ledger.settlementDate,
        reconciled: Boolean(utrInput.trim() && parsedAmt !== null),
      },
      'Confirmed insurer settlement & UTR'
    );
  };

  const handleDownloadStatement = () => {
    const lines = [
      '====================================================================',
      'SWASTHYAFLOW — ITEMISED HOSPITAL BILLING & RECONCILIATION STATEMENT',
      'DEMO / SIMULATION OUTPUT — NOT AN OFFICIAL TAX OR HOSPITAL INVOICE',
      '====================================================================',
      `Claim ID        : ${activeClaim.claimId}`,
      `Patient (Demo)  : ${activeClaim.patientName} (${activeClaim.patientDemoId})`,
      `Hospital        : ${activeClaim.hospitalName}`,
      `Insurer         : ${activeClaim.insurerName}`,
      '--------------------------------------------------------------------',
      'ITEMISED CHARGES:',
      ...ledger.lineItems.map(
        (li, idx) =>
          `${idx + 1}. [${li.category}] ${li.description} (Qty ${li.quantity} x INR ${li.unitAmountInr}) = INR ${li.totalInr.toLocaleString('en-IN')}${li.nonPayableFlag ? ' [Non-Payable]' : ''}`
      ),
      '--------------------------------------------------------------------',
      `Gross Hospital Bill               : INR ${totals.grossBillInr.toLocaleString('en-IN')}`,
      `Hospital Discounts                : INR ${ledger.discountsInr.toLocaleString('en-IN')}`,
      `Net Bill After Discounts          : INR ${totals.netBillAfterDiscountInr.toLocaleString('en-IN')}`,
      `Estimated Deductions (Non-Payable): INR ${totals.totalEstimatedDeductionsInr.toLocaleString('en-IN')}`,
      `Estimated Co-payment              : INR ${totals.copayInr.toLocaleString('en-IN')}`,
      `Estimated Insurer Payable (Est.)  : INR ${totals.insurerPayableEstimateInr.toLocaleString('en-IN')}`,
      `Confirmed Insurer Approved Amt    : ${
        ledger.confirmedInsurerApprovedInr !== null
          ? `INR ${ledger.confirmedInsurerApprovedInr.toLocaleString('en-IN')}`
          : 'Pending Insurer Decision'
      }`,
      `Patient Advance Deposits          : INR ${ledger.depositsInr.toLocaleString('en-IN')}`,
      `Final Balance Due                 : INR ${totals.finalBalanceDueInr.toLocaleString('en-IN')}`,
      `Reconciliation Status             : ${ledger.reconciled ? 'RECONCILED' : 'OPEN'}`,
      `Settlement UTR (Demo)             : ${ledger.settlementUtr || 'Pending'}`,
      '====================================================================',
    ].join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `swasthyaflow-itemised-statement-${activeClaim.claimId}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRaiseNewQuery = (e: React.FormEvent) => {
    e.preventDefault();
    if (!perms.canRaiseOrDecideInsurerQuery || !qExplanation.trim()) return;
    onRaiseQuery({
      queryId: `QRY-2026-${Math.floor(500 + Math.random() * 499)}`,
      claimId: activeClaim.claimId,
      raisedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      raisedByRole: role,
      category: qCategory,
      explanation: qExplanation.trim(),
      requestedDocument: qReqDoc.trim() || qCategory,
      responseDeadline: qDeadline,
      status: 'Open',
    });
    setQExplanation('');
    setQReqDoc('');
  };

  const handleUploadEvidenceName = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setRespFile(file.name);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Header + Claim Selector */}
      <div className="bg-white/90 border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-sky-700 mb-1">
            Revenue Cycle & TPA Query Desk · Claim {activeClaim.claimId}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 font-editorial">
            Itemised Billing & Insurer Query Management
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {activeClaim.patientName} · {activeClaim.hospitalName} · {activeClaim.insurerName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Select claim for billing and queries"
            value={activeClaim.claimId}
            onChange={(e) => onSelectClaimId(e.target.value)}
            className="px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
          >
            {claims.slice(0, 40).map((c) => (
              <option key={c.claimId} value={c.claimId}>
                {c.claimId} · {c.patientName} ({c.outcome})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="inline-flex p-1 bg-slate-100 border border-slate-200 rounded-xl gap-1">
        <button
          type="button"
          onClick={() => setSubTab('billing')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
            subTab === 'billing' ? 'bg-sky-700 text-white' : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          <IndianRupee className="w-3.5 h-3.5" />
          Itemised Billing & Reconciliation ({ledger.lineItems.length} items)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('queries')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
            subTab === 'queries' ? 'bg-sky-700 text-white' : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          <MessageSquareWarning className="w-3.5 h-3.5" />
          Insurer / TPA Queries ({claimQueries.length} for claim · {queries.filter((q) => q.status === 'Open').length} open)
        </button>
      </div>

      {subTab === 'billing' && (
        <div className="space-y-6">
          {/* Estimated vs Confirmed Distinction Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] text-slate-500">Gross Hospital Bill</div>
              <div className="text-lg font-bold font-mono text-slate-900 mt-1">
                ₹{totals.grossBillInr.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] text-slate-500">Discounts & Deposits</div>
              <div className="text-lg font-bold font-mono text-slate-900 mt-1">
                ₹{(ledger.discountsInr + ledger.depositsInr).toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] text-slate-500">Est. Deductions + Co-pay</div>
              <div className="text-lg font-bold font-mono text-amber-700 mt-1">
                ₹{(totals.totalEstimatedDeductionsInr + totals.copayInr).toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-sky-50 border border-sky-200 rounded-xl p-4">
              <div className="text-[11px] text-sky-800 font-semibold">Insurer Payable (Estimated)</div>
              <div className="text-lg font-bold font-mono text-sky-900 mt-1">
                ₹{totals.insurerPayableEstimateInr.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
              <div className="text-[11px] text-emerald-800 font-semibold">
                Confirmed Insurer Approved
              </div>
              <div className="text-lg font-bold font-mono text-emerald-900 mt-1">
                {ledger.confirmedInsurerApprovedInr !== null
                  ? `₹${ledger.confirmedInsurerApprovedInr.toLocaleString('en-IN')}`
                  : 'Pending'}
              </div>
            </div>
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-4">
              <div className="text-[11px] text-rose-800 font-semibold">Final Balance Due</div>
              <div className="text-lg font-bold font-mono text-rose-900 mt-1">
                ₹{totals.finalBalanceDueInr.toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Itemised Line Items Table + Add Form (8 cols) */}
            <div className="lg:col-span-8 bg-white/90 border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">
                  13-Category Itemised Hospital Ledger
                </h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print Statement
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadStatement}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Statement
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2.5 px-3 font-semibold">Category</th>
                      <th className="py-2.5 px-3 font-semibold">Description</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Qty</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Unit (₹)</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Total (₹)</th>
                      <th className="py-2.5 px-3 font-semibold text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ledger.lineItems.map((li) => (
                      <tr key={li.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                          {li.category}
                          {li.nonPayableFlag && (
                            <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                              Non-payable
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{li.description}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{li.quantity}</td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          ₹{li.unitAmountInr.toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                          ₹{li.totalInr.toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {perms.canManageBilling ? (
                            <button
                              type="button"
                              onClick={() => handleRemoveLineItem(li.id)}
                              className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                              aria-label="Remove line item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-slate-300 mx-auto" />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {perms.canManageBilling && (
                <form
                  onSubmit={handleAddLineItem}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end text-xs"
                >
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Charge Category
                    </label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value as BillingChargeCategory)}
                      className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg"
                    >
                      {BILLING_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Description
                    </label>
                    <input
                      type="text"
                      value={newDesc}
                      onChange={(e) => setNewDesc(e.target.value)}
                      placeholder="e.g. CT Coronary Angiogram"
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Qty</label>
                    <input
                      type="number"
                      min={1}
                      value={newQty}
                      onChange={(e) => setNewQty(e.target.value)}
                      className="w-full px-2 py-1.5 font-mono bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Unit ₹
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={newUnitAmt}
                      onChange={(e) => setNewUnitAmt(e.target.value)}
                      className="w-full px-2 py-1.5 font-mono bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2 flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newNonPayable}
                        onChange={(e) => setNewNonPayable(e.target.checked)}
                      />
                      Non-pay
                    </label>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-700 text-white font-semibold hover:bg-sky-800 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Right: Adjustments & Settlement Reconciliation (4 cols) */}
            <div className="lg:col-span-4 bg-white/90 border border-slate-200 rounded-2xl p-5 space-y-4 text-xs">
              <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2.5">
                Deductions, Settlement & Reconciliation
              </h3>

              <div className="space-y-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Hospital Discounts (INR)
                  </label>
                  <input
                    type="number"
                    disabled={!perms.canManageBilling}
                    value={ledger.discountsInr}
                    onChange={(e) =>
                      handleAdjustmentsChange(
                        { discountsInr: Math.max(0, Number(e.target.value) || 0) },
                        'Discounts'
                      )
                    }
                    className="w-full px-3 py-1.5 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Patient Advance Deposits (INR)
                  </label>
                  <input
                    type="number"
                    disabled={!perms.canManageBilling}
                    value={ledger.depositsInr}
                    onChange={(e) =>
                      handleAdjustmentsChange(
                        { depositsInr: Math.max(0, Number(e.target.value) || 0) },
                        'Patient deposits'
                      )
                    }
                    className="w-full px-3 py-1.5 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Estimated Deductions (INR)
                  </label>
                  <input
                    type="number"
                    disabled={!perms.canManageBilling}
                    value={ledger.estimatedDeductionsInr}
                    onChange={(e) =>
                      handleAdjustmentsChange(
                        { estimatedDeductionsInr: Math.max(0, Number(e.target.value) || 0) },
                        'Estimated deductions'
                      )
                    }
                    className="w-full px-3 py-1.5 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Estimated Co-payment (INR)
                  </label>
                  <input
                    type="number"
                    disabled={!perms.canManageBilling}
                    value={ledger.estimatedCopayInr}
                    onChange={(e) =>
                      handleAdjustmentsChange(
                        { estimatedCopayInr: Math.max(0, Number(e.target.value) || 0) },
                        'Co-payment'
                      )
                    }
                    className="w-full px-3 py-1.5 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 space-y-2.5">
                <div className="font-bold text-slate-900">
                  Confirmed Insurer Settlement (Demo)
                </div>
                <input
                  type="number"
                  disabled={!perms.canRecordSettlement && !perms.canApproveOrRejectClaim}
                  value={confirmedAmtInput}
                  onChange={(e) => setConfirmedAmtInput(e.target.value)}
                  placeholder="Confirmed insurer approved ₹"
                  className="w-full px-3 py-1.5 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  disabled={!perms.canRecordSettlement && !perms.canApproveOrRejectClaim}
                  value={utrInput}
                  onChange={(e) => setUtrInput(e.target.value)}
                  placeholder="NEFT UTR Reference (e.g. UTR-DEMO-8841)"
                  className="w-full px-3 py-1.5 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                />
                {(perms.canRecordSettlement || perms.canApproveOrRejectClaim) && (
                  <button
                    type="button"
                    onClick={handleSaveConfirmedSettlement}
                    className="w-full py-2 rounded-xl bg-emerald-700 text-white font-semibold hover:bg-emerald-800 cursor-pointer"
                  >
                    Record Settlement & Reconcile Bill
                  </button>
                )}

                <div
                  className={`p-3 rounded-xl border flex items-center gap-2 font-semibold ${
                    ledger.reconciled
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  {ledger.reconciled ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                      Reconciled ({ledger.settlementUtr || 'UTR Recorded'})
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-4 h-4 text-amber-700" />
                      Pending Final Reconciliation
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'queries' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Raise New Insurer Query (4 cols) */}
          <div className="lg:col-span-4 bg-white/90 border border-slate-200 rounded-2xl p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-bold text-slate-900">
                Raise Insurer / TPA Query
              </h3>
              {!perms.canRaiseOrDecideInsurerQuery && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <Lock className="w-3 h-3" /> Reviewer only
                </span>
              )}
            </div>

            <form onSubmit={handleRaiseNewQuery} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Deficiency Category
                </label>
                <select
                  disabled={!perms.canRaiseOrDecideInsurerQuery}
                  value={qCategory}
                  onChange={(e) => setQCategory(e.target.value as QueryDeficiencyCategory)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  {DEFICIENCY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Requested Document
                </label>
                <input
                  type="text"
                  disabled={!perms.canRaiseOrDecideInsurerQuery}
                  value={qReqDoc}
                  onChange={(e) => setQReqDoc(e.target.value)}
                  placeholder="e.g. Stent Serial Barcode & Cath Lab Note"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Query Explanation *
                </label>
                <textarea
                  rows={3}
                  disabled={!perms.canRaiseOrDecideInsurerQuery}
                  value={qExplanation}
                  onChange={(e) => setQExplanation(e.target.value)}
                  placeholder="Explain missing evidence or tariff clarification required..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Response Deadline
                </label>
                <input
                  type="date"
                  disabled={!perms.canRaiseOrDecideInsurerQuery}
                  value={qDeadline}
                  onChange={(e) => setQDeadline(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <button
                type="submit"
                disabled={!perms.canRaiseOrDecideInsurerQuery || !qExplanation.trim()}
                className="w-full py-2.5 rounded-xl bg-amber-600 text-white font-semibold hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
              >
                Raise Query on {activeClaim.claimId}
              </button>
            </form>
          </div>

          {/* Right: Active Queries & Full Query History (8 cols) */}
          <div className="lg:col-span-8 space-y-4">
            <div className="bg-white/90 border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Queries for {activeClaim.claimId} ({claimQueries.length})
                </h3>
                <span className="text-xs text-slate-500">
                  Stage 11 & 12 unlock automatically once open queries are resolved
                </span>
              </div>

              {claimQueries.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
                  No insurer queries raised on {activeClaim.claimId}.
                </div>
              ) : (
                <div className="space-y-3">
                  {claimQueries.map((q) => (
                    <div
                      key={q.queryId}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-900">{q.queryId}</span>
                          <span className="font-semibold text-sky-900">{q.category}</span>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-semibold text-[11px] border ${
                            q.status === 'Resolved'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : q.status === 'Hospital Responded'
                              ? 'bg-sky-50 text-sky-800 border-sky-200'
                              : q.status === 'Escalated'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {q.status}
                        </span>
                      </div>

                      <p className="text-slate-700">{q.explanation}</p>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-slate-600">
                        <div>
                          Requested Doc: <strong>{q.requestedDocument}</strong>
                        </div>
                        <div>
                          Raised: <strong className="font-mono">{q.raisedAt}</strong>
                        </div>
                        <div>
                          Deadline: <strong className="font-mono">{q.responseDeadline}</strong>
                        </div>
                      </div>

                      {q.hospitalResponseNote && (
                        <div className="p-3 rounded-lg bg-white border border-sky-200 space-y-1">
                          <div className="font-semibold text-sky-900 flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5" />
                            Hospital Response ({q.respondedAt})
                          </div>
                          <p className="text-slate-700">{q.hospitalResponseNote}</p>
                          {q.supportingEvidenceFile && (
                            <div className="text-[11px] font-mono text-emerald-700">
                              Attached Evidence: {q.supportingEvidenceFile}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Hospital Response Editor */}
                      {q.status !== 'Resolved' && perms.canSubmitClaim && (
                        activeRespId === q.queryId ? (
                          <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-2">
                            <textarea
                              rows={2}
                              value={respNote}
                              onChange={(e) => setRespNote(e.target.value)}
                              placeholder="Enter clinical/billing clarification note..."
                              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-300 bg-slate-50 cursor-pointer font-medium">
                                <Upload className="w-3.5 h-3.5" />
                                {respFile || 'Attach Supporting File'}
                                <input
                                  type="file"
                                  accept=".pdf,.png,.jpg,.jpeg,.txt"
                                  onChange={handleUploadEvidenceName}
                                  className="hidden"
                                />
                              </label>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => setActiveRespId(null)}
                                  className="px-3 py-1.5 rounded border border-slate-300 font-semibold cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!respNote.trim()) return;
                                    onRespondQuery(
                                      q.queryId,
                                      respNote.trim(),
                                      respFile || 'hospital-response-evidence.pdf'
                                    );
                                    setActiveRespId(null);
                                    setRespNote('');
                                    setRespFile('');
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-sky-700 text-white font-semibold cursor-pointer"
                                >
                                  <Send className="w-3 h-3" />
                                  Submit Response
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveRespId(q.queryId);
                              setRespNote('');
                              setRespFile('');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-sky-700 text-white font-semibold hover:bg-sky-800 cursor-pointer"
                          >
                            Respond & Upload Evidence
                          </button>
                        )
                      )}

                      {/* Reviewer Resolve / Escalate Actions */}
                      {q.status !== 'Resolved' && perms.canRaiseOrDecideInsurerQuery && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => onDecideQuery(q.queryId, 'Resolved')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold hover:bg-emerald-800 cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Mark Query Resolved
                          </button>
                          <button
                            type="button"
                            onClick={() => onDecideQuery(q.queryId, 'Escalated')}
                            className="px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 font-semibold hover:bg-rose-50 cursor-pointer"
                          >
                            Escalate to Medical Audit
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
