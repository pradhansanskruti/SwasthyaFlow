import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BedDouble,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  FileText,
  GitBranch,
  IndianRupee,
  Lock,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  computeBillingTotals,
  findDuplicatePatient,
} from '../utils/masterStore';
import { computePatientPaymentSummary } from '../utils/paymentEngine';
import { maskAbha, maskPhone, maskPolicyNumber, ROLE_PERMISSIONS } from '../utils/rbac';
import type {
  AuditLogEntry,
  ClaimBillingLedger,
  ClaimRecord,
  InsurerQueryRecord,
  MasterPatientProfile,
  NavModuleId,
  PaymentTransactionRecord,
  RefundRecord,
  SavedRoomAdmissionRecord,
  UserRole,
} from '../types/claims';

interface MasterPatientProfileViewProps {
  role: UserRole;
  patients: MasterPatientProfile[];
  selectedPatientId: string;
  onSelectPatientId: (patientId: string) => void;
  claims: ClaimRecord[];
  admissions: SavedRoomAdmissionRecord[];
  ledgersByClaim: Record<string, ClaimBillingLedger>;
  queries: InsurerQueryRecord[];
  auditLogs: AuditLogEntry[];
  paymentTransactions?: PaymentTransactionRecord[];
  refunds?: RefundRecord[];
  onRegisterPatient: (profile: MasterPatientProfile) => void;
  onUpdatePatient: (patientId: string, updater: (prev: MasterPatientProfile) => MasterPatientProfile, auditDetails: string) => void;
  onSelectClaimId: (claimId: string) => void;
  onNavigate: (module: NavModuleId) => void;
}

