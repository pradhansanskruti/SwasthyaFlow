import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BedDouble,
  Building2,
  Calculator,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  FileCheck2,
  FileText,
  Filter,
  HelpCircle,
  Hospital,
  IndianRupee,
  Info,
  Layers,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCheck,
} from 'lucide-react';
import {
  BASE_ROOM_CATALOG,
  calculateRoomRentImpact,
  calculateStayDays,
  DEMO_HOSPITALS,
  DEMO_POLICY_PRESETS,
  evaluateRoomEligibility,
  getHospitalRooms,
} from '../data/roomSelectionData';
import type {
  ClaimRecord,
  HospitalRoomSpec,
  MasterPatientProfile,
  NavModuleId,
  PolicyRoomTerms,
  ProportionateClauseOption,
  RoomAvailabilityStatus,
  RoomCategoryName,
  RoomDocumentItem,
  RoomEligibilityBadgeStatus,
  RoomGroup,
  SavedRoomAdmissionRecord,
} from '../types/claims';

interface RoomSelectionModuleProps {
  claims: ClaimRecord[];
  activePatient?: MasterPatientProfile;
  roomAdmissions: SavedRoomAdmissionRecord[];
  onSaveRoomAdmission: (
    record: SavedRoomAdmissionRecord,
    options: { createLinkedClaim: boolean }
  ) => void;
  onUpdateAdmissionDocuments: (admissionId: string, docs: RoomDocumentItem[]) => void;
  onRecordAudit: (action: string, targetId: string, details: string) => void;
  onNavigate: (module: NavModuleId) => void;
}

type SubTabId = 'planner' | 'comparison' | 'admission' | 'dashboard';

const WORKFLOW_STEPS = [
  'Patient Registration',
  'Hospital Selection',
  'Admission Details',
  'Room Category Selection',
  'Room Availability Check',
  'Insurance Policy Verification',
  'Room Rent Impact Calculation',
  'Pre-authorisation',
  'Treatment and Documentation',
  'Final Billing',
  'Insurance Claim Submission',
  'Claim Settlement',
];

const ROOM_GROUPS: RoomGroup[] = [
  'General Accommodation',
  'Critical Care Accommodation',
  'Special Accommodation',
];

function formatInr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—';
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function getEligibilityBadgeClasses(indicator: RoomEligibilityBadgeStatus): string {
  switch (indicator) {
    case 'Eligible according to entered policy details':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'Not within entered limit':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    case 'Information missing':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Pending manual verification':
      return 'bg-sky-50 text-sky-800 border-sky-200';
  }
}

function getAvailabilityBadgeClasses(status: RoomAvailabilityStatus): string {
  switch (status) {
    case 'Available':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Limited':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'Unavailable (Demo Occupied)':
      return 'bg-rose-50 text-rose-700 border-rose-200';
  }
}

