/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Download,
  Eye,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Truck,
  UserCheck,
  Users,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { Employee, Vehicle } from "../types/officer";
import {
  isElectricTractorVehicle,
  isTractorVehicle,
  isTrailerVehicle,
  getVehicleTypeDisplayLabel,
} from "../utils/vehicleHelpers";
import { isDriverRole } from "../data/officerData";
import { useAuth } from "../contexts/AuthContext";
import {
  MH_SHIFTS,
  MH_TEAMS,
  MhEquipmentCheckAssignmentRecord,
  MhEquipmentCheckItem,
  MhEquipmentCheckStatus,
  deleteMhEquipmentCheckFromCloud,
  fetchMhDailyDutiesOnce,
  fetchMhEquipmentChecksOnce,
  loadCachedMhEquipmentChecks,
  saveMhEquipmentCheckToCloud,
  saveMhEquipmentChecksBatchToCloud,
  subscribeToMhEquipmentChecks,
} from "../services/forkliftDataService";
import {
  appendWmsActivityLog,
  getActiveRecorderDisplay,
} from "../services/authWorkforceService";

interface EquipmentCheckManagementProps {
  vehicles: Vehicle[];
  employees: Employee[];
  onNavigateToFixFlush?: () => void;
}

interface EquipmentChecklistTemplate {
  code: string;
  label: string;
  detail: string;
}

const TRACTOR_EQUIPMENT_ITEMS: EquipmentChecklistTemplate[] = [
  {
    code: "tr_hitch",
    label: "1. หัวลาก / ตะขอลากจูง & สลักล็อก",
    detail: "สลักล็อกแน่นหนา ไม่คดงอ ไม่แตกร้าว ล็อกหางลากได้สนิท",
  },
  {
    code: "tr_brake",
    label: "2. ระบบเบรกเท้า / เบรกมือ & แรงดันลม",
    detail: "เบรกทำงานปกติ ไม่มีลมรั่ว เบรกมือล็อกอยู่แน่น",
  },
  {
    code: "tr_lights",
    label: "3. ไฟหน้า / ไฟเลี้ยว / ไฟไซเรน & แตร",
    detail: "ไฟสัญญาณติดครบทุกดวง ไฟเตือนหลังคาและแตรดังชัดเจน",
  },
  {
    code: "tr_tires",
    label: "4. สภาพยาง ลมยาง และน็อตล้อรถหัวลาก",
    detail: "ดอกยางไม่ฉีกขาด ลมยางเหมาะสม น็อตล้อครบและแน่น",
  },
  {
    code: "tr_cab",
    label: "5. กระจกมองข้าง / พวงมาลัย & เข็มขัดนิรภัย",
    detail: "กระจกไม่แตก พวงมาลัยบังคับคล่อง เข็มขัดล็อกได้ปกติ",
  },
  {
    code: "tr_fluids",
    label: "6. ของเหลว / แบตเตอรี่ & การรั่วซึมใต้ท้องรถ",
    detail: "น้ำมันเครื่อง/น้ำหล่อเย็น/ไฟแบตเตอรี่ปกติ ไม่มีรอยหยดรั่ว",
  },
  {
    code: "tr_safety",
    label: "7. ถังดับเพลิงประจำรถ & อุปกรณ์ความปลอดภัย",
    detail: "เข็มเกจอยู่ในแถบสีเขียว สลักครบ พร้อมหยิบใช้งาน",
  },
  {
    code: "tr_chocks",
    label: "8. หมอนหนุนล้อ / กรวยยาง & อุปกรณ์ประจำรถ",
    detail: "หมอนหนุนล้อครบ 2 ชิ้น สภาพสมบูรณ์จัดเก็บเรียบร้อย",
  },
];

const TRAILER_EQUIPMENT_ITEMS: EquipmentChecklistTemplate[] = [
  {
    code: "tl_drawbar",
    label: "1. ห่วงลาก / คานลาก / สลักล็อก & โซ่นิรภัย",
    detail: "ห่วงลากไม่ร้าว คานไม่บิดงอ โซ่นิรภัยและสลักล็อกสมบูรณ์",
  },
  {
    code: "tl_hoses",
    label: "2. สายลมเบรก / ข้อต่อลม & สายไฟพ่วง",
    detail: "สายลมไม่แตกกรอบ ข้อต่อสวมแน่นไม่รั่ว สายไฟไม่ขาดเปลือย",
  },
  {
    code: "tl_tires",
    label: "3. สภาพยาง ล้อ และน็อตล้อหางลากทุกเพลา",
    detail: "ยางไม่บวมไม่ฉีก ลมยางปกติ น็อตล้อแน่นครบทุกจุด",
  },
  {
    code: "tl_deck",
    label: "4. พื้นหางลาก / คอกข้าง & โครงสร้างตัวถัง",
    detail: "พื้นไม่ผุทะลุ เสาคอก/โครงเหล็กไม่ร้าว เชื่อมยึดแข็งแรง",
  },
  {
    code: "tl_landing",
    label: "5. ขาตั้งหางลาก / แม่แรงค้ำยัน",
    detail: "หมุนขึ้น-ลงคล่อง ล็อกระดับได้แน่น ไม่ทรุดเอียง",
  },
  {
    code: "tl_suspension",
    label: "6. แหนบ / ช่วงล่าง & ระบบเบรกหางลาก",
    detail: "แหนบไม่หัก ยูโบลท์แน่น ระบบเบรกหางลากทำงานปกติ",
  },
  {
    code: "tl_lights",
    label: "7. ไฟท้าย / ไฟเบรก & แผ่นสะท้อนแสง",
    detail: "ไฟท้าย/ไฟเลี้ยว/ไฟเบรกติดครบ แผ่นสะท้อนแสงมองเห็นชัด",
  },
  {
    code: "tl_lashing",
    label: "8. อุปกรณ์ยึดรัดสินค้า (สายรัด / โซ่ / ไม้หมอน)",
    detail: "สายรัดไม่เปื่อยขาด ตะขอและสเตย์ล็อกครบพร้อมใช้งาน",
  },
];

function getTodayYmd(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function getYesterdayYmd(baseYmd?: string): string {
  const parsed = baseYmd ? new Date(`${baseYmd}T12:00:00`) : new Date();
  if (Number.isNaN(parsed.getTime())) return getTodayYmd();
  parsed.setDate(parsed.getDate() - 1);
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(
    parsed.getDate()
  ).padStart(2, "0")}`;
}

function getNowTimestamp(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes()
  ).padStart(2, "0")}`;
}

function buildEquipmentCheckItemsForAssignment(
  tractorId?: string,
  trailerIds: string[] = [],
  existingItems: MhEquipmentCheckItem[] = []
): MhEquipmentCheckItem[] {
  const existingMap = new Map<string, MhEquipmentCheckItem>();
  existingItems.forEach((it) => existingMap.set(it.id, it));

  const items: MhEquipmentCheckItem[] = [];

  if (tractorId) {
    TRACTOR_EQUIPMENT_ITEMS.forEach((tpl) => {
      const id = `tractor_${tractorId}_${tpl.code}`;
      const prev = existingMap.get(id);
      items.push({
        id,
        targetType: "tractor",
        vehicleId: tractorId,
        label: tpl.label,
        detail: tpl.detail,
        status: prev?.status || "Pass",
        remark: prev?.remark || "",
      });
    });
  }

  trailerIds.forEach((trailerId) => {
    TRAILER_EQUIPMENT_ITEMS.forEach((tpl) => {
      const id = `trailer_${trailerId}_${tpl.code}`;
      const prev = existingMap.get(id);
      items.push({
        id,
        targetType: "trailer",
        vehicleId: trailerId,
        label: tpl.label,
        detail: tpl.detail,
        status: prev?.status || "Pass",
        remark: prev?.remark || "",
      });
    });
  });

  return items;
}