export function MasterPatientProfileView({
  role,
  patients,
  selectedPatientId,
  onSelectPatientId,
  claims,
  admissions,
  ledgersByClaim,
  queries,
  auditLogs,
  paymentTransactions = [],
  refunds = [],
  onRegisterPatient,
  onUpdatePatient,
  onSelectClaimId,
  onNavigate,
}: MasterPatientProfileViewProps) {
  const perms = ROLE_PERMISSIONS[role];
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);
  const [editMode, setEditMode] = useState(false);

  // Active patient
  const activePatient =
    patients.find((p) => p.patientId === selectedPatientId) ?? patients[0];

  // Editable draft state when editing activePatient
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editAbha, setEditAbha] = useState('');

  // New Patient Registration form state
  const [newName, setNewName] = useState('');
  const [newAge, setNewAge] = useState('38');
  const [newGender, setNewGender] = useState<'Male' | 'Female' | 'Other'>('Female');
  const [newPhone, setNewPhone] = useState('+91-98XXX-33109 (Demo)');
  const [newEmail, setNewEmail] = useState('patient.demo@swasthyaflow.in');
  const [newCity, setNewCity] = useState('Bengaluru, Karnataka');
  const [newAbha, setNewAbha] = useState('');
  const [newInsurer, setNewInsurer] = useState('NivaShield Health Insurance');
  const [newPolicyNo, setNewPolicyNo] = useState('');
  const [newTpa, setNewTpa] = useState('MediAssist Demo TPA');
  const [newSumInsured, setNewSumInsured] = useState('500000');
  const [regError, setRegError] = useState<string | null>(null);
  const [duplicateMatch, setDuplicateMatch] = useState<MasterPatientProfile | null>(null);

  // Add Pre-auth quick form
  const [preAuthAmt, setPreAuthAmt] = useState('120000');
  const [preAuthNote, setPreAuthNote] = useState('Initial cashless pre-authorisation request');

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) =>
        p.patientId.toLowerCase().includes(q) ||
        p.patientDemoId.toLowerCase().includes(q) ||
        p.patientName.toLowerCase().includes(q) ||
        p.abhaId.toLowerCase().includes(q) ||
        p.policy.policyNumber.toLowerCase().includes(q) ||
        p.linkedClaimIds.some((cid) => cid.toLowerCase().includes(q))
    );
  }, [patients, searchQuery]);

  const patientClaims = useMemo(
    () =>
      claims.filter(
        (c) =>
          activePatient &&
          (activePatient.linkedClaimIds.includes(c.claimId) ||
            c.patientDemoId === activePatient.patientDemoId)
      ),
    [claims, activePatient]
  );

  const patientAdmissions = useMemo(
    () =>
      admissions.filter(
        (a) =>
          activePatient &&
          (activePatient.linkedAdmissionIds.includes(a.id) ||
            a.patientDemoId === activePatient.patientDemoId)
      ),
    [admissions, activePatient]
  );

  const patientQueries = useMemo(
    () =>
      queries.filter((q) => patientClaims.some((c) => c.claimId === q.claimId)),
    [queries, patientClaims]
  );

  const patientAudits = useMemo(
    () =>
      auditLogs.filter(
        (log) =>
          activePatient &&
          (log.targetId === activePatient.patientId ||
            log.targetId === activePatient.patientDemoId ||
            patientClaims.some((c) => c.claimId === log.targetId) ||
            patientAdmissions.some((a) => a.id === log.targetId))
      ),
    [auditLogs, activePatient, patientClaims, patientAdmissions]
  );

  const startEditing = () => {
    if (!activePatient || !perms.canEditPatientDemographics) return;
    setEditName(activePatient.patientName);
    setEditPhone(activePatient.contactPhone);
    setEditEmail(activePatient.contactEmail);
    setEditCity(activePatient.cityState);
    setEditAbha(activePatient.abhaId);
    setEditMode(true);
  };

  const saveEdit = () => {
    if (!activePatient) return;
    if (!editName.trim()) return;
    onUpdatePatient(
      activePatient.patientId,
      (prev) => ({
        ...prev,
        patientName: editName.trim(),
        contactPhone: editPhone.trim(),
        contactEmail: editEmail.trim(),
        cityState: editCity.trim(),
        abhaId: editAbha.trim() || 'Not Linked',
        abhaLinked: Boolean(editAbha.trim() && editAbha.trim() !== 'Not Linked'),
        updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      }),
      `Authorised edit by ${role} to patient profile ${activePatient.patientId}.`
    );
    setEditMode(false);
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setDuplicateMatch(null);

    if (!newName.trim()) {
      setRegError('Patient name is required.');
      return;
    }
    const ageNum = Number(newAge);
    if (Number.isNaN(ageNum) || ageNum < 0 || ageNum > 120) {
      setRegError('Enter a valid age between 0 and 120.');
      return;
    }

    const dup = findDuplicatePatient(patients, {
      abhaId: newAbha,
      patientName: newName,
      policyNumber: newPolicyNo,
    });
    if (dup) {
      setDuplicateMatch(dup);
      setRegError(
        `Duplicate record prevented: matches existing patient ${dup.patientName} (${dup.patientId}). Open the existing profile instead of creating a duplicate.`
      );
      return;
    }

    const nextSeq = 1001 + patients.length;
    const newPatientId = `PT-2026-${nextSeq}`;
    const newDemoId = `DEMO-PT-${nextSeq}`;
    const cleanPolicyNo = newPolicyNo.trim() || `POL-DEMO-${550000 + patients.length}`;
    const sumNum = Math.max(100000, Number(newSumInsured) || 500000);
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');

    const created: MasterPatientProfile = {
      patientId: newPatientId,
      patientDemoId: newDemoId,
      patientName: newName.trim().includes('(Demo)') ? newName.trim() : `${newName.trim()} (Demo)`,
      age: ageNum,
      gender: newGender,
      contactPhone: newPhone.trim(),
      contactEmail: newEmail.trim(),
      cityState: newCity.trim(),
      abhaId: newAbha.trim() || 'Not Linked',
      abhaLinked: Boolean(newAbha.trim()),
      clinicalVerified: false,
      policy: {
        insurerName: newInsurer.trim() || 'NivaShield Health Insurance',
        policyName: `${newInsurer.trim()} Standard Plan (Demo)`,
        policyNumber: cleanPolicyNo,
        tpaName: newTpa.trim() || 'MediAssist Demo TPA',
        sumInsuredInr: sumNum,
        availableBalanceInr: sumNum,
        roomRentLimitPerDayInr: Math.round(sumNum * 0.01),
        roomCategoryEligibility: 'Up to Semi-Private Room',
        singlePrivateRoomEligible: sumNum >= 1000000 ? 'Yes' : 'No',
        icuCoverageLimitPerDayInr: Math.round(sumNum * 0.02),
        copaymentPercent: 0,
        deductibleInr: 0,
        subLimitsNote: '1% Sum Insured room rent limit per policy schedule.',
        policyExclusionsNote: 'IRDAI List I non-medical consumables excluded.',
        proportionateDeductionClause: 'None / Not Applicable',
        nonRoomMedicalEstimateInr: 60000,
        policyValidity: '2026-04-01 to 2027-03-31',
        waitingPeriods: '30-day initial waiting period cleared.',
        exclusions: 'Non-medical consumables & cosmetic procedures.',
        diseaseSubLimits: 'Verify schedule for cataract & joint sub-limits.',
        preExistingClause: '36-month waiting period if applicable.',
        preAuthRequirement: '24h emergency / 48h planned prior intimation.',
        networkHospitalStatus: 'Empanelled Network Hospital',
        clauses: [
          {
            topic: 'Daily Room Rent Cap',
            result: `Up to ₹${Math.round(sumNum * 0.01).toLocaleString('en-IN')}/day`,
            supportingClause: 'Entered during patient registration (1% SI rule).',
            verificationStatus: 'Extracted',
          },
        ],
      },
      linkedClaimIds: [],
      linkedAdmissionIds: [],
      preAuthHistory: [],
      updatedAt: nowStr,
    };

    onRegisterPatient(created);
    setShowNewModal(false);
    setNewName('');
    setNewAbha('');
    setNewPolicyNo('');
  };

  const handleToggleClinicalSignoff = () => {
    if (!activePatient || !perms.canVerifyClinicalDocs) return;
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    onUpdatePatient(
      activePatient.patientId,
      (prev) => ({
        ...prev,
        clinicalVerified: !prev.clinicalVerified,
        clinicalVerifiedBy: !prev.clinicalVerified ? `${role} Signatory (Demo)` : undefined,
        clinicalVerifiedAt: !prev.clinicalVerified ? nowStr : undefined,
        updatedAt: nowStr,
      }),
      `${!activePatient.clinicalVerified ? 'Completed' : 'Revoked'} clinical verification sign-off for ${activePatient.patientId}.`
    );
  };

  const handleAddPreAuth = () => {
    if (!activePatient || !perms.canSubmitClaim) return;
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const refNo = `PA-2026-${Math.floor(1000 + Math.random() * 8999)}`;
    onUpdatePatient(
      activePatient.patientId,
      (prev) => ({
        ...prev,
        preAuthHistory: [
          {
            id: `PA-${Date.now()}`,
            timestamp: nowStr,
            referenceNo: refNo,
            requestedAmountInr: Math.max(0, Number(preAuthAmt) || 0),
            approvedAmountInr: 0,
            status: 'Requested',
            note: preAuthNote.trim() || 'Cashless pre-authorisation submitted.',
          },
          ...prev.preAuthHistory,
        ],
        updatedAt: nowStr,
      }),
      `Recorded pre-authorisation request ${refNo} (₹${Number(preAuthAmt).toLocaleString('en-IN')}) for ${activePatient.patientId}.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Header + Register New Patient Button */}
      <div className="bg-white/90 backdrop-blur-sm border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-sky-700 mb-1">
            Single Source of Truth · Patient & Claim 360°
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 font-editorial">
            Master Patient & Claim Profile
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            One unique patient record reused across admission, room selection, ABDM consent,
            document intelligence, itemised billing, insurer queries, and audit history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {perms.canEditPatientDemographics && (
            <button
              type="button"
              onClick={() => {
                setRegError(null);
                setDuplicateMatch(null);
                setShowNewModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 whitespace-nowrap cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              Register New Patient
            </button>
          )}
        </div>
      </div>

      {/* Role PII Masking Notice */}
      {!perms.canViewFullContactPii && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-700 flex items-center gap-2">
          <Lock className="w-4 h-4 text-slate-500 shrink-0" />
          <span>
            <strong>Privacy Masking Active ({perms.label}):</strong> Direct patient contact details
            and full policy/ABHA identifiers are masked according to your role permissions.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Directory (4 cols) */}
        <div className="lg:col-span-4 bg-white/90 border border-slate-200 rounded-2xl p-4 space-y-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Patient ID, Name, ABHA, Claim ID..."
              className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-sky-600"
            />
          </div>

          <div className="text-[11px] font-semibold text-slate-500 flex justify-between px-1">
            <span>Master Patient Directory</span>
            <span className="font-mono">{filteredPatients.length}</span>
          </div>

          <div className="max-h-[600px] overflow-y-auto divide-y divide-slate-100">
            {filteredPatients.map((p) => {
              const active = p.patientId === activePatient?.patientId;
              return (
                <button
                  key={p.patientId}
                  type="button"
                  onClick={() => {
                    onSelectPatientId(p.patientId);
                    setEditMode(false);
                    if (p.linkedClaimIds[0]) onSelectClaimId(p.linkedClaimIds[0]);
                  }}
                  className={`w-full text-left py-3 px-3 rounded-xl transition-colors cursor-pointer ${
                    active ? 'bg-sky-50 border border-sky-200' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {p.patientName}
                    </span>
                    <span className="text-[10px] font-mono font-semibold text-sky-800 shrink-0">
                      {p.patientId}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {p.policy.insurerName} · {p.linkedClaimIds.length} Claim(s) ·{' '}
                    {p.linkedAdmissionIds.length} Admission(s)
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Master 360 Profile (8 cols) */}
        {activePatient && (
          <div className="lg:col-span-8 space-y-5">
            {/* Demographics & Insurance Overview Card */}
            <div className="bg-white/90 border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded bg-sky-100 text-sky-900">
                      {activePatient.patientId}
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      ({activePatient.patientDemoId})
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                        activePatient.abhaLinked
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {activePatient.abhaLinked ? 'ABHA Linked' : 'ABHA Not Linked'}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mt-1">
                    {activePatient.patientName} · {activePatient.age}y / {activePatient.gender}
                  </h3>
                </div>

                {perms.canEditPatientDemographics && !editMode && (
                  <button
                    type="button"
                    onClick={startEditing}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Correct Record
                  </button>
                )}
              </div>

              {editMode ? (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
                  <div className="font-semibold text-slate-900">
                    Authorised Record Correction (Logged to Audit Trail)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-600 mb-1">Patient Name</label>
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1">ABHA Identifier</label>
                      <input
                        type="text"
                        value={editAbha}
                        onChange={(e) => setEditAbha(e.target.value)}
                        className="w-full px-2.5 py-1.5 font-mono bg-white border border-slate-200 rounded"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1">Contact Phone</label>
                      <input
                        type="text"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1">City / State</label>
                      <input
                        type="text"
                        value={editCity}
                        onChange={(e) => setEditCity(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditMode(false)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={saveEdit}
                      className="px-3 py-1.5 rounded-lg bg-sky-700 text-white font-semibold cursor-pointer"
                    >
                      Save Correction
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <div className="text-slate-500">Contact Phone / Email</div>
                    <div className="font-medium text-slate-900 mt-0.5">
                      {maskPhone(activePatient.contactPhone, perms.canViewFullContactPii)}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {perms.canViewFullContactPii
                        ? activePatient.contactEmail
                        : 'masked@demo-patient.in'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">ABHA Identifier</div>
                    <div className="font-mono font-semibold text-slate-900 mt-0.5">
                      {maskAbha(activePatient.abhaId, perms.canViewFullContactPii)}
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('consent')}
                      className="text-[11px] text-sky-700 hover:underline mt-0.5 cursor-pointer"
                    >
                      Manage ABDM Consent →
                    </button>
                  </div>
                  <div>
                    <div className="text-slate-500">Location</div>
                    <div className="font-medium text-slate-900 mt-0.5">
                      {activePatient.cityState}
                    </div>
                  </div>
                </div>
              )}

              {/* Insurance Policy Snapshot */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    Insurance Policy & TPA Details
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('policy-checker')}
                    className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
                  >
                    Open Policy Eligibility Checker →
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <div className="text-[11px] text-slate-500">Insurer & TPA</div>
                    <div className="font-semibold text-slate-900">
                      {activePatient.policy.insurerName}
                    </div>
                    <div className="text-[11px] text-slate-500">{activePatient.policy.tpaName}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Policy Number</div>
                    <div className="font-mono font-semibold text-slate-900">
                      {maskPolicyNumber(
                        activePatient.policy.policyNumber,
                        perms.canViewFullContactPii || perms.canManagePolicy
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Valid: {activePatient.policy.policyValidity}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Sum Insured / Balance</div>
                    <div className="font-mono font-bold text-slate-900">
                      ₹{Number(activePatient.policy.sumInsuredInr || 0).toLocaleString('en-IN')}
                    </div>
                    <div className="text-[11px] text-emerald-700">
                      Avail: ₹
                      {Number(
                        activePatient.policy.availableBalanceInr ||
                          activePatient.policy.sumInsuredInr ||
                          0
                      ).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Room / ICU Cap</div>
                    <div className="font-mono font-semibold text-slate-900">
                      {activePatient.policy.roomRentLimitPerDayInr !== ''
                        ? `₹${Number(activePatient.policy.roomRentLimitPerDayInr).toLocaleString('en-IN')}/d`
                        : 'Verify'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      ICU:{' '}
                      {activePatient.policy.icuCoverageLimitPerDayInr !== ''
                        ? `₹${Number(activePatient.policy.icuCoverageLimitPerDayInr).toLocaleString('en-IN')}/d`
                        : 'Verify'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Admissions & Room Assignments + Clinical Sign-Off */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-white/90 border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <BedDouble className="w-4 h-4 text-sky-600" />
                    Admissions & Room Allocations ({patientAdmissions.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => onNavigate('room-selection')}
                    className="text-[11px] font-semibold text-sky-700 hover:underline cursor-pointer"
                  >
                    Room Selection →
                  </button>
                </div>
                {patientAdmissions.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No room allocation linked yet. Use Room Selection to assign a hospital room.
                  </p>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    {patientAdmissions.map((adm) => (
                      <div
                        key={adm.id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                      >
                        <div className="flex justify-between font-semibold text-slate-900">
                          <span>
                            {adm.roomCategory} ({adm.demoRoomNumber} / {adm.demoBedNumber})
                          </span>
                          <span className="font-mono text-sky-800">{adm.id}</span>
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {adm.hospitalName} · {adm.admissionDate} → {adm.expectedDischargeDate} (
                          {adm.stayDays}d)
                        </div>
                        <div className="text-[11px] text-slate-600">
                          Eligibility: <strong>{adm.eligibilityVerdict}</strong> · Pre-auth:{' '}
                          <strong>{adm.preAuthStatus}</strong>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Clinical Verification & Pre-Auth */}
              <div className="bg-white/90 border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Stethoscope className="w-4 h-4 text-emerald-600" />
                    Clinical Verification & Pre-Authorisation
                  </h4>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                      activePatient.clinicalVerified
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {activePatient.clinicalVerified ? 'Clinically Verified' : 'Pending Sign-off'}
                  </span>
                </div>

                {patientClaims[0] && (
                  <div className="text-xs bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
                    <div className="font-semibold text-slate-900">
                      Dx: {patientClaims[0].diagnosisGroup} ({patientClaims[0].icd10Code})
                    </div>
                    <div className="text-slate-700">{patientClaims[0].procedureSummary}</div>
                    <div className="text-[11px] text-slate-500">
                      {patientClaims[0].clinicalNote}
                    </div>
                  </div>
                )}

                {perms.canVerifyClinicalDocs && (
                  <button
                    type="button"
                    onClick={handleToggleClinicalSignoff}
                    className="w-full py-2 rounded-lg border border-emerald-300 bg-emerald-50 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                  >
                    {activePatient.clinicalVerified
                      ? 'Revoke Clinical Verification'
                      : 'Sign Off Clinical Documentation'}
                  </button>
                )}

                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <div className="text-[11px] font-semibold text-slate-700">
                    Pre-Authorisation History ({activePatient.preAuthHistory.length})
                  </div>
                  {activePatient.preAuthHistory.slice(0, 3).map((pa) => (
                    <div
                      key={pa.id}
                      className="text-[11px] flex justify-between gap-2 bg-slate-50 px-2.5 py-1.5 rounded border border-slate-200"
                    >
                      <span className="font-mono font-semibold text-slate-800">
                        {pa.referenceNo} ({pa.status})
                      </span>
                      <span className="font-mono text-slate-600">
                        Req ₹{pa.requestedAmountInr.toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                  {perms.canSubmitClaim && (
                    <div className="flex gap-2">
                      <input
                        type="number"
                        value={preAuthAmt}
                        onChange={(e) => setPreAuthAmt(e.target.value)}
                        placeholder="Amt ₹"
                        className="w-24 px-2 py-1 text-xs font-mono bg-slate-50 border border-slate-200 rounded"
                      />
                      <input
                        type="text"
                        value={preAuthNote}
                        onChange={(e) => setPreAuthNote(e.target.value)}
                        className="flex-1 px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded"
                      />
                      <button
                        type="button"
                        onClick={handleAddPreAuth}
                        className="px-2.5 py-1 rounded bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Patient Payment & Billing Dashboard Card (Module 2) */}
            {patientClaims[0] && (() => {
              const primaryClaim = patientClaims[0];
              const paySummary = computePatientPaymentSummary({
                claim: primaryClaim,
                patient: activePatient,
                admission: patientAdmissions[0],
                ledger: ledgersByClaim[primaryClaim.claimId],
                transactions: paymentTransactions,
                refunds,
              });
              return (
                <div className="bg-white/95 border border-sky-200 rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-700">
                        Unified Billing & Payment Summary
                      </div>
                      <h4 className="text-sm font-bold text-slate-900">
                        {paySummary.hospitalName} · Room {paySummary.roomNumber} ({paySummary.roomCategory})
                      </h4>
                      <div className="text-[11px] font-mono text-slate-500">
                        {paySummary.patientId} · {paySummary.admissionId} · {paySummary.claimId}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200">
                        {paySummary.overallPaymentStatus}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectClaimId(paySummary.claimId);
                          onNavigate('payments');
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-700 text-white text-xs font-bold hover:bg-sky-800 cursor-pointer"
                      >
                        <IndianRupee className="w-3.5 h-3.5" />
                        {paySummary.outstandingBalanceInr > 0 ? 'Pay Now / Checkout →' : 'Payments & Receipts →'}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] text-slate-500">Est. / Final Bill</div>
                      <div className="font-mono font-bold text-slate-900">
                        ₹{paySummary.totalEstimatedBillInr.toLocaleString('en-IN')} / ₹{paySummary.finalHospitalBillInr.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] text-slate-500">Insurer Req / Approved</div>
                      <div className="font-mono font-bold text-emerald-700">
                        ₹{paySummary.insuranceRequestedInr.toLocaleString('en-IN')} / ₹{paySummary.insuranceApprovedInr.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] text-slate-500">Insurer Received / Pending</div>
                      <div className="font-mono font-bold text-slate-900">
                        ₹{paySummary.insuranceReceivedInr.toLocaleString('en-IN')} / ₹{paySummary.pendingInsurerReceivableInr.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200">
                      <div className="text-[11px] text-sky-700">Paid / Outstanding</div>
                      <div className="font-mono font-bold text-sky-900">
                        ₹{paySummary.patientPaidAmountInr.toLocaleString('en-IN')} / ₹{paySummary.outstandingBalanceInr.toLocaleString('en-IN')}
                      </div>
                      {paySummary.refundedAmountInr > 0 && (
                        <div className="text-[10px] text-purple-700">
                          Refunded: ₹{paySummary.refundedAmountInr.toLocaleString('en-IN')}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Linked Claims, Billing & Queries Summary */}
            <div className="bg-white/90 border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-sky-600" />
                  Linked Claims, Billing, Insurer Queries & Documents ({patientClaims.length})
                </h4>
                <button
                  type="button"
                  onClick={() => onNavigate('new-claim')}
                  className="text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
                >
                  + Create New Claim
                </button>
              </div>

              {patientClaims.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No claims filed for this patient yet. Use New Claim or Room Selection to initiate
                  a claim.
                </p>
              ) : (
                <div className="space-y-3">
                  {patientClaims.map((clm) => {
                    const ledger = ledgersByClaim[clm.claimId];
                    const totals = ledger ? computeBillingTotals(ledger) : null;
                    const clmQueries = patientQueries.filter((q) => q.claimId === clm.claimId);
                    return (
                      <div
                        key={clm.claimId}
                        className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-mono font-bold text-slate-900 mr-2">
                              {clm.claimId}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-900 font-semibold text-[11px]">
                              {clm.outcome}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onSelectClaimId(clm.claimId);
                                onNavigate('journey');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              <GitBranch className="w-3 h-3" />
                              16-Stage Journey
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onSelectClaimId(clm.claimId);
                                onNavigate('billing');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              <IndianRupee className="w-3 h-3" />
                              Billing & Queries ({clmQueries.length})
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onSelectClaimId(clm.claimId);
                                onNavigate('documents');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              <FileText className="w-3 h-3" />
                              Docs ({clm.missingDocuments.length} missing)
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200">
                          <div>
                            <div className="text-slate-500">Gross / Claimed</div>
                            <div className="font-mono font-bold text-slate-900">
                              ₹{(totals?.grossBillInr ?? clm.claimedInr).toLocaleString('en-IN')}
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">Approved / Settled</div>
                            <div className="font-mono font-bold text-emerald-700">
                              ₹{clm.approvedInr.toLocaleString('en-IN')}
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">Est. Out-of-Pocket</div>
                            <div className="font-mono font-bold text-rose-700">
                              ₹
                              {(totals?.patientPayableEstimateInr ?? clm.estimatedOopInr).toLocaleString(
                                'en-IN'
                              )}
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">Consent & EHR</div>
                            <div className="font-semibold text-slate-800">
                              {clm.consentStatus} · {clm.ehrCompletenessScore}/100
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Patient Audit Trail */}
            <div className="bg-white/90 border border-slate-200 rounded-2xl p-5 space-y-3">
              <h4 className="text-xs font-bold text-slate-900">
                Patient & Claim Audit History ({patientAudits.length})
              </h4>
              {patientAudits.length === 0 ? (
                <p className="text-xs text-slate-500">
                  All subsequent edits, consents, queries, and settlements on this profile will
                  appear here.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs">
                  {patientAudits.slice(0, 12).map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200"
                    >
                      <div>
                        <span className="font-mono text-[11px] text-slate-500 mr-2">
                          {log.timestamp}
                        </span>
                        <span className="font-semibold text-slate-900">{log.action}</span>{' '}
                        <span className="text-slate-600">· {log.details}</span>
                      </div>
                      <span className="text-[11px] font-medium text-sky-800">{log.actorRole}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Register New Patient Modal (with Duplicate Prevention) */}
      {showNewModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleRegisterSubmit}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-sky-600" />
              Register Master Patient Profile (Duplicate-Checked)
            </h3>

            {regError && (
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-900 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                  <span>{regError}</span>
                </div>
                {duplicateMatch && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPatientId(duplicateMatch.patientId);
                      setShowNewModal(false);
                    }}
                    className="px-3 py-1 rounded bg-rose-700 text-white font-semibold cursor-pointer"
                  >
                    Open Existing Profile ({duplicateMatch.patientId}) →
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Patient Name (Demo) *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Kavya Nair (Demo)"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Age *</label>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={newAge}
                    onChange={(e) => setNewAge(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Gender *</label>
                  <select
                    value={newGender}
                    onChange={(e) => setNewGender(e.target.value as 'Male' | 'Female' | 'Other')}
                    className="w-full px-2 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Demo ABHA Identifier (Optional)
                </label>
                <input
                  type="text"
                  value={newAbha}
                  onChange={(e) => setNewAbha(e.target.value)}
                  placeholder="91-XXXX-XXXX-XXXX"
                  className="w-full px-3 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">City / State</label>
                <input
                  type="text"
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Insurer Name</label>
                <input
                  type="text"
                  value={newInsurer}
                  onChange={(e) => setNewInsurer(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Fictional Policy Number
                </label>
                <input
                  type="text"
                  value={newPolicyNo}
                  onChange={(e) => setNewPolicyNo(e.target.value)}
                  placeholder="POL-DEMO-..."
                  className="w-full px-3 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">TPA Name</label>
                <input
                  type="text"
                  value={newTpa}
                  onChange={(e) => setNewTpa(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Sum Insured (INR)
                </label>
                <input
                  type="number"
                  min={50000}
                  step={50000}
                  value={newSumInsured}
                  onChange={(e) => setNewSumInsured(e.target.value)}
                  className="w-full px-3 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 cursor-pointer"
              >
                Create Patient Profile
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
