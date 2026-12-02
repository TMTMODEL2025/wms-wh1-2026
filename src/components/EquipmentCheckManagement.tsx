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
  RotateCcw,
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
  MhDailyDutyRecord,
  MhEquipmentCheckAssignmentRecord,
  MhEquipmentCheckItem,
  MhEquipmentCheckStatus,
  deleteMhEquipmentCheckFromCloud,
  fetchMhDailyDutiesOnce,
  fetchMhEquipmentChecksOnce,
  loadCachedMhDailyDuties,
  loadCachedMhEquipmentChecks,
  saveMhEquipmentCheckToCloud,
  saveMhEquipmentChecksBatchToCloud,
  subscribeToMhDailyDuties,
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

// ============================================================================
// SAP Fiori Horizon Enterprise Design Tokens (Unified App Light / Dark Palette)
// ============================================================================
const FIORI_PANEL =
  "overflow-hidden rounded-[8px] border border-[#DCE2E8] bg-white shadow-[0_1px_2px_rgba(29,45,62,0.05)] dark:border-[#1E3A5F] dark:bg-[#111E38] dark:shadow-none";
const FIORI_PANEL_HEADER =
  "flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E9EE] bg-[#F7F8FA] px-4 py-3 dark:border-[#1E3A5F] dark:bg-[#0D1B33]";
const FIORI_KPI_TILE_BASE =
  "flex min-h-[116px] flex-col justify-between rounded-[8px] border p-4 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A6ED1] dark:focus-visible:outline-[#4DB1FF]";
const FIORI_LABEL =
  "mb-1.5 block text-[12px] font-semibold leading-tight text-[#475E75] dark:text-[#A3B8D0]";
const FIORI_CONTROL_INPUT =
  "h-[34px] w-full rounded-[6px] border border-[#BCC6D0] bg-white px-2.5 text-[12.5px] font-medium text-[#1D2D3E] placeholder:text-[#788FA6] transition-colors hover:border-[#0A6ED1] focus:border-[#0A6ED1] focus:outline-none dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-[#F5F6F7] dark:placeholder:text-[#6E86A3] dark:hover:border-[#4DB1FF] dark:focus:border-[#1B90FF]";
const FIORI_CONTROL_SELECT = `${FIORI_CONTROL_INPUT} cursor-pointer`;

const FIORI_BTN_BASE =
  "inline-flex h-[34px] items-center justify-center gap-1.5 rounded-[6px] border px-3 text-[12.5px] font-semibold leading-none whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A6ED1] dark:focus-visible:outline-[#4DB1FF] disabled:cursor-not-allowed disabled:opacity-45";
const FIORI_BTN_EMPHASIZED = `${FIORI_BTN_BASE} border-[#0A6ED1] bg-[#0A6ED1] px-3.5 text-white hover:border-[#085CAF] hover:bg-[#085CAF] active:bg-[#074D93] dark:border-[#1B90FF] dark:bg-[#1B90FF] dark:text-white dark:hover:border-[#339CFF] dark:hover:bg-[#339CFF] dark:active:bg-[#0A6ED1]`;
const FIORI_BTN_SECONDARY = `${FIORI_BTN_BASE} border-[#BCC6D0] bg-white text-[#0A6ED1] hover:border-[#0A6ED1] hover:bg-[#EEF4FA] active:bg-[#DDEEFD] dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-[#4DB1FF] dark:hover:border-[#4DB1FF] dark:hover:bg-[#152646]`;
const FIORI_BTN_GHOST = `${FIORI_BTN_BASE} border-transparent bg-transparent text-[#0A6ED1] hover:border-[#0A6ED1]/25 hover:bg-[#EBF5FE] active:bg-[#DDEEFD] dark:text-[#4DB1FF] dark:hover:border-[#1E3A5F] dark:hover:bg-[#152646]`;
const FIORI_BTN_NEGATIVE = `${FIORI_BTN_BASE} border-[#BB0000] bg-[#BB0000] px-3.5 text-white hover:border-[#990000] hover:bg-[#990000] dark:border-[#DC2626] dark:bg-[#DC2626] dark:hover:border-[#B91C1C] dark:hover:bg-[#B91C1C]`;
const FIORI_BTN_ICON =
  "inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[6px] border border-[#BCC6D0] bg-white text-[#0A6ED1] transition-colors cursor-pointer hover:border-[#0A6ED1] hover:bg-[#EEF4FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A6ED1] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-[#4DB1FF] dark:hover:border-[#4DB1FF] dark:hover:bg-[#152646]";

const FIORI_BTN_COMPACT_BASE =
  "inline-flex h-[30px] items-center justify-center gap-1 rounded-[5px] border px-2.5 text-[12px] font-semibold leading-none whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0A6ED1] disabled:cursor-not-allowed disabled:opacity-45";
const FIORI_BTN_COMPACT_EMPHASIZED = `${FIORI_BTN_COMPACT_BASE} border-[#0A6ED1] bg-[#0A6ED1] text-white hover:border-[#085CAF] hover:bg-[#085CAF] dark:border-[#1B90FF] dark:bg-[#1B90FF] dark:hover:border-[#339CFF] dark:hover:bg-[#339CFF]`;
const FIORI_BTN_COMPACT_SECONDARY = `${FIORI_BTN_COMPACT_BASE} border-[#BCC6D0] bg-white text-[#0A6ED1] hover:border-[#0A6ED1] hover:bg-[#EEF4FA] dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-[#4DB1FF] dark:hover:border-[#4DB1FF] dark:hover:bg-[#152646]`;
const FIORI_BTN_COMPACT_POSITIVE = `${FIORI_BTN_COMPACT_BASE} border-[#107E3E]/40 bg-[#F1FAF4] text-[#107E3E] hover:border-[#107E3E] hover:bg-[#E2F5E9] dark:border-[#107E3E]/60 dark:bg-[#0D2818] dark:text-[#4ADE80] dark:hover:bg-[#123822]`;
const FIORI_BTN_ICON_COMPACT =
  "inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[5px] border border-[#BCC6D0] bg-white text-[#475E75] transition-colors cursor-pointer hover:border-[#0A6ED1] hover:bg-[#EEF4FA] hover:text-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-[#A3B8D0] dark:hover:border-[#4DB1FF] dark:hover:bg-[#152646] dark:hover:text-[#4DB1FF]";
const FIORI_BTN_ICON_DANGER =
  "inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[5px] border border-[#BCC6D0] bg-white text-[#475E75] transition-colors cursor-pointer hover:border-[#BB0000]/50 hover:bg-[#FFF0F0] hover:text-[#BB0000] dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-[#A3B8D0] dark:hover:border-[#DC2626]/70 dark:hover:bg-[#361116] dark:hover:text-[#F87171]";

const FIORI_SEGMENT_GROUP =
  "inline-flex h-[34px] items-stretch overflow-hidden rounded-[6px] border border-[#BCC6D0] bg-white divide-x divide-[#BCC6D0] dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:divide-[#1E3A5F]";
const FIORI_SEGMENT_ITEM_BASE =
  "inline-flex items-center justify-center px-3 text-[12.5px] font-semibold leading-none transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0A6ED1] dark:focus-visible:ring-[#4DB1FF]";
const FIORI_SEGMENT_ITEM_ACTIVE =
  "bg-[#0A6ED1] text-white dark:bg-[#1B90FF] dark:text-white";
const FIORI_SEGMENT_ITEM_INACTIVE =
  "bg-white text-[#1D2D3E] hover:bg-[#EEF4FA] dark:bg-[#0C1930] dark:text-[#D1D9E2] dark:hover:bg-[#152646]";
const FIORI_DIALOG_SURFACE =
  "flex flex-col overflow-hidden rounded-[8px] border border-[#DCE2E8] bg-white shadow-[0_12px_32px_rgba(29,45,62,0.22)] dark:border-[#1E3A5F] dark:bg-[#111E38]";
const FIORI_DIALOG_HEADER =
  "flex items-center justify-between gap-3 border-b border-[#E5E9EE] bg-[#F7F8FA] px-5 py-3.5 dark:border-[#1E3A5F] dark:bg-[#0D1B33]";