export function RoomSelectionModule({
  claims,
  activePatient,
  roomAdmissions,
  onSaveRoomAdmission,
  onUpdateAdmissionDocuments,
  onRecordAudit,
  onNavigate,
}: RoomSelectionModuleProps) {
  const [activeTab, setActiveTab] = useState<SubTabId>('planner');
  const [activeWorkflowStep, setActiveWorkflowStep] = useState<number>(3);

  // Hospital & Dates
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>(DEMO_HOSPITALS[0].id);
  const [checkInDate, setCheckInDate] = useState<string>('2026-12-12');
  const [checkInTime, setCheckInTime] = useState<string>('10:30');
  const [expectedDischargeDate, setExpectedDischargeDate] = useState<string>('2026-12-16');

  // Room Category Searchable Dropdown & Selection
  const [selectedRoomCategory, setSelectedRoomCategory] =
    useState<RoomCategoryName>('Semi-Private Room');
  const [roomDropdownOpen, setRoomDropdownOpen] = useState<boolean>(false);
  const [roomSearchQuery, setRoomSearchQuery] = useState<string>('');
  const [roomGroupFilter, setRoomGroupFilter] = useState<'All' | RoomGroup>('All');

  // Policy Terms State
  const [selectedPresetId, setSelectedPresetId] = useState<string>(DEMO_POLICY_PRESETS[0].id);
  const [policyTerms, setPolicyTerms] = useState<PolicyRoomTerms>(DEMO_POLICY_PRESETS[0].terms);

  // Smart Recommendation Inputs
  const [preferenceTier, setPreferenceTier] = useState<
    'Economical / Shared' | 'Semi-Private Twin' | 'Single Private AC' | 'Critical Care (Medical Team Decided)'
  >('Semi-Private Twin');
  const [dailyBudgetInr, setDailyBudgetInr] = useState<number>(6000);

  // Comparison Tool State
  const [compareSelection, setCompareSelection] = useState<RoomCategoryName[]>([
    'General Ward',
    'Semi-Private Room',
    'Private Room',
  ]);
  const [compGroupFilter, setCompGroupFilter] = useState<'All' | RoomGroup>('All');
  const [compOccupancyFilter, setCompOccupancyFilter] = useState<'All' | 'Single' | 'Multi-Bed'>('All');
  const [compEligibilityFilter, setCompEligibilityFilter] = useState<
    'All' | 'Eligible' | 'Not Within Limit' | 'Missing / Verify'
  >('All');
  const [compAvailabilityFilter, setCompAvailabilityFilter] = useState<
    'All' | RoomAvailabilityStatus
  >('All');
  const [compSortLowestPrice, setCompSortLowestPrice] = useState<boolean>(true);

  // Patient Admission Form State
  const [patientDemoId, setPatientDemoId] = useState<string>(
    `DEMO-PT-${1020 + roomAdmissions.length}`
  );
  const [patientName, setPatientName] = useState<string>('Aarav Sharma (Demo)');
  const [age, setAge] = useState<string>('44');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [contactDemo, setContactDemo] = useState<string>('+91-98XXX-40218 (Demo)');
  const [department, setDepartment] = useState<string>('General & Minimal Access Surgery');
  const [treatingDoctor, setTreatingDoctor] = useState<string>('Dr. Raghavendra Nair (Demo)');
  const [admissionType, setAdmissionType] = useState<'Emergency' | 'Planned'>('Planned');
  const [diagnosis, setDiagnosis] = useState<string>('Symptomatic Cholelithiasis (K80.20)');
  const [procedure, setProcedure] = useState<string>('Laparoscopic Cholecystectomy');
  const [preAuthStatus, setPreAuthStatus] = useState<
    'Not Initiated' | 'Requested' | 'Approved' | 'Query Raised'
  >('Requested');
  const [createLinkedClaim, setCreateLinkedClaim] = useState<boolean>(true);

  // Room & Claim Documentation (Draft)
  const [draftDocuments, setDraftDocuments] = useState<RoomDocumentItem[]>([
    {
      id: 'admission-notes',
      label: 'Admission Notes',
      attached: true,
      fileName: 'admission-notes-demo.pdf',
      uploadedAt: '2026-12-12 09:40',
    },
    {
      id: 'room-allocation',
      label: 'Room Allocation Record',
      attached: false,
    },
    {
      id: 'pre-auth-form',
      label: 'Pre-authorisation Form',
      attached: true,
      fileName: 'preauth-request-demo.pdf',
      uploadedAt: '2026-12-12 09:45',
    },
    {
      id: 'policy-doc',
      label: 'Insurance Policy Document',
      attached: true,
      fileName: 'policy-schedule-demo.pdf',
      uploadedAt: '2026-12-12 09:30',
    },
    {
      id: 'discharge-summary',
      label: 'Discharge Summary',
      attached: false,
    },
    {
      id: 'final-bill',
      label: 'Final Itemised Hospital Bill',
      attached: false,
    },
  ]);

  // Confirmation & Validation UI State
  const [confirmSaveModalOpen, setConfirmSaveModalOpen] = useState<boolean>(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [lastSavedAdmissionId, setLastSavedAdmissionId] = useState<string | null>(null);
  const [selectedSavedAdmissionId, setSelectedSavedAdmissionId] = useState<string>(
    roomAdmissions[0]?.id ?? ''
  );
  const [roomSelectionConfirmedNotice, setRoomSelectionConfirmedNotice] = useState<string | null>(
    null
  );

  // Derived hospital & room catalog
  const selectedHospital = useMemo(
    () => DEMO_HOSPITALS.find((h) => h.id === selectedHospitalId) ?? DEMO_HOSPITALS[0],
    [selectedHospitalId]
  );

  const hospitalRooms = useMemo(() => getHospitalRooms(selectedHospital), [selectedHospital]);

  const selectedRoom = useMemo(
    () => hospitalRooms.find((r) => r.id === selectedRoomCategory) ?? hospitalRooms[0],
    [hospitalRooms, selectedRoomCategory]
  );

  const stayDays = useMemo(
    () => calculateStayDays(checkInDate, expectedDischargeDate),
    [checkInDate, expectedDischargeDate]
  );

  const dateInvalid = Boolean(
    checkInDate && expectedDischargeDate && expectedDischargeDate < checkInDate
  );

  const eligibility = useMemo(
    () => evaluateRoomEligibility(selectedRoom, policyTerms),
    [selectedRoom, policyTerms]
  );

  const impact = useMemo(
    () => calculateRoomRentImpact(selectedRoom, policyTerms, stayDays),
    [selectedRoom, policyTerms, stayDays]
  );

  // Filter rooms for dropdown & card picker
  const filteredDropdownRooms = useMemo(() => {
    const q = roomSearchQuery.trim().toLowerCase();
    return hospitalRooms.filter((r) => {
      if (roomGroupFilter !== 'All' && r.group !== roomGroupFilter) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.group.toLowerCase().includes(q) ||
        r.occupancyType.toLowerCase().includes(q) ||
        r.shortExplanation.toLowerCase().includes(q)
      );
    });
  }, [hospitalRooms, roomSearchQuery, roomGroupFilter]);

  // Evaluated rows for Comparison Tool & Smart Recommendations
  const evaluatedCatalog = useMemo(() => {
    return hospitalRooms.map((room) => {
      const ev = evaluateRoomEligibility(room, policyTerms);
      const imp = calculateRoomRentImpact(room, policyTerms, stayDays);
      return { room, evaluation: ev, impact: imp };
    });
  }, [hospitalRooms, policyTerms, stayDays]);

  const comparisonRows = useMemo(() => {
    const filtered = evaluatedCatalog.filter(({ room, evaluation }) => {
      if (compGroupFilter !== 'All' && room.group !== compGroupFilter) return false;
      if (compOccupancyFilter === 'Single' && room.bedsInRoom !== 1) return false;
      if (compOccupancyFilter === 'Multi-Bed' && room.bedsInRoom <= 1) return false;
      if (compAvailabilityFilter !== 'All' && room.availabilityStatus !== compAvailabilityFilter) {
        return false;
      }
      if (
        compEligibilityFilter === 'Eligible' &&
        evaluation.indicator !== 'Eligible according to entered policy details'
      ) {
        return false;
      }
      if (
        compEligibilityFilter === 'Not Within Limit' &&
        evaluation.indicator !== 'Not within entered limit'
      ) {
        return false;
      }
      if (
        compEligibilityFilter === 'Missing / Verify' &&
        evaluation.indicator !== 'Information missing' &&
        evaluation.indicator !== 'Pending manual verification'
      ) {
        return false;
      }
      return true;
    });

    if (compSortLowestPrice) {
      return [...filtered].sort((a, b) => a.room.dailyRoomRentInr - b.room.dailyRoomRentInr);
    }
    return filtered;
  }, [
    evaluatedCatalog,
    compGroupFilter,
    compOccupancyFilter,
    compAvailabilityFilter,
    compEligibilityFilter,
    compSortLowestPrice,
  ]);

  // Smart Recommendations (Non-clinical, never auto-books)
  const smartRecommendations = useMemo(() => {
    const availableNonCritical = evaluatedCatalog.filter(
      (item) =>
        !item.room.isCriticalCare && item.room.availabilityStatus !== 'Unavailable (Demo Occupied)'
    );

    const lowestCostOption =
      [...availableNonCritical].sort(
        (a, b) => a.room.dailyRoomRentInr - b.room.dailyRoomRentInr
      )[0] ?? null;

    const withinPolicyOptions = availableNonCritical
      .filter((item) => item.evaluation.verdict === 'Within stated room rent limit')
      .sort((a, b) => b.room.dailyRoomRentInr - a.room.dailyRoomRentInr);

    const bestWithinPolicyOption = withinPolicyOptions[0] ?? null;

    const withinBudgetOptions = availableNonCritical.filter(
      (item) =>
        item.room.dailyRoomRentInr <= dailyBudgetInr &&
        item.room.id !== lowestCostOption?.room.id &&
        item.room.id !== bestWithinPolicyOption?.room.id
    );

    const criticalCareOptions = evaluatedCatalog.filter((item) => item.room.isCriticalCare);

    return {
      lowestCostOption,
      bestWithinPolicyOption,
      otherAvailableOptions: withinBudgetOptions.slice(0, 3),
      criticalCareOptions,
    };
  }, [evaluatedCatalog, dailyBudgetInr]);

  // Dashboard KPIs & Charts from simulated catalog + saved admissions
  const dashboardStats = useMemo(() => {
    const totalSimulatedBeds = BASE_ROOM_CATALOG.reduce((s, r) => s + r.totalSimulatedBeds, 0);
    const totalOccupiedBeds = BASE_ROOM_CATALOG.reduce((s, r) => s + r.occupiedSimulatedBeds, 0);
    const availableBeds = Math.max(0, totalSimulatedBeds - totalOccupiedBeds);
    const occupancyRate =
      totalSimulatedBeds > 0 ? Math.round((totalOccupiedBeds / totalSimulatedBeds) * 100) : 0;

    const avgRoomRentPerDay =
      roomAdmissions.length > 0
        ? Math.round(
            roomAdmissions.reduce((s, a) => s + a.dailyRoomRentInr, 0) / roomAdmissions.length
          )
        : Math.round(
            BASE_ROOM_CATALOG.reduce((s, r) => s + r.dailyRoomRentInr, 0) /
              BASE_ROOM_CATALOG.length
          );

    const avgLengthOfStay =
      roomAdmissions.length > 0
        ? Number(
            (
              roomAdmissions.reduce((s, a) => s + a.stayDays, 0) / roomAdmissions.length
            ).toFixed(1)
          )
        : 0;

    const estimatedAccommodationRevenue = roomAdmissions.reduce(
      (s, a) => s + a.totalEstimatedAccommodationInr,
      0
    );

    const claimsWithRentWarnings = roomAdmissions.filter(
      (a) => a.eligibilityVerdict === 'Above stated room rent limit'
    ).length;

    const claimsRequiringVerification = roomAdmissions.filter(
      (a) =>
        a.eligibilityVerdict === 'Manual policy verification required' ||
        a.eligibilityVerdict === 'Policy information incomplete'
    ).length;

    // Chart 1: Room category distribution (by bed capacity across 3 groups)
    const categoryGroupCounts = ROOM_GROUPS.map((grp) => {
      const items = BASE_ROOM_CATALOG.filter((r) => r.group === grp);
      const beds = items.reduce((s, r) => s + r.totalSimulatedBeds, 0);
      const occupied = items.reduce((s, r) => s + r.occupiedSimulatedBeds, 0);
      const avgRent = Math.round(
        items.reduce((s, r) => s + r.dailyRoomRentInr, 0) / Math.max(1, items.length)
      );
      return {
        group: grp,
        categoriesCount: items.length,
        totalBeds: beds,
        occupiedBeds: occupied,
        occupancyPct: beds > 0 ? Math.round((occupied / beds) * 100) : 0,
        avgRent,
      };
    });

    // Chart 2: Occupancy by top room types
    const occupancyByRoomType = BASE_ROOM_CATALOG.slice(0, 10).map((r) => ({
      name: r.id,
      occupied: r.occupiedSimulatedBeds,
      total: r.totalSimulatedBeds,
      pct: Math.round((r.occupiedSimulatedBeds / Math.max(1, r.totalSimulatedBeds)) * 100),
    }));

    // Chart 3: Average room rent by category (sampled across groups)
    const rentComparisonBars = [
      'General Ward',
      'Shared Ward',
      'Semi-Private Room',
      'Single Occupancy Room',
      'Private Room',
      'Deluxe Room',
      'HDU – High Dependency Unit',
      'ICU – Intensive Care Unit',
    ]
      .map((id) => BASE_ROOM_CATALOG.find((r) => r.id === id))
      .filter((r): r is HospitalRoomSpec => Boolean(r));

    // Chart 4: Insurance eligibility status distribution across admissions
    const eligibilityCounts = [
      {
        label: 'Within stated room rent limit',
        count: roomAdmissions.filter(
          (a) => a.eligibilityVerdict === 'Within stated room rent limit'
        ).length,
        color: 'bg-emerald-500',
      },
      {
        label: 'Above stated room rent limit',
        count: roomAdmissions.filter(
          (a) => a.eligibilityVerdict === 'Above stated room rent limit'
        ).length,
        color: 'bg-rose-500',
      },
      {
        label: 'Policy information incomplete',
        count: roomAdmissions.filter(
          (a) => a.eligibilityVerdict === 'Policy information incomplete'
        ).length,
        color: 'bg-amber-500',
      },
      {
        label: 'Manual policy verification required',
        count: roomAdmissions.filter(
          (a) => a.eligibilityVerdict === 'Manual policy verification required'
        ).length,
        color: 'bg-sky-500',
      },
    ];

    // Chart 5: Estimated room-related patient expenditure by admission
    const expenditureSeries = roomAdmissions.slice(0, 6).map((a) => ({
      id: a.id,
      label: `${a.patientName.replace(' (Demo)', '')} (${a.roomCategory.split(' ')[0]})`,
      totalAccommodation: a.totalEstimatedAccommodationInr,
      patientPayable: a.estimatedPatientPayableInr,
    }));

    return {
      totalSimulatedBeds,
      totalOccupiedBeds,
      availableBeds,
      occupancyRate,
      avgRoomRentPerDay,
      avgLengthOfStay,
      estimatedAccommodationRevenue,
      claimsWithRentWarnings,
      claimsRequiringVerification,
      categoryGroupCounts,
      occupancyByRoomType,
      rentComparisonBars,
      eligibilityCounts,
      expenditureSeries,
    };
  }, [roomAdmissions]);

  // Handlers
  const handleApplyPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    const found = DEMO_POLICY_PRESETS.find((p) => p.id === presetId);
    if (found) {
      setPolicyTerms({ ...found.terms });
      onRecordAudit(
        'Loaded Demo Policy Terms',
        found.terms.policyNumber || presetId,
        `Applied policy terms preset "${found.label}".`
      );
    }
  };

  const handleSelectRoom = (category: RoomCategoryName) => {
    setSelectedRoomCategory(category);
    setRoomDropdownOpen(false);
    setRoomSelectionConfirmedNotice(null);
    setActiveWorkflowStep(4);
    onRecordAudit(
      'Previewed Hospital Room Category',
      category,
      `Selected "${category}" at ${selectedHospital.name} for eligibility & rent impact review.`
    );
  };

  const handleConfirmRoomToAdmission = () => {
    if (selectedRoom.availabilityStatus === 'Unavailable (Demo Occupied)') {
      setRoomSelectionConfirmedNotice(
        `${selectedRoom.id} is currently marked "Unavailable (Demo Occupied)" at ${selectedHospital.name}. Please choose an Available or Limited room category before confirming admission.`
      );
      return;
    }
    setDraftDocuments((prev) =>
      prev.map((d) =>
        d.id === 'room-allocation'
          ? {
              ...d,
              attached: true,
              fileName: `room-alloc-${selectedRoom.demoRoomNumber.toLowerCase()}.pdf`,
              uploadedAt: '2026-12-12 09:50',
            }
          : d
      )
    );
    setRoomSelectionConfirmedNotice(
      `Room selection (${selectedRoom.id} · ${selectedRoom.demoRoomNumber} / Bed ${selectedRoom.demoBedNumber}) staged for admission. Complete and confirm the admission form to save.`
    );
    setActiveWorkflowStep(6);
    setActiveTab('admission');
  };

  const handleToggleCompare = (roomId: RoomCategoryName) => {
    setCompareSelection((prev) => {
      if (prev.includes(roomId)) {
        return prev.filter((id) => id !== roomId);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), roomId];
      }
      return [...prev, roomId];
    });
  };

  const handleDraftDocumentUpload = (docId: string, file: File | null) => {
    if (!file) return;
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setDraftDocuments((prev) =>
      prev.map((d) =>
        d.id === docId
          ? { ...d, attached: true, fileName: file.name, uploadedAt: nowStr }
          : d
      )
    );
    onRecordAudit(
      'Uploaded Room Documentation (Demo)',
      docId,
      `Attached "${file.name}" to Admission & Room Documentation checklist.`
    );
  };

  const handleSavedAdmissionDocUpload = (
    admission: SavedRoomAdmissionRecord,
    docId: string,
    file: File | null
  ) => {
    if (!file) return;
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const nextDocs = admission.documents.map((d) =>
      d.id === docId
        ? { ...d, attached: true, fileName: file.name, uploadedAt: nowStr }
        : d
    );
    onUpdateAdmissionDocuments(admission.id, nextDocs);
  };

  const validateAdmissionForm = (): string[] => {
    const errors: string[] = [];
    if (!patientDemoId.trim()) errors.push('Patient Demo ID is required.');
    if (!patientName.trim()) errors.push('Patient Name is required.');
    const ageNum = Number(age);
    if (!age || Number.isNaN(ageNum) || ageNum < 0 || ageNum > 120) {
      errors.push('Please enter a valid patient age (0–120).');
    }
    if (!department.trim()) errors.push('Admitting Department is required.');
    if (!treatingDoctor.trim()) errors.push('Treating Doctor name is required.');
    if (!checkInDate) errors.push('Admission date is required.');
    if (!expectedDischargeDate) errors.push('Expected discharge date is required.');
    if (checkInDate && expectedDischargeDate && expectedDischargeDate < checkInDate) {
      errors.push('Expected discharge date cannot be earlier than admission date.');
    }
    if (!diagnosis.trim()) errors.push('Provisional / Confirmed Diagnosis is required.');
    if (!procedure.trim()) errors.push('Planned Procedure / Management is required.');
    if (!policyTerms.insurerName.trim()) errors.push('Insurance Provider name is required.');
    if (!policyTerms.policyNumber.trim()) {
      errors.push('Fictional Demo Policy Number is required (e.g., POL-DEMO-502819).');
    }
    if (selectedRoom.availabilityStatus === 'Unavailable (Demo Occupied)') {
      errors.push(
        `Selected room (${selectedRoom.id}) is currently marked "Unavailable (Demo Occupied)". Select an available room category.`
      );
    }
    return errors;
  };

  const handleRequestAdmissionSave = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateAdmissionForm();
    setFormErrors(errs);
    if (errs.length > 0) return;
    setConfirmSaveModalOpen(true);
  };

  const handleConfirmAdmissionSave = () => {
    const newId = `ADM-DEMO-${String(roomAdmissions.length + 1).padStart(3, '0')}`;
    const linkedClaimId = createLinkedClaim
      ? `CLM-IN-2026-${String(101 + claims.length).padStart(4, '0')}`
      : undefined;
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');

    const newRecord: SavedRoomAdmissionRecord = {
      id: newId,
      linkedClaimId,
      createdAt: nowStr,
      patientDemoId: patientDemoId.trim(),
      patientName: patientName.trim(),
      age: Number(age),
      gender,
      contactDemo: contactDemo.trim(),
      hospitalName: selectedHospital.name,
      hospitalLocation: selectedHospital.location,
      department: department.trim(),
      treatingDoctor: treatingDoctor.trim(),
      admissionType,
      admissionDate: checkInDate,
      checkInTime,
      expectedDischargeDate,
      stayDays,
      diagnosis: diagnosis.trim(),
      procedure: procedure.trim(),
      roomCategory: selectedRoom.id,
      roomGroup: selectedRoom.group,
      demoRoomNumber: selectedRoom.demoRoomNumber,
      demoBedNumber: selectedRoom.demoBedNumber,
      dailyRoomRentInr: selectedRoom.dailyRoomRentInr,
      totalEstimatedAccommodationInr: impact.estimatedTotalAccommodationInr,
      estimatedPatientPayableInr: impact.estimatedPatientPayableInr ?? 0,
      insuranceProvider: policyTerms.insurerName.trim(),
      policyNumber: policyTerms.policyNumber.trim(),
      tpaName: policyTerms.tpaName.trim() || 'Demo TPA Desk',
      preAuthStatus,
      eligibilityVerdict: eligibility.verdict,
      documents: draftDocuments.map((d) =>
        d.id === 'room-allocation' && !d.attached
          ? {
              ...d,
              attached: true,
              fileName: `room-alloc-${selectedRoom.demoRoomNumber.toLowerCase()}.pdf`,
              uploadedAt: nowStr,
            }
          : d
      ),
    };

    onSaveRoomAdmission(newRecord, { createLinkedClaim });
    setConfirmSaveModalOpen(false);
    setLastSavedAdmissionId(newId);
    setSelectedSavedAdmissionId(newId);
    setPatientDemoId(`DEMO-PT-${1021 + roomAdmissions.length}`);
    setActiveWorkflowStep(7);
  };

  const draftMissingDocs = draftDocuments.filter((d) => !d.attached);
  const selectedSavedAdmission =
    roomAdmissions.find((a) => a.id === selectedSavedAdmissionId) ?? roomAdmissions[0];

  return (
    <div className="space-y-6">
      {/* Header & Simulated Demo Disclaimer */}
      <div className="bg-white/85 backdrop-blur-sm border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-700 mb-1">
              <BedDouble className="w-4 h-4" />
              Patient Admission · Smart Room Selection & Insurance Coverage
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 font-editorial">
              Hospital Room Selection & Policy Eligibility Module
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-3xl">
              Compare 18 hospital accommodation categories, check room rent limits against entered
              insurance policy terms, estimate potential out-of-pocket room differentials, and
              complete validated patient admission documentation.
            </p>
            {activePatient && (
              <div className="mt-2.5 inline-flex flex-wrap items-center gap-2.5 bg-sky-50 border border-sky-200 rounded-xl px-3 py-1.5 text-xs">
                <span className="text-sky-950">
                  Active Master Profile: <strong>{activePatient.patientName}</strong> ({activePatient.patientId}) ·{' '}
                  {activePatient.policy.insurerName}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPatientDemoId(activePatient.patientDemoId);
                    setPatientName(activePatient.patientName);
                    setAge(String(activePatient.age));
                    setGender(activePatient.gender);
                    setContactDemo(activePatient.contactPhone);
                    setPolicyTerms({
                      insurerName: activePatient.policy.insurerName,
                      policyName: activePatient.policy.policyName,
                      policyNumber: activePatient.policy.policyNumber,
                      tpaName: activePatient.policy.tpaName,
                      sumInsuredInr: activePatient.policy.sumInsuredInr,
                      roomRentLimitPerDayInr: activePatient.policy.roomRentLimitPerDayInr,
                      roomCategoryEligibility: activePatient.policy.roomCategoryEligibility,
                      singlePrivateRoomEligible: activePatient.policy.singlePrivateRoomEligible,
                      icuCoverageLimitPerDayInr: activePatient.policy.icuCoverageLimitPerDayInr,
                      copaymentPercent: activePatient.policy.copaymentPercent,
                      deductibleInr: activePatient.policy.deductibleInr,
                      subLimitsNote: activePatient.policy.subLimitsNote,
                      policyExclusionsNote: activePatient.policy.policyExclusionsNote,
                      proportionateDeductionClause: activePatient.policy.proportionateDeductionClause,
                      nonRoomMedicalEstimateInr: activePatient.policy.nonRoomMedicalEstimateInr,
                    });
                    setRoomSelectionConfirmedNotice(
                      `Loaded demographics & verified policy terms from Master Profile ${activePatient.patientId}.`
                    );
                  }}
                  className="px-2.5 py-1 rounded-lg bg-sky-700 text-white font-semibold hover:bg-sky-800 cursor-pointer"
                >
                  Reuse Master Patient & Policy
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('planner')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === 'planner'
                  ? 'bg-sky-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Room & Policy Planner
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('comparison')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === 'comparison'
                  ? 'bg-sky-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Room Comparison ({compareSelection.length}/3)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('admission')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === 'admission'
                  ? 'bg-sky-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Admission & Docs ({roomAdmissions.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === 'dashboard'
                  ? 'bg-sky-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Room Coverage Dashboard
            </button>
          </div>
        </div>

        {/* Synthetic Data + Clinical Safety Notice */}
        <div className="bg-amber-50/80 border border-amber-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <strong>SYNTHETIC DEMO DATA:</strong> Room tariffs (INR), bed availability, policy
              presets, and admission records are simulated for workflow demonstration and do not
              represent live hospital bed inventory or binding insurer adjudication.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('new-claim')}
            className="text-xs font-semibold text-sky-800 hover:underline whitespace-nowrap cursor-pointer"
          >
            Go to Full Claim Form →
          </button>
        </div>

        {/* 12-Step End-to-End Hospital Admission & Claims Workflow */}
        <div className="pt-1">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              End-to-End Admission & Claim Lifecycle (Step {activeWorkflowStep + 1} of 12)
            </span>
            <span className="text-[11px] font-medium text-sky-700">
              Current Stage: {WORKFLOW_STEPS[activeWorkflowStep]}
            </span>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {WORKFLOW_STEPS.map((step, idx) => {
              const isDone = idx < activeWorkflowStep;
              const isCurrent = idx === activeWorkflowStep;
              return (
                <button
                  key={step}
                  type="button"
                  onClick={() => {
                    setActiveWorkflowStep(idx);
                    if (idx <= 5) setActiveTab('planner');
                    else if (idx === 6) setActiveTab('comparison');
                    else if (idx >= 7 && idx <= 9) setActiveTab('admission');
                    else onNavigate('journey');
                  }}
                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-sky-700 text-white border-sky-700 font-semibold'
                      : isDone
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {idx + 1}. {step}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: ROOM & POLICY PLANNER                                          */}
      {/* ===================================================================== */}
      {activeTab === 'planner' && (
        <div className="space-y-6">
          {/* Row 1: Room Category Selection + Room Selection Details */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 7 cols: Searchable Dropdown + Category Cards */}
            <div className="lg:col-span-7 bg-white/90 backdrop-blur-sm border border-slate-200 rounded-2xl p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Hospital className="w-4 h-4 text-sky-600" />
                    1. Hospital & Room Category Selection (18 Categories)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Choose a hospital facility, then search or select from General, Critical Care,
                    or Special Accommodation.
                  </p>
                </div>
              </div>

              {/* Hospital + Stay Dates Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Hospital Facility (Simulated Tariff Tier)
                  </label>
                  <select
                    value={selectedHospitalId}
                    onChange={(e) => setSelectedHospitalId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-sky-600"
                  >
                    {DEMO_HOSPITALS.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} — {h.location} ({h.tier})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Check-in Date & Time
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="date"
                      value={checkInDate}
                      onChange={(e) => setCheckInDate(e.target.value)}
                      className="col-span-2 px-2.5 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg"
                    />
                    <input
                      type="time"
                      value={checkInTime}
                      onChange={(e) => setCheckInTime(e.target.value)}
                      className="col-span-1 px-2 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Expected Discharge Date ({stayDays} {stayDays === 1 ? 'day' : 'days'})
                  </label>
                  <input
                    type="date"
                    value={expectedDischargeDate}
                    onChange={(e) => setExpectedDischargeDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                  {dateInvalid && (
                    <p className="text-[11px] text-rose-700 mt-1">
                      Discharge date cannot be earlier than check-in date (minimum 1 day applied).
                    </p>
                  )}
                </div>
              </div>

              {/* Searchable Dropdown for all 18 Categories */}
              <div className="relative">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Searchable Hospital Room Category Selector
                </label>
                <button
                  type="button"
                  onClick={() => setRoomDropdownOpen((o) => !o)}
                  aria-expanded={roomDropdownOpen}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-left hover:border-sky-500 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {selectedRoom.id}{' '}
                      <span className="font-normal text-slate-500">· {selectedRoom.group}</span>
                    </div>
                    <div className="text-[11px] text-slate-600 truncate">
                      {selectedRoom.occupancyType} · {formatInr(selectedRoom.dailyRoomRentInr)}/day ·{' '}
                      {selectedRoom.availabilityStatus}
                    </div>
                  </div>
                  <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                </button>

                {roomDropdownOpen && (
                  <div className="absolute z-30 mt-1.5 w-full bg-white border border-slate-200 rounded-xl shadow-xl p-3 space-y-2.5 max-h-96 overflow-y-auto">
                    <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                      <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        type="text"
                        value={roomSearchQuery}
                        onChange={(e) => setRoomSearchQuery(e.target.value)}
                        placeholder="Search room type (e.g. ICU, Semi-Private, Deluxe, NICU, Day Care)..."
                        className="w-full text-xs bg-transparent focus:outline-none"
                      />
                    </div>
                    {ROOM_GROUPS.map((grp) => {
                      const groupRooms = filteredDropdownRooms.filter((r) => r.group === grp);
                      if (groupRooms.length === 0) return null;
                      return (
                        <div key={grp} className="space-y-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 pt-1">
                            {grp}
                          </div>
                          {groupRooms.map((rm) => {
                            const active = rm.id === selectedRoom.id;
                            return (
                              <button
                                key={rm.id}
                                type="button"
                                onClick={() => handleSelectRoom(rm.id)}
                                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-sky-50 border border-sky-200 text-sky-900 font-semibold'
                                    : 'hover:bg-slate-50 text-slate-800 border border-transparent'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="truncate">{rm.id}</div>
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {rm.occupancyType} · {rm.availabilityStatus}
                                  </div>
                                </div>
                                <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                                  {formatInr(rm.dailyRoomRentInr)}/d
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}
                    {filteredDropdownRooms.length === 0 && (
                      <div className="text-xs text-slate-500 text-center py-4">
                        No room categories match "{roomSearchQuery}".
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Group Filter + Interactive Room Category Cards */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Browse Room Categories
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(['All', ...ROOM_GROUPS] as const).map((grp) => (
                      <button
                        key={grp}
                        type="button"
                        onClick={() => setRoomGroupFilter(grp)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                          roomGroupFilter === grp
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {grp === 'All' ? 'All (18)' : grp.replace(' Accommodation', '')}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                  {filteredDropdownRooms.map((rm) => {
                    const isSelected = rm.id === selectedRoom.id;
                    const ev = evaluateRoomEligibility(rm, policyTerms);
                    return (
                      <button
                        key={rm.id}
                        type="button"
                        onClick={() => handleSelectRoom(rm.id)}
                        className={`text-left p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                          isSelected
                            ? 'bg-sky-50/70 border-sky-400 ring-1 ring-sky-300'
                            : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900 leading-snug">
                              {rm.id}
                            </span>
                            <span className="font-mono tabular-nums text-xs font-bold text-sky-800 shrink-0">
                              {formatInr(rm.dailyRoomRentInr)}/d
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 line-clamp-2">
                            {rm.shortExplanation}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-slate-100">
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${getAvailabilityBadgeClasses(
                              rm.availabilityStatus
                            )}`}
                          >
                            {rm.availabilityStatus}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${getEligibilityBadgeClasses(
                              ev.indicator
                            )}`}
                          >
                            {ev.indicator === 'Eligible according to entered policy details'
                              ? 'Within Limit'
                              : ev.indicator === 'Not within entered limit'
                              ? 'Above Limit'
                              : ev.indicator === 'Information missing'
                              ? 'Info Missing'
                              : 'Verify Manually'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right 5 cols: Room Selection Details Card */}
            <div className="lg:col-span-5 bg-white/90 backdrop-blur-sm border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <BedDouble className="w-4 h-4 text-sky-600" />
                    2. Selected Room Details (Demo)
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">{selectedRoom.group}</p>
                </div>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border shrink-0 ${getAvailabilityBadgeClasses(
                    selectedRoom.availabilityStatus
                  )}`}
                >
                  {selectedRoom.availabilityStatus}
                </span>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
                <div className="text-sm font-bold text-slate-900">{selectedRoom.id}</div>
                <p className="text-xs text-slate-600">{selectedRoom.shortExplanation}</p>
              </div>

              {/* Critical Care Medical Team Guardrail */}
              {selectedRoom.isCriticalCare && (
                <div className="bg-sky-50 border border-sky-200 rounded-xl p-3 flex items-start gap-2.5 text-xs text-sky-950">
                  <ShieldAlert className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>Clinical Governance Notice:</strong> Critical-care accommodation (
                    {selectedRoom.id}) must always be determined by the treating medical team based
                    on clinical acuity—never by automated or AI room recommendations.
                  </span>
                </div>
              )}

              {/* Room Metadata Grid */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                <div>
                  <div className="text-[11px] text-slate-500">Hospital Name</div>
                  <div className="font-semibold text-slate-900">{selectedHospital.name}</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Hospital Location</div>
                  <div className="font-medium text-slate-800">{selectedHospital.location}</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Demo Room / Bed Number</div>
                  <div className="font-mono font-semibold text-slate-900">
                    {selectedRoom.demoRoomNumber} · {selectedRoom.demoBedNumber}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Beds in Room / Occupancy</div>
                  <div className="font-medium text-slate-800">
                    {selectedRoom.bedsInRoom} {selectedRoom.bedsInRoom === 1 ? 'Bed' : 'Beds'} ·{' '}
                    {selectedRoom.occupancyType}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Check-in Date & Time</div>
                  <div className="font-mono text-slate-900">
                    {checkInDate} · {checkInTime}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Expected Discharge & Stay</div>
                  <div className="font-mono font-semibold text-slate-900">
                    {expectedDischargeDate} ({stayDays} {stayDays === 1 ? 'day' : 'days'})
                  </div>
                </div>
              </div>

              {/* Per-day & Total Estimated Charges Breakdown */}
              <div className="border-t border-slate-200 pt-3 space-y-2 text-xs">
                <div className="font-semibold text-slate-900">
                  Estimated Daily & Stay Accommodation Charges
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Daily Room Rent (× {stayDays} days)</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">
                    {formatInr(selectedRoom.dailyRoomRentInr)}/d ·{' '}
                    {formatInr(selectedRoom.dailyRoomRentInr * stayDays)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Nursing Charges</span>
                  <span className="font-mono tabular-nums text-slate-800">
                    {formatInr(selectedRoom.nursingChargesPerDayInr)}/d ·{' '}
                    {formatInr(selectedRoom.nursingChargesPerDayInr * stayDays)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Housekeeping Charges</span>
                  <span className="font-mono tabular-nums text-slate-800">
                    {formatInr(selectedRoom.housekeepingChargesPerDayInr)}/d ·{' '}
                    {formatInr(selectedRoom.housekeepingChargesPerDayInr * stayDays)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Other Room-Related Charges</span>
                  <span className="font-mono tabular-nums text-slate-800">
                    {formatInr(selectedRoom.otherChargesPerDayInr)}/d ·{' '}
                    {formatInr(selectedRoom.otherChargesPerDayInr * stayDays)}
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                  <span className="font-bold text-slate-900">
                    Total Estimated Accommodation Cost
                  </span>
                  <span className="text-base font-mono tabular-nums font-bold text-sky-800">
                    {formatInr(impact.estimatedTotalAccommodationInr)}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-2">
                  <strong>Estimate vs Final Bill:</strong> This figure covers estimated room &
                  ward accommodation only. It excludes surgeon/OT/implant/pharmacy charges and
                  differs from the final itemised hospital bill.
                </p>
              </div>

              {selectedRoom.availabilityStatus === 'Unavailable (Demo Occupied)' && (
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                  <span>
                    This category is marked <strong>Unavailable (Demo Occupied)</strong> at{' '}
                    {selectedHospital.name}. Select an Available or Limited room category to
                    proceed with admission confirmation.
                  </span>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleConfirmRoomToAdmission}
                  disabled={selectedRoom.availabilityStatus === 'Unavailable (Demo Occupied)'}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Stage Room Selection for Admission
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('comparison')}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  <Scale className="w-3.5 h-3.5" />
                  Compare
                </button>
              </div>
            </div>
          </div>

          {/* Row 2: Insurance Policy Room Eligibility Checker + Room Rent Impact Calculator */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Policy Room Eligibility Checker (7 cols) */}
            <div className="lg:col-span-7 bg-white/90 backdrop-blur-sm border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    3. Insurance Policy Room Eligibility Checker
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Evaluates only entered policy terms. Missing parameters explicitly report
                    "Coverage cannot be confirmed."
                  </p>
                </div>
                <select
                  aria-label="Load demo policy preset"
                  value={selectedPresetId}
                  onChange={(e) => handleApplyPreset(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-sky-50 border border-sky-200 rounded-lg text-sky-900 font-medium cursor-pointer max-w-xs"
                >
                  {DEMO_POLICY_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      Preset: {p.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Eligibility Result Banner */}
              <div
                className={`rounded-xl border p-4 space-y-2 ${getEligibilityBadgeClasses(
                  eligibility.indicator
                )}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold uppercase tracking-wider">
                    Policy Check Verdict: {eligibility.verdict}
                  </div>
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-white/80 border border-current/20">
                    {eligibility.indicator}
                  </span>
                </div>
                <div className="text-sm font-bold">{eligibility.headline}</div>
                <p className="text-xs leading-relaxed opacity-95">{eligibility.explanation}</p>
              </div>

              {/* Editable Policy Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Insurer Name</label>
                  <input
                    type="text"
                    value={policyTerms.insurerName}
                    onChange={(e) =>
                      setPolicyTerms((p) => ({ ...p, insurerName: e.target.value }))
                    }
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Policy Name</label>
                  <input
                    type="text"
                    value={policyTerms.policyName}
                    onChange={(e) =>
                      setPolicyTerms((p) => ({ ...p, policyName: e.target.value }))
                    }
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Sum Insured (INR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={policyTerms.sumInsuredInr}
                    onChange={(e) =>
                      setPolicyTerms((p) => ({
                        ...p,
                        sumInsuredInr: e.target.value === '' ? '' : Number(e.target.value),
                      }))
                    }
                    placeholder="e.g. 500000"
                    className="w-full px-2.5 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Room Rent Limit / Day (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={policyTerms.roomRentLimitPerDayInr}
                    onChange={(e) =>
                      setPolicyTerms((p) => ({
                        ...p,
                        roomRentLimitPerDayInr:
                          e.target.value === '' ? '' : Number(e.target.value),
                      }))
                    }
                    placeholder="Leave blank to test missing"
                    className="w-full px-2.5 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    ICU Coverage Limit / Day (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={policyTerms.icuCoverageLimitPerDayInr}
                    onChange={(e) =>
                      setPolicyTerms((p) => ({
                        ...p,
                        icuCoverageLimitPerDayInr:
                          e.target.value === '' ? '' : Number(e.target.value),
                      }))
                    }
                    placeholder="e.g. 10000"
                    className="w-full px-2.5 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Single Private Room Eligible
                  </label>
                  <select
                    value={policyTerms.singlePrivateRoomEligible}
                    onChange={(e) =>
                      setPolicyTerms((p) => ({
                        ...p,
                        singlePrivateRoomEligible: e.target.value as 'Yes' | 'No' | 'Unknown',
                      }))
                    }
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                    <option value="Unknown">Unknown (Requires Verification)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Room Category Eligibility
                  </label>
                  <select
                    value={policyTerms.roomCategoryEligibility}
                    onChange={(e) =>
                      setPolicyTerms((p) => ({ ...p, roomCategoryEligibility: e.target.value }))
                    }
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="Up to General / Shared Ward">Up to General / Shared Ward</option>
                    <option value="Up to Semi-Private Room">Up to Semi-Private Room</option>
                    <option value="Any Non-Suite Room (Up to Private / Single Occupancy)">
                      Any Non-Suite Room (Up to Private / Single Occupancy)
                    </option>
                    <option value="Any Room Including Suite">Any Room Including Suite</option>
                    <option value="Not Specified">Not Specified (Missing)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Co-payment (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={policyTerms.copaymentPercent}
                    onChange={(e) =>
                      setPolicyTerms((p) => ({
                        ...p,
                        copaymentPercent: e.target.value === '' ? '' : Number(e.target.value),
                      }))
                    }
                    placeholder="0"
                    className="w-full px-2.5 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Deductible (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={policyTerms.deductibleInr}
                    onChange={(e) =>
                      setPolicyTerms((p) => ({
                        ...p,
                        deductibleInr: e.target.value === '' ? '' : Number(e.target.value),
                      }))
                    }
                    placeholder="0"
                    className="w-full px-2.5 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Proportionate Deduction Clause (Applied Only If Supported by Policy Wording)
                  </label>
                  <select
                    value={policyTerms.proportionateDeductionClause}
                    onChange={(e) =>
                      setPolicyTerms((p) => ({
                        ...p,
                        proportionateDeductionClause: e.target
                          .value as ProportionateClauseOption,
                      }))
                    }
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="None / Not Applicable">None / Not Applicable</option>
                    <option value="Proportionate Deduction Applies (Per Policy Wording)">
                      Proportionate Deduction Applies (Per Policy Wording)
                    </option>
                    <option value="Unknown / Verify Policy Wording">
                      Unknown / Verify Policy Wording
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Est. Non-Room Medical Bill (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    value={policyTerms.nonRoomMedicalEstimateInr}
                    onChange={(e) =>
                      setPolicyTerms((p) => ({
                        ...p,
                        nonRoomMedicalEstimateInr: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full px-2.5 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div className="sm:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Sub-limits (Entered Wording)
                    </label>
                    <input
                      type="text"
                      value={policyTerms.subLimitsNote}
                      onChange={(e) =>
                        setPolicyTerms((p) => ({ ...p, subLimitsNote: e.target.value }))
                      }
                      placeholder="e.g. 1% SI room cap / cataract sub-limit"
                      className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Policy Exclusions
                    </label>
                    <input
                      type="text"
                      value={policyTerms.policyExclusionsNote}
                      onChange={(e) =>
                        setPolicyTerms((p) => ({ ...p, policyExclusionsNote: e.target.value }))
                      }
                      placeholder="e.g. Non-medical consumables / suites"
                      className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Room Rent Impact Calculator (5 cols) */}
            <div className="lg:col-span-5 bg-white/90 backdrop-blur-sm border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-sky-600" />
                  4. Room Rent Impact Calculator
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Estimates room rent coverage, co-pay, deductible, and policy-specific proportionate
                  impact over {stayDays} {stayDays === 1 ? 'day' : 'days'}.
                </p>
              </div>

              {!impact.calculationComplete ? (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2 text-xs text-amber-950">
                  <div className="font-bold">Coverage cannot be confirmed.</div>
                  <p>
                    A valid daily {selectedRoom.isCriticalCare ? 'ICU' : 'room rent'} limit is
                    missing from the entered policy terms. Enter the policy room rent cap on the
                    left to compute eligible vs non-covered room rent.
                  </p>
                  <div className="pt-2 border-t border-amber-200 flex justify-between font-semibold">
                    <span>Estimated Total Accommodation Cost:</span>
                    <span className="font-mono tabular-nums">
                      {formatInr(impact.estimatedTotalAccommodationInr)}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 text-xs">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                      <div className="text-[11px] text-slate-500">Hospital Daily Rent</div>
                      <div className="text-base font-mono tabular-nums font-bold text-slate-900">
                        {formatInr(impact.dailyRoomRentInr)}
                      </div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                      <div className="text-[11px] text-slate-500">Policy Daily Limit</div>
                      <div className="text-base font-mono tabular-nums font-bold text-sky-800">
                        {formatInr(impact.policyDailyLimitInr)}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <div className="flex justify-between text-slate-700">
                      <span>Estimated Eligible Room Rent ({stayDays}d)</span>
                      <span className="font-mono tabular-nums font-semibold text-emerald-700">
                        {formatInr(impact.estimatedEligibleRoomRentInr)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-700">
                      <span>Estimated Non-Covered Room Rent</span>
                      <span className="font-mono tabular-nums font-semibold text-rose-700">
                        {formatInr(impact.estimatedNonCoveredRoomRentInr)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-700">
                      <span>Applicable Co-payment ({policyTerms.copaymentPercent || 0}%)</span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        {formatInr(impact.estimatedCopayInr)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-700">
                      <span>Applicable Deductible</span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        {formatInr(impact.estimatedDeductibleInr)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-700">
                      <span>
                        Potential Proportionate Deduction{' '}
                        <span className="text-[10px] text-slate-500">
                          (
                          {policyTerms.proportionateDeductionClause ===
                          'Proportionate Deduction Applies (Per Policy Wording)'
                            ? 'per entered policy wording'
                            : 'not applied'}
                          )
                        </span>
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-amber-800">
                        {formatInr(impact.estimatedProportionateDeductionInr)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Est. Uncovered Housekeeping & Other Charges</span>
                      <span className="font-mono tabular-nums">
                        {formatInr(
                          (selectedRoom.housekeepingChargesPerDayInr +
                            selectedRoom.otherChargesPerDayInr) *
                            stayDays
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">
                        Estimated Total Accommodation Cost
                      </span>
                      <span className="font-mono tabular-nums font-bold text-slate-900">
                        {formatInr(impact.estimatedTotalAccommodationInr)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between bg-sky-50 border border-sky-200 rounded-xl px-3 py-2.5">
                      <span className="font-bold text-sky-950">
                        Estimated Patient Payable Amount
                      </span>
                      <span className="text-base font-mono tabular-nums font-bold text-rose-700">
                        {formatInr(impact.estimatedPatientPayableInr)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] text-slate-600 leading-relaxed flex items-start gap-2">
                <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <span>
                  Actual claim deductions depend strictly on your policy wording, insurer rules,
                  approved clinical treatment, and final TPA adjudication. SwasthyaFlow does{' '}
                  <strong>not</strong> apply a universal proportionate deduction formula unless the
                  clause is explicitly present in your entered policy wording.
                </span>
              </div>
            </div>
          </div>

          {/* Row 3: Smart Room Recommendation Panel (Non-clinical, never auto-books) */}
          <div className="bg-white/90 backdrop-blur-sm border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-sky-600" />
                  5. Smart Room Recommendation (Financial Guidance Only)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ranks non-critical available rooms by budget, entered policy cap, and stay
                  duration. Never selects or books a bed automatically.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div>
                  <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                    Preference
                  </label>
                  <select
                    value={preferenceTier}
                    onChange={(e) =>
                      setPreferenceTier(
                        e.target.value as
                          | 'Economical / Shared'
                          | 'Semi-Private Twin'
                          | 'Single Private AC'
                          | 'Critical Care (Medical Team Decided)'
                      )
                    }
                    className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="Economical / Shared">Economical / Shared</option>
                    <option value="Semi-Private Twin">Semi-Private Twin</option>
                    <option value="Single Private AC">Single Private AC</option>
                    <option value="Critical Care (Medical Team Decided)">
                      Critical Care (Medical Team Decided)
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                    Daily Room Budget (₹)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    step={500}
                    value={dailyBudgetInr}
                    onChange={(e) => setDailyBudgetInr(Math.max(0, Number(e.target.value) || 0))}
                    className="w-28 px-2.5 py-1.5 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
            </div>

            {preferenceTier === 'Critical Care (Medical Team Decided)' && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-950 flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  <strong>No Clinical Decisions by AI:</strong> Critical-care accommodation (ICU,
                  HDU, CCU, NICU, PICU, SICU, Isolation) is determined solely by the treating
                  medical team. Financial comparisons are shown for standard wards only; consult your
                  doctor for ICU/HDU admission orders.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Card 1: Lowest-Cost Available Option */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    Lowest-Cost Available Option
                  </div>
                  {smartRecommendations.lowestCostOption ? (
                    <>
                      <div className="text-sm font-bold text-slate-900">
                        {smartRecommendations.lowestCostOption.room.id}
                      </div>
                      <div className="text-xs text-slate-600">
                        {smartRecommendations.lowestCostOption.room.occupancyType} ·{' '}
                        {smartRecommendations.lowestCostOption.room.availabilityStatus}
                      </div>
                      <div className="pt-2 space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Daily Rent:</span>
                          <span className="font-mono font-bold text-slate-900">
                            {formatInr(
                              smartRecommendations.lowestCostOption.room.dailyRoomRentInr
                            )}
                            /d
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Diff vs Current Room:</span>
                          <span className="font-mono font-semibold text-emerald-700">
                            {formatInr(
                              (smartRecommendations.lowestCostOption.impact
                                .estimatedTotalAccommodationInr ?? 0) -
                                impact.estimatedTotalAccommodationInr
                            )}
                          </span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-slate-500">No available option found.</div>
                  )}
                </div>
                {smartRecommendations.lowestCostOption && (
                  <button
                    type="button"
                    onClick={() =>
                      handleSelectRoom(smartRecommendations.lowestCostOption!.room.id)
                    }
                    className="w-full py-2 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
                  >
                    Preview This Room
                  </button>
                )}
              </div>

              {/* Card 2: Option Within Entered Insurance Limit */}
              <div className="bg-sky-50/60 border border-sky-200 rounded-xl p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-sky-800">
                    Within Entered Policy Limit
                  </div>
                  {smartRecommendations.bestWithinPolicyOption ? (
                    <>
                      <div className="text-sm font-bold text-slate-900">
                        {smartRecommendations.bestWithinPolicyOption.room.id}
                      </div>
                      <div className="text-xs text-slate-600">
                        {smartRecommendations.bestWithinPolicyOption.room.occupancyType} ·{' '}
                        {smartRecommendations.bestWithinPolicyOption.room.availabilityStatus}
                      </div>
                      <div className="pt-2 space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Daily Rent:</span>
                          <span className="font-mono font-bold text-sky-900">
                            {formatInr(
                              smartRecommendations.bestWithinPolicyOption.room.dailyRoomRentInr
                            )}
                            /d
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Est. Stay Savings vs Current:</span>
                          <span className="font-mono font-semibold text-emerald-700">
                            {impact.estimatedPatientPayableInr !== null &&
                            smartRecommendations.bestWithinPolicyOption.impact
                              .estimatedPatientPayableInr !== null
                              ? formatInr(
                                  impact.estimatedPatientPayableInr -
                                    smartRecommendations.bestWithinPolicyOption.impact
                                      .estimatedPatientPayableInr
                                )
                              : 'Verify policy'}
                          </span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-amber-900">
                      Coverage cannot be confirmed or no available room matches the entered policy
                      limit. Review policy fields above.
                    </div>
                  )}
                </div>
                {smartRecommendations.bestWithinPolicyOption && (
                  <button
                    type="button"
                    onClick={() =>
                      handleSelectRoom(smartRecommendations.bestWithinPolicyOption!.room.id)
                    }
                    className="w-full py-2 rounded-lg bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 cursor-pointer"
                  >
                    Preview This Room
                  </button>
                )}
              </div>

              {/* Card 3: Other Available Options Within Budget */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  Other Available Options (≤ {formatInr(dailyBudgetInr)}/d)
                </div>
                {smartRecommendations.otherAvailableOptions.length > 0 ? (
                  <div className="space-y-2">
                    {smartRecommendations.otherAvailableOptions.map((opt) => (
                      <div
                        key={opt.room.id}
                        className="bg-white border border-slate-200 rounded-lg p-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">{opt.room.id}</div>
                          <div className="text-[11px] text-slate-500">
                            {formatInr(opt.room.dailyRoomRentInr)}/d ·{' '}
                            {opt.evaluation.indicator ===
                            'Eligible according to entered policy details'
                              ? 'Eligible'
                              : opt.evaluation.indicator}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSelectRoom(opt.room.id)}
                          className="px-2.5 py-1 rounded-md border border-slate-300 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 shrink-0 cursor-pointer"
                        >
                          Select
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Increase daily room budget above to see additional available options.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: ROOM COMPARISON TOOL                                           */}
      {/* ===================================================================== */}
      {activeTab === 'comparison' && (
        <div className="space-y-6">
          {/* Side-by-Side Up to 3 Selected Rooms */}
          <div className="bg-white/90 backdrop-blur-sm border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Scale className="w-4 h-4 text-sky-600" />
                  Side-by-Side Room Comparison (Select Up to 3 Categories)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Comparing {stayDays}-day estimated stay at {selectedHospital.name} under{' '}
                  {policyTerms.policyName || 'entered policy terms'}.
                </p>
              </div>
              <span className="text-xs font-mono font-semibold text-sky-800 bg-sky-50 border border-sky-200 px-3 py-1 rounded-lg">
                {compareSelection.length} of 3 Selected
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {compareSelection.map((catId) => {
                const entry = evaluatedCatalog.find((e) => e.room.id === catId);
                if (!entry) return null;
                const { room, evaluation, impact: roomImpact } = entry;
                return (
                  <div
                    key={room.id}
                    className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[10px] font-bold uppercase text-slate-400">
                            {room.group}
                          </div>
                          <div className="text-sm font-bold text-slate-900">{room.id}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleCompare(room.id)}
                          className="text-[11px] text-rose-700 hover:underline cursor-pointer shrink-0"
                        >
                          Remove
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${getAvailabilityBadgeClasses(
                            room.availabilityStatus
                          )}`}
                        >
                          {room.availabilityStatus}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${getEligibilityBadgeClasses(
                            evaluation.indicator
                          )}`}
                        >
                          {evaluation.verdict}
                        </span>
                      </div>

                      <div className="pt-2 space-y-1 text-xs border-t border-slate-200">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Occupancy:</span>
                          <span className="font-medium text-slate-800">{room.occupancyType}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Daily Rent:</span>
                          <span className="font-mono tabular-nums font-bold text-slate-900">
                            {formatInr(room.dailyRoomRentInr)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Stay Est. ({stayDays}d):</span>
                          <span className="font-mono tabular-nums font-semibold text-slate-900">
                            {formatInr(roomImpact.estimatedTotalAccommodationInr)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Patient Payable Est.:</span>
                          <span className="font-mono tabular-nums font-bold text-rose-700">
                            {roomImpact.estimatedPatientPayableInr !== null
                              ? formatInr(roomImpact.estimatedPatientPayableInr)
                              : 'Cannot confirm'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        handleSelectRoom(room.id);
                        setActiveTab('planner');
                      }}
                      className="w-full py-2 rounded-lg bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 cursor-pointer"
                    >
                      Select {room.id}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Filter Bar + Full 7-Column Comparison Table */}
          <div className="bg-white/90 backdrop-blur-sm border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <Filter className="w-4 h-4 text-sky-600" />
                Filter & Compare All 18 Room Categories
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={compSortLowestPrice}
                  onChange={(e) => setCompSortLowestPrice(e.target.checked)}
                  className="accent-sky-700"
                />
                Sort by Lowest Price First
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Room Category</label>
                <select
                  value={compGroupFilter}
                  onChange={(e) => setCompGroupFilter(e.target.value as 'All' | RoomGroup)}
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="All">All Categories</option>
                  {ROOM_GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Room Occupancy</label>
                <select
                  value={compOccupancyFilter}
                  onChange={(e) =>
                    setCompOccupancyFilter(e.target.value as 'All' | 'Single' | 'Multi-Bed')
                  }
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="All">All Occupancy Types</option>
                  <option value="Single">Single Occupancy (1 Bed)</option>
                  <option value="Multi-Bed">Multi-Bed / Shared (2+ Beds)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Insurance Eligibility
                </label>
                <select
                  value={compEligibilityFilter}
                  onChange={(e) =>
                    setCompEligibilityFilter(
                      e.target.value as
                        | 'All'
                        | 'Eligible'
                        | 'Not Within Limit'
                        | 'Missing / Verify'
                    )
                  }
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="All">All Eligibility States</option>
                  <option value="Eligible">Eligible according to entered policy</option>
                  <option value="Not Within Limit">Not within entered limit</option>
                  <option value="Missing / Verify">Missing / Manual verification</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Availability</label>
                <select
                  value={compAvailabilityFilter}
                  onChange={(e) =>
                    setCompAvailabilityFilter(e.target.value as 'All' | RoomAvailabilityStatus)
                  }
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="All">All Availability States</option>
                  <option value="Available">Available</option>
                  <option value="Limited">Limited</option>
                  <option value="Unavailable (Demo Occupied)">Unavailable (Demo Occupied)</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Compare</th>
                    <th className="py-2.5 px-3 font-semibold">Room Type</th>
                    <th className="py-2.5 px-3 font-semibold">Occupancy</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Daily Rent</th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Est. Cost ({stayDays}d)
                    </th>
                    <th className="py-2.5 px-3 font-semibold">Insurance Room Eligibility</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Patient Payable</th>
                    <th className="py-2.5 px-3 font-semibold">Availability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {comparisonRows.map(({ room, evaluation, impact: roomImpact }) => {
                    const checked = compareSelection.includes(room.id);
                    return (
                      <tr key={room.id} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleCompare(room.id)}
                            aria-label={`Compare ${room.id}`}
                            className="accent-sky-700 cursor-pointer"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <button
                            type="button"
                            onClick={() => {
                              handleSelectRoom(room.id);
                              setActiveTab('planner');
                            }}
                            className="font-semibold text-sky-800 hover:underline text-left cursor-pointer"
                          >
                            {room.id}
                          </button>
                          <div className="text-[11px] text-slate-500">{room.group}</div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{room.occupancyType}</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-right font-semibold text-slate-900">
                          {formatInr(room.dailyRoomRentInr)}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-800">
                          {formatInr(roomImpact.estimatedTotalAccommodationInr)}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${getEligibilityBadgeClasses(
                              evaluation.indicator
                            )}`}
                          >
                            {evaluation.indicator}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-right font-bold text-rose-700">
                          {roomImpact.estimatedPatientPayableInr !== null
                            ? formatInr(roomImpact.estimatedPatientPayableInr)
                            : 'Cannot confirm'}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${getAvailabilityBadgeClasses(
                              room.availabilityStatus
                            )}`}
                          >
                            {room.availabilityStatus}
                          </span>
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

      {/* ===================================================================== */}
      {/* TAB 3: PATIENT ADMISSION FORM & ROOM DOCUMENTATION                    */}
      {/* ===================================================================== */}
      {activeTab === 'admission' && (
        <div className="space-y-6">
          {roomSelectionConfirmedNotice && (
            <div className="bg-sky-50 border border-sky-200 rounded-xl p-3.5 text-xs text-sky-950 flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-sky-700 shrink-0" />
              <span>{roomSelectionConfirmedNotice}</span>
            </div>
          )}

          {lastSavedAdmissionId && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-950">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                <span>
                  Admission <strong className="font-mono">{lastSavedAdmissionId}</strong> saved
                  with room assignment <strong>{selectedRoom.id}</strong> and synced to browser
                  storage & dashboard KPIs.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('dashboard')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold hover:bg-emerald-800 cursor-pointer"
                >
                  View Updated Dashboard →
                </button>
              </div>
            </div>
          )}

          {formErrors.length > 0 && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 space-y-1 text-xs text-rose-900">
              <div className="font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-700" />
                Please resolve the following admission validation errors:
              </div>
              <ul className="list-disc pl-5 space-y-0.5">
                {formErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Patient Admission Form (7 cols) */}
            <form
              onSubmit={handleRequestAdmissionSave}
              className="lg:col-span-7 bg-white/90 backdrop-blur-sm border border-slate-200 rounded-2xl p-5 space-y-4"
            >
              <div className="border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-sky-600" />
                  6. Patient Admission Form (Synthetic Demo Identifiers Only)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Captures patient, clinical admission, selected hospital room, and insurer/TPA
                  pre-authorisation details.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Patient Demo ID *
                  </label>
                  <input
                    type="text"
                    value={patientDemoId}
                    onChange={(e) => setPatientDemoId(e.target.value)}
                    className="w-full px-3 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Patient Name *
                  </label>
                  <input
                    type="text"
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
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
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      className="w-full px-3 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Gender *</label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')}
                      className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Contact Information (Optional Demo)
                  </label>
                  <input
                    type="text"
                    value={contactDemo}
                    onChange={(e) => setContactDemo(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Hospital *</label>
                  <select
                    value={selectedHospitalId}
                    onChange={(e) => setSelectedHospitalId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    {DEMO_HOSPITALS.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Department *</label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Treating Doctor *
                  </label>
                  <input
                    type="text"
                    value={treatingDoctor}
                    onChange={(e) => setTreatingDoctor(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Admission Type *
                  </label>
                  <select
                    value={admissionType}
                    onChange={(e) => setAdmissionType(e.target.value as 'Emergency' | 'Planned')}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="Planned">Planned</option>
                    <option value="Emergency">Emergency</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Admission Date *
                  </label>
                  <input
                    type="date"
                    value={checkInDate}
                    onChange={(e) => setCheckInDate(e.target.value)}
                    className="w-full px-3 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Expected Discharge Date *
                  </label>
                  <input
                    type="date"
                    value={expectedDischargeDate}
                    onChange={(e) => setExpectedDischargeDate(e.target.value)}
                    className="w-full px-3 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Diagnosis *</label>
                  <input
                    type="text"
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Procedure *</label>
                  <input
                    type="text"
                    value={procedure}
                    onChange={(e) => setProcedure(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Selected Room Type *
                  </label>
                  <select
                    value={selectedRoomCategory}
                    onChange={(e) => handleSelectRoom(e.target.value as RoomCategoryName)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium"
                  >
                    {hospitalRooms.map((rm) => (
                      <option key={rm.id} value={rm.id}>
                        {rm.id} ({formatInr(rm.dailyRoomRentInr)}/d · {rm.availabilityStatus})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Insurance Provider *
                  </label>
                  <input
                    type="text"
                    value={policyTerms.insurerName}
                    onChange={(e) =>
                      setPolicyTerms((p) => ({ ...p, insurerName: e.target.value }))
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Fictional Demo Policy Number *
                  </label>
                  <input
                    type="text"
                    value={policyTerms.policyNumber}
                    onChange={(e) =>
                      setPolicyTerms((p) => ({ ...p, policyNumber: e.target.value }))
                    }
                    className="w-full px-3 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">TPA Name</label>
                  <input
                    type="text"
                    value={policyTerms.tpaName}
                    onChange={(e) =>
                      setPolicyTerms((p) => ({ ...p, tpaName: e.target.value }))
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Pre-authorisation Status
                  </label>
                  <select
                    value={preAuthStatus}
                    onChange={(e) =>
                      setPreAuthStatus(
                        e.target.value as
                          | 'Not Initiated'
                          | 'Requested'
                          | 'Approved'
                          | 'Query Raised'
                      )
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="Not Initiated">Not Initiated</option>
                    <option value="Requested">Requested</option>
                    <option value="Approved">Approved</option>
                    <option value="Query Raised">Query Raised</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={createLinkedClaim}
                  onChange={(e) => setCreateLinkedClaim(e.target.checked)}
                  className="accent-sky-700"
                />
                Also create a linked claim record in the live SwasthyaFlow claim queue
              </label>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 cursor-pointer"
              >
                <ClipboardCheck className="w-4 h-4" />
                Review & Confirm Room Admission
              </button>
            </form>

            {/* Right 5 cols: Room & Claim Documentation Checklist + Upload */}
            <div className="lg:col-span-5 bg-white/90 backdrop-blur-sm border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <FileCheck2 className="w-4 h-4 text-sky-600" />
                    7. Room & Claim Documentation
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Associate admission, room allocation, policy, and billing records.
                  </p>
                </div>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border shrink-0 ${
                    draftMissingDocs.length === 0
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {draftMissingDocs.length === 0
                    ? 'All 6 Attached'
                    : `${draftMissingDocs.length} Missing`}
                </span>
              </div>

              <div className="space-y-2.5">
                {draftDocuments.map((doc) => (
                  <div
                    key={doc.id}
                    className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                      doc.attached
                        ? 'bg-emerald-50/50 border-emerald-200'
                        : 'bg-amber-50/50 border-amber-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span className="truncate">{doc.label}</span>
                      </div>
                      <div className="text-[11px] text-slate-600 truncate mt-0.5">
                        {doc.attached
                          ? `Attached: ${doc.fileName} (${doc.uploadedAt})`
                          : 'Missing document — upload below for readiness'}
                      </div>
                    </div>

                    <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0">
                      <Upload className="w-3 h-3" />
                      {doc.attached ? 'Replace' : 'Upload'}
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0] ?? null;
                          handleDraftDocumentUpload(doc.id, file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                ))}
              </div>

              {draftMissingDocs.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-950">
                  <strong>Missing Documents Alert:</strong>{' '}
                  {draftMissingDocs.map((d) => d.label).join(', ')}. You can still save pre-admission
                  and upload Discharge Summary / Final Bill prior to claim settlement.
                </div>
              )}
            </div>
          </div>

          {/* Saved Room Admissions Table & Documentation Manager */}
          <div className="bg-white/90 backdrop-blur-sm border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Saved Room & Admission Records (Synthetic Demo Queue)
                </h3>
                <p className="text-xs text-slate-500">
                  Select any admission record to inspect or attach post-discharge billing documents.
                </p>
              </div>
              <span className="text-xs font-mono text-slate-600">
                {roomAdmissions.length} Admissions
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Admission ID</th>
                    <th className="py-2.5 px-3 font-semibold">Patient</th>
                    <th className="py-2.5 px-3 font-semibold">Hospital & Room</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Stay</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Est. Accommodation</th>
                    <th className="py-2.5 px-3 font-semibold">Policy Eligibility</th>
                    <th className="py-2.5 px-3 font-semibold">Docs</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {roomAdmissions.map((adm) => {
                    const missingCount = adm.documents.filter((d) => !d.attached).length;
                    const active = selectedSavedAdmission?.id === adm.id;
                    return (
                      <tr
                        key={adm.id}
                        onClick={() => setSelectedSavedAdmissionId(adm.id)}
                        className={`cursor-pointer ${
                          active ? 'bg-sky-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2.5 px-3 font-mono font-semibold text-sky-800">
                          {adm.id}
                          {adm.linkedClaimId && (
                            <div className="text-[10px] text-slate-500">{adm.linkedClaimId}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{adm.patientName}</div>
                          <div className="text-[11px] text-slate-500">
                            {adm.patientDemoId} · {adm.admissionType}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-slate-900">{adm.roomCategory}</div>
                          <div className="text-[11px] text-slate-500">
                            {adm.hospitalName} · {adm.demoRoomNumber}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">{adm.stayDays}d</td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900">
                          {formatInr(adm.totalEstimatedAccommodationInr)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{adm.eligibilityVerdict}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                              missingCount === 0
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {missingCount === 0 ? 'Complete' : `${missingCount} Missing`}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {selectedSavedAdmission && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-900">
                    Document Attachments for {selectedSavedAdmission.id} —{' '}
                    {selectedSavedAdmission.patientName} ({selectedSavedAdmission.roomCategory})
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {selectedSavedAdmission.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="bg-white border border-slate-200 rounded-lg p-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 truncate">{doc.label}</div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {doc.attached ? doc.fileName : 'Missing'}
                        </div>
                      </div>
                      <label className="px-2 py-1 rounded border border-slate-300 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0">
                        {doc.attached ? 'Update' : 'Upload'}
                        <input
                          type="file"
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0] ?? null;
                            handleSavedAdmissionDocUpload(selectedSavedAdmission, doc.id, file);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: ROOM & COVERAGE DASHBOARD (8 KPIs + 5 CHARTS)                  */}
      {/* ===================================================================== */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="bg-sky-50 border border-sky-200 rounded-xl px-4 py-2.5 text-xs text-sky-950 flex items-center gap-2">
            <Layers className="w-4 h-4 text-sky-700 shrink-0" />
            <span>
              <strong>Synthetic Room & Coverage Analytics:</strong> Metrics below combine simulated
              hospital bed capacity ({dashboardStats.totalSimulatedBeds} demo beds across 18
              categories) and {roomAdmissions.length} synthetic admission records.
            </span>
          </div>

          {/* 8 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white/90 border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] font-medium text-slate-500">Total Occupied Beds</div>
              <div className="text-2xl font-mono tabular-nums font-bold text-slate-900 mt-1">
                {dashboardStats.totalOccupiedBeds}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                of {dashboardStats.totalSimulatedBeds} simulated beds
              </div>
            </div>
            <div className="bg-white/90 border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] font-medium text-slate-500">Available Beds</div>
              <div className="text-2xl font-mono tabular-nums font-bold text-emerald-700 mt-1">
                {dashboardStats.availableBeds}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Across General, ICU & Special</div>
            </div>
            <div className="bg-white/90 border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] font-medium text-slate-500">Room Occupancy Rate</div>
              <div className="text-2xl font-mono tabular-nums font-bold text-sky-800 mt-1">
                {dashboardStats.occupancyRate}%
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Simulated hospital census</div>
            </div>
            <div className="bg-white/90 border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] font-medium text-slate-500">Avg Room Rent / Day</div>
              <div className="text-2xl font-mono tabular-nums font-bold text-slate-900 mt-1">
                {formatInr(dashboardStats.avgRoomRentPerDay)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Active admissions average</div>
            </div>
            <div className="bg-white/90 border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] font-medium text-slate-500">Average Length of Stay</div>
              <div className="text-2xl font-mono tabular-nums font-bold text-slate-900 mt-1">
                {dashboardStats.avgLengthOfStay} days
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Estimated inpatient stay</div>
            </div>
            <div className="bg-white/90 border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] font-medium text-slate-500">
                Est. Accommodation Revenue
              </div>
              <div className="text-2xl font-mono tabular-nums font-bold text-slate-900 mt-1">
                {formatInr(dashboardStats.estimatedAccommodationRevenue)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Room + nursing + ward services
              </div>
            </div>
            <div className="bg-white/90 border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] font-medium text-slate-500">
                Claims w/ Room Limit Warnings
              </div>
              <div className="text-2xl font-mono tabular-nums font-bold text-rose-700 mt-1">
                {dashboardStats.claimsWithRentWarnings}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Above entered daily limit</div>
            </div>
            <div className="bg-white/90 border border-slate-200 rounded-xl p-4">
              <div className="text-[11px] font-medium text-slate-500">
                Requiring Policy Verification
              </div>
              <div className="text-2xl font-mono tabular-nums font-bold text-amber-700 mt-1">
                {dashboardStats.claimsRequiringVerification}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Incomplete or manual check</div>
            </div>
          </div>

          {/* 5 Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chart 1: Room Category Distribution */}
            <div className="bg-white/90 border border-slate-200 rounded-2xl p-5 space-y-4">
              <h4 className="text-sm font-bold text-slate-900">
                1. Room Category Distribution (Simulated Bed Capacity)
              </h4>
              <div className="space-y-3 text-xs">
                {dashboardStats.categoryGroupCounts.map((grp) => {
                  const pct = Math.round(
                    (grp.totalBeds / Math.max(1, dashboardStats.totalSimulatedBeds)) * 100
                  );
                  return (
                    <div key={grp.group} className="space-y-1">
                      <div className="flex justify-between">
                        <span className="font-semibold text-slate-800">
                          {grp.group} ({grp.categoriesCount} types)
                        </span>
                        <span className="font-mono tabular-nums text-slate-700">
                          {grp.totalBeds} beds ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-sky-600 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Chart 2: Occupancy by Room Type */}
            <div className="bg-white/90 border border-slate-200 rounded-2xl p-5 space-y-4">
              <h4 className="text-sm font-bold text-slate-900">
                2. Occupancy by Room Type (Top 10 Simulated Units)
              </h4>
              <div className="space-y-2.5 text-xs">
                {dashboardStats.occupancyByRoomType.map((item) => (
                  <div key={item.name} className="space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-700 truncate pr-2">{item.name}</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                        {item.occupied}/{item.total} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          item.pct >= 90
                            ? 'bg-rose-500'
                            : item.pct >= 75
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${item.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Chart 3: Average Room Rent by Category */}
            <div className="bg-white/90 border border-slate-200 rounded-2xl p-5 space-y-4">
              <h4 className="text-sm font-bold text-slate-900">
                3. Average Daily Room Rent by Category (Base INR Tariff)
              </h4>
              <div className="space-y-2.5 text-xs">
                {dashboardStats.rentComparisonBars.map((rm) => {
                  const pct = Math.min(100, Math.round((rm.dailyRoomRentInr / 16500) * 100));
                  return (
                    <div key={rm.id} className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-slate-700">{rm.id}</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {formatInr(rm.dailyRoomRentInr)}/day
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-600 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Chart 4 & 5: Insurance Eligibility Status + Room-Related Patient Expenditure */}
            <div className="space-y-6">
              <div className="bg-white/90 border border-slate-200 rounded-2xl p-5 space-y-3">
                <h4 className="text-sm font-bold text-slate-900">
                  4. Insurance Eligibility Status Breakdown
                </h4>
                <div className="space-y-2.5 text-xs">
                  {dashboardStats.eligibilityCounts.map((item) => {
                    const pct = Math.round(
                      (item.count / Math.max(1, roomAdmissions.length)) * 100
                    );
                    return (
                      <div key={item.label} className="space-y-1">
                        <div className="flex justify-between">
                          <span className="text-slate-700">{item.label}</span>
                          <span className="font-mono tabular-nums font-semibold text-slate-900">
                            {item.count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${item.color}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white/90 border border-slate-200 rounded-2xl p-5 space-y-3">
                <h4 className="text-sm font-bold text-slate-900">
                  5. Estimated Room-Related Patient Expenditure (Demo Cases)
                </h4>
                <div className="space-y-2.5 text-xs">
                  {dashboardStats.expenditureSeries.map((row) => {
                    const ratio =
                      row.totalAccommodation > 0
                        ? Math.min(
                            100,
                            Math.round((row.patientPayable / row.totalAccommodation) * 100)
                          )
                        : 0;
                    return (
                      <div key={row.id} className="space-y-1">
                        <div className="flex justify-between">
                          <span className="text-slate-700 truncate pr-2">{row.label}</span>
                          <span className="font-mono tabular-nums text-slate-900 shrink-0">
                            <strong className="text-rose-700">
                              {formatInr(row.patientPayable)}
                            </strong>{' '}
                            / {formatInr(row.totalAccommodation)}
                          </span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-rose-500 rounded-full"
                            style={{ width: `${ratio}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog Before Saving Admission & Room Selection */}
      {confirmSaveModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-bold text-slate-900">
                  Confirm Hospital Room & Admission Selection
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  Please verify the selected room category, stay dates, and policy eligibility
                  summary before saving.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Patient:</span>
                <span className="font-semibold text-slate-900">
                  {patientName} ({patientDemoId})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Hospital & Room:</span>
                <span className="font-semibold text-slate-900">
                  {selectedRoom.id} · {selectedRoom.demoRoomNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Stay Duration:</span>
                <span className="font-mono text-slate-900">
                  {checkInDate} → {expectedDischargeDate} ({stayDays}d)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Est. Accommodation Cost:</span>
                <span className="font-mono font-bold text-slate-900">
                  {formatInr(impact.estimatedTotalAccommodationInr)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Policy Eligibility:</span>
                <span className="font-semibold text-sky-800">{eligibility.verdict}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmSaveModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAdmissionSave}
                className="px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 cursor-pointer"
              >
                Confirm & Save Admission
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