export function EquipmentCheckManagement({
  vehicles,
  employees,
  onNavigateToFixFlush,
}: EquipmentCheckManagementProps) {
  const { currentUser } = useAuth();

  const [records, setRecords] = useState<MhEquipmentCheckAssignmentRecord[]>(() =>
    loadCachedMhEquipmentChecks()
  );
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayYmd());
  const [activeTab, setActiveTab] = useState<"supervisor" | "operator">("supervisor");
  const [shiftFilter, setShiftFilter] = useState<string>("ALL");
  const [teamFilter, setTeamFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | MhEquipmentCheckStatus>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [operatorViewEmployee, setOperatorViewEmployee] = useState<string>("ME");

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSyncingDuty, setIsSyncingDuty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "info" | "warning";
    text: string;
    showFixFlushCta?: boolean;
  } | null>(null);

  // Supervisor Assign Modal state
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<MhEquipmentCheckAssignmentRecord | null>(null);
  const [formCheckDate, setFormCheckDate] = useState<string>(() => getTodayYmd());
  const [formShift, setFormShift] = useState<string>("กะเช้า");
  const [formTeam, setFormTeam] = useState<string>("ทีม A");
  const [formEmployeeName, setFormEmployeeName] = useState<string>("");
  const [formSupervisorName, setFormSupervisorName] = useState<string>("");
  const [formSupervisorNote, setFormSupervisorNote] = useState<string>("");
  const [formTractorId, setFormTractorId] = useState<string>("");
  const [formTrailerIds, setFormTrailerIds] = useState<string[]>([]);
  const [assignFormError, setAssignFormError] = useState<string>("");

  // Operator Inspection Modal state
  const [inspectingRecord, setInspectingRecord] =
    useState<MhEquipmentCheckAssignmentRecord | null>(null);
  const [inspectItems, setInspectItems] = useState<MhEquipmentCheckItem[]>([]);
  const [inspectMileageKm, setInspectMileageKm] = useState<string>("");
  const [inspectNote, setInspectNote] = useState<string>("");

  // Detail View Modal state
  const [viewingRecord, setViewingRecord] =
    useState<MhEquipmentCheckAssignmentRecord | null>(null);

  // Scoped Firestore subscription window (30 days around selectedDate)
  const queryWindow = useMemo(() => {
    const base = /^\d{4}-\d{2}-\d{2}$/.test(selectedDate) ? selectedDate : getTodayYmd();
    const [y, m, d] = base.split("-").map(Number);
    const startDt = new Date(y, (m || 1) - 1, (d || 1) - 30);
    const endDt = new Date(y, (m || 1) - 1, (d || 1) + 7);
    const fmt = (dt: Date) =>
      `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
        dt.getDate()
      ).padStart(2, "0")}`;
    return { startDate: fmt(startDt), endDate: fmt(endDt) };
  }, [selectedDate]);

  useEffect(() => {
    const unsub = subscribeToMhEquipmentChecks(
      (data) => setRecords(data),
      undefined,
      queryWindow
    );
    return () => unsub();
  }, [queryWindow]);

  useEffect(() => {
    if (!feedback) return;
    const t = setTimeout(() => setFeedback(null), 6000);
    return () => clearTimeout(t);
  }, [feedback]);

  // Active tractors (Diesel & EV) and trailers from live fleet
  const { tractors, trailers, vehicleMap } = useMemo(() => {
    const activeVehicles = vehicles.filter((v) => v.activeStatus !== "Inactive");
    const trList = activeVehicles
      .filter((v) => isTractorVehicle(v))
      .sort((a, b) =>
        (a.vehicleId || "").localeCompare(b.vehicleId || "", undefined, { numeric: true })
      );
    const tlList = activeVehicles
      .filter((v) => isTrailerVehicle(v))
      .sort((a, b) =>
        (a.vehicleId || "").localeCompare(b.vehicleId || "", undefined, { numeric: true })
      );
    const map = new Map<string, Vehicle>();
    vehicles.forEach((v) => {
      if (v.vehicleId) map.set(v.vehicleId.toUpperCase(), v);
      if (v.number) map.set(v.number.toUpperCase(), v);
    });
    return { tractors: trList, trailers: tlList, vehicleMap: map };
  }, [vehicles]);

  // Active employees sorted with Material Handling / Drivers first
  const sortedEmployees = useMemo(() => {
    const active = employees.filter((e) => e.employmentStatus !== "Inactive");
    return [...active].sort((a, b) => {
      const aMh =
        (a.department || "").toLowerCase().includes("material handling") ||
        (a.department || "").toLowerCase().includes("fleet") ||
        isDriverRole(a.role)
          ? 0
          : 1;
      const bMh =
        (b.department || "").toLowerCase().includes("material handling") ||
        (b.department || "").toLowerCase().includes("fleet") ||
        isDriverRole(b.role)
          ? 0
          : 1;
      if (aMh !== bMh) return aMh - bMh;
      return (a.employeeName || "").localeCompare(b.employeeName || "", "th");
    });
  }, [employees]);

  const activeUserDisplay = useMemo(() => {
    const rec = getActiveRecorderDisplay("หัวหน้างาน");
    return {
      employeeId: currentUser?.employeeId || rec.employeeId || "",
      employeeName: currentUser?.employeeName || rec.employeeName || "หัวหน้างาน",
    };
  }, [currentUser]);

  // Records scoped to selected date
  const dateRecords = useMemo(
    () => records.filter((r) => r.checkDate === selectedDate),
    [records, selectedDate]
  );

  // KPI metrics for selected date
  const kpiStats = useMemo(() => {
    let total = dateRecords.length;
    let passed = 0;
    let pending = 0;
    let defect = 0;
    const tractorSet = new Set<string>();
    const trailerSet = new Set<string>();

    dateRecords.forEach((r) => {
      if (r.status === "Passed") passed += 1;
      else if (r.status === "Defect") defect += 1;
      else pending += 1;

      if (r.tractorId) tractorSet.add(r.tractorId);
      (r.trailerIds || []).forEach((t) => trailerSet.add(t));
    });

    const completed = passed + defect;
    const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      total,
      passed,
      pending,
      defect,
      completed,
      completionPct,
      tractorCount: tractorSet.size,
      trailerCount: trailerSet.size,
    };
  }, [dateRecords]);

  // Filtered records for table & operator list
  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dateRecords.filter((r) => {
      if (shiftFilter !== "ALL" && r.shift !== shiftFilter) return false;
      if (teamFilter !== "ALL" && r.team !== teamFilter) return false;
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (q) {
        const hay = [
          r.assignedEmployeeName,
          r.assignedEmployeeId,
          r.supervisorName,
          r.tractorId,
          r.tractorDescription,
          ...(r.trailerIds || []),
          r.supervisorNote,
          r.team,
          r.shift,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [dateRecords, shiftFilter, teamFilter, statusFilter, searchQuery]);

  // Operator tab filtered records
  const operatorRecords = useMemo(() => {
    if (operatorViewEmployee === "ALL") return filteredRecords;
    const targetName =
      operatorViewEmployee === "ME"
        ? activeUserDisplay.employeeName.trim().toLowerCase()
        : operatorViewEmployee.trim().toLowerCase();
    const targetId =
      operatorViewEmployee === "ME"
        ? activeUserDisplay.employeeId.trim().toLowerCase()
        : "";
    return filteredRecords.filter((r) => {
      const nameMatch = r.assignedEmployeeName.trim().toLowerCase() === targetName;
      const idMatch =
        Boolean(targetId) &&
        Boolean(r.assignedEmployeeId) &&
        r.assignedEmployeeId!.trim().toLowerCase() === targetId;
      return nameMatch || idMatch;
    });
  }, [filteredRecords, operatorViewEmployee, activeUserDisplay]);

  // Unique assigned employees on selected date (for operator dropdown)
  const assignedEmployeesToday = useMemo(() => {
    const set = new Set<string>();
    dateRecords.forEach((r) => {
      if (r.assignedEmployeeName) set.add(r.assignedEmployeeName);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "th"));
  }, [dateRecords]);

  // Open Supervisor Create / Edit Modal
  const openCreateAssignModal = () => {
    setEditingRecord(null);
    setFormCheckDate(selectedDate);
    setFormShift(shiftFilter !== "ALL" ? shiftFilter : "กะเช้า");
    setFormTeam(teamFilter !== "ALL" ? teamFilter : "ทีม A");
    setFormEmployeeName(sortedEmployees[0]?.employeeName || "");
    setFormSupervisorName(activeUserDisplay.employeeName);
    setFormSupervisorNote("");
    setFormTractorId(tractors[0]?.vehicleId || "");
    setFormTrailerIds([]);
    setAssignFormError("");
    setIsAssignModalOpen(true);
  };

  const openEditAssignModal = (rec: MhEquipmentCheckAssignmentRecord) => {
    setEditingRecord(rec);
    setFormCheckDate(rec.checkDate);
    setFormShift(rec.shift || "กะเช้า");
    setFormTeam(rec.team || "ทีม A");
    setFormEmployeeName(rec.assignedEmployeeName);
    setFormSupervisorName(rec.supervisorName || activeUserDisplay.employeeName);
    setFormSupervisorNote(rec.supervisorNote || "");
    setFormTractorId(rec.tractorId || "");
    setFormTrailerIds(Array.isArray(rec.trailerIds) ? [...rec.trailerIds] : []);
    setAssignFormError("");
    setIsAssignModalOpen(true);
  };

  const toggleFormTrailer = (trailerId: string) => {
    setFormTrailerIds((prev) =>
      prev.includes(trailerId) ? prev.filter((id) => id !== trailerId) : [...prev, trailerId]
    );
    if (assignFormError) setAssignFormError("");
  };

  const handleSaveAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    const empName = formEmployeeName.trim();
    const supName = formSupervisorName.trim() || activeUserDisplay.employeeName;

    if (!empName) {
      setAssignFormError("กรุณาเลือกพนักงานผู้รับผิดชอบตรวจสอบ");
      return;
    }
    if (!formTractorId && formTrailerIds.length === 0) {
      setAssignFormError("กรุณาเลือกรถหัวลาก หรือ หางลาก อย่างน้อย 1 คัน");
      return;
    }

    setIsSaving(true);
    try {
      const matchedEmp = employees.find((emp) => emp.employeeName === empName);
      const tractorVeh = formTractorId
        ? vehicleMap.get(formTractorId.toUpperCase())
        : undefined;
      const tractorDesc = formTractorId
        ? tractorVeh
          ? `${tractorVeh.vehicleId} · ${getVehicleTypeDisplayLabel(
              tractorVeh.vehicleType,
              tractorVeh
            )}`
          : formTractorId
        : undefined;

      const trailerDescs = formTrailerIds.map((tId) => {
        const tv = vehicleMap.get(tId.toUpperCase());
        return tv?.description ? `${tId} · ${tv.description}` : tId;
      });

      const nowTs = getNowTimestamp();
      const docId =
        editingRecord?.id ||
        `EQC_${formCheckDate.replace(/-/g, "")}_${Date.now().toString(36)}`;

      // Preserve existing check items if vehicles didn't change, otherwise rebuild keeping matches
      const nextCheckItems = buildEquipmentCheckItemsForAssignment(
        formTractorId || undefined,
        formTrailerIds,
        editingRecord?.checkItems || []
      );

      const record: MhEquipmentCheckAssignmentRecord = {
        id: docId,
        checkDate: formCheckDate,
        shift: formShift,
        team: formTeam,
        assignedEmployeeId: matchedEmp?.employeeId || editingRecord?.assignedEmployeeId,
        assignedEmployeeName: empName,
        supervisorName: supName,
        supervisorNote: formSupervisorNote.trim() || undefined,
        tractorId: formTractorId || undefined,
        tractorDescription: tractorDesc,
        trailerIds: formTrailerIds,
        trailerDescriptions: trailerDescs,
        status: editingRecord?.status || "Pending",
        tractorMileageKm: editingRecord?.tractorMileageKm,
        checkItems: editingRecord?.status && editingRecord.status !== "Pending"
          ? nextCheckItems
          : [],
        inspectorNote: editingRecord?.inspectorNote,
        checkedBy: editingRecord?.checkedBy,
        checkedAt: editingRecord?.checkedAt,
        createdAt: editingRecord?.createdAt || nowTs,
        updatedAt: nowTs,
      };

      setRecords((prev) => [record, ...prev.filter((r) => r.id !== record.id)]);
      setIsAssignModalOpen(false);
      await saveMhEquipmentCheckToCloud(record);

      const vehicleSummary = [
        formTractorId ? `หัวลาก ${formTractorId}` : "",
        formTrailerIds.length > 0 ? `หางลาก ${formTrailerIds.join(", ")}` : "",
      ]
        .filter(Boolean)
        .join(" + ");

      setFeedback({
        type: "success",
        text: `${editingRecord ? "อัปเดต" : "จัดสรร"}งานตรวจเช็คอุปกรณ์ให้ ${empName} (${vehicleSummary}) เรียบร้อยแล้ว`,
      });

      void appendWmsActivityLog({
        module: "Equipment Check",
        sectionId: "fleet_ops",
        reference: formTractorId || formTrailerIds[0] || docId,
        activity: `หัวหน้างาน (${supName}) ${
          editingRecord ? "แก้ไขการจัดสรร" : "มอบหมาย"
        }ตรวจเช็คอุปกรณ์ให้ ${empName}: ${vehicleSummary}`,
        status: "Completed",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteAssignment = async (rec: MhEquipmentCheckAssignmentRecord) => {
    setRecords((prev) => prev.filter((item) => item.id !== rec.id));
    await deleteMhEquipmentCheckFromCloud(rec.id);
    setFeedback({
      type: "info",
      text: `ลบรายการจัดสรรของ ${rec.assignedEmployeeName} (${rec.tractorId || rec.trailerIds.join(", ")}) แล้ว`,
    });
  };

  // Sync tractor drivers directly from Daily Duty Assignment (mh_daily_duty) for selectedDate
  const handleImportFromDailyDuty = async () => {
    setIsSyncingDuty(true);
    try {
      const duties = await fetchMhDailyDutiesOnce({
        startDate: selectedDate,
        endDate: selectedDate,
        forceRefresh: true,
      });
      const dayDuties = duties.filter((d) => d.workingDate === selectedDate);
      if (dayDuties.length === 0) {
        setFeedback({
          type: "warning",
          text: `ไม่พบข้อมูลวางแผนกำลังคนของวันที่ ${selectedDate} — กรุณาจัดสรรในหน้าวางแผนกำลังคน หรือกดเพิ่มการจัดสรรเอง`,
        });
        return;
      }

      const existingKeys = new Set(
        dateRecords.map(
          (r) =>
            `${r.assignedEmployeeName.trim().toLowerCase()}|${(r.tractorId || "").toUpperCase()}`
        )
      );

      const nowTs = getNowTimestamp();
      const toCreate: MhEquipmentCheckAssignmentRecord[] = [];

      dayDuties.forEach((duty, idx) => {
        const vehCode = String(duty.vehicleNumber || "").trim().toUpperCase();
        if (!vehCode || vehCode === "-") return;
        const vehObj = vehicleMap.get(vehCode);
        const isTr = vehObj ? isTractorVehicle(vehObj) : vehCode.startsWith("TT");
        const isTl = vehObj ? isTrailerVehicle(vehObj) : vehCode.startsWith("TTL");
        if (!isTr && !isTl) return;

        const dupKey = `${duty.employeeName.trim().toLowerCase()}|${isTr ? vehCode : ""}`;
        if (existingKeys.has(dupKey)) return;
        existingKeys.add(dupKey);

        toCreate.push({
          id: `EQC_${selectedDate.replace(/-/g, "")}_DUTY_${idx}_${Date.now().toString(36)}`,
          checkDate: selectedDate,
          shift: duty.shift || "กะเช้า",
          team: duty.team || "ทีม A",
          assignedEmployeeId: duty.employeeId,
          assignedEmployeeName: duty.employeeName,
          supervisorName: duty.supervisorName || activeUserDisplay.employeeName,
          supervisorNote: duty.workArea ? `พื้นที่ปฏิบัติงาน: ${duty.workArea}` : undefined,
          tractorId: isTr ? vehCode : undefined,
          tractorDescription:
            isTr && vehObj
              ? `${vehObj.vehicleId} · ${getVehicleTypeDisplayLabel(vehObj.vehicleType, vehObj)}`
              : isTr
              ? vehCode
              : undefined,
          trailerIds: isTl ? [vehCode] : [],
          trailerDescriptions: isTl ? [vehObj?.description ? `${vehCode} · ${vehObj.description}` : vehCode] : [],
          status: "Pending",
          checkItems: [],
          createdAt: nowTs,
          updatedAt: nowTs,
        });
      });

      if (toCreate.length === 0) {
        setFeedback({
          type: "info",
          text: `พนักงานขับรถหัวลาก/หางลากจากตารางวางแผนกำลังคนวันที่ ${selectedDate} ถูกจัดสรรครบแล้ว`,
        });
        return;
      }

      setRecords((prev) => [...toCreate, ...prev]);
      await saveMhEquipmentChecksBatchToCloud(toCreate);
      setFeedback({
        type: "success",
        text: `ดึงรายชื่อรถหัวลาก/หางลากจากตารางวางแผนกำลังคนสำเร็จ ${toCreate.length} รายการ (สามารถกดแก้ไขเพื่อผูกหางลากเพิ่มได้)`,
      });
    } finally {
      setIsSyncingDuty(false);
    }
  };

  // Copy yesterday's allocations to selectedDate as fresh Pending jobs
  const handleCopyFromYesterday = async () => {
    const yesterday = getYesterdayYmd(selectedDate);
    setIsSyncingDuty(true);
    try {
      const fetched = await fetchMhEquipmentChecksOnce(false, {
        startDate: yesterday,
        endDate: yesterday,
      });
      const source = fetched.filter((r) => r.checkDate === yesterday);
      if (source.length === 0) {
        setFeedback({
          type: "warning",
          text: `ไม่พบรายการจัดสรรของเมื่อวาน (${yesterday})`,
        });
        return;
      }

      const existingEmpKeys = new Set(
        dateRecords.map(
          (r) =>
            `${r.assignedEmployeeName.trim().toLowerCase()}|${(r.tractorId || "").toUpperCase()}|${(
              r.trailerIds || []
            )
              .join(",")
              .toUpperCase()}`
        )
      );

      const nowTs = getNowTimestamp();
      const clones: MhEquipmentCheckAssignmentRecord[] = [];
      source.forEach((src, idx) => {
        const k = `${src.assignedEmployeeName.trim().toLowerCase()}|${(
          src.tractorId || ""
        ).toUpperCase()}|${(src.trailerIds || []).join(",").toUpperCase()}`;
        if (existingEmpKeys.has(k)) return;
        existingEmpKeys.add(k);

        clones.push({
          id: `EQC_${selectedDate.replace(/-/g, "")}_CP_${idx}_${Date.now().toString(36)}`,
          checkDate: selectedDate,
          shift: src.shift,
          team: src.team,
          assignedEmployeeId: src.assignedEmployeeId,
          assignedEmployeeName: src.assignedEmployeeName,
          supervisorName: activeUserDisplay.employeeName,
          supervisorNote: src.supervisorNote,
          tractorId: src.tractorId,
          tractorDescription: src.tractorDescription,
          trailerIds: [...(src.trailerIds || [])],
          trailerDescriptions: src.trailerDescriptions ? [...src.trailerDescriptions] : undefined,
          status: "Pending",
          checkItems: [],
          createdAt: nowTs,
          updatedAt: nowTs,
        });
      });

      if (clones.length === 0) {
        setFeedback({
          type: "info",
          text: `รายการจัดสรรของวันที่ ${selectedDate} มีข้อมูลเหมือนเมื่อวานครบอยู่แล้ว`,
        });
        return;
      }

      setRecords((prev) => [...clones, ...prev]);
      await saveMhEquipmentChecksBatchToCloud(clones);
      setFeedback({
        type: "success",
        text: `คัดลอกการจัดสรรตรวจเช็คอุปกรณ์จากวันที่ ${yesterday} มายัง ${selectedDate} แล้ว ${clones.length} รายการ`,
      });
    } finally {
      setIsSyncingDuty(false);
    }
  };

  // Operator opens checklist modal for an assigned job
  const openInspectionModal = (rec: MhEquipmentCheckAssignmentRecord) => {
    setInspectingRecord(rec);
    setInspectItems(
      buildEquipmentCheckItemsForAssignment(
        rec.tractorId,
        rec.trailerIds || [],
        rec.checkItems || []
      )
    );
    setInspectMileageKm(
      typeof rec.tractorMileageKm === "number" ? String(rec.tractorMileageKm) : ""
    );
    setInspectNote(rec.inspectorNote || "");
  };

  const updateInspectItemStatus = (itemId: string, status: "Pass" | "Fail" | "NA") => {
    setInspectItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, status } : it))
    );
  };

  const updateInspectItemRemark = (itemId: string, remark: string) => {
    setInspectItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, remark } : it))
    );
  };

  const markVehicleItemsAllPass = (targetType: "tractor" | "trailer", vehicleId: string) => {
    setInspectItems((prev) =>
      prev.map((it) =>
        it.targetType === targetType && it.vehicleId === vehicleId
          ? { ...it, status: "Pass" }
          : it
      )
    );
  };

  const handleSubmitInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectingRecord) return;

    setIsSaving(true);
    try {
      const failCount = inspectItems.filter((it) => it.status === "Fail").length;
      const nextStatus: MhEquipmentCheckStatus = failCount > 0 ? "Defect" : "Passed";
      const nowTs = getNowTimestamp();
      const parsedMileage =
        inspectMileageKm.trim() && !Number.isNaN(Number(inspectMileageKm))
          ? Math.max(0, Math.round(Number(inspectMileageKm)))
          : undefined;

      const updated: MhEquipmentCheckAssignmentRecord = {
        ...inspectingRecord,
        status: nextStatus,
        tractorMileageKm: parsedMileage,
        checkItems: inspectItems.map((it) => ({
          ...it,
          remark: it.remark?.trim() || undefined,
        })),
        inspectorNote: inspectNote.trim() || undefined,
        checkedBy: activeUserDisplay.employeeName || inspectingRecord.assignedEmployeeName,
        checkedAt: nowTs,
        updatedAt: nowTs,
      };

      setRecords((prev) => [updated, ...prev.filter((r) => r.id !== updated.id)]);
      setInspectingRecord(null);
      await saveMhEquipmentCheckToCloud(updated);

      const vehicleSummary = [
        updated.tractorId ? `หัวลาก ${updated.tractorId}` : "",
        updated.trailerIds.length > 0 ? `หางลาก ${updated.trailerIds.join(", ")}` : "",
      ]
        .filter(Boolean)
        .join(" + ");

      setFeedback({
        type: failCount > 0 ? "warning" : "success",
        text:
          failCount > 0
            ? `บันทึกผลตรวจเช็คอุปกรณ์ ${vehicleSummary} แล้ว — พบข้อบกพร่อง ${failCount} จุด กรุณาแจ้งซ่อมเพื่อความปลอดภัย`
            : `บันทึกผลตรวจเช็คอุปกรณ์ ${vehicleSummary} ผ่านเกณฑ์พร้อมใช้งานเรียบร้อยแล้ว`,
        showFixFlushCta: failCount > 0 && Boolean(onNavigateToFixFlush),
      });

      void appendWmsActivityLog({
        module: "Equipment Check",
        sectionId: "fleet_ops",
        reference: updated.tractorId || updated.trailerIds[0] || updated.id,
        activity: `ตรวจเช็คอุปกรณ์ (${vehicleSummary}) โดย ${updated.checkedBy} — ${
          failCount > 0 ? `พบข้อบกพร่อง ${failCount} จุด` : "ผ่านเกณฑ์พร้อมใช้งาน"
        }`,
        status: failCount > 0 ? "Attention" : "Completed",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      const fresh = await fetchMhEquipmentChecksOnce(true, queryWindow);
      setRecords(fresh);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleExportExcel = () => {
    const summaryRows = filteredRecords.map((r, idx) => {
      const passCnt = (r.checkItems || []).filter((i) => i.status === "Pass").length;
      const failCnt = (r.checkItems || []).filter((i) => i.status === "Fail").length;
      const totalCnt = (r.checkItems || []).length;
      return {
        ลำดับ: idx + 1,
        วันที่ตรวจ: r.checkDate,
        กะ: r.shift,
        ทีม: r.team,
        พนักงานผู้รับผิดชอบ: r.assignedEmployeeName,
        รหัสพนักงาน: r.assignedEmployeeId || "-",
        รถหัวลาก: r.tractorId || "-",
        หางลาก: (r.trailerIds || []).join(", ") || "-",
        หัวหน้างานผู้จัดสรร: r.supervisorName,
        คำสั่งหัวหน้างาน: r.supervisorNote || "-",
        สถานะการตรวจ:
          r.status === "Passed"
            ? "ตรวจผ่านปกติ"
            : r.status === "Defect"
            ? `พบข้อบกพร่อง (${failCnt} จุด)`
            : "รอตรวจเช็ค",
        จุดที่ผ่าน: totalCnt > 0 ? `${passCnt}/${totalCnt}` : "-",
        เลขไมล์หัวลาก: typeof r.tractorMileageKm === "number" ? r.tractorMileageKm : "-",
        ผู้บันทึกผลตรวจ: r.checkedBy || "-",
        เวลาที่ตรวจเสร็จ: r.checkedAt || "-",
        หมายเหตุผู้ตรวจ: r.inspectorNote || "-",
      };
    });

    const detailRows: Record<string, string | number>[] = [];
    filteredRecords.forEach((r) => {
      (r.checkItems || []).forEach((it) => {
        detailRows.push({
          วันที่ตรวจ: r.checkDate,
          พนักงานผู้รับผิดชอบ: r.assignedEmployeeName,
          ประเภท: it.targetType === "tractor" ? "รถหัวลาก" : "หางลาก",
          รหัสรถ: it.vehicleId,
          รายการตรวจเช็ค: it.label,
          ผลตรวจ: it.status === "Pass" ? "ปกติ" : it.status === "Fail" ? "ชำรุด" : "ไม่เกี่ยว",
          หมายเหตุ: it.remark || "-",
          เวลาตรวจ: r.checkedAt || "-",
        });
      });
    });

    const wb = XLSX.utils.book_new();
    const wsSummary = XLSX.utils.json_to_sheet(
      summaryRows.length > 0 ? summaryRows : [{ แจ้งเตือน: "ไม่พบข้อมูลในเงื่อนไขที่เลือก" }]
    );
    XLSX.utils.book_append_sheet(wb, wsSummary, "สรุปการจัดสรรตรวจอุปกรณ์");
    if (detailRows.length > 0) {
      const wsDetail = XLSX.utils.json_to_sheet(detailRows);
      XLSX.utils.book_append_sheet(wb, wsDetail, "รายละเอียดผลตรวจ");
    }
    XLSX.writeFile(wb, `MH_Equipment_Check_${selectedDate}.xlsx`);
  };

  // Grouping helpers for the Inspection Modal
  const inspectTractorItems = useMemo(
    () => inspectItems.filter((it) => it.targetType === "tractor"),
    [inspectItems]
  );
  const inspectTrailerGroups = useMemo(() => {
    const groups: { trailerId: string; items: MhEquipmentCheckItem[] }[] = [];
    const map = new Map<string, MhEquipmentCheckItem[]>();
    inspectItems
      .filter((it) => it.targetType === "trailer")
      .forEach((it) => {
        const list = map.get(it.vehicleId) || [];
        list.push(it);
        map.set(it.vehicleId, list);
      });
    map.forEach((items, trailerId) => groups.push({ trailerId, items }));
    return groups;
  }, [inspectItems]);

  const inspectFailCount = inspectItems.filter((it) => it.status === "Fail").length;
  const inspectPassCount = inspectItems.filter((it) => it.status === "Pass").length;

  const renderStatusText = (status: MhEquipmentCheckStatus, failCount = 0) => {
    if (status === "Passed") {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
          <CheckCircle2 size={14} className="shrink-0" />
          ตรวจผ่านปกติ
        </span>
      );
    }
    if (status === "Defect") {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400 whitespace-nowrap">
          <AlertTriangle size={14} className="shrink-0" />
          พบข้อบกพร่อง{failCount > 0 ? ` (${failCount} จุด)` : ""}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
        <Clock size={14} className="shrink-0" />
        รอพนักงานตรวจเช็ค
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Action & Role Mode Bar */}
      <div className="flex flex-col gap-3 rounded-[8px] border border-[#DCE2E8] bg-white p-4 dark:border-[#1E3A5F] dark:bg-[#111E38] lg:flex-row lg:items-center lg:justify-between">
        {/* Segmented Role Switcher */}
        <div className="inline-flex rounded-[6px] border border-[#C6D1DC] bg-[#F5F7FA] p-0.5 dark:border-[#1E3A5F] dark:bg-[#0B162C]">
          <button
            type="button"
            onClick={() => setActiveTab("supervisor")}
            className={`inline-flex items-center gap-2 rounded-[5px] px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === "supervisor"
                ? "bg-[#0A6ED1] text-white"
                : "text-[#475E75] hover:text-[#1D2D3E] dark:text-[#A3B8D0] dark:hover:text-white"
            }`}
          >
            <Users size={14} />
            การจัดสรรมอบหมาย (หัวหน้างาน)
            <span className="font-mono tabular-nums opacity-85">({dateRecords.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("operator")}
            className={`inline-flex items-center gap-2 rounded-[5px] px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === "operator"
                ? "bg-[#0A6ED1] text-white"
                : "text-[#475E75] hover:text-[#1D2D3E] dark:text-[#A3B8D0] dark:hover:text-white"
            }`}
          >
            <ClipboardCheck size={14} />
            รายการตรวจเช็คของฉัน (พนักงาน)
            <span className="font-mono tabular-nums opacity-85">({kpiStats.pending} รอตรวจ)</span>
          </button>
        </div>

        {/* Primary & Secondary Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCreateAssignModal}
            className="inline-flex h-[36px] items-center gap-1.5 rounded-[6px] bg-[#0A6ED1] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#085CAF] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus size={14} />
            จัดสรรมอบหมายตรวจเช็ค
          </button>

          <button
            type="button"
            onClick={handleImportFromDailyDuty}
            disabled={isSyncingDuty}
            className="inline-flex h-[36px] items-center gap-1.5 rounded-[6px] border border-[#C6D1DC] bg-white px-3 text-xs font-semibold text-[#1D2D3E] transition-colors hover:bg-[#F5F7FA] disabled:opacity-50 dark:border-[#1E3A5F] dark:bg-[#0D1A33] dark:text-[#E8F0F8] dark:hover:bg-[#152646] whitespace-nowrap shrink-0 cursor-pointer"
            title="ดึงรายชื่อพนักงานขับรถหัวลาก/หางลากจากตารางวางแผนกำลังคนของวันที่เลือก"
          >
            <UserCheck size={14} className="text-[#0A6ED1] dark:text-[#4DB1FF]" />
            ดึงจากวางแผนกำลังคน
          </button>

          <button
            type="button"
            onClick={handleCopyFromYesterday}
            disabled={isSyncingDuty}
            className="inline-flex h-[36px] items-center gap-1.5 rounded-[6px] border border-[#C6D1DC] bg-white px-3 text-xs font-semibold text-[#1D2D3E] transition-colors hover:bg-[#F5F7FA] disabled:opacity-50 dark:border-[#1E3A5F] dark:bg-[#0D1A33] dark:text-[#E8F0F8] dark:hover:bg-[#152646] whitespace-nowrap shrink-0 cursor-pointer"
            title="คัดลอกการจัดสรรรถหัวลากและหางลากจากเมื่อวาน"
          >
            <Copy size={14} className="text-[#475E75] dark:text-[#A3B8D0]" />
            คัดลอกจากเมื่อวาน
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex h-[36px] items-center gap-1.5 rounded-[6px] border border-transparent px-3 text-xs font-semibold text-[#0A6ED1] transition-colors hover:bg-[#EBF5FE] dark:text-[#4DB1FF] dark:hover:bg-[#152646] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download size={14} />
            ส่งออก Excel
          </button>

          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-[6px] border border-[#C6D1DC] bg-white text-[#475E75] transition-colors hover:bg-[#F5F7FA] dark:border-[#1E3A5F] dark:bg-[#0D1A33] dark:text-[#A3B8D0] dark:hover:bg-[#152646] shrink-0 cursor-pointer"
            title="ดึงข้อมูลล่าสุด"
            aria-label="ดึงข้อมูลล่าสุด"
          >
            <RefreshCw size={14} className={isRefreshing ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-[8px] border px-4 py-3 text-xs font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
              : feedback.type === "warning"
              ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
              : "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "warning" ? (
              <AlertTriangle size={15} className="shrink-0" />
            ) : (
              <CheckCircle2 size={15} className="shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <div className="flex items-center gap-2">
            {feedback.showFixFlushCta && onNavigateToFixFlush && (
              <button
                type="button"
                onClick={onNavigateToFixFlush}
                className="inline-flex items-center gap-1 rounded-[5px] bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 cursor-pointer whitespace-nowrap"
              >
                <Wrench size={12} />
                ไปที่ระบบแจ้งซ่อม
              </button>
            )}
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="ปิดข้อความแจ้งเตือน"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* 4 KPI Summary Tiles (Fiori Numeric Content Style) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setStatusFilter("ALL")}
          className={`flex flex-col justify-between rounded-[8px] border p-4 text-left transition-colors cursor-pointer ${
            statusFilter === "ALL"
              ? "border-[#0A6ED1] bg-[#F4F9FF] dark:border-[#4DB1FF] dark:bg-[#14274A]"
              : "border-[#DCE2E8] bg-white hover:bg-[#F8FAFC] dark:border-[#1E3A5F] dark:bg-[#111E38] dark:hover:bg-[#152646]"
          }`}
        >
          <div className="text-xs font-semibold text-[#556B82] dark:text-[#9EB3C9]">
            จัดสรรมอบหมายทั้งหมด
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-[#1D2D3E] dark:text-white">
              {kpiStats.total}
            </span>
            <span className="text-xs text-[#556B82] dark:text-[#9EB3C9]">รายการ</span>
          </div>
          <div className="mt-1.5 text-[11px] text-[#556B82] dark:text-[#8FA6C0]">
            หัวลาก {kpiStats.tractorCount} คัน · หางลาก {kpiStats.trailerCount} คัน
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === "Passed" ? "ALL" : "Passed")}
          className={`flex flex-col justify-between rounded-[8px] border p-4 text-left transition-colors cursor-pointer ${
            statusFilter === "Passed"
              ? "border-emerald-600 bg-emerald-50/60 dark:border-emerald-500 dark:bg-emerald-950/30"
              : "border-[#DCE2E8] bg-white hover:bg-[#F8FAFC] dark:border-[#1E3A5F] dark:bg-[#111E38] dark:hover:bg-[#152646]"
          }`}
        >
          <div className="text-xs font-semibold text-[#556B82] dark:text-[#9EB3C9]">
            ตรวจเช็คผ่านปกติ
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {kpiStats.passed}
            </span>
            <span className="text-xs text-[#556B82] dark:text-[#9EB3C9]">รายการ</span>
          </div>
          <div className="mt-1.5 font-mono text-[11px] tabular-nums text-emerald-700 dark:text-emerald-400">
            ความคืบหน้าตรวจแล้ว {kpiStats.completionPct}%
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === "Pending" ? "ALL" : "Pending")}
          className={`flex flex-col justify-between rounded-[8px] border p-4 text-left transition-colors cursor-pointer ${
            statusFilter === "Pending"
              ? "border-amber-500 bg-amber-50/60 dark:border-amber-500 dark:bg-amber-950/30"
              : "border-[#DCE2E8] bg-white hover:bg-[#F8FAFC] dark:border-[#1E3A5F] dark:bg-[#111E38] dark:hover:bg-[#152646]"
          }`}
        >
          <div className="text-xs font-semibold text-[#556B82] dark:text-[#9EB3C9]">
            รอพนักงานตรวจเช็ค
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
              {kpiStats.pending}
            </span>
            <span className="text-xs text-[#556B82] dark:text-[#9EB3C9]">รายการ</span>
          </div>
          <div className="mt-1.5 text-[11px] text-[#556B82] dark:text-[#8FA6C0]">
            คลิกเพื่อกรองงานที่ยังไม่ตรวจ
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === "Defect" ? "ALL" : "Defect")}
          className={`flex flex-col justify-between rounded-[8px] border p-4 text-left transition-colors cursor-pointer ${
            statusFilter === "Defect"
              ? "border-rose-600 bg-rose-50/60 dark:border-rose-500 dark:bg-rose-950/30"
              : "border-[#DCE2E8] bg-white hover:bg-[#F8FAFC] dark:border-[#1E3A5F] dark:bg-[#111E38] dark:hover:bg-[#152646]"
          }`}
        >
          <div className="text-xs font-semibold text-[#556B82] dark:text-[#9EB3C9]">
            พบข้อบกพร่อง / ต้องแก้ไข
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-rose-700 dark:text-rose-400">
              {kpiStats.defect}
            </span>
            <span className="text-xs text-[#556B82] dark:text-[#9EB3C9]">รายการ</span>
          </div>
          <div className="mt-1.5 text-[11px] text-[#556B82] dark:text-[#8FA6C0]">
            อุปกรณ์ชำรุดต้องประสานงานซ่อม
          </div>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-end gap-3 rounded-[8px] border border-[#DCE2E8] bg-white p-4 dark:border-[#1E3A5F] dark:bg-[#111E38]">
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-[#556B82] dark:text-[#9EB3C9]">
            วันที่ตรวจเช็ค
          </label>
          <div className="flex items-center gap-1.5">
            <div className="inline-flex rounded-[6px] border border-[#C6D1DC] bg-[#F5F7FA] p-0.5 dark:border-[#1E3A5F] dark:bg-[#0B162C]">
              <button
                type="button"
                onClick={() => setSelectedDate(getTodayYmd())}
                className={`rounded-[4px] px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  selectedDate === getTodayYmd()
                    ? "bg-[#0A6ED1] text-white"
                    : "text-[#475E75] hover:text-[#1D2D3E] dark:text-[#A3B8D0]"
                }`}
              >
                วันนี้
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate(getYesterdayYmd())}
                className={`rounded-[4px] px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  selectedDate === getYesterdayYmd()
                    ? "bg-[#0A6ED1] text-white"
                    : "text-[#475E75] hover:text-[#1D2D3E] dark:text-[#A3B8D0]"
                }`}
              >
                เมื่อวาน
              </button>
            </div>
            <div className="relative">
              <Calendar
                size={13}
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[#556B82]"
              />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value || getTodayYmd())}
                className="h-[34px] rounded-[6px] border border-[#C6D1DC] bg-white pl-8 pr-2.5 font-mono text-xs text-[#1D2D3E] outline-none focus:border-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0B162C] dark:text-[#E8F0F8]"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold text-[#556B82] dark:text-[#9EB3C9]">
            กะทำงาน
          </label>
          <select
            value={shiftFilter}
            onChange={(e) => setShiftFilter(e.target.value)}
            className="h-[34px] rounded-[6px] border border-[#C6D1DC] bg-white px-2.5 text-xs text-[#1D2D3E] outline-none focus:border-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0B162C] dark:text-[#E8F0F8]"
          >
            <option value="ALL">ทุกกะ</option>
            {MH_SHIFTS.map((sh) => (
              <option key={sh} value={sh}>
                {sh}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold text-[#556B82] dark:text-[#9EB3C9]">
            ทีมปฏิบัติงาน
          </label>
          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="h-[34px] rounded-[6px] border border-[#C6D1DC] bg-white px-2.5 text-xs text-[#1D2D3E] outline-none focus:border-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0B162C] dark:text-[#E8F0F8]"
          >
            <option value="ALL">ทุกทีม</option>
            {MH_TEAMS.map((tm) => (
              <option key={tm} value={tm}>
                {tm}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold text-[#556B82] dark:text-[#9EB3C9]">
            สถานะ
          </label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "ALL" | MhEquipmentCheckStatus)}
            className="h-[34px] rounded-[6px] border border-[#C6D1DC] bg-white px-2.5 text-xs text-[#1D2D3E] outline-none focus:border-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0B162C] dark:text-[#E8F0F8]"
          >
            <option value="ALL">ทุกสถานะ</option>
            <option value="Pending">รอพนักงานตรวจเช็ค</option>
            <option value="Passed">ตรวจผ่านปกติ</option>
            <option value="Defect">พบข้อบกพร่อง</option>
          </select>
        </div>

        {activeTab === "operator" && (
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#556B82] dark:text-[#9EB3C9]">
              พนักงานผู้ตรวจ
            </label>
            <select
              value={operatorViewEmployee}
              onChange={(e) => setOperatorViewEmployee(e.target.value)}
              className="h-[34px] min-w-[180px] rounded-[6px] border border-[#C6D1DC] bg-white px-2.5 text-xs text-[#1D2D3E] outline-none focus:border-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0B162C] dark:text-[#E8F0F8]"
            >
              <option value="ME">งานของฉัน ({activeUserDisplay.employeeName})</option>
              <option value="ALL">แสดงพนักงานทุกคนวันนี้</option>
              {assignedEmployeesToday.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="min-w-[200px] flex-1">
          <label className="mb-1 block text-[11px] font-semibold text-[#556B82] dark:text-[#9EB3C9]">
            ค้นหา
          </label>
          <div className="relative">
            <Search
              size={14}
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[#556B82]"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ชื่อพนักงาน, รหัสหัวลาก (TT/TTEV), หางลาก (TTL)..."
              className="h-[34px] w-full rounded-[6px] border border-[#C6D1DC] bg-white pl-8 pr-3 text-xs text-[#1D2D3E] outline-none focus:border-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0B162C] dark:text-[#E8F0F8]"
            />
          </div>
        </div>
      </div>

      {/* TAB 1: Supervisor Allocation Table */}
      {activeTab === "supervisor" ? (
        <div className="overflow-hidden rounded-[8px] border border-[#DCE2E8] bg-white dark:border-[#1E3A5F] dark:bg-[#111E38]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2E8] px-4 py-3 dark:border-[#1E3A5F]">
            <div>
              <h2 className="text-sm font-bold text-[#1D2D3E] dark:text-white">
                ตารางจัดสรรมอบหมายตรวจเช็คอุปกรณ์ (รถหัวลาก & หางลาก)
              </h2>
              <p className="mt-0.5 text-xs text-[#556B82] dark:text-[#9EB3C9]">
                วันที่ {selectedDate} · แสดง {filteredRecords.length} จาก {dateRecords.length} รายการ
              </p>
            </div>
            <div className="text-xs text-[#556B82] dark:text-[#9EB3C9]">
              หัวลากในระบบ {tractors.length} คัน · หางลากในระบบ {trailers.length} คัน
            </div>
          </div>

          {filteredRecords.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <ClipboardCheck size={36} className="mb-3 text-[#8FA6C0] dark:text-[#475E75]" />
              <div className="text-sm font-bold text-[#1D2D3E] dark:text-white">
                ยังไม่มีรายการจัดสรรตรวจเช็คอุปกรณ์สำหรับวันที่ {selectedDate}
              </div>
              <p className="mt-1 max-w-md text-xs text-[#556B82] dark:text-[#9EB3C9]">
                หัวหน้างานสามารถมอบหมายรถหัวลาก (TT/TTEV) และหางลาก (TTL) ให้พนักงานตรวจเช็คได้ทันที
                หรือดึงรายชื่อจากตารางวางแผนกำลังคน
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={openCreateAssignModal}
                  className="inline-flex h-[36px] items-center gap-1.5 rounded-[6px] bg-[#0A6ED1] px-4 text-xs font-semibold text-white hover:bg-[#085CAF] cursor-pointer"
                >
                  <Plus size={14} />
                  จัดสรรมอบหมายตรวจเช็ค
                </button>
                <button
                  type="button"
                  onClick={handleImportFromDailyDuty}
                  disabled={isSyncingDuty}
                  className="inline-flex h-[36px] items-center gap-1.5 rounded-[6px] border border-[#C6D1DC] bg-white px-3.5 text-xs font-semibold text-[#1D2D3E] hover:bg-[#F5F7FA] dark:border-[#1E3A5F] dark:bg-[#0D1A33] dark:text-[#E8F0F8] cursor-pointer"
                >
                  <UserCheck size={14} />
                  ดึงจากวางแผนกำลังคน
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#DCE2E8] bg-[#F5F7FA] text-[11px] font-bold text-[#475E75] dark:border-[#1E3A5F] dark:bg-[#0D1A33] dark:text-[#9EB3C9]">
                    <th className="px-4 py-3">พนักงานผู้รับผิดชอบ</th>
                    <th className="px-4 py-3">รถหัวลาก (TT / TTEV)</th>
                    <th className="px-4 py-3">หางลากที่จัดสรร (TTL)</th>
                    <th className="px-4 py-3">กะ / ทีม</th>
                    <th className="px-4 py-3">หัวหน้างานผู้จัดสรร</th>
                    <th className="px-4 py-3">สถานะการตรวจ</th>
                    <th className="px-4 py-3">ผลการตรวจล่าสุด</th>
                    <th className="px-4 py-3 text-right">ดำเนินการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEEF2] dark:divide-[#1A2E50]">
                  {filteredRecords.map((rec) => {
                    const failCnt = (rec.checkItems || []).filter(
                      (i) => i.status === "Fail"
                    ).length;
                    const passCnt = (rec.checkItems || []).filter(
                      (i) => i.status === "Pass"
                    ).length;
                    const totalCnt = (rec.checkItems || []).length;
                    const isEv = rec.tractorId
                      ? isElectricTractorVehicle(
                          vehicleMap.get(rec.tractorId.toUpperCase()) || {
                            vehicleId: rec.tractorId,
                          }
                        )
                      : false;

                    return (
                      <tr
                        key={rec.id}
                        className="transition-colors hover:bg-[#F8FAFC] dark:hover:bg-[#152646]/70"
                      >
                        <td className="px-4 py-3 align-top">
                          <div className="font-bold text-[#1D2D3E] dark:text-white">
                            {rec.assignedEmployeeName}
                          </div>
                          {rec.assignedEmployeeId && (
                            <div className="mt-0.5 font-mono text-[11px] text-[#556B82] dark:text-[#8FA6C0]">
                              {rec.assignedEmployeeId}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 align-top">
                          {rec.tractorId ? (
                            <div>
                              <div className="inline-flex items-center gap-1.5 font-mono font-bold text-[#0A6ED1] dark:text-[#4DB1FF]">
                                {isEv ? <Zap size={13} /> : <Truck size={13} />}
                                {rec.tractorId}
                              </div>
                              <div className="mt-0.5 text-[11px] text-[#556B82] dark:text-[#8FA6C0]">
                                {isEv ? "หัวลากไฟฟ้า EV" : "รถหัวลากดีเซล"}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[#8FA6C0]">— ไม่ระบุหัวลาก</span>
                          )}
                        </td>

                        <td className="px-4 py-3 align-top">
                          {rec.trailerIds && rec.trailerIds.length > 0 ? (
                            <div className="space-y-0.5">
                              <div className="inline-flex items-center gap-1.5 font-mono font-bold text-[#1D2D3E] dark:text-[#E8F0F8]">
                                <Link2 size={13} className="text-amber-600 dark:text-amber-400" />
                                {rec.trailerIds.join(", ")}
                              </div>
                              <div className="text-[11px] text-[#556B82] dark:text-[#8FA6C0]">
                                {rec.trailerIds.length} คัน
                              </div>
                            </div>
                          ) : (
                            <span className="text-[#8FA6C0]">— ไม่มีหางลาก</span>
                          )}
                        </td>

                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          <div className="font-semibold text-[#1D2D3E] dark:text-[#E8F0F8]">
                            {rec.shift}
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#556B82] dark:text-[#8FA6C0]">
                            {rec.team}
                          </div>
                        </td>

                        <td className="px-4 py-3 align-top">
                          <div className="font-medium text-[#1D2D3E] dark:text-[#E8F0F8]">
                            {rec.supervisorName}
                          </div>
                          {rec.supervisorNote && (
                            <div className="mt-0.5 max-w-[200px] truncate text-[11px] text-[#556B82] dark:text-[#8FA6C0]" title={rec.supervisorNote}>
                              {rec.supervisorNote}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 align-top">
                          {renderStatusText(rec.status, failCnt)}
                        </td>

                        <td className="px-4 py-3 align-top">
                          {rec.status !== "Pending" ? (
                            <div>
                              <div className="font-mono text-xs font-semibold tabular-nums text-[#1D2D3E] dark:text-[#E8F0F8]">
                                ปกติ {passCnt}/{totalCnt} จุด
                              </div>
                              <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#556B82] dark:text-[#8FA6C0]">
                                {rec.checkedAt || rec.updatedAt}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-[#8FA6C0]">ยังไม่เริ่มตรวจ</span>
                          )}
                        </td>

                        <td className="px-4 py-3 align-top text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openInspectionModal(rec)}
                              className={`inline-flex h-[30px] items-center gap-1 rounded-[5px] px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                rec.status === "Pending"
                                  ? "bg-[#0A6ED1] text-white hover:bg-[#085CAF]"
                                  : "border border-[#C6D1DC] bg-white text-[#1D2D3E] hover:bg-[#F5F7FA] dark:border-[#1E3A5F] dark:bg-[#0D1A33] dark:text-[#E8F0F8] dark:hover:bg-[#152646]"
                              }`}
                            >
                              <ClipboardCheck size={12} />
                              {rec.status === "Pending" ? "เริ่มตรวจเช็ค" : "ตรวจซ้ำ"}
                            </button>

                            {rec.status !== "Pending" && (
                              <button
                                type="button"
                                onClick={() => setViewingRecord(rec)}
                                className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-[5px] border border-[#C6D1DC] bg-white text-[#475E75] hover:bg-[#F5F7FA] dark:border-[#1E3A5F] dark:bg-[#0D1A33] dark:text-[#A3B8D0] dark:hover:bg-[#152646] cursor-pointer"
                                title="ดูรายละเอียดผลตรวจ"
                                aria-label="ดูรายละเอียดผลตรวจ"
                              >
                                <Eye size={13} />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => openEditAssignModal(rec)}
                              className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-[5px] border border-[#C6D1DC] bg-white text-[#475E75] hover:bg-[#F5F7FA] dark:border-[#1E3A5F] dark:bg-[#0D1A33] dark:text-[#A3B8D0] dark:hover:bg-[#152646] cursor-pointer"
                              title="แก้ไขการจัดสรร"
                              aria-label="แก้ไขการจัดสรร"
                            >
                              <Pencil size={13} />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteAssignment(rec)}
                              className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-[5px] border border-[#C6D1DC] bg-white text-[#475E75] hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-[#1E3A5F] dark:bg-[#0D1A33] dark:text-[#A3B8D0] dark:hover:border-rose-800 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
                              title="ลบรายการจัดสรร"
                              aria-label="ลบรายการจัดสรร"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* TAB 2: Operator Assigned Equipment Check Queue */
        <div className="space-y-3">
          {operatorRecords.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-[8px] border border-[#DCE2E8] bg-white px-6 py-12 text-center dark:border-[#1E3A5F] dark:bg-[#111E38]">
              <UserCheck size={36} className="mb-3 text-[#8FA6C0] dark:text-[#475E75]" />
              <div className="text-sm font-bold text-[#1D2D3E] dark:text-white">
                {operatorViewEmployee === "ME"
                  ? `ยังไม่มีรายการตรวจเช็คอุปกรณ์ที่มอบหมายให้ "${activeUserDisplay.employeeName}" ในวันที่ ${selectedDate}`
                  : `ไม่พบรายการตรวจเช็คอุปกรณ์ตามเงื่อนไขที่เลือก`}
              </div>
              <p className="mt-1 text-xs text-[#556B82] dark:text-[#9EB3C9]">
                สามารถสลับตัวกรองเป็น "แสดงพนักงานทุกคนวันนี้" หรือให้หัวหน้างานจัดสรรงานในแท็บการจัดสรรมอบหมาย
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {operatorViewEmployee !== "ALL" && dateRecords.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setOperatorViewEmployee("ALL")}
                    className="inline-flex h-[36px] items-center gap-1.5 rounded-[6px] bg-[#0A6ED1] px-4 text-xs font-semibold text-white hover:bg-[#085CAF] cursor-pointer"
                  >
                    แสดงงานทั้งหมดวันนี้ ({dateRecords.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveTab("supervisor")}
                  className="inline-flex h-[36px] items-center gap-1.5 rounded-[6px] border border-[#C6D1DC] bg-white px-3.5 text-xs font-semibold text-[#1D2D3E] hover:bg-[#F5F7FA] dark:border-[#1E3A5F] dark:bg-[#0D1A33] dark:text-[#E8F0F8] cursor-pointer"
                >
                  ไปที่หน้าจัดสรร (หัวหน้างาน)
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {operatorRecords.map((rec) => {
                const failCnt = (rec.checkItems || []).filter((i) => i.status === "Fail").length;
                const passCnt = (rec.checkItems || []).filter((i) => i.status === "Pass").length;
                const totalCnt = (rec.checkItems || []).length;

                return (
                  <div
                    key={rec.id}
                    className="flex flex-col justify-between rounded-[8px] border border-[#DCE2E8] bg-white p-4 dark:border-[#1E3A5F] dark:bg-[#111E38]"
                  >
                    <div>
                      {/* Card Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#1D2D3E] dark:text-white">
                            {rec.assignedEmployeeName}
                          </div>
                          <div className="mt-0.5 text-xs text-[#556B82] dark:text-[#9EB3C9]">
                            {rec.checkDate} · {rec.shift} · {rec.team} · หัวหน้างาน{" "}
                            {rec.supervisorName}
                          </div>
                        </div>
                        {renderStatusText(rec.status, failCnt)}
                      </div>

                      {/* Assigned Equipment List */}
                      <div className="mt-3 divide-y divide-[#EAEEF2] border-y border-[#EAEEF2] py-2 dark:divide-[#1A2E50] dark:border-[#1A2E50]">
                        {rec.tractorId && (
                          <div className="flex items-center justify-between gap-2 py-2 text-xs">
                            <div className="flex items-center gap-2">
                              <Truck size={15} className="shrink-0 text-[#0A6ED1] dark:text-[#4DB1FF]" />
                              <div>
                                <span className="font-mono font-bold text-[#1D2D3E] dark:text-white">
                                  {rec.tractorId}
                                </span>
                                <span className="ml-2 text-[#556B82] dark:text-[#9EB3C9]">
                                  รถหัวลาก (8 จุดตรวจอุปกรณ์)
                                </span>
                              </div>
                            </div>
                            <span className="font-mono text-[11px] text-[#556B82] dark:text-[#8FA6C0]">
                              Tractor
                            </span>
                          </div>
                        )}

                        {(rec.trailerIds || []).map((tlId) => (
                          <div
                            key={tlId}
                            className="flex items-center justify-between gap-2 py-2 text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <Link2 size={15} className="shrink-0 text-amber-600 dark:text-amber-400" />
                              <div>
                                <span className="font-mono font-bold text-[#1D2D3E] dark:text-white">
                                  {tlId}
                                </span>
                                <span className="ml-2 text-[#556B82] dark:text-[#9EB3C9]">
                                  หางลาก (8 จุดตรวจอุปกรณ์)
                                </span>
                              </div>
                            </div>
                            <span className="font-mono text-[11px] text-[#556B82] dark:text-[#8FA6C0]">
                              Trailer
                            </span>
                          </div>
                        ))}
                      </div>

                      {rec.supervisorNote && (
                        <div className="mt-2.5 text-xs text-[#475E75] dark:text-[#A3B8D0]">
                          <span className="font-semibold text-[#1D2D3E] dark:text-white">
                            คำสั่งหัวหน้างาน:{" "}
                          </span>
                          {rec.supervisorNote}
                        </div>
                      )}

                      {rec.status !== "Pending" && (
                        <div className="mt-2 text-[11px] text-[#556B82] dark:text-[#8FA6C0]">
                          ตรวจแล้วเมื่อ <span className="font-mono">{rec.checkedAt}</span> โดย{" "}
                          {rec.checkedBy} · ผ่าน{" "}
                          <span className="font-mono font-semibold">
                            {passCnt}/{totalCnt}
                          </span>{" "}
                          จุด
                        </div>
                      )}
                    </div>

                    {/* Card Footer Actions */}
                    <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                      {rec.status !== "Pending" && (
                        <button
                          type="button"
                          onClick={() => setViewingRecord(rec)}
                          className="inline-flex h-[36px] items-center gap-1.5 rounded-[6px] border border-[#C6D1DC] bg-white px-3.5 text-xs font-semibold text-[#1D2D3E] hover:bg-[#F5F7FA] dark:border-[#1E3A5F] dark:bg-[#0D1A33] dark:text-[#E8F0F8] dark:hover:bg-[#152646] cursor-pointer"
                        >
                          <Eye size={14} />
                          ดูผลตรวจ
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openInspectionModal(rec)}
                        className="inline-flex h-[36px] items-center gap-1.5 rounded-[6px] bg-[#0A6ED1] px-4 text-xs font-semibold text-white hover:bg-[#085CAF] cursor-pointer"
                      >
                        <ClipboardCheck size={14} />
                        {rec.status === "Pending" ? "เริ่มตรวจเช็คอุปกรณ์" : "แก้ไขผลตรวจ"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MODAL 1: Supervisor Create / Edit Allocation */}
      {isAssignModalOpen && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/65 p-4"
          onMouseDown={() => setIsAssignModalOpen(false)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-[680px] flex-col overflow-hidden rounded-[8px] border border-[#DCE2E8] bg-white shadow-2xl dark:border-[#1E3A5F] dark:bg-[#111E38]"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#DCE2E8] bg-[#F5F7FA] px-5 py-3.5 dark:border-[#1E3A5F] dark:bg-[#0D1A33]">
              <div>
                <h3 className="text-sm font-bold text-[#1D2D3E] dark:text-white">
                  {editingRecord
                    ? "แก้ไขการจัดสรรมอบหมายตรวจเช็คอุปกรณ์"
                    : "จัดสรรมอบหมายพนักงานตรวจเช็ครถหัวลาก & หางลาก"}
                </h3>
                <p className="mt-0.5 text-xs text-[#556B82] dark:text-[#9EB3C9]">
                  หัวหน้างานกำหนดพนักงานผู้รับผิดชอบ พร้อมระบุรถหัวลาก (TT/TTEV) และหางลาก (TTL)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAssignModalOpen(false)}
                className="rounded p-1 text-[#556B82] hover:bg-slate-200 dark:hover:bg-[#1A2E50] cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveAssignment} className="flex-1 space-y-4 overflow-y-auto p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1D2D3E] dark:text-[#E8F0F8]">
                    วันที่ตรวจเช็ค *
                  </label>
                  <input
                    type="date"
                    value={formCheckDate}
                    onChange={(e) => setFormCheckDate(e.target.value)}
                    required
                    className="h-[36px] w-full rounded-[6px] border border-[#C6D1DC] bg-white px-2.5 font-mono text-xs text-[#1D2D3E] outline-none focus:border-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0B162C] dark:text-[#E8F0F8]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1D2D3E] dark:text-[#E8F0F8]">
                    กะทำงาน *
                  </label>
                  <select
                    value={formShift}
                    onChange={(e) => setFormShift(e.target.value)}
                    className="h-[36px] w-full rounded-[6px] border border-[#C6D1DC] bg-white px-2.5 text-xs text-[#1D2D3E] outline-none focus:border-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0B162C] dark:text-[#E8F0F8]"
                  >
                    {MH_SHIFTS.map((sh) => (
                      <option key={sh} value={sh}>
                        {sh}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1D2D3E] dark:text-[#E8F0F8]">
                    ทีมปฏิบัติงาน *
                  </label>
                  <select
                    value={formTeam}
                    onChange={(e) => setFormTeam(e.target.value)}
                    className="h-[36px] w-full rounded-[6px] border border-[#C6D1DC] bg-white px-2.5 text-xs text-[#1D2D3E] outline-none focus:border-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0B162C] dark:text-[#E8F0F8]"
                  >
                    {MH_TEAMS.map((tm) => (
                      <option key={tm} value={tm}>
                        {tm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1D2D3E] dark:text-[#E8F0F8]">
                    พนักงานผู้รับผิดชอบตรวจเช็ค *
                  </label>
                  <select
                    value={formEmployeeName}
                    onChange={(e) => {
                      setFormEmployeeName(e.target.value);
                      if (assignFormError) setAssignFormError("");
                    }}
                    required
                    className="h-[36px] w-full rounded-[6px] border border-[#C6D1DC] bg-white px-2.5 text-xs text-[#1D2D3E] outline-none focus:border-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0B162C] dark:text-[#E8F0F8]"
                  >
                    <option value="">-- เลือกพนักงาน --</option>
                    {sortedEmployees.map((emp) => (
                      <option key={emp.id} value={emp.employeeName}>
                        {emp.employeeName}
                        {emp.employeeId ? ` (${emp.employeeId})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1D2D3E] dark:text-[#E8F0F8]">
                    หัวหน้างานผู้จัดสรร *
                  </label>
                  <input
                    type="text"
                    value={formSupervisorName}
                    onChange={(e) => setFormSupervisorName(e.target.value)}
                    required
                    placeholder="ระบุชื่อหัวหน้างาน"
                    className="h-[36px] w-full rounded-[6px] border border-[#C6D1DC] bg-white px-2.5 text-xs text-[#1D2D3E] outline-none focus:border-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0B162C] dark:text-[#E8F0F8]"
                  />
                </div>
              </div>

              {/* Tractor Selector */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1D2D3E] dark:text-[#E8F0F8]">
                  รถหัวลากที่มอบหมาย (TT / TTEV)
                </label>
                <select
                  value={formTractorId}
                  onChange={(e) => {
                    setFormTractorId(e.target.value);
                    if (assignFormError) setAssignFormError("");
                  }}
                  className="h-[36px] w-full rounded-[6px] border border-[#C6D1DC] bg-white px-2.5 text-xs text-[#1D2D3E] outline-none focus:border-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0B162C] dark:text-[#E8F0F8]"
                >
                  <option value="">-- ไม่ระบุรถหัวลาก (ตรวจเฉพาะหางลาก) --</option>
                  {tractors.map((v) => (
                    <option key={v.vehicleId} value={v.vehicleId}>
                      {v.vehicleId} · {getVehicleTypeDisplayLabel(v.vehicleType, v)}
                      {v.description ? ` (${v.description})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              {/* Multi-Select Trailers */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[#1D2D3E] dark:text-[#E8F0F8]">
                    หางลากที่มอบหมาย (เลือกได้มากกว่า 1 คัน)
                  </label>
                  {formTrailerIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setFormTrailerIds([])}
                      className="text-[11px] font-semibold text-rose-600 hover:underline dark:text-rose-400 cursor-pointer"
                    >
                      ล้างหางลากที่เลือก ({formTrailerIds.length})
                    </button>
                  )}
                </div>

                {trailers.length === 0 ? (
                  <div className="rounded-[6px] border border-dashed border-[#C6D1DC] p-3 text-xs text-[#556B82] dark:border-[#1E3A5F] dark:text-[#9EB3C9]">
                    ยังไม่พบข้อมูลหางลาก (TTL-*) ในทะเบียนยานพาหนะ
                  </div>
                ) : (
                  <div className="grid max-h-[170px] grid-cols-2 gap-1.5 overflow-y-auto rounded-[6px] border border-[#DCE2E8] bg-[#F8FAFC] p-2.5 sm:grid-cols-3 dark:border-[#1E3A5F] dark:bg-[#0B162C]">
                    {trailers.map((tl) => {
                      const selected = formTrailerIds.includes(tl.vehicleId);
                      return (
                        <button
                          key={tl.vehicleId}
                          type="button"
                          onClick={() => toggleFormTrailer(tl.vehicleId)}
                          className={`flex items-center justify-between gap-1.5 rounded-[5px] border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                            selected
                              ? "border-[#0A6ED1] bg-[#0A6ED1] font-bold text-white"
                              : "border-[#DCE2E8] bg-white font-medium text-[#1D2D3E] hover:border-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#111E38] dark:text-[#E8F0F8]"
                          }`}
                        >
                          <span className="truncate font-mono">{tl.vehicleId}</span>
                          {selected && <Check size={13} className="shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1D2D3E] dark:text-[#E8F0F8]">
                  คำสั่ง / หมายเหตุจากหัวหน้างาน (ถ้ามี)
                </label>
                <input
                  type="text"
                  value={formSupervisorNote}
                  onChange={(e) => setFormSupervisorNote(e.target.value)}
                  placeholder="เช่น เน้นตรวจสายลมเบรก ห่วงลาก และขาตั้งหางลากก่อนออกงาน"
                  className="h-[36px] w-full rounded-[6px] border border-[#C6D1DC] bg-white px-2.5 text-xs text-[#1D2D3E] outline-none focus:border-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0B162C] dark:text-[#E8F0F8]"
                />
              </div>

              {assignFormError && (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  <AlertTriangle size={14} />
                  {assignFormError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-[#DCE2E8] pt-4 dark:border-[#1E3A5F]">
                <button
                  type="button"
                  onClick={() => setIsAssignModalOpen(false)}
                  className="inline-flex h-[36px] items-center rounded-[6px] border border-[#C6D1DC] bg-white px-4 text-xs font-semibold text-[#1D2D3E] hover:bg-[#F5F7FA] dark:border-[#1E3A5F] dark:bg-[#0D1A33] dark:text-[#E8F0F8] cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex h-[36px] items-center gap-1.5 rounded-[6px] bg-[#0A6ED1] px-4 text-xs font-semibold text-white hover:bg-[#085CAF] disabled:opacity-50 cursor-pointer"
                >
                  <Check size={14} />
                  {editingRecord ? "บันทึกการแก้ไข" : "ยืนยันการจัดสรร"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Operator Equipment Inspection Checklist */}
      {inspectingRecord && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/65 p-4"
          onMouseDown={() => setInspectingRecord(null)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-[900px] flex-col overflow-hidden rounded-[8px] border border-[#DCE2E8] bg-white shadow-2xl dark:border-[#1E3A5F] dark:bg-[#111E38]"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#DCE2E8] bg-[#F5F7FA] px-5 py-3.5 dark:border-[#1E3A5F] dark:bg-[#0D1A33]">
              <div>
                <h3 className="text-sm font-bold text-[#1D2D3E] dark:text-white">
                  บันทึกผลตรวจเช็คอุปกรณ์ (รถหัวลาก & หางลาก)
                </h3>
                <p className="mt-0.5 text-xs text-[#556B82] dark:text-[#9EB3C9]">
                  พนักงาน: {inspectingRecord.assignedEmployeeName} · {inspectingRecord.checkDate} ·{" "}
                  {inspectingRecord.shift} · {inspectingRecord.team} · หัวหน้างาน{" "}
                  {inspectingRecord.supervisorName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectingRecord(null)}
                className="rounded p-1 text-[#556B82] hover:bg-slate-200 dark:hover:bg-[#1A2E50] cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleSubmitInspection}
              className="flex flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 space-y-5 overflow-y-auto p-5">
                {inspectingRecord.supervisorNote && (
                  <div className="rounded-[6px] border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 text-xs text-sky-900 dark:border-sky-800 dark:bg-sky-950/30 dark:text-sky-200">
                    <span className="font-bold">คำสั่งหัวหน้างาน: </span>
                    {inspectingRecord.supervisorNote}
                  </div>
                )}

                {/* Section A: Tractor Checklist */}
                {inspectingRecord.tractorId && inspectTractorItems.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2E8] pb-2 dark:border-[#1E3A5F]">
                      <div className="flex items-center gap-2">
                        <Truck size={16} className="text-[#0A6ED1] dark:text-[#4DB1FF]" />
                        <span className="text-sm font-bold text-[#1D2D3E] dark:text-white">
                          ตรวจเช็คอุปกรณ์รถหัวลาก:{" "}
                          <span className="font-mono text-[#0A6ED1] dark:text-[#4DB1FF]">
                            {inspectingRecord.tractorId}
                          </span>
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          value={inspectMileageKm}
                          onChange={(e) => setInspectMileageKm(e.target.value)}
                          placeholder="เลขไมล์ / ชม. (ถ้ามี)"
                          className="h-[32px] w-[160px] rounded-[5px] border border-[#C6D1DC] bg-white px-2.5 font-mono text-xs text-[#1D2D3E] outline-none focus:border-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0B162C] dark:text-[#E8F0F8]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            markVehicleItemsAllPass("tractor", inspectingRecord.tractorId!)
                          }
                          className="inline-flex h-[32px] items-center gap-1 rounded-[5px] border border-emerald-300 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer"
                        >
                          <Check size={12} /> ปกติทั้งหมด (หัวลาก)
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                      {inspectTractorItems.map((it) => {
                        const isFail = it.status === "Fail";
                        return (
                          <div
                            key={it.id}
                            className={`rounded-[6px] border p-3 transition-colors ${
                              isFail
                                ? "border-rose-300 bg-rose-50/50 dark:border-rose-800 dark:bg-rose-950/25"
                                : "border-[#DCE2E8] bg-[#FAFBFD] dark:border-[#1E3A5F] dark:bg-[#0D1A33]"
                            }`}
                          >
                            <div className="text-xs font-bold text-[#1D2D3E] dark:text-white">
                              {it.label}
                            </div>
                            {it.detail && (
                              <div className="mt-0.5 text-[11px] text-[#556B82] dark:text-[#9EB3C9]">
                                {it.detail}
                              </div>
                            )}

                            <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                              <button
                                type="button"
                                onClick={() => updateInspectItemStatus(it.id, "Pass")}
                                className={`h-[32px] rounded-[5px] border text-[11px] font-bold transition-colors cursor-pointer ${
                                  it.status === "Pass"
                                    ? "border-emerald-700 bg-emerald-600 text-white"
                                    : "border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#0B162C] dark:text-emerald-300"
                                }`}
                              >
                                ✓ ปกติ
                              </button>
                              <button
                                type="button"
                                onClick={() => updateInspectItemStatus(it.id, "Fail")}
                                className={`h-[32px] rounded-[5px] border text-[11px] font-bold transition-colors cursor-pointer ${
                                  isFail
                                    ? "border-rose-700 bg-rose-600 text-white"
                                    : "border-rose-300 bg-white text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:bg-[#0B162C] dark:text-rose-300"
                                }`}
                              >
                                ✗ ชำรุด
                              </button>
                              <button
                                type="button"
                                onClick={() => updateInspectItemStatus(it.id, "NA")}
                                className={`h-[32px] rounded-[5px] border text-[11px] font-bold transition-colors cursor-pointer ${
                                  it.status === "NA"
                                    ? "border-slate-600 bg-slate-600 text-white"
                                    : "border-[#C6D1DC] bg-white text-[#475E75] hover:bg-slate-100 dark:border-[#1E3A5F] dark:bg-[#0B162C] dark:text-[#A3B8D0]"
                                }`}
                              >
                                — ไม่เกี่ยว
                              </button>
                            </div>

                            <input
                              type="text"
                              value={it.remark || ""}
                              onChange={(e) => updateInspectItemRemark(it.id, e.target.value)}
                              placeholder={
                                isFail
                                  ? "ระบุอาการชำรุดที่พบ *"
                                  : "หมายเหตุเพิ่มเติม (ถ้ามี)..."
                              }
                              className={`mt-2 h-[32px] w-full rounded-[5px] border px-2.5 text-[11px] outline-none ${
                                isFail
                                  ? "border-rose-300 bg-white text-rose-900 placeholder:text-rose-400 dark:border-rose-700 dark:bg-[#1a0f18] dark:text-rose-100"
                                  : "border-[#DCE2E8] bg-white text-[#1D2D3E] dark:border-[#1E3A5F] dark:bg-[#0B162C] dark:text-[#E8F0F8]"
                              }`}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Section B: Trailer Checklists (1 section per assigned trailer) */}
                {inspectTrailerGroups.map((group) => (
                  <div key={group.trailerId} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2E8] pb-2 dark:border-[#1E3A5F]">
                      <div className="flex items-center gap-2">
                        <Link2 size={16} className="text-amber-600 dark:text-amber-400" />
                        <span className="text-sm font-bold text-[#1D2D3E] dark:text-white">
                          ตรวจเช็คอุปกรณ์หางลาก:{" "}
                          <span className="font-mono text-amber-700 dark:text-amber-400">
                            {group.trailerId}
                          </span>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => markVehicleItemsAllPass("trailer", group.trailerId)}
                        className="inline-flex h-[32px] items-center gap-1 rounded-[5px] border border-emerald-300 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer"
                      >
                        <Check size={12} /> ปกติทั้งหมด ({group.trailerId})
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                      {group.items.map((it) => {
                        const isFail = it.status === "Fail";
                        return (
                          <div
                            key={it.id}
                            className={`rounded-[6px] border p-3 transition-colors ${
                              isFail
                                ? "border-rose-300 bg-rose-50/50 dark:border-rose-800 dark:bg-rose-950/25"
                                : "border-[#DCE2E8] bg-[#FAFBFD] dark:border-[#1E3A5F] dark:bg-[#0D1A33]"
                            }`}
                          >
                            <div className="text-xs font-bold text-[#1D2D3E] dark:text-white">
                              {it.label}
                            </div>
                            {it.detail && (
                              <div className="mt-0.5 text-[11px] text-[#556B82] dark:text-[#9EB3C9]">
                                {it.detail}
                              </div>
                            )}

                            <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                              <button
                                type="button"
                                onClick={() => updateInspectItemStatus(it.id, "Pass")}
                                className={`h-[32px] rounded-[5px] border text-[11px] font-bold transition-colors cursor-pointer ${
                                  it.status === "Pass"
                                    ? "border-emerald-700 bg-emerald-600 text-white"
                                    : "border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#0B162C] dark:text-emerald-300"
                                }`}
                              >
                                ✓ ปกติ
                              </button>
                              <button
                                type="button"
                                onClick={() => updateInspectItemStatus(it.id, "Fail")}
                                className={`h-[32px] rounded-[5px] border text-[11px] font-bold transition-colors cursor-pointer ${
                                  isFail
                                    ? "border-rose-700 bg-rose-600 text-white"
                                    : "border-rose-300 bg-white text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:bg-[#0B162C] dark:text-rose-300"
                                }`}
                              >
                                ✗ ชำรุด
                              </button>
                              <button
                                type="button"
                                onClick={() => updateInspectItemStatus(it.id, "NA")}
                                className={`h-[32px] rounded-[5px] border text-[11px] font-bold transition-colors cursor-pointer ${
                                  it.status === "NA"
                                    ? "border-slate-600 bg-slate-600 text-white"
                                    : "border-[#C6D1DC] bg-white text-[#475E75] hover:bg-slate-100 dark:border-[#1E3A5F] dark:bg-[#0B162C] dark:text-[#A3B8D0]"
                                }`}
                              >
                                — ไม่เกี่ยว
                              </button>
                            </div>

                            <input
                              type="text"
                              value={it.remark || ""}
                              onChange={(e) => updateInspectItemRemark(it.id, e.target.value)}
                              placeholder={
                                isFail
                                  ? "ระบุอาการชำรุดที่พบ *"
                                  : "หมายเหตุเพิ่มเติม (ถ้ามี)..."
                              }
                              className={`mt-2 h-[32px] w-full rounded-[5px] border px-2.5 text-[11px] outline-none ${
                                isFail
                                  ? "border-rose-300 bg-white text-rose-900 placeholder:text-rose-400 dark:border-rose-700 dark:bg-[#1a0f18] dark:text-rose-100"
                                  : "border-[#DCE2E8] bg-white text-[#1D2D3E] dark:border-[#1E3A5F] dark:bg-[#0B162C] dark:text-[#E8F0F8]"
                              }`}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {/* Inspector Summary Note */}
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1D2D3E] dark:text-[#E8F0F8]">
                    หมายเหตุเพิ่มเติมจากผู้ตรวจเช็ค (ถ้ามี)
                  </label>
                  <input
                    type="text"
                    value={inspectNote}
                    onChange={(e) => setInspectNote(e.target.value)}
                    placeholder="ระบุรายละเอียดเพิ่มเติมหลังตรวจเช็คอุปกรณ์..."
                    className="h-[36px] w-full rounded-[6px] border border-[#C6D1DC] bg-white px-3 text-xs text-[#1D2D3E] outline-none focus:border-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0B162C] dark:text-[#E8F0F8]"
                  />
                </div>

                {/* Live Result Banner */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-[6px] border px-4 py-3 text-xs ${
                    inspectFailCount > 0
                      ? "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
                      : "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                  }`}
                >
                  <div className="font-bold">
                    สรุปผลตรวจ:{" "}
                    {inspectFailCount > 0
                      ? `พบข้อบกพร่อง ${inspectFailCount} จุด (ควรแจ้งซ่อม)`
                      : "ผ่านเกณฑ์พร้อมใช้งานทุกอุปกรณ์"}
                  </div>
                  <div className="font-mono tabular-nums">
                    ปกติ {inspectPassCount}/{inspectItems.length} จุด
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#DCE2E8] bg-[#F5F7FA] px-5 py-3 dark:border-[#1E3A5F] dark:bg-[#0D1A33]">
                <button
                  type="button"
                  onClick={() => setInspectingRecord(null)}
                  className="inline-flex h-[36px] items-center rounded-[6px] border border-[#C6D1DC] bg-white px-4 text-xs font-semibold text-[#1D2D3E] hover:bg-[#F5F7FA] dark:border-[#1E3A5F] dark:bg-[#111E38] dark:text-[#E8F0F8] cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex h-[36px] items-center gap-1.5 rounded-[6px] bg-[#0A6ED1] px-4 text-xs font-semibold text-white hover:bg-[#085CAF] disabled:opacity-50 cursor-pointer"
                >
                  <Check size={14} />
                  บันทึกผลตรวจเช็คอุปกรณ์
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: View Inspection Report Details */}
      {viewingRecord && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/65 p-4"
          onMouseDown={() => setViewingRecord(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-[780px] flex-col overflow-hidden rounded-[8px] border border-[#DCE2E8] bg-white shadow-2xl dark:border-[#1E3A5F] dark:bg-[#111E38]"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#DCE2E8] bg-[#F5F7FA] px-5 py-3.5 dark:border-[#1E3A5F] dark:bg-[#0D1A33]">
              <div>
                <h3 className="text-sm font-bold text-[#1D2D3E] dark:text-white">
                  รายงานผลการตรวจเช็คอุปกรณ์
                </h3>
                <p className="mt-0.5 text-xs text-[#556B82] dark:text-[#9EB3C9]">
                  {viewingRecord.checkDate} · {viewingRecord.shift} · {viewingRecord.team} ·
                  ตรวจโดย {viewingRecord.checkedBy || viewingRecord.assignedEmployeeName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingRecord(null)}
                className="rounded p-1 text-[#556B82] hover:bg-slate-200 dark:hover:bg-[#1A2E50] cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div className="grid grid-cols-1 gap-3 border-b border-[#EAEEF2] pb-3 sm:grid-cols-2 dark:border-[#1A2E50]">
                <div>
                  <div className="text-[11px] font-semibold text-[#556B82] dark:text-[#9EB3C9]">
                    พนักงานผู้รับผิดชอบ
                  </div>
                  <div className="mt-0.5 font-bold text-[#1D2D3E] dark:text-white">
                    {viewingRecord.assignedEmployeeName}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-[#556B82] dark:text-[#9EB3C9]">
                    หัวหน้างานผู้จัดสรร
                  </div>
                  <div className="mt-0.5 font-bold text-[#1D2D3E] dark:text-white">
                    {viewingRecord.supervisorName}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-[#556B82] dark:text-[#9EB3C9]">
                    รถหัวลาก / หางลากที่ตรวจ
                  </div>
                  <div className="mt-0.5 font-mono font-bold text-[#1D2D3E] dark:text-white">
                    {[
                      viewingRecord.tractorId ? `หัวลาก ${viewingRecord.tractorId}` : "",
                      viewingRecord.trailerIds.length > 0
                        ? `หางลาก ${viewingRecord.trailerIds.join(", ")}`
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-[#556B82] dark:text-[#9EB3C9]">
                    สถานะและเวลาตรวจเสร็จ
                  </div>
                  <div className="mt-0.5 flex items-center gap-2">
                    {renderStatusText(
                      viewingRecord.status,
                      (viewingRecord.checkItems || []).filter((i) => i.status === "Fail").length
                    )}
                    {viewingRecord.checkedAt && (
                      <span className="font-mono text-[11px] text-[#556B82] dark:text-[#8FA6C0]">
                        · {viewingRecord.checkedAt}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {viewingRecord.inspectorNote && (
                <div className="rounded-[6px] border border-[#DCE2E8] bg-[#F8FAFC] px-3 py-2 text-xs text-[#1D2D3E] dark:border-[#1E3A5F] dark:bg-[#0D1A33] dark:text-[#E8F0F8]">
                  <span className="font-bold">หมายเหตุผู้ตรวจ: </span>
                  {viewingRecord.inspectorNote}
                </div>
              )}

              <div className="overflow-hidden rounded-[6px] border border-[#DCE2E8] dark:border-[#1E3A5F]">
                <table className="w-full border-collapse text-[11px]">
                  <thead>
                    <tr className="border-b border-[#DCE2E8] bg-[#F5F7FA] text-left font-bold text-[#475E75] dark:border-[#1E3A5F] dark:bg-[#0D1A33] dark:text-[#9EB3C9]">
                      <th className="px-3 py-2">รหัสรถ</th>
                      <th className="px-3 py-2">รายการตรวจเช็คอุปกรณ์</th>
                      <th className="px-3 py-2 text-center">ผลตรวจ</th>
                      <th className="px-3 py-2">หมายเหตุ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEEF2] dark:divide-[#1A2E50]">
                    {(viewingRecord.checkItems || []).map((it) => (
                      <tr key={it.id}>
                        <td className="px-3 py-2 font-mono font-bold text-[#1D2D3E] dark:text-white whitespace-nowrap">
                          {it.vehicleId}
                          <span className="ml-1 font-sans text-[10px] font-normal text-[#556B82]">
                            ({it.targetType === "tractor" ? "หัวลาก" : "หางลาก"})
                          </span>
                        </td>
                        <td className="px-3 py-2 font-medium text-[#1D2D3E] dark:text-[#E8F0F8]">
                          {it.label}
                        </td>
                        <td className="px-3 py-2 text-center whitespace-nowrap">
                          <span
                            className={`font-bold ${
                              it.status === "Pass"
                                ? "text-emerald-700 dark:text-emerald-400"
                                : it.status === "Fail"
                                ? "text-rose-700 dark:text-rose-400"
                                : "text-[#556B82] dark:text-[#8FA6C0]"
                            }`}
                          >
                            {it.status === "Pass"
                              ? "✓ ปกติ"
                              : it.status === "Fail"
                              ? "✗ ชำรุด"
                              : "— ไม่เกี่ยว"}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-[#475E75] dark:text-[#A3B8D0]">
                          {it.remark || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#DCE2E8] bg-[#F5F7FA] px-5 py-3 dark:border-[#1E3A5F] dark:bg-[#0D1A33]">
              {viewingRecord.status === "Defect" && onNavigateToFixFlush && (
                <button
                  type="button"
                  onClick={() => {
                    setViewingRecord(null);
                    onNavigateToFixFlush();
                  }}
                  className="inline-flex h-[34px] items-center gap-1.5 rounded-[6px] bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                >
                  <Wrench size={13} />
                  ไปที่ระบบแจ้งซ่อม
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const target = viewingRecord;
                  setViewingRecord(null);
                  openInspectionModal(target);
                }}
                className="inline-flex h-[34px] items-center gap-1.5 rounded-[6px] border border-[#C6D1DC] bg-white px-3.5 text-xs font-semibold text-[#1D2D3E] hover:bg-[#F5F7FA] dark:border-[#1E3A5F] dark:bg-[#111E38] dark:text-[#E8F0F8] cursor-pointer"
              >
                <Pencil size={13} />
                แก้ไขผลตรวจ
              </button>
              <button
                type="button"
                onClick={() => setViewingRecord(null)}
                className="inline-flex h-[34px] items-center rounded-[6px] bg-[#0A6ED1] px-4 text-xs font-semibold text-white hover:bg-[#085CAF] cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