const FIORI_DIALOG_FOOTER =
  "flex flex-wrap items-center justify-end gap-2 border-t border-[#E5E9EE] bg-[#F7F8FA] px-5 py-3 dark:border-[#1E3A5F] dark:bg-[#0D1B33]";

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
  const [dailyDuties, setDailyDuties] = useState<MhDailyDutyRecord[]>(() =>
    loadCachedMhDailyDuties()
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
    const unsub = subscribeToMhDailyDuties(
      (data) => setDailyDuties(data),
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

  // Active tractors (Diesel & EV) and trailers from live fleet + trailer groups by Vehicle Description
  const { tractors, trailers, vehicleMap, trailerDescriptionGroups, trailerGroupLookup } =
    useMemo(() => {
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

      const groupMap = new Map<
        string,
        { key: string; compactKey: string; label: string; trailerIds: string[] }
      >();
      tlList.forEach((tl) => {
        const cleanDesc = (tl.description || "").trim().replace(/\s+/g, " ");
        if (!cleanDesc || cleanDesc === "-") return;
        const key = cleanDesc.toLowerCase();
        const compactKey = key.replace(/\s*\/\s*/g, "/");
        let grp = groupMap.get(key);
        if (!grp) {
          grp = { key, compactKey, label: cleanDesc, trailerIds: [] };
          groupMap.set(key, grp);
        }
        if (tl.vehicleId && !grp.trailerIds.includes(tl.vehicleId)) {
          grp.trailerIds.push(tl.vehicleId);
        }
      });

      const groups = Array.from(groupMap.values()).sort((a, b) =>
        a.label.localeCompare(b.label, "th", { numeric: true, sensitivity: "base" })
      );
      const lookup = new Map<
        string,
        { key: string; compactKey: string; label: string; trailerIds: string[] }
      >();
      groups.forEach((g) => {
        lookup.set(g.key, g);
        lookup.set(g.compactKey, g);
      });

      return {
        tractors: trList,
        trailers: tlList,
        vehicleMap: map,
        trailerDescriptionGroups: groups,
        trailerGroupLookup: lookup,
      };
    }, [vehicles]);

  const findTrailerGroupByWorkArea = (workArea?: string) => {
    const clean = String(workArea || "")
      .trim()
      .replace(/\s+/g, " ");
    if (!clean || clean === "-") return undefined;
    const key = clean.toLowerCase();
    const compactKey = key.replace(/\s*\/\s*/g, "/");
    return trailerGroupLookup.get(key) || trailerGroupLookup.get(compactKey);
  };

  // Lookup daily duties (วางแผนกำลังคน) by (date, employeeId/employeeName)
  const dailyDutyLookup = useMemo(() => {
    const byId = new Map<string, MhDailyDutyRecord>();
    const byName = new Map<string, MhDailyDutyRecord>();
    dailyDuties.forEach((duty) => {
      const dt = String(duty.workingDate || "").trim();
      if (!dt) return;
      if (duty.employeeId) {
        byId.set(`${dt}|${duty.employeeId.trim().toLowerCase()}`, duty);
      }
      if (duty.employeeName) {
        byName.set(`${dt}|${duty.employeeName.trim().toLowerCase()}`, duty);
      }
    });
    return { byId, byName };
  }, [dailyDuties]);

  const findDailyDutyForEmployee = (
    date: string,
    employeeName: string,
    employeeId?: string
  ): MhDailyDutyRecord | undefined => {
    const dt = String(date || "").trim();
    if (!dt) return undefined;
    if (employeeId) {
      const matchedById = dailyDutyLookup.byId.get(`${dt}|${employeeId.trim().toLowerCase()}`);
      if (matchedById) return matchedById;
    }
    const cleanName = String(employeeName || "").trim().toLowerCase();
    if (cleanName) {
      return dailyDutyLookup.byName.get(`${dt}|${cleanName}`);
    }
    return undefined;
  };

  const extractWorkAreaFromNote = (note?: string): string => {
    const match = String(note || "").match(/พื้นที่ปฏิบัติงาน:\s*([^\n|]+)/);
    const extracted = match?.[1]?.trim() || "";
    return extracted && extracted !== "-" ? extracted : "";
  };

  const resolveRecordTrailers = (
    rec: MhEquipmentCheckAssignmentRecord
  ): {
    trailerIds: string[];
    workArea: string;
    groupLabel?: string;
    isAutoFromDuty: boolean;
  } => {
    const liveDuty = findDailyDutyForEmployee(
      rec.checkDate,
      rec.assignedEmployeeName,
      rec.assignedEmployeeId
    );
    const liveWorkArea =
      liveDuty?.workArea && liveDuty.workArea.trim() !== "-"
        ? liveDuty.workArea.trim().replace(/\s+/g, " ")
        : "";
    const noteWorkArea = extractWorkAreaFromNote(rec.supervisorNote);
    const effectiveWorkArea = liveWorkArea || noteWorkArea;
    const matchedGroup = findTrailerGroupByWorkArea(effectiveWorkArea);

    const storedIds = Array.isArray(rec.trailerIds)
      ? rec.trailerIds.map((id) => String(id || "").trim()).filter(Boolean)
      : [];

    // If this is a pending duty-imported record and the live workArea in วางแผนกำลังคน changed,
    // immediately reflect the updated Vehicle Description trailer group.
    const liveDutyAreaChanged =
      rec.status === "Pending" &&
      Boolean(liveWorkArea) &&
      Boolean(noteWorkArea) &&
      liveWorkArea.toLowerCase().replace(/\s*\/\s*/g, "/") !==
        noteWorkArea.toLowerCase().replace(/\s*\/\s*/g, "/");

    if (matchedGroup && (storedIds.length === 0 || liveDutyAreaChanged)) {
      return {
        trailerIds: matchedGroup.trailerIds,
        workArea: effectiveWorkArea,
        groupLabel: matchedGroup.label,
        isAutoFromDuty: true,
      };
    }

    return {
      trailerIds: storedIds,
      workArea: effectiveWorkArea,
      groupLabel: matchedGroup?.label,
      isAutoFromDuty: false,
    };
  };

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
      resolveRecordTrailers(r).trailerIds.forEach((t) => trailerSet.add(t));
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
  }, [dateRecords, dailyDutyLookup, trailerGroupLookup]);

  // Filtered records for table & operator list
  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dateRecords.filter((r) => {
      if (shiftFilter !== "ALL" && r.shift !== shiftFilter) return false;
      if (teamFilter !== "ALL" && r.team !== teamFilter) return false;
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (q) {
        const resolved = resolveRecordTrailers(r);
        const hay = [
          r.assignedEmployeeName,
          r.assignedEmployeeId,
          r.supervisorName,
          r.tractorId,
          r.tractorDescription,
          ...resolved.trailerIds,
          resolved.workArea,
          resolved.groupLabel,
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
  }, [dateRecords, shiftFilter, teamFilter, statusFilter, searchQuery, dailyDutyLookup, trailerGroupLookup]);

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
    const defaultEmp = sortedEmployees[0];
    const dutyForDefault = defaultEmp
      ? findDailyDutyForEmployee(selectedDate, defaultEmp.employeeName, defaultEmp.employeeId)
      : undefined;
    const matchedGroup = findTrailerGroupByWorkArea(dutyForDefault?.workArea);
    const dutyVehCode = String(dutyForDefault?.vehicleNumber || "").trim().toUpperCase();
    const dutyTractor =
      dutyVehCode &&
      dutyVehCode !== "-" &&
      (vehicleMap.get(dutyVehCode)
        ? isTractorVehicle(vehicleMap.get(dutyVehCode)!)
        : dutyVehCode.startsWith("TT"))
        ? dutyVehCode
        : tractors[0]?.vehicleId || "";

    setEditingRecord(null);
    setFormCheckDate(selectedDate);
    setFormShift(dutyForDefault?.shift || (shiftFilter !== "ALL" ? shiftFilter : "กะเช้า"));
    setFormTeam(dutyForDefault?.team || (teamFilter !== "ALL" ? teamFilter : "ทีม A"));
    setFormEmployeeName(defaultEmp?.employeeName || "");
    setFormSupervisorName(activeUserDisplay.employeeName);
    setFormSupervisorNote(
      dutyForDefault?.workArea && dutyForDefault.workArea !== "-"
        ? `พื้นที่ปฏิบัติงาน: ${dutyForDefault.workArea}`
        : ""
    );
    setFormTractorId(dutyTractor);
    setFormTrailerIds(matchedGroup ? [...matchedGroup.trailerIds] : []);
    setAssignFormError("");
    setIsAssignModalOpen(true);
  };

  const openEditAssignModal = (rec: MhEquipmentCheckAssignmentRecord) => {
    const resolved = resolveRecordTrailers(rec);
    setEditingRecord(rec);
    setFormCheckDate(rec.checkDate);
    setFormShift(rec.shift || "กะเช้า");
    setFormTeam(rec.team || "ทีม A");
    setFormEmployeeName(rec.assignedEmployeeName);
    setFormSupervisorName(rec.supervisorName || activeUserDisplay.employeeName);
    setFormSupervisorNote(rec.supervisorNote || "");
    setFormTractorId(rec.tractorId || "");
    setFormTrailerIds([...resolved.trailerIds]);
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

  // Sync tractor drivers + trailer groups (via workArea -> Vehicle Description) from Daily Duty Assignment (mh_daily_duty)
  const handleImportFromDailyDuty = async () => {
    setIsSyncingDuty(true);
    try {
      const duties = await fetchMhDailyDutiesOnce({
        startDate: selectedDate,
        endDate: selectedDate,
        forceRefresh: true,
      });
      setDailyDuties((prev) => {
        const others = prev.filter((d) => d.workingDate !== selectedDate);
        return [...duties.filter((d) => d.workingDate === selectedDate), ...others];
      });
      const dayDuties = duties.filter((d) => d.workingDate === selectedDate);
      if (dayDuties.length === 0) {
        setFeedback({
          type: "warning",
          text: `ไม่พบข้อมูลวางแผนกำลังคนของวันที่ ${selectedDate} — กรุณาจัดสรรในหน้าวางแผนกำลังคน หรือกดเพิ่มการจัดสรรเอง`,
        });
        return;
      }

      const existingRecordByKey = new Map<string, MhEquipmentCheckAssignmentRecord>();
      dateRecords.forEach((r) => {
        const k = `${r.assignedEmployeeName.trim().toLowerCase()}|${(r.tractorId || "").toUpperCase()}`;
        if (!existingRecordByKey.has(k)) {
          existingRecordByKey.set(k, r);
        }
      });

      const nowTs = getNowTimestamp();
      const toCreate: MhEquipmentCheckAssignmentRecord[] = [];
      const toUpdate: MhEquipmentCheckAssignmentRecord[] = [];
      const handledKeys = new Set<string>();

      dayDuties.forEach((duty, idx) => {
        const vehCode = String(duty.vehicleNumber || "").trim().toUpperCase();
        const hasVehicle = Boolean(vehCode && vehCode !== "-");
        const vehObj = hasVehicle ? vehicleMap.get(vehCode) : undefined;
        const isTr = hasVehicle
          ? vehObj
            ? isTractorVehicle(vehObj)
            : vehCode.startsWith("TT") && !vehCode.startsWith("TTL")
          : false;
        const isTl = hasVehicle
          ? vehObj
            ? isTrailerVehicle(vehObj)
            : vehCode.startsWith("TTL")
          : false;

        // Match 3. พื้นที่รับผิดชอบ (workArea) to Vehicle Description group in หางลาก TTL-
        const matchedGroup = findTrailerGroupByWorkArea(duty.workArea);
        const groupTrailerIds = matchedGroup ? matchedGroup.trailerIds : [];

        // Skip non-tractor/non-trailer vehicles (e.g. FL- forklifts, SC- clamp trucks)
        if (hasVehicle && !isTr && !isTl) return;
        if (!isTr && !isTl && groupTrailerIds.length === 0) return;

        const combinedTrailerIds = Array.from(
          new Set([...(isTl ? [vehCode] : []), ...groupTrailerIds])
        );
        const combinedTrailerDescs = combinedTrailerIds.map((tId) => {
          const tv = vehicleMap.get(tId.toUpperCase());
          return tv?.description ? `${tId} · ${tv.description}` : tId;
        });

        const dupKey = `${duty.employeeName.trim().toLowerCase()}|${isTr ? vehCode : ""}`;
        if (handledKeys.has(dupKey)) return;
        handledKeys.add(dupKey);

        const existingRec = existingRecordByKey.get(dupKey);
        if (existingRec) {
          // If already exists and still Pending, sync trailerIds from the latest วางแผนกำลังคน workArea group
          if (existingRec.status === "Pending" && combinedTrailerIds.length > 0) {
            const currentJoined = [...(existingRec.trailerIds || [])].sort().join(",");
            const nextJoined = [...combinedTrailerIds].sort().join(",");
            const nextNote =
              duty.workArea && duty.workArea !== "-"
                ? `พื้นที่ปฏิบัติงาน: ${duty.workArea}`
                : existingRec.supervisorNote;
            if (currentJoined !== nextJoined || existingRec.supervisorNote !== nextNote) {
              toUpdate.push({
                ...existingRec,
                supervisorNote: nextNote,
                trailerIds: combinedTrailerIds,
                trailerDescriptions: combinedTrailerDescs,
                updatedAt: nowTs,
              });
            }
          }
          return;
        }

        toCreate.push({
          id: `EQC_${selectedDate.replace(/-/g, "")}_DUTY_${idx}_${Date.now().toString(36)}`,
          checkDate: selectedDate,
          shift: duty.shift || "กะเช้า",
          team: duty.team || "ทีม A",
          assignedEmployeeId: duty.employeeId,
          assignedEmployeeName: duty.employeeName,
          supervisorName: duty.supervisorName || activeUserDisplay.employeeName,
          supervisorNote:
            duty.workArea && duty.workArea !== "-"
              ? `พื้นที่ปฏิบัติงาน: ${duty.workArea}`
              : undefined,
          tractorId: isTr ? vehCode : undefined,
          tractorDescription:
            isTr && vehObj
              ? `${vehObj.vehicleId} · ${getVehicleTypeDisplayLabel(vehObj.vehicleType, vehObj)}`
              : isTr
              ? vehCode
              : undefined,
          trailerIds: combinedTrailerIds,
          trailerDescriptions: combinedTrailerDescs,
          status: "Pending",
          checkItems: [],
          createdAt: nowTs,
          updatedAt: nowTs,
        });
      });

      if (toCreate.length === 0 && toUpdate.length === 0) {
        setFeedback({
          type: "info",
          text: `พนักงานขับรถหัวลาก/หางลากจากตารางวางแผนกำลังคนวันที่ ${selectedDate} ถูกจัดสรรครบและตรงตามกลุ่มหางลากแล้ว`,
        });
        return;
      }

      const updatedIds = new Set(toUpdate.map((r) => r.id));
      setRecords((prev) => [
        ...toCreate,
        ...toUpdate,
        ...prev.filter((r) => !updatedIds.has(r.id)),
      ]);
      await saveMhEquipmentChecksBatchToCloud([...toCreate, ...toUpdate]);

      const msgParts = [
        toCreate.length > 0 ? `เพิ่มใหม่ ${toCreate.length} รายการ` : "",
        toUpdate.length > 0 ? `อัปเดตหางลากจากกลุ่ม Vehicle Description ${toUpdate.length} รายการ` : "",
      ]
        .filter(Boolean)
        .join(" และ ");

      setFeedback({
        type: "success",
        text: `ซิงค์ข้อมูลจากวางแผนกำลังคนสำเร็จ (${msgParts})`,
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
    const resolved = resolveRecordTrailers(rec);
    const resolvedTrailerDescs = resolved.trailerIds.map((tId) => {
      const tv = vehicleMap.get(tId.toUpperCase());
      return tv?.description ? `${tId} · ${tv.description}` : tId;
    });
    const hydratedRecord: MhEquipmentCheckAssignmentRecord = {
      ...rec,
      trailerIds: resolved.trailerIds,
      trailerDescriptions:
        resolvedTrailerDescs.length > 0 ? resolvedTrailerDescs : rec.trailerDescriptions,
    };
    setInspectingRecord(hydratedRecord);
    setInspectItems(
      buildEquipmentCheckItemsForAssignment(
        hydratedRecord.tractorId,
        hydratedRecord.trailerIds,
        hydratedRecord.checkItems || []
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
      const [freshChecks, freshDuties] = await Promise.all([
        fetchMhEquipmentChecksOnce(true, queryWindow),
        fetchMhDailyDutiesOnce({ ...queryWindow, forceRefresh: true }),
      ]);
      setRecords(freshChecks);
      setDailyDuties(freshDuties);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleExportExcel = () => {
    const summaryRows = filteredRecords.map((r, idx) => {
      const passCnt = (r.checkItems || []).filter((i) => i.status === "Pass").length;
      const failCnt = (r.checkItems || []).filter((i) => i.status === "Fail").length;
      const totalCnt = (r.checkItems || []).length;
      const resolvedTrailers = resolveRecordTrailers(r);
      return {
        ลำดับ: idx + 1,
        วันที่ตรวจ: r.checkDate,
        กะ: r.shift,
        ทีม: r.team,
        พนักงานผู้รับผิดชอบ: r.assignedEmployeeName,
        รหัสพนักงาน: r.assignedEmployeeId || "-",
        รถหัวลาก: r.tractorId || "-",
        กลุ่มพื้นที่หางลาก: resolvedTrailers.groupLabel || resolvedTrailers.workArea || "-",
        หางลาก: resolvedTrailers.trailerIds.join(", ") || "-",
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

  const hasActiveFilterOverrides =
    shiftFilter !== "ALL" ||
    teamFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    searchQuery.trim().length > 0 ||
    (activeTab === "operator" && operatorViewEmployee !== "ME");

  const handleResetFilters = () => {
    setShiftFilter("ALL");
    setTeamFilter("ALL");
    setStatusFilter("ALL");
    setSearchQuery("");
    if (activeTab === "operator") {
      setOperatorViewEmployee("ME");
    }
  };

  const renderStatusText = (status: MhEquipmentCheckStatus, failCount = 0) => {
    if (status === "Passed") {
      return (
        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#107E3E] dark:text-[#4ADE80] whitespace-nowrap">
          <CheckCircle2 size={14} className="shrink-0" />
          ตรวจผ่านปกติ
        </span>
      );
    }
    if (status === "Defect") {
      return (
        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#BB0000] dark:text-[#F87171] whitespace-nowrap">
          <AlertTriangle size={14} className="shrink-0" />
          พบข้อบกพร่อง{failCount > 0 ? ` (${failCount} จุด)` : ""}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#C66900] dark:text-[#FBBF24] whitespace-nowrap">
        <Clock size={14} className="shrink-0" />
        รอพนักงานตรวจเช็ค
      </span>
    );
  };

  const renderChecklistCard = (it: MhEquipmentCheckItem) => {
    const isFail = it.status === "Fail";
    const isPass = it.status === "Pass";
    const isNa = it.status === "NA";
    return (
      <div
        key={it.id}
        className={`rounded-[6px] border p-3.5 transition-colors ${
          isFail
            ? "border-[#BB0000]/45 bg-[#FFF5F5] dark:border-[#DC2626]/60 dark:bg-[#2A1216]"
            : "border-[#DCE2E8] bg-[#FAFBFD] dark:border-[#1E3A5F] dark:bg-[#0D1B33]"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[12.5px] font-bold leading-snug text-[#1D2D3E] dark:text-[#F5F6F7]">
              {it.label}
            </div>
            {it.detail && (
              <div className="mt-0.5 text-[11.5px] leading-relaxed text-[#556B82] dark:text-[#9EB3C9]">
                {it.detail}
              </div>
            )}
          </div>
          <span
            className={`shrink-0 text-[11px] font-semibold whitespace-nowrap ${
              isPass
                ? "text-[#107E3E] dark:text-[#4ADE80]"
                : isFail
                ? "text-[#BB0000] dark:text-[#F87171]"
                : "text-[#556B82] dark:text-[#8FA6C0]"
            }`}
          >
            {isPass ? "ปกติ" : isFail ? "ชำรุด" : "ไม่เกี่ยว"}
          </span>
        </div>

        {/* SAP Fiori 3-Segment Evaluation Control */}
        <div
          className="mt-2.5 grid h-[32px] grid-cols-3 overflow-hidden rounded-[6px] border border-[#BCC6D0] bg-white divide-x divide-[#BCC6D0] dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:divide-[#1E3A5F]"
          role="group"
          aria-label={`ผลตรวจ ${it.label}`}
        >
          <button
            type="button"
            aria-pressed={isPass}
            onClick={() => updateInspectItemStatus(it.id, "Pass")}
            className={`inline-flex items-center justify-center gap-1 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              isPass
                ? "bg-[#107E3E] text-white dark:bg-[#15803D]"
                : "bg-white text-[#107E3E] hover:bg-[#F1FAF4] dark:bg-[#0C1930] dark:text-[#4ADE80] dark:hover:bg-[#0D2818]"
            }`}
          >
            <Check size={12} />
            ปกติ
          </button>
          <button
            type="button"
            aria-pressed={isFail}
            onClick={() => updateInspectItemStatus(it.id, "Fail")}
            className={`inline-flex items-center justify-center gap-1 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              isFail
                ? "bg-[#BB0000] text-white dark:bg-[#DC2626]"
                : "bg-white text-[#BB0000] hover:bg-[#FFF0F0] dark:bg-[#0C1930] dark:text-[#F87171] dark:hover:bg-[#361116]"
            }`}
          >
            <X size={12} />
            ชำรุด
          </button>
          <button
            type="button"
            aria-pressed={isNa}
            onClick={() => updateInspectItemStatus(it.id, "NA")}
            className={`inline-flex items-center justify-center gap-1 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              isNa
                ? "bg-[#475E75] text-white dark:bg-[#334155]"
                : "bg-white text-[#475E75] hover:bg-[#EEF4FA] dark:bg-[#0C1930] dark:text-[#A3B8D0] dark:hover:bg-[#152646]"
            }`}
          >
            ไม่เกี่ยว
          </button>
        </div>

        <input
          type="text"
          value={it.remark || ""}
          onChange={(e) => updateInspectItemRemark(it.id, e.target.value)}
          placeholder={isFail ? "ระบุอาการชำรุดที่พบ *" : "หมายเหตุเพิ่มเติม (ถ้ามี)..."}
          className={`mt-2 h-[32px] w-full rounded-[6px] border px-2.5 text-[12px] outline-none transition-colors ${
            isFail
              ? "border-[#BB0000]/50 bg-white text-[#7A0000] placeholder:text-[#BB0000]/60 focus:border-[#BB0000] dark:border-[#DC2626]/70 dark:bg-[#1C0D10] dark:text-[#FECACA] dark:placeholder:text-[#F87171]/70"
              : "border-[#BCC6D0] bg-white text-[#1D2D3E] placeholder:text-[#788FA6] focus:border-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-[#F5F6F7] dark:placeholder:text-[#6E86A3] dark:focus:border-[#1B90FF]"
          }`}
        />
      </div>
    );
  };

  return (
    <div className="ts-fiori-page space-y-4 pb-6">
      {/* ===================================================================== */}
      {/* 1. SAP FIORI LIST REPORT HEADER & FILTER BAR PANEL                    */}
      {/* ===================================================================== */}
      <section className={FIORI_PANEL}>
        {/* Fiori Object/List Header with Primary & Secondary Toolbar Actions */}
        <div className={FIORI_PANEL_HEADER}>
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[#0A6ED1] text-white dark:bg-[#1B90FF]">
              <ClipboardCheck size={16} />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-[14px] font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                ตรวจเช็คอุปกรณ์ (รถหัวลาก & หางลาก)
              </h2>
              <p className="text-[12px] text-[#5B738B] tabular-nums dark:text-[#8D99A6]">
                วันที่ {selectedDate} · มอบหมายแล้ว {dateRecords.length} รายการ · หัวลาก{" "}
                {tractors.length} คัน · หางลาก {trailers.length} คัน
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openCreateAssignModal}
              className={FIORI_BTN_EMPHASIZED}
            >
              <Plus size={14} className="shrink-0" />
              <span>จัดสรรมอบหมายตรวจเช็ค</span>
            </button>

            <button
              type="button"
              onClick={handleImportFromDailyDuty}
              disabled={isSyncingDuty}
              className={FIORI_BTN_SECONDARY}
              title="ดึงรายชื่อพนักงานขับรถหัวลาก/หางลากจากตารางวางแผนกำลังคนของวันที่เลือก"
            >
              <UserCheck size={14} className="shrink-0" />
              <span>ดึงจากวางแผนกำลังคน</span>
            </button>

            <button
              type="button"
              onClick={handleCopyFromYesterday}
              disabled={isSyncingDuty}
              className={FIORI_BTN_SECONDARY}
              title="คัดลอกการจัดสรรรถหัวลากและหางลากจากเมื่อวาน"
            >
              <Copy size={14} className="shrink-0" />
              <span>คัดลอกจากเมื่อวาน</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              className={FIORI_BTN_GHOST}
            >
              <Download size={14} className="shrink-0" />
              <span>ส่งออก Excel</span>
            </button>

            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className={FIORI_BTN_ICON}
              title="ดึงข้อมูลล่าสุด"
              aria-label="ดึงข้อมูลล่าสุด"
            >
              <RefreshCw size={14} className={isRefreshing ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {/* SAP Fiori Filter Bar */}
        <div className="flex flex-wrap items-end gap-3 p-4">
          <div>
            <span className={FIORI_LABEL}>วันที่ตรวจเช็ค</span>
            <div className="flex items-center gap-2">
              <div className={FIORI_SEGMENT_GROUP} role="group" aria-label="เลือกวันที่ด่วน">
                <button
                  type="button"
                  aria-pressed={selectedDate === getTodayYmd()}
                  onClick={() => setSelectedDate(getTodayYmd())}
                  className={`${FIORI_SEGMENT_ITEM_BASE} ${
                    selectedDate === getTodayYmd()
                      ? FIORI_SEGMENT_ITEM_ACTIVE
                      : FIORI_SEGMENT_ITEM_INACTIVE
                  }`}
                >
                  วันนี้
                </button>
                <button
                  type="button"
                  aria-pressed={selectedDate === getYesterdayYmd()}
                  onClick={() => setSelectedDate(getYesterdayYmd())}
                  className={`${FIORI_SEGMENT_ITEM_BASE} ${
                    selectedDate === getYesterdayYmd()
                      ? FIORI_SEGMENT_ITEM_ACTIVE
                      : FIORI_SEGMENT_ITEM_INACTIVE
                  }`}
                >
                  เมื่อวาน
                </button>
              </div>
              <div className="relative">
                <Calendar
                  size={13}
                  className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[#5B738B] dark:text-[#8D99A6]"
                />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value || getTodayYmd())}
                  aria-label="เลือกวันที่ตรวจเช็ค"
                  className={`${FIORI_CONTROL_INPUT} w-[148px] pl-8 font-mono tabular-nums dark:[color-scheme:dark]`}
                />
              </div>
            </div>
          </div>

          <div className="min-w-[116px]">
            <label htmlFor="eq-shift-filter" className={FIORI_LABEL}>
              กะทำงาน
            </label>
            <select
              id="eq-shift-filter"
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value)}
              className={FIORI_CONTROL_SELECT}
            >
              <option value="ALL">ทุกกะ</option>
              {MH_SHIFTS.map((sh) => (
                <option key={sh} value={sh}>
                  {sh}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-[116px]">
            <label htmlFor="eq-team-filter" className={FIORI_LABEL}>
              ทีมปฏิบัติงาน
            </label>
            <select
              id="eq-team-filter"
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value)}
              className={FIORI_CONTROL_SELECT}
            >
              <option value="ALL">ทุกทีม</option>
              {MH_TEAMS.map((tm) => (
                <option key={tm} value={tm}>
                  {tm}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-[146px]">
            <label htmlFor="eq-status-filter" className={FIORI_LABEL}>
              สถานะการตรวจ
            </label>
            <select
              id="eq-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "ALL" | MhEquipmentCheckStatus)}
              className={FIORI_CONTROL_SELECT}
            >
              <option value="ALL">ทุกสถานะ</option>
              <option value="Pending">รอพนักงานตรวจเช็ค</option>
              <option value="Passed">ตรวจผ่านปกติ</option>
              <option value="Defect">พบข้อบกพร่อง</option>
            </select>
          </div>

          {activeTab === "operator" && (
            <div className="min-w-[190px]">
              <label htmlFor="eq-operator-filter" className={FIORI_LABEL}>
                พนักงานผู้ตรวจ
              </label>
              <select
                id="eq-operator-filter"
                value={operatorViewEmployee}
                onChange={(e) => setOperatorViewEmployee(e.target.value)}
                className={FIORI_CONTROL_SELECT}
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

          <div className="min-w-[220px] flex-1">
            <label htmlFor="eq-search-input" className={FIORI_LABEL}>
              ค้นหา
            </label>
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[#788FA6] dark:text-[#6E86A3]"
              />
              <input
                id="eq-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ชื่อพนักงาน, รหัสหัวลาก (TT/TTEV), หางลาก (TTL)..."
                className={`${FIORI_CONTROL_INPUT} pl-8 ${searchQuery ? "pr-8" : "pr-3"}`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-[#5B738B] hover:bg-[#EEF4FA] hover:text-[#1D2D3E] dark:text-[#8D99A6] dark:hover:bg-[#152646] cursor-pointer"
                  aria-label="ล้างคำค้นหา"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {hasActiveFilterOverrides && (
            <button
              type="button"
              onClick={handleResetFilters}
              className={FIORI_BTN_GHOST}
            >
              <RotateCcw size={13} className="shrink-0" />
              <span>ล้างตัวกรอง</span>
            </button>
          )}
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 2. SAP FIORI MESSAGE STRIP (Feedback Notification)                    */}
      {/* ===================================================================== */}
      {feedback && (
        <div
          role="status"
          className={`flex flex-wrap items-center justify-between gap-3 rounded-[8px] border px-4 py-2.5 text-[12.5px] font-medium ${
            feedback.type === "success"
              ? "border-[#107E3E]/35 bg-[#F1FAF4] text-[#107E3E] dark:border-[#107E3E]/55 dark:bg-[#0D2818] dark:text-[#4ADE80]"
              : feedback.type === "warning"
              ? "border-[#E9730C]/45 bg-[#FFF8EB] text-[#8C4A00] dark:border-[#784910] dark:bg-[#23180A] dark:text-[#FBBF24]"
              : "border-[#0A6ED1]/35 bg-[#EBF5FE] text-[#085CAF] dark:border-[#1E4976] dark:bg-[#0C213D] dark:text-[#4DB1FF]"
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
                className="inline-flex h-[28px] items-center gap-1 rounded-[5px] bg-[#BB0000] px-2.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#990000] cursor-pointer whitespace-nowrap"
              >
                <Wrench size={12} />
                ไปที่ระบบแจ้งซ่อม
              </button>
            )}
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="rounded p-1 opacity-75 transition-opacity hover:opacity-100 cursor-pointer"
              aria-label="ปิดข้อความแจ้งเตือน"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 3. SAP FIORI NUMERIC CONTENT KPI TILES (4 Interactive Filter Tiles)   */}
      {/* ===================================================================== */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setStatusFilter("ALL")}
          aria-pressed={statusFilter === "ALL"}
          className={`${FIORI_KPI_TILE_BASE} ${
            statusFilter === "ALL"
              ? "border-[#0A6ED1] bg-[#F4F9FF] ring-1 ring-[#0A6ED1]/20 dark:border-[#4DB1FF] dark:bg-[#14274A] dark:ring-[#4DB1FF]/25"
              : "border-[#DCE2E8] bg-white shadow-[0_1px_2px_rgba(29,45,62,0.05)] hover:border-[#BCC6D0] dark:border-[#1E3A5F] dark:bg-[#111E38] dark:shadow-none dark:hover:border-[#2B4F7D]"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12px] font-semibold text-[#475E75] dark:text-[#A3B8D0]">
              จัดสรรมอบหมายทั้งหมด
            </span>
            <Users size={15} className="shrink-0 text-[#0A6ED1] dark:text-[#4DB1FF]" />
          </div>
          <div className="my-2 flex items-baseline gap-1.5">
            <span className="font-mono text-[24px] font-bold leading-none tabular-nums text-[#1D2D3E] dark:text-[#F5F6F7]">
              {kpiStats.total}
            </span>
            <span className="text-[12px] font-semibold text-[#556B82] dark:text-[#8DA2BA]">
              รายการ
            </span>
          </div>
          <div className="text-[11.5px] tabular-nums text-[#556B82] dark:text-[#8DA2BA]">
            หัวลาก {kpiStats.tractorCount} คัน · หางลาก {kpiStats.trailerCount} คัน
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === "Passed" ? "ALL" : "Passed")}
          aria-pressed={statusFilter === "Passed"}
          className={`${FIORI_KPI_TILE_BASE} ${
            statusFilter === "Passed"
              ? "border-[#107E3E] bg-[#F1FAF4] ring-1 ring-[#107E3E]/20 dark:border-[#4ADE80] dark:bg-[#0D2818] dark:ring-[#4ADE80]/25"
              : "border-[#DCE2E8] bg-white shadow-[0_1px_2px_rgba(29,45,62,0.05)] hover:border-[#BCC6D0] dark:border-[#1E3A5F] dark:bg-[#111E38] dark:shadow-none dark:hover:border-[#2B4F7D]"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12px] font-semibold text-[#475E75] dark:text-[#A3B8D0]">
              ตรวจเช็คผ่านปกติ
            </span>
            <CheckCircle2 size={15} className="shrink-0 text-[#107E3E] dark:text-[#4ADE80]" />
          </div>
          <div className="my-2 flex items-baseline gap-1.5">
            <span className="font-mono text-[24px] font-bold leading-none tabular-nums text-[#107E3E] dark:text-[#4ADE80]">
              {kpiStats.passed}
            </span>
            <span className="text-[12px] font-semibold text-[#556B82] dark:text-[#8DA2BA]">
              รายการ
            </span>
          </div>
          <div className="font-mono text-[11.5px] tabular-nums text-[#107E3E] dark:text-[#4ADE80]">
            ความคืบหน้าตรวจแล้ว {kpiStats.completionPct}%
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === "Pending" ? "ALL" : "Pending")}
          aria-pressed={statusFilter === "Pending"}
          className={`${FIORI_KPI_TILE_BASE} ${
            statusFilter === "Pending"
              ? "border-[#C66900] bg-[#FFF8EB] ring-1 ring-[#C66900]/20 dark:border-[#FBBF24] dark:bg-[#23180A] dark:ring-[#FBBF24]/25"
              : "border-[#DCE2E8] bg-white shadow-[0_1px_2px_rgba(29,45,62,0.05)] hover:border-[#BCC6D0] dark:border-[#1E3A5F] dark:bg-[#111E38] dark:shadow-none dark:hover:border-[#2B4F7D]"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12px] font-semibold text-[#475E75] dark:text-[#A3B8D0]">
              รอพนักงานตรวจเช็ค
            </span>
            <Clock size={15} className="shrink-0 text-[#C66900] dark:text-[#FBBF24]" />
          </div>
          <div className="my-2 flex items-baseline gap-1.5">
            <span className="font-mono text-[24px] font-bold leading-none tabular-nums text-[#C66900] dark:text-[#FBBF24]">
              {kpiStats.pending}
            </span>
            <span className="text-[12px] font-semibold text-[#556B82] dark:text-[#8DA2BA]">
              รายการ
            </span>
          </div>
          <div className="text-[11.5px] text-[#556B82] dark:text-[#8DA2BA]">
            คลิกเพื่อกรองงานที่ยังไม่ตรวจ
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === "Defect" ? "ALL" : "Defect")}
          aria-pressed={statusFilter === "Defect"}
          className={`${FIORI_KPI_TILE_BASE} ${
            statusFilter === "Defect"
              ? "border-[#BB0000] bg-[#FFF0F0] ring-1 ring-[#BB0000]/20 dark:border-[#F87171] dark:bg-[#2A1216] dark:ring-[#F87171]/25"
              : "border-[#DCE2E8] bg-white shadow-[0_1px_2px_rgba(29,45,62,0.05)] hover:border-[#BCC6D0] dark:border-[#1E3A5F] dark:bg-[#111E38] dark:shadow-none dark:hover:border-[#2B4F7D]"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12px] font-semibold text-[#475E75] dark:text-[#A3B8D0]">
              พบข้อบกพร่อง / ต้องแก้ไข
            </span>
            <AlertTriangle size={15} className="shrink-0 text-[#BB0000] dark:text-[#F87171]" />
          </div>
          <div className="my-2 flex items-baseline gap-1.5">
            <span className="font-mono text-[24px] font-bold leading-none tabular-nums text-[#BB0000] dark:text-[#F87171]">
              {kpiStats.defect}
            </span>
            <span className="text-[12px] font-semibold text-[#556B82] dark:text-[#8DA2BA]">
              รายการ
            </span>
          </div>
          <div className="text-[11.5px] text-[#556B82] dark:text-[#8DA2BA]">
            อุปกรณ์ชำรุดต้องประสานงานซ่อม
          </div>
        </button>
      </section>

      {/* ===================================================================== */}
      {/* 4. SAP FIORI ICON TAB BAR + WORKLIST PANEL                            */}
      {/* ===================================================================== */}
      <section className={FIORI_PANEL}>
        {/* Fiori Icon Tab Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2E8] bg-[#F7F8FA] px-3 pt-1 dark:border-[#1E3A5F] dark:bg-[#0D1B33]">
          <nav
            className="flex items-center gap-1 overflow-x-auto"
            aria-label="มุมมองตรวจเช็คอุปกรณ์"
          >
            <button
              type="button"
              onClick={() => setActiveTab("supervisor")}
              className={`relative inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-[12.5px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === "supervisor"
                  ? "border-[#0A6ED1] text-[#0A6ED1] dark:border-[#4DB1FF] dark:text-[#4DB1FF]"
                  : "border-transparent text-[#475E75] hover:border-[#BCC6D0] hover:text-[#1D2D3E] dark:text-[#A3B8D0] dark:hover:border-[#2B4F7D] dark:hover:text-white"
              }`}
            >
              <Users size={14} className="shrink-0" />
              <span>การจัดสรรมอบหมาย (หัวหน้างาน)</span>
              <span className="font-mono text-[11.5px] tabular-nums opacity-80">
                ({dateRecords.length})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("operator")}
              className={`relative inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-[12.5px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === "operator"
                  ? "border-[#0A6ED1] text-[#0A6ED1] dark:border-[#4DB1FF] dark:text-[#4DB1FF]"
                  : "border-transparent text-[#475E75] hover:border-[#BCC6D0] hover:text-[#1D2D3E] dark:text-[#A3B8D0] dark:hover:border-[#2B4F7D] dark:hover:text-white"
              }`}
            >
              <ClipboardCheck size={14} className="shrink-0" />
              <span>รายการตรวจเช็คของฉัน (พนักงาน)</span>
              <span className="font-mono text-[11.5px] tabular-nums opacity-80">
                ({kpiStats.pending} รอตรวจ)
              </span>
            </button>
          </nav>

          <div className="pb-1.5 pr-1 text-[12px] text-[#5B738B] tabular-nums dark:text-[#8D99A6]">
            แสดง{" "}
            <strong className="font-mono text-[#1D2D3E] dark:text-[#F5F6F7]">
              {activeTab === "supervisor" ? filteredRecords.length : operatorRecords.length}
            </strong>{" "}
            จาก{" "}
            <strong className="font-mono text-[#1D2D3E] dark:text-[#F5F6F7]">
              {dateRecords.length}
            </strong>{" "}
            รายการ
          </div>
        </div>

        {/* TAB 1: Supervisor Allocation Responsive Table */}
        {activeTab === "supervisor" ? (
          filteredRecords.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <ClipboardCheck size={34} className="mb-3 text-[#788FA6] dark:text-[#475E75]" />
              <div className="text-[14px] font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                ยังไม่มีรายการจัดสรรตรวจเช็คอุปกรณ์สำหรับวันที่ {selectedDate}
              </div>
              <p className="mt-1 max-w-md text-[12.5px] text-[#556B82] dark:text-[#9EB3C9]">
                หัวหน้างานสามารถมอบหมายรถหัวลาก (TT/TTEV) และหางลาก (TTL) ให้พนักงานตรวจเช็คได้ทันที
                หรือดึงรายชื่อจากตารางวางแผนกำลังคน
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={openCreateAssignModal}
                  className={FIORI_BTN_EMPHASIZED}
                >
                  <Plus size={14} />
                  จัดสรรมอบหมายตรวจเช็ค
                </button>
                <button
                  type="button"
                  onClick={handleImportFromDailyDuty}
                  disabled={isSyncingDuty}
                  className={FIORI_BTN_SECONDARY}
                >
                  <UserCheck size={14} />
                  ดึงจากวางแผนกำลังคน
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="ts-stats-table min-w-[940px] text-left text-[12.5px]">
                <thead>
                  <tr className="text-[12px] font-semibold">
                    <th className="ts-left">พนักงานผู้รับผิดชอบ</th>
                    <th className="ts-left">รถหัวลาก (TT / TTEV)</th>
                    <th className="ts-left">หางลากที่จัดสรร (TTL)</th>
                    <th className="ts-left">กะ / ทีม</th>
                    <th className="ts-left">หัวหน้างานผู้จัดสรร</th>
                    <th className="ts-left">สถานะการตรวจ</th>
                    <th className="ts-left">ผลการตรวจล่าสุด</th>
                    <th className="ts-right">ดำเนินการ</th>
                  </tr>
                </thead>
                <tbody>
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

                    const resolvedTrailers = resolveRecordTrailers(rec);

                    return (
                      <tr key={rec.id}>
                        <td className="ts-left align-top">
                          <div className="font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                            {rec.assignedEmployeeName}
                          </div>
                          {rec.assignedEmployeeId && (
                            <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#5B738B] dark:text-[#8D99A6]">
                              {rec.assignedEmployeeId}
                            </div>
                          )}
                        </td>

                        <td className="ts-left align-top">
                          {rec.tractorId ? (
                            <div>
                              <div className="inline-flex items-center gap-1.5 font-mono font-bold text-[#0A6ED1] dark:text-[#4DB1FF]">
                                {isEv ? <Zap size={13} /> : <Truck size={13} />}
                                {rec.tractorId}
                              </div>
                              <div className="mt-0.5 text-[11px] text-[#5B738B] dark:text-[#8D99A6]">
                                {isEv ? "หัวลากไฟฟ้า EV" : "รถหัวลากดีเซล"}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[#788FA6] dark:text-[#6E86A3]">— ไม่ระบุหัวลาก</span>
                          )}
                        </td>

                        <td className="ts-left align-top">
                          {resolvedTrailers.trailerIds.length > 0 ? (
                            <div className="max-w-[320px] space-y-1.5">
                              {resolvedTrailers.groupLabel && (
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#0A6ED1] dark:text-[#4DB1FF]">
                                  <span>กลุ่ม: {resolvedTrailers.groupLabel}</span>
                                  <span className="font-mono tabular-nums text-[#5B738B] dark:text-[#8D99A6]">
                                    ({resolvedTrailers.trailerIds.length} คัน)
                                  </span>
                                </div>
                              )}
                              <div className="flex flex-wrap gap-1">
                                {resolvedTrailers.trailerIds.map((tlId) => (
                                  <span
                                    key={tlId}
                                    className="inline-flex items-center gap-1 rounded-[4px] border border-[#DCE2E8] bg-[#F7F8FA] px-1.5 py-0.5 font-mono text-[11.5px] font-bold text-[#1D2D3E] dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-[#F5F6F7]"
                                  >
                                    <Link2
                                      size={11}
                                      className="shrink-0 text-[#C66900] dark:text-[#FBBF24]"
                                    />
                                    {tlId}
                                  </span>
                                ))}
                              </div>
                              {!resolvedTrailers.groupLabel && (
                                <div className="text-[11px] tabular-nums text-[#5B738B] dark:text-[#8D99A6]">
                                  {resolvedTrailers.trailerIds.length} คัน
                                </div>
                              )}
                            </div>
                          ) : resolvedTrailers.workArea ? (
                            <div className="space-y-0.5">
                              <div className="text-[11.5px] font-medium text-[#5B738B] dark:text-[#8D99A6]">
                                พื้นที่: {resolvedTrailers.workArea}
                              </div>
                              <span className="text-[11px] text-[#788FA6] dark:text-[#6E86A3]">
                                — ไม่พบหางลากในกลุ่มนี้
                              </span>
                            </div>
                          ) : (
                            <span className="text-[#788FA6] dark:text-[#6E86A3]">— ไม่มีหางลาก</span>
                          )}
                        </td>

                        <td className="ts-left align-top whitespace-nowrap">
                          <div className="font-semibold text-[#1D2D3E] dark:text-[#F5F6F7]">
                            {rec.shift}
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#5B738B] dark:text-[#8D99A6]">
                            {rec.team}
                          </div>
                        </td>

                        <td className="ts-left align-top">
                          <div className="font-medium text-[#1D2D3E] dark:text-[#E8F0F8]">
                            {rec.supervisorName}
                          </div>
                          {rec.supervisorNote && (
                            <div
                              className="mt-0.5 max-w-[200px] truncate text-[11px] text-[#5B738B] dark:text-[#8D99A6]"
                              title={rec.supervisorNote}
                            >
                              {rec.supervisorNote}
                            </div>
                          )}
                        </td>

                        <td className="ts-left align-top">
                          {renderStatusText(rec.status, failCnt)}
                        </td>

                        <td className="ts-left align-top">
                          {rec.status !== "Pending" ? (
                            <div>
                              <div className="font-mono text-[12px] font-semibold tabular-nums text-[#1D2D3E] dark:text-[#F5F6F7]">
                                ปกติ {passCnt}/{totalCnt} จุด
                              </div>
                              <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#5B738B] dark:text-[#8D99A6]">
                                {rec.checkedAt || rec.updatedAt}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11.5px] text-[#788FA6] dark:text-[#6E86A3]">
                              ยังไม่เริ่มตรวจ
                            </span>
                          )}
                        </td>

                        <td className="ts-right align-top">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openInspectionModal(rec)}
                              className={
                                rec.status === "Pending"
                                  ? FIORI_BTN_COMPACT_EMPHASIZED
                                  : FIORI_BTN_COMPACT_SECONDARY
                              }
                            >
                              <ClipboardCheck size={12} />
                              {rec.status === "Pending" ? "เริ่มตรวจเช็ค" : "ตรวจซ้ำ"}
                            </button>

                            {rec.status !== "Pending" && (
                              <button
                                type="button"
                                onClick={() => setViewingRecord(rec)}
                                className={FIORI_BTN_ICON_COMPACT}
                                title="ดูรายละเอียดผลตรวจ"
                                aria-label="ดูรายละเอียดผลตรวจ"
                              >
                                <Eye size={13} />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => openEditAssignModal(rec)}
                              className={FIORI_BTN_ICON_COMPACT}
                              title="แก้ไขการจัดสรร"
                              aria-label="แก้ไขการจัดสรร"
                            >
                              <Pencil size={13} />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteAssignment(rec)}
                              className={FIORI_BTN_ICON_DANGER}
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
          )
        ) : (
          /* TAB 2: Operator Assigned Equipment Check Queue (Fiori Object Cards) */
          <div className="p-4">
            {operatorRecords.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <UserCheck size={34} className="mb-3 text-[#788FA6] dark:text-[#475E75]" />
                <div className="text-[14px] font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                  {operatorViewEmployee === "ME"
                    ? `ยังไม่มีรายการตรวจเช็คอุปกรณ์ที่มอบหมายให้ "${activeUserDisplay.employeeName}" ในวันที่ ${selectedDate}`
                    : `ไม่พบรายการตรวจเช็คอุปกรณ์ตามเงื่อนไขที่เลือก`}
                </div>
                <p className="mt-1 text-[12.5px] text-[#556B82] dark:text-[#9EB3C9]">
                  สามารถสลับตัวกรองเป็น "แสดงพนักงานทุกคนวันนี้" หรือให้หัวหน้างานจัดสรรงานในแท็บการจัดสรรมอบหมาย
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  {operatorViewEmployee !== "ALL" && dateRecords.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setOperatorViewEmployee("ALL")}
                      className={FIORI_BTN_EMPHASIZED}
                    >
                      แสดงงานทั้งหมดวันนี้ ({dateRecords.length})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab("supervisor")}
                    className={FIORI_BTN_SECONDARY}
                  >
                    ไปที่หน้าจัดสรร (หัวหน้างาน)
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
                {operatorRecords.map((rec) => {
                  const failCnt = (rec.checkItems || []).filter((i) => i.status === "Fail").length;
                  const passCnt = (rec.checkItems || []).filter((i) => i.status === "Pass").length;
                  const totalCnt = (rec.checkItems || []).length;

                  return (
                    <div
                      key={rec.id}
                      className="flex flex-col justify-between overflow-hidden rounded-[8px] border border-[#DCE2E8] bg-white dark:border-[#1E3A5F] dark:bg-[#0C1930]"
                    >
                      <div>
                        {/* Fiori Object Card Header */}
                        <div className="flex items-start justify-between gap-3 border-b border-[#E5E9EE] bg-[#F7F8FA] px-4 py-3 dark:border-[#1E3A5F] dark:bg-[#0D1B33]">
                          <div className="min-w-0">
                            <div className="truncate text-[13.5px] font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                              {rec.assignedEmployeeName}
                            </div>
                            <div className="mt-0.5 text-[11.5px] tabular-nums text-[#5B738B] dark:text-[#8D99A6]">
                              {rec.checkDate} · {rec.shift} · {rec.team} · หัวหน้างาน{" "}
                              {rec.supervisorName}
                            </div>
                          </div>
                          {renderStatusText(rec.status, failCnt)}
                        </div>

                        {/* Equipment List Body */}
                        <div className="px-4 py-3">
                          <div className="divide-y divide-[#E8EDF2] dark:divide-[#172B4D]">
                            {rec.tractorId && (
                              <div className="flex items-center justify-between gap-2 py-2 text-[12.5px]">
                                <div className="flex items-center gap-2">
                                  <Truck
                                    size={15}
                                    className="shrink-0 text-[#0A6ED1] dark:text-[#4DB1FF]"
                                  />
                                  <div>
                                    <span className="font-mono font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                                      {rec.tractorId}
                                    </span>
                                    <span className="ml-2 text-[#5B738B] dark:text-[#8D99A6]">
                                      รถหัวลาก (8 จุดตรวจอุปกรณ์)
                                    </span>
                                  </div>
                                </div>
                                <span className="text-[11.5px] font-medium text-[#5B738B] dark:text-[#8D99A6]">
                                  Tractor
                                </span>
                              </div>
                            )}

                            {resolveRecordTrailers(rec).trailerIds.map((tlId) => (
                              <div
                                key={tlId}
                                className="flex items-center justify-between gap-2 py-2 text-[12.5px]"
                              >
                                <div className="flex items-center gap-2">
                                  <Link2
                                    size={15}
                                    className="shrink-0 text-[#C66900] dark:text-[#FBBF24]"
                                  />
                                  <div>
                                    <span className="font-mono font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                                      {tlId}
                                    </span>
                                    <span className="ml-2 text-[#5B738B] dark:text-[#8D99A6]">
                                      หางลาก (8 จุดตรวจอุปกรณ์)
                                    </span>
                                  </div>
                                </div>
                                <span className="text-[11.5px] font-medium text-[#5B738B] dark:text-[#8D99A6]">
                                  Trailer
                                </span>
                              </div>
                            ))}
                          </div>

                          {rec.supervisorNote && (
                            <div className="mt-2.5 border-t border-[#E8EDF2] pt-2.5 text-[12px] text-[#475E75] dark:border-[#172B4D] dark:text-[#A3B8D0]">
                              <span className="font-semibold text-[#1D2D3E] dark:text-[#F5F6F7]">
                                คำสั่งหัวหน้างาน:{" "}
                              </span>
                              {rec.supervisorNote}
                            </div>
                          )}

                          {rec.status !== "Pending" && (
                            <div className="mt-2 text-[11.5px] tabular-nums text-[#5B738B] dark:text-[#8D99A6]">
                              ตรวจแล้วเมื่อ <span className="font-mono">{rec.checkedAt}</span> โดย{" "}
                              {rec.checkedBy} · ผ่าน{" "}
                              <span className="font-mono font-semibold text-[#1D2D3E] dark:text-[#F5F6F7]">
                                {passCnt}/{totalCnt}
                              </span>{" "}
                              จุด
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Fiori Object Card Footer */}
                      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E5E9EE] bg-[#FAFBFD] px-4 py-2.5 dark:border-[#1E3A5F] dark:bg-[#0D1B33]">
                        {rec.status !== "Pending" && (
                          <button
                            type="button"
                            onClick={() => setViewingRecord(rec)}
                            className={FIORI_BTN_SECONDARY}
                          >
                            <Eye size={14} />
                            ดูผลตรวจ
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openInspectionModal(rec)}
                          className={
                            rec.status === "Pending" ? FIORI_BTN_EMPHASIZED : FIORI_BTN_SECONDARY
                          }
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
      </section>

      {/* ===================================================================== */}
      {/* MODAL 1: SAP FIORI DIALOG — Supervisor Create / Edit Allocation       */}
      {/* ===================================================================== */}
      {isAssignModalOpen && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-[#1D2D3E]/60 p-4"
          onMouseDown={() => setIsAssignModalOpen(false)}
        >
          <div
            className={`${FIORI_DIALOG_SURFACE} max-h-[92vh] w-full max-w-[680px]`}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className={FIORI_DIALOG_HEADER}>
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[#0A6ED1] text-white dark:bg-[#1B90FF]">
                  <Users size={15} />
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-[14px] font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                    {editingRecord
                      ? "แก้ไขการจัดสรรมอบหมายตรวจเช็คอุปกรณ์"
                      : "จัดสรรมอบหมายพนักงานตรวจเช็ครถหัวลาก & หางลาก"}
                  </h3>
                  <p className="mt-0.5 text-[12px] text-[#5B738B] dark:text-[#8D99A6]">
                    หัวหน้างานกำหนดพนักงานผู้รับผิดชอบ พร้อมระบุรถหัวลาก (TT/TTEV) และหางลาก (TTL)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAssignModalOpen(false)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-[#5B738B] transition-colors hover:bg-[#E5E9EE] hover:text-[#1D2D3E] dark:text-[#8D99A6] dark:hover:bg-[#152646] dark:hover:text-white cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveAssignment} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-4 overflow-y-auto p-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className={FIORI_LABEL}>วันที่ตรวจเช็ค *</label>
                    <input
                      type="date"
                      value={formCheckDate}
                      onChange={(e) => setFormCheckDate(e.target.value)}
                      required
                      className={`${FIORI_CONTROL_INPUT} font-mono tabular-nums dark:[color-scheme:dark]`}
                    />
                  </div>

                  <div>
                    <label className={FIORI_LABEL}>กะทำงาน *</label>
                    <select
                      value={formShift}
                      onChange={(e) => setFormShift(e.target.value)}
                      className={FIORI_CONTROL_SELECT}
                    >
                      {MH_SHIFTS.map((sh) => (
                        <option key={sh} value={sh}>
                          {sh}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={FIORI_LABEL}>ทีมปฏิบัติงาน *</label>
                    <select
                      value={formTeam}
                      onChange={(e) => setFormTeam(e.target.value)}
                      className={FIORI_CONTROL_SELECT}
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
                    <label className={FIORI_LABEL}>พนักงานผู้รับผิดชอบตรวจเช็ค *</label>
                    <select
                      value={formEmployeeName}
                      onChange={(e) => {
                        const nextName = e.target.value;
                        setFormEmployeeName(nextName);
                        if (assignFormError) setAssignFormError("");
                        if (!editingRecord && nextName) {
                          const matchedEmp = sortedEmployees.find(
                            (emp) => emp.employeeName === nextName
                          );
                          const duty = findDailyDutyForEmployee(
                            formCheckDate,
                            nextName,
                            matchedEmp?.employeeId
                          );
                          if (duty) {
                            if (duty.shift) setFormShift(duty.shift);
                            if (duty.team) setFormTeam(duty.team);
                            const vehCode = String(duty.vehicleNumber || "").trim().toUpperCase();
                            if (
                              vehCode &&
                              vehCode !== "-" &&
                              (vehicleMap.get(vehCode)
                                ? isTractorVehicle(vehicleMap.get(vehCode)!)
                                : vehCode.startsWith("TT") && !vehCode.startsWith("TTL"))
                            ) {
                              setFormTractorId(vehCode);
                            }
                            if (duty.workArea && duty.workArea !== "-") {
                              setFormSupervisorNote(`พื้นที่ปฏิบัติงาน: ${duty.workArea}`);
                              const matchedGrp = findTrailerGroupByWorkArea(duty.workArea);
                              if (matchedGrp) {
                                setFormTrailerIds([...matchedGrp.trailerIds]);
                              }
                            }
                          }
                        }
                      }}
                      required
                      className={FIORI_CONTROL_SELECT}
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
                    <label className={FIORI_LABEL}>หัวหน้างานผู้จัดสรร *</label>
                    <input
                      type="text"
                      value={formSupervisorName}
                      onChange={(e) => setFormSupervisorName(e.target.value)}
                      required
                      placeholder="ระบุชื่อหัวหน้างาน"
                      className={FIORI_CONTROL_INPUT}
                    />
                  </div>
                </div>

                {/* Tractor Selector */}
                <div>
                  <label className={FIORI_LABEL}>รถหัวลากที่มอบหมาย (TT / TTEV)</label>
                  <select
                    value={formTractorId}
                    onChange={(e) => {
                      setFormTractorId(e.target.value);
                      if (assignFormError) setAssignFormError("");
                    }}
                    className={FIORI_CONTROL_SELECT}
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

                {/* Multi-Select Trailers (Fiori Toggle Buttons) */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label className="text-[12px] font-semibold text-[#475E75] dark:text-[#A3B8D0]">
                      หางลากที่มอบหมาย (เลือกได้มากกว่า 1 คัน)
                    </label>
                    {formTrailerIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setFormTrailerIds([])}
                        className="text-[11.5px] font-semibold text-[#BB0000] hover:underline dark:text-[#F87171] cursor-pointer"
                      >
                        ล้างหางลากที่เลือก ({formTrailerIds.length})
                      </button>
                    )}
                  </div>

                  {trailerDescriptionGroups.length > 0 && (
                    <div className="mb-2 flex flex-wrap items-center gap-1.5">
                      <span className="text-[11.5px] font-semibold text-[#5B738B] dark:text-[#8D99A6]">
                        เลือกตามกลุ่ม Vehicle Description:
                      </span>
                      {trailerDescriptionGroups.map((grp) => {
                        const allInGroupSelected =
                          grp.trailerIds.length > 0 &&
                          grp.trailerIds.every((id) => formTrailerIds.includes(id));
                        return (
                          <button
                            key={grp.key}
                            type="button"
                            onClick={() => {
                              if (allInGroupSelected) {
                                setFormTrailerIds((prev) =>
                                  prev.filter((id) => !grp.trailerIds.includes(id))
                                );
                              } else {
                                setFormTrailerIds((prev) =>
                                  Array.from(new Set([...prev, ...grp.trailerIds]))
                                );
                              }
                              if (assignFormError) setAssignFormError("");
                            }}
                            className={`inline-flex items-center gap-1 rounded-[4px] border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                              allInGroupSelected
                                ? "border-[#0A6ED1] bg-[#0A6ED1] text-white dark:border-[#1B90FF] dark:bg-[#1B90FF]"
                                : "border-[#BCC6D0] bg-white text-[#0A6ED1] hover:border-[#0A6ED1] hover:bg-[#EEF4FA] dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-[#4DB1FF] dark:hover:bg-[#152646]"
                            }`}
                            title={`เลือกหางลากทั้งหมดในกลุ่ม ${grp.label} (${grp.trailerIds.join(", ")})`}
                          >
                            <span>{grp.label}</span>
                            <span className="font-mono text-[10.5px] opacity-85">
                              ({grp.trailerIds.length})
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {trailers.length === 0 ? (
                    <div className="rounded-[6px] border border-dashed border-[#BCC6D0] p-3 text-[12px] text-[#5B738B] dark:border-[#1E3A5F] dark:text-[#8D99A6]">
                      ยังไม่พบข้อมูลหางลาก (TTL-*) ในทะเบียนยานพาหนะ
                    </div>
                  ) : (
                    <div className="grid max-h-[176px] grid-cols-2 gap-2 overflow-y-auto rounded-[6px] border border-[#DCE2E8] bg-[#F7F8FA] p-2.5 sm:grid-cols-3 dark:border-[#1E3A5F] dark:bg-[#0C1930]">
                      {trailers.map((tl) => {
                        const selected = formTrailerIds.includes(tl.vehicleId);
                        return (
                          <button
                            key={tl.vehicleId}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => toggleFormTrailer(tl.vehicleId)}
                            className={`flex h-[34px] items-center justify-between gap-1.5 rounded-[6px] border px-2.5 text-left text-[12px] transition-colors cursor-pointer ${
                              selected
                                ? "border-[#0A6ED1] bg-[#0A6ED1] font-bold text-white dark:border-[#1B90FF] dark:bg-[#1B90FF]"
                                : "border-[#BCC6D0] bg-white font-semibold text-[#1D2D3E] hover:border-[#0A6ED1] hover:bg-[#EEF4FA] dark:border-[#1E3A5F] dark:bg-[#111E38] dark:text-[#E8F0F8] dark:hover:border-[#4DB1FF] dark:hover:bg-[#152646]"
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
                  <label className={FIORI_LABEL}>คำสั่ง / หมายเหตุจากหัวหน้างาน (ถ้ามี)</label>
                  <input
                    type="text"
                    value={formSupervisorNote}
                    onChange={(e) => setFormSupervisorNote(e.target.value)}
                    placeholder="เช่น เน้นตรวจสายลมเบรก ห่วงลาก และขาตั้งหางลากก่อนออกงาน"
                    className={FIORI_CONTROL_INPUT}
                  />
                </div>

                {assignFormError && (
                  <div className="flex items-center gap-2 rounded-[6px] border border-[#BB0000]/35 bg-[#FFF0F0] px-3 py-2 text-[12px] font-semibold text-[#BB0000] dark:border-[#DC2626]/60 dark:bg-[#2A1216] dark:text-[#F87171]">
                    <AlertTriangle size={14} className="shrink-0" />
                    <span>{assignFormError}</span>
                  </div>
                )}
              </div>

              <div className={FIORI_DIALOG_FOOTER}>
                <button
                  type="button"
                  onClick={() => setIsAssignModalOpen(false)}
                  className={FIORI_BTN_GHOST}
                >
                  ยกเลิก
                </button>
                <button type="submit" disabled={isSaving} className={FIORI_BTN_EMPHASIZED}>
                  <Check size={14} />
                  {editingRecord ? "บันทึกการแก้ไข" : "ยืนยันการจัดสรร"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 2: SAP FIORI DIALOG — Operator Equipment Inspection Checklist   */}
      {/* ===================================================================== */}
      {inspectingRecord && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-[#1D2D3E]/60 p-4"
          onMouseDown={() => setInspectingRecord(null)}
        >
          <div
            className={`${FIORI_DIALOG_SURFACE} max-h-[92vh] w-full max-w-[920px]`}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className={FIORI_DIALOG_HEADER}>
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[#0A6ED1] text-white dark:bg-[#1B90FF]">
                  <ClipboardCheck size={15} />
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-[14px] font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                    บันทึกผลตรวจเช็คอุปกรณ์ (รถหัวลาก & หางลาก)
                  </h3>
                  <p className="mt-0.5 text-[12px] tabular-nums text-[#5B738B] dark:text-[#8D99A6]">
                    พนักงาน: {inspectingRecord.assignedEmployeeName} · {inspectingRecord.checkDate}{" "}
                    · {inspectingRecord.shift} · {inspectingRecord.team} · หัวหน้างาน{" "}
                    {inspectingRecord.supervisorName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectingRecord(null)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-[#5B738B] transition-colors hover:bg-[#E5E9EE] hover:text-[#1D2D3E] dark:text-[#8D99A6] dark:hover:bg-[#152646] dark:hover:text-white cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X size={16} />
              </button>
            </div>

            <form
              onSubmit={handleSubmitInspection}
              className="flex flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 space-y-5 overflow-y-auto p-5">
                {inspectingRecord.supervisorNote && (
                  <div className="rounded-[6px] border border-[#0A6ED1]/30 bg-[#EBF5FE] px-3.5 py-2.5 text-[12px] text-[#085CAF] dark:border-[#1E4976] dark:bg-[#0C213D] dark:text-[#7DD3FC]">
                    <span className="font-bold">คำสั่งหัวหน้างาน: </span>
                    {inspectingRecord.supervisorNote}
                  </div>
                )}

                {/* Section A: Tractor Checklist */}
                {inspectingRecord.tractorId && inspectTractorItems.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2E8] pb-2.5 dark:border-[#1E3A5F]">
                      <div className="flex items-center gap-2">
                        <Truck size={16} className="text-[#0A6ED1] dark:text-[#4DB1FF]" />
                        <span className="text-[13.5px] font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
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
                          className="h-[30px] w-[168px] rounded-[5px] border border-[#BCC6D0] bg-white px-2.5 font-mono text-[12px] tabular-nums text-[#1D2D3E] placeholder:text-[#788FA6] outline-none hover:border-[#0A6ED1] focus:border-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-[#F5F6F7] dark:placeholder:text-[#6E86A3] dark:focus:border-[#1B90FF]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            markVehicleItemsAllPass("tractor", inspectingRecord.tractorId!)
                          }
                          className={FIORI_BTN_COMPACT_POSITIVE}
                        >
                          <Check size={12} /> ปกติทั้งหมด (หัวลาก)
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                      {inspectTractorItems.map(renderChecklistCard)}
                    </div>
                  </div>
                )}

                {/* Section B: Trailer Checklists */}
                {inspectTrailerGroups.map((group) => (
                  <div key={group.trailerId} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE2E8] pb-2.5 dark:border-[#1E3A5F]">
                      <div className="flex items-center gap-2">
                        <Link2 size={16} className="text-[#C66900] dark:text-[#FBBF24]" />
                        <span className="text-[13.5px] font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                          ตรวจเช็คอุปกรณ์หางลาก:{" "}
                          <span className="font-mono text-[#C66900] dark:text-[#FBBF24]">
                            {group.trailerId}
                          </span>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => markVehicleItemsAllPass("trailer", group.trailerId)}
                        className={FIORI_BTN_COMPACT_POSITIVE}
                      >
                        <Check size={12} /> ปกติทั้งหมด ({group.trailerId})
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                      {group.items.map(renderChecklistCard)}
                    </div>
                  </div>
                ))}

                {/* Inspector Summary Note */}
                <div>
                  <label className={FIORI_LABEL}>หมายเหตุเพิ่มเติมจากผู้ตรวจเช็ค (ถ้ามี)</label>
                  <input
                    type="text"
                    value={inspectNote}
                    onChange={(e) => setInspectNote(e.target.value)}
                    placeholder="ระบุรายละเอียดเพิ่มเติมหลังตรวจเช็คอุปกรณ์..."
                    className={FIORI_CONTROL_INPUT}
                  />
                </div>

                {/* Live Fiori Semantic Summary Strip */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-[6px] border px-4 py-3 text-[12.5px] ${
                    inspectFailCount > 0
                      ? "border-[#BB0000]/35 bg-[#FFF0F0] text-[#BB0000] dark:border-[#DC2626]/60 dark:bg-[#2A1216] dark:text-[#F87171]"
                      : "border-[#107E3E]/35 bg-[#F1FAF4] text-[#107E3E] dark:border-[#107E3E]/60 dark:bg-[#0D2818] dark:text-[#4ADE80]"
                  }`}
                >
                  <div className="inline-flex items-center gap-2 font-bold">
                    {inspectFailCount > 0 ? (
                      <AlertTriangle size={15} className="shrink-0" />
                    ) : (
                      <CheckCircle2 size={15} className="shrink-0" />
                    )}
                    <span>
                      สรุปผลตรวจ:{" "}
                      {inspectFailCount > 0
                        ? `พบข้อบกพร่อง ${inspectFailCount} จุด (ควรแจ้งซ่อม)`
                        : "ผ่านเกณฑ์พร้อมใช้งานทุกอุปกรณ์"}
                    </span>
                  </div>
                  <div className="font-mono font-semibold tabular-nums">
                    ปกติ {inspectPassCount}/{inspectItems.length} จุด
                  </div>
                </div>
              </div>

              <div className={FIORI_DIALOG_FOOTER}>
                <button
                  type="button"
                  onClick={() => setInspectingRecord(null)}
                  className={FIORI_BTN_GHOST}
                >
                  ยกเลิก
                </button>
                <button type="submit" disabled={isSaving} className={FIORI_BTN_EMPHASIZED}>
                  <Check size={14} />
                  บันทึกผลตรวจเช็คอุปกรณ์
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 3: SAP FIORI DIALOG — View Inspection Report Details            */}
      {/* ===================================================================== */}
      {viewingRecord && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-[#1D2D3E]/60 p-4"
          onMouseDown={() => setViewingRecord(null)}
        >
          <div
            className={`${FIORI_DIALOG_SURFACE} max-h-[90vh] w-full max-w-[800px]`}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className={FIORI_DIALOG_HEADER}>
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[#0A6ED1] text-white dark:bg-[#1B90FF]">
                  <Eye size={15} />
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-[14px] font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                    รายงานผลการตรวจเช็คอุปกรณ์
                  </h3>
                  <p className="mt-0.5 text-[12px] tabular-nums text-[#5B738B] dark:text-[#8D99A6]">
                    {viewingRecord.checkDate} · {viewingRecord.shift} · {viewingRecord.team} ·
                    ตรวจโดย {viewingRecord.checkedBy || viewingRecord.assignedEmployeeName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingRecord(null)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-[#5B738B] transition-colors hover:bg-[#E5E9EE] hover:text-[#1D2D3E] dark:text-[#8D99A6] dark:hover:bg-[#152646] dark:hover:text-white cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-[12.5px]">
              {/* Fiori Object Header Attributes */}
              <div className="grid grid-cols-1 gap-3 border-b border-[#E5E9EE] pb-3.5 sm:grid-cols-2 dark:border-[#1E3A5F]">
                <div>
                  <div className="text-[11.5px] font-semibold text-[#5B738B] dark:text-[#8D99A6]">
                    พนักงานผู้รับผิดชอบ
                  </div>
                  <div className="mt-0.5 font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                    {viewingRecord.assignedEmployeeName}
                  </div>
                </div>
                <div>
                  <div className="text-[11.5px] font-semibold text-[#5B738B] dark:text-[#8D99A6]">
                    หัวหน้างานผู้จัดสรร
                  </div>
                  <div className="mt-0.5 font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                    {viewingRecord.supervisorName}
                  </div>
                </div>
                <div>
                  <div className="text-[11.5px] font-semibold text-[#5B738B] dark:text-[#8D99A6]">
                    รถหัวลาก / หางลากที่ตรวจ
                  </div>
                  <div className="mt-0.5 font-mono font-bold text-[#0A6ED1] dark:text-[#4DB1FF]">
                    {(() => {
                      const viewingResolved = resolveRecordTrailers(viewingRecord);
                      return [
                        viewingRecord.tractorId ? `หัวลาก ${viewingRecord.tractorId}` : "",
                        viewingResolved.trailerIds.length > 0
                          ? `หางลาก ${viewingResolved.trailerIds.join(", ")}`
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" · ");
                    })()}
                  </div>
                </div>
                <div>
                  <div className="text-[11.5px] font-semibold text-[#5B738B] dark:text-[#8D99A6]">
                    สถานะและเวลาตรวจเสร็จ
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                    {renderStatusText(
                      viewingRecord.status,
                      (viewingRecord.checkItems || []).filter((i) => i.status === "Fail").length
                    )}
                    {viewingRecord.checkedAt && (
                      <span className="font-mono text-[11.5px] tabular-nums text-[#5B738B] dark:text-[#8D99A6]">
                        · {viewingRecord.checkedAt}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {viewingRecord.inspectorNote && (
                <div className="rounded-[6px] border border-[#DCE2E8] bg-[#F7F8FA] px-3.5 py-2.5 text-[12px] text-[#1D2D3E] dark:border-[#1E3A5F] dark:bg-[#0D1B33] dark:text-[#E8F0F8]">
                  <span className="font-bold">หมายเหตุผู้ตรวจ: </span>
                  {viewingRecord.inspectorNote}
                </div>
              )}

              <div className="overflow-hidden rounded-[6px] border border-[#DCE2E8] dark:border-[#1E3A5F]">
                <table className="ts-stats-table text-[12px]">
                  <thead>
                    <tr className="text-[11.5px] font-semibold">
                      <th className="ts-left">รหัสรถ</th>
                      <th className="ts-left">รายการตรวจเช็คอุปกรณ์</th>
                      <th className="ts-center">ผลตรวจ</th>
                      <th className="ts-left">หมายเหตุ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(viewingRecord.checkItems || []).map((it) => (
                      <tr key={it.id}>
                        <td className="ts-left font-mono font-bold text-[#1D2D3E] dark:text-[#F5F6F7] whitespace-nowrap">
                          {it.vehicleId}
                          <span className="ml-1 font-sans text-[11px] font-normal text-[#5B738B] dark:text-[#8D99A6]">
                            ({it.targetType === "tractor" ? "หัวลาก" : "หางลาก"})
                          </span>
                        </td>
                        <td className="ts-left font-medium text-[#1D2D3E] dark:text-[#E8F0F8]">
                          {it.label}
                        </td>
                        <td className="ts-center whitespace-nowrap">
                          <span
                            className={`font-bold ${
                              it.status === "Pass"
                                ? "text-[#107E3E] dark:text-[#4ADE80]"
                                : it.status === "Fail"
                                ? "text-[#BB0000] dark:text-[#F87171]"
                                : "text-[#5B738B] dark:text-[#8D99A6]"
                            }`}
                          >
                            {it.status === "Pass"
                              ? "ปกติ"
                              : it.status === "Fail"
                              ? "ชำรุด"
                              : "ไม่เกี่ยว"}
                          </span>
                        </td>
                        <td className="ts-left text-[#475E75] dark:text-[#A3B8D0]">
                          {it.remark || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className={FIORI_DIALOG_FOOTER}>
              {viewingRecord.status === "Defect" && onNavigateToFixFlush && (
                <button
                  type="button"
                  onClick={() => {
                    setViewingRecord(null);
                    onNavigateToFixFlush();
                  }}
                  className={FIORI_BTN_NEGATIVE}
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
                className={FIORI_BTN_SECONDARY}
              >
                <Pencil size={13} />
                แก้ไขผลตรวจ
              </button>
              <button
                type="button"
                onClick={() => setViewingRecord(null)}
                className={FIORI_BTN_EMPHASIZED}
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
