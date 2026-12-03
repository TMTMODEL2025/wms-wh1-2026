/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  Search,
  Filter,
  Plus,
  X,
  FileText,
  Check,
  Trash2,
  RotateCcw,
  Gauge,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Upload,
  Wrench,
  Truck,
  Zap,
  Link2,
  Box,
  History,
  Clock,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  List,
  LayoutGrid,
  Pencil,
  RefreshCw,
  MapPin,
  Users,
  Sun,
  Moon,
  UserCheck,
  Info,
  Loader2,
} from "lucide-react";
import { Vehicle } from "../types/officer";
import { useAuth } from "../contexts/AuthContext";
import {
  classifyPreStartVehicleCategory,
  getVehicleSearchableText,
  getVehicleTypeDisplayLabel,
  PreStartVehicleCategoryKey,
} from "../utils/vehicleHelpers";
import {
  appendWmsActivityLog,
  getActiveRecorderDisplay,
} from "../services/authWorkforceService";
import {
  buildPreStartTemplateItemDocId,
  deleteMhPreStartTemplateDocFromCloud,
  fetchMhDailyDutiesOnce,
  loadCachedMhDailyDuties,
  MH_SHIFTS,
  MhDailyDutyRecord,
  MhPreStartChecklistItem,
  MhPreStartInspectionRecord,
  MhPreStartSectionConfigDoc,
  MhPreStartTemplateDoc,
  saveMhPreStartInspectionToCloud,
  saveMhPreStartTemplateDocToCloud,
  subscribeToMhDailyDuties,
  subscribeToMhPreStartInspections,
  subscribeToMhPreStartTemplates,
  syncMhPreStartCategoryTemplatesToCloud,
} from "../services/forkliftDataService";

import check01Img from "../assets/images/prestart_engine_oil_1795685531654.jpg";
import check02Img from "../assets/images/prestart_coolant_tank_1795685533059.jpg";
import check03Img from "../assets/images/prestart_fuel_gauge_1795685532990.jpg";
import check04Img from "../assets/images/prestart_air_filter_1795685534651.jpg";
import check05Img from "../assets/images/prestart_drive_belt_1795685535812.jpg";
import check06Img from "../assets/images/prestart_brake_fluid_1795685534826.jpg";
import check07Img from "../assets/images/prestart_vehicle_lights_1795685535881.jpg";
import check08Img from "../assets/images/prestart_tire_tread_1795685537809.jpg";
import check09Img from "../assets/images/prestart_fluid_leak_1795685539748.jpg";
import check10Img from "../assets/images/prestart_brake_pedal_1795685541524.jpg";
import check11Img from "../assets/images/prestart_steering_wheel_1795685541414.jpg";
import check12Img from "../assets/images/prestart_tow_hitch_1795685543090.jpg";

import evCheck01Img from "../assets/images/ev_brake_pedals_1795695870014.jpg";
import evCheck02Img from "../assets/images/ev_steering_cab_1795695870972.jpg";
import evCheck03Img from "../assets/images/ev_lights_horn_1795695871003.jpg";
import evCheck04Img from "../assets/images/ev_wheel_tire_1795695873910.jpg";
import evCheck05Img from "../assets/images/ev_tow_hitch_1795695873869.jpg";
import evCheck06Img from "../assets/images/ev_battery_pack_1795695873842.jpg";
import evCheck07Img from "../assets/images/ev_fluid_reservoir_1795695875544.jpg";
import evCheck08Img from "../assets/images/ev_digital_display_1795695876842.jpg";
import evCheck09Img from "../assets/images/ev_tractor_safety_1795695878041.jpg";

import trailerCheck01Img from "../assets/images/trailer_tow_ring_1795696874025.jpg";
import trailerCheck02Img from "../assets/images/trailer_drawbar_frame_1795696874062.jpg";
import trailerCheck03Img from "../assets/images/trailer_air_electric_1795696874722.jpg";
import trailerCheck04Img from "../assets/images/trailer_flatbed_deck_1795696877246.jpg";
import trailerCheck05Img from "../assets/images/trailer_wheel_tire_1795696876222.jpg";
import trailerCheck06Img from "../assets/images/trailer_brake_assembly_1795696877894.jpg";
import trailerCheck07Img from "../assets/images/trailer_leaf_spring_1795696879427.jpg";
import trailerCheck08Img from "../assets/images/trailer_landing_leg_1795696881068.jpg";
import trailerCheck09Img from "../assets/images/trailer_lashing_ring_1795696883123.jpg";
import trailerCheck10Img from "../assets/images/trailer_rear_lights_1795696882272.jpg";
import trailerCheck11Img from "../assets/images/trailer_chassis_structure_1795696882971.jpg";

import forkliftCheck01Img from "../assets/images/forklift_lights_horn_1795697502219.jpg";
import forkliftCheck02Img from "../assets/images/forklift_wheel_tire_1795697507181.jpg";
import forkliftCheck03Img from "../assets/images/forklift_forks_carriage_1795697508087.jpg";
import forkliftCheck04Img from "../assets/images/forklift_mast_chains_1795697509568.jpg";
import forkliftCheck05Img from "../assets/images/forklift_hydraulic_tank_1795697511170.jpg";
import forkliftCheck06Img from "../assets/images/forklift_fluid_reservoir_1795697510458.jpg";
import forkliftCheck07Img from "../assets/images/forklift_battery_compartment_1795697510574.jpg";
import forkliftCheck08Img from "../assets/images/forklift_brake_pedals_1795697511937.jpg";
import forkliftCheck09Img from "../assets/images/forklift_steering_column_1795697512417.jpg";
import forkliftCheck10Img from "../assets/images/forklift_seat_seatbelt_1795697514904.jpg";
import forkliftCheck11Img from "../assets/images/forklift_lift_mast_1795697515761.jpg";
import forkliftCheck12Img from "../assets/images/forklift_overhead_guard_1795697515387.jpg";

type ChecklistItem = MhPreStartChecklistItem;
type InspectionRecord = MhPreStartInspectionRecord;

interface PreStartInspectionProps {
  vehicles: Vehicle[];
  onNavigateToFixFlush?: () => void;
}

const INITIAL_INSPECTIONS: InspectionRecord[] = [];

type InspectionSectionKey = "before_use" | "after_start" | "after_use_running";

interface InspectionSectionConfig {
  id: InspectionSectionKey;
  title: string;
  shortTitle: string;
  startOrder: number;
  endOrder: number;
}

const LEGACY_DIESEL_SECTIONS_STORAGE_KEY = "tmt_prestart_diesel_sections_v1";
const CATEGORY_SECTIONS_STORAGE_KEY = "tmt_prestart_category_sections_v1";

const DEFAULT_INSPECTION_SECTIONS: InspectionSectionConfig[] = [
  {
    id: "before_use",
    title: "1. ก่อนการใช้งาน",
    shortTitle: "ก่อนการใช้งาน",
    startOrder: 1,
    endOrder: 17,
  },
  {
    id: "after_start",
    title: "2. หลังติดเครื่อง",
    shortTitle: "หลังติดเครื่อง",
    startOrder: 18,
    endOrder: 21,
  },
  {
    id: "after_use_running",
    title: "3. หลังการใช้งาน ขณะเครื่องยนต์ยังติดอยู่",
    shortTitle: "หลังการใช้งาน (เครื่องยนต์ยังติดอยู่)",
    startOrder: 22,
    endOrder: 27,
  },
];

type CategorySectionsMap = Record<PreStartVehicleCategoryKey, InspectionSectionConfig[]>;

function isInspectionSectionKey(value: unknown): value is InspectionSectionKey {
  return value === "before_use" || value === "after_start" || value === "after_use_running";
}

function getDefaultSectionsForCategory(
  _category?: PreStartVehicleCategoryKey
): InspectionSectionConfig[] {
  return DEFAULT_INSPECTION_SECTIONS.map((s) => ({ ...s }));
}

function sanitizeSectionConfigList(rawList: unknown): InspectionSectionConfig[] {
  if (!Array.isArray(rawList)) return getDefaultSectionsForCategory();
  const byId = new Map<InspectionSectionKey, InspectionSectionConfig>();
  for (const entry of rawList) {
    if (
      entry &&
      typeof entry === "object" &&
      isInspectionSectionKey((entry as InspectionSectionConfig).id)
    ) {
      const cfg = entry as InspectionSectionConfig;
      const fallback = DEFAULT_INSPECTION_SECTIONS.find((d) => d.id === cfg.id)!;
      const startOrder =
        typeof cfg.startOrder === "number" &&
        Number.isFinite(cfg.startOrder) &&
        cfg.startOrder >= 1
          ? Math.round(cfg.startOrder)
          : fallback.startOrder;
      const endOrder =
        typeof cfg.endOrder === "number" &&
        Number.isFinite(cfg.endOrder) &&
        cfg.endOrder >= startOrder
          ? Math.round(cfg.endOrder)
          : Math.max(startOrder, fallback.endOrder);
      byId.set(cfg.id, {
        id: cfg.id,
        title: typeof cfg.title === "string" && cfg.title.trim() ? cfg.title.trim() : fallback.title,
        shortTitle:
          typeof cfg.shortTitle === "string" && cfg.shortTitle.trim()
            ? cfg.shortTitle.trim()
            : fallback.shortTitle,
        startOrder,
        endOrder,
      });
    }
  }
  return DEFAULT_INSPECTION_SECTIONS.map((fallback) => byId.get(fallback.id) || { ...fallback });
}

function loadCategorySections(): CategorySectionsMap {
  const result: CategorySectionsMap = {
    diesel_tractor: getDefaultSectionsForCategory("diesel_tractor"),
    ev_tractor: getDefaultSectionsForCategory("ev_tractor"),
    trailer: getDefaultSectionsForCategory("trailer"),
    forklift: getDefaultSectionsForCategory("forklift"),
    clamp_truck: getDefaultSectionsForCategory("clamp_truck"),
  };

  try {
    const rawMap = window.localStorage.getItem(CATEGORY_SECTIONS_STORAGE_KEY);
    if (rawMap) {
      const parsed = JSON.parse(rawMap) as Partial<Record<PreStartVehicleCategoryKey, unknown>>;
      if (parsed && typeof parsed === "object") {
        for (const cat of ALL_PRESTART_CATEGORIES) {
          if (Array.isArray(parsed[cat])) {
            result[cat] = sanitizeSectionConfigList(parsed[cat]);
          }
        }
        return result;
      }
    }

    // Seamless backward-compatibility migration from legacy diesel-only storage key
    const legacyDieselRaw = window.localStorage.getItem(LEGACY_DIESEL_SECTIONS_STORAGE_KEY);
    if (legacyDieselRaw) {
      result.diesel_tractor = sanitizeSectionConfigList(JSON.parse(legacyDieselRaw));
    }
  } catch {
    // Ignore storage read errors and fall back to defaults
  }

  return result;
}

function saveCategorySections(map: CategorySectionsMap): void {
  try {
    window.localStorage.setItem(CATEGORY_SECTIONS_STORAGE_KEY, JSON.stringify(map));
    window.localStorage.setItem(
      LEGACY_DIESEL_SECTIONS_STORAGE_KEY,
      JSON.stringify(map.diesel_tractor)
    );
  } catch {
    // Ignore storage restrictions
  }
}

function extractLeadingItemNumber(title?: string): number | null {
  const clean = (title || "").trim();
  const match = clean.match(/^(\d+)\s*(?:[.):\-]|\s|$)/);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isFinite(num) && num >= 1 ? num : null;
}

function extractItemSequenceNumber(
  item: { categoryThai?: string; orderNo?: number },
  fallbackIndex: number
): number {
  const leading = extractLeadingItemNumber(item.categoryThai);
  if (leading !== null) return leading;
  if (typeof item.orderNo === "number" && Number.isFinite(item.orderNo) && item.orderNo >= 1) {
    return Math.round(item.orderNo);
  }
  return fallbackIndex + 1;
}

function insertTemplateItemInOrder(
  currentItems: ChecklistTemplateItem[],
  newItem: ChecklistTemplateItem
): { nextList: ChecklistTemplateItem[]; insertedAtEnd: boolean } {
  const newNum = extractLeadingItemNumber(newItem.categoryThai);
  if (newNum !== null) {
    const insertIdx = currentItems.findIndex((existing) => {
      const existingNum = extractLeadingItemNumber(existing.categoryThai);
      return existingNum !== null && existingNum > newNum;
    });
    if (insertIdx !== -1) {
      const nextList = [...currentItems];
      nextList.splice(insertIdx, 0, newItem);
      return { nextList, insertedAtEnd: false };
    }
  }
  return { nextList: [...currentItems, newItem], insertedAtEnd: true };
}

function sortTemplateItemsByLeadingNumber(
  items: ChecklistTemplateItem[]
): ChecklistTemplateItem[] {
  return items
    .map((item, idx) => ({
      item,
      idx,
      num: extractLeadingItemNumber(item.categoryThai),
    }))
    .sort((a, b) => {
      if (a.num !== null && b.num !== null && a.num !== b.num) {
        return a.num - b.num;
      }
      if (a.num !== null && b.num === null) return -1;
      if (a.num === null && b.num !== null) return 1;
      return a.idx - b.idx;
    })
    .map(({ item }, idx) => ({ ...item, orderNo: idx + 1 }));
}

function inferSectionByOrder(
  orderNum: number,
  sections: InspectionSectionConfig[]
): InspectionSectionKey {
  for (const sec of sections) {
    if (orderNum >= sec.startOrder && orderNum <= sec.endOrder) {
      return sec.id;
    }
  }
  if (sections.length === 0) return "before_use";
  if (orderNum < sections[0].startOrder) return sections[0].id;
  for (let i = sections.length - 1; i >= 0; i--) {
    if (orderNum >= sections[i].startOrder) {
      return sections[i].id;
    }
  }
  return sections[0].id;
}

function resolveItemSection(
  item: { sectionId?: string; categoryThai?: string; orderNo?: number },
  index: number,
  sections: InspectionSectionConfig[]
): InspectionSectionKey {
  if (isInspectionSectionKey(item.sectionId)) {
    return item.sectionId;
  }
  const seq = extractItemSequenceNumber(item, index);
  return inferSectionByOrder(seq, sections);
}

interface ChecklistTemplateItem {
  id?: string;
  orderNo?: number;
  categoryThai: string;
  categoryEnglish: string;
  criteriaLines?: string[];
  imageUrl?: string;
  photoCleared?: boolean;
  isCustom?: boolean;
  sectionId?: InspectionSectionKey;
}

const LEGACY_CUSTOM_CHECKLIST_STORAGE_KEY = "tmt_prestart_custom_checklist_items_v1";
const CATEGORY_CHECKLIST_TEMPLATES_STORAGE_KEY =
  "tmt_prestart_category_checklist_templates_v2";
const ALL_PRESTART_CATEGORIES: PreStartVehicleCategoryKey[] = [
  "diesel_tractor",
  "ev_tractor",
  "trailer",
  "forklift",
  "clamp_truck",
];
type CategoryChecklistTemplateMap = Record<PreStartVehicleCategoryKey, ChecklistTemplateItem[]>;
const FULL_REFERENCE_POSTER_URL = "/assets/aistudio/image_7b6bdcc5.png";
const EV_REFERENCE_POSTER_URL = "/assets/aistudio/image_08197eb4.png";
const TRAILER_REFERENCE_POSTER_URL = "/assets/aistudio/image_3d9e8b1f.png";
const FORKLIFT_REFERENCE_POSTER_URL = "/assets/aistudio/image_9006648b.png";

/**
 * มาตรฐานจุดตรวจสอบประจำวัน (ก่อนใช้งานทุกครั้ง) 12 รายการ พร้อมรูปภาพประกอบความละเอียดสูง
 */
const DEFAULT_CHECKLIST_TEMPLATE: ChecklistTemplateItem[] = [
  {
    id: "daily-01",
    orderNo: 1,
    categoryThai: "1. ระดับน้ำมันเครื่อง",
    categoryEnglish: "ระดับต้องอยู่ระหว่าง MIN - MAX",
    criteriaLines: ["ระดับต้องอยู่ระหว่าง MIN - MAX"],
    imageUrl: check01Img,
  },
  {
    id: "daily-02",
    orderNo: 2,
    categoryThai: "2. ระดับน้ำหล่อเย็น",
    categoryEnglish: "ระดับต้องอยู่ระหว่าง FULL - LOW",
    criteriaLines: ["ระดับต้องอยู่ระหว่าง FULL - LOW"],
    imageUrl: check02Img,
  },
  {
    id: "daily-03",
    orderNo: 3,
    categoryThai: "3. ระดับน้ำมันเชื้อเพลิง",
    categoryEnglish: "ตรวจสอบปริมาณน้ำมันเพียงพอ",
    criteriaLines: ["ตรวจสอบปริมาณน้ำมันเพียงพอ"],
    imageUrl: check03Img,
  },
  {
    id: "daily-04",
    orderNo: 4,
    categoryThai: "4. กรองอากาศ",
    categoryEnglish: "ไม่อุดตัน / ไม่สกปรก",
    criteriaLines: ["ไม่อุดตัน / ไม่สกปรก"],
    imageUrl: check04Img,
  },
  {
    id: "daily-05",
    orderNo: 5,
    categoryThai: "5. สายพาน",
    categoryEnglish: "ไม่ชำรุด / ไม่หย่อน",
    criteriaLines: ["ไม่ชำรุด / ไม่หย่อน"],
    imageUrl: check05Img,
  },
  {
    id: "daily-06",
    orderNo: 6,
    categoryThai: "6. น้ำมันเบรก",
    categoryEnglish: "ระดับต้องอยู่ระหว่าง MIN - MAX",
    criteriaLines: ["ระดับต้องอยู่ระหว่าง MIN - MAX"],
    imageUrl: check06Img,
  },
  {
    id: "daily-07",
    orderNo: 7,
    categoryThai: "7. ระบบไฟ / แสงสว่าง",
    categoryEnglish: "ไฟหน้า / ไฟท้าย / ไฟเลี้ยว / แตร / ไฟเบรก",
    criteriaLines: ["ไฟหน้า / ไฟท้าย / ไฟเลี้ยว", "แตร / ไฟเบรก"],
    imageUrl: check07Img,
  },
  {
    id: "daily-08",
    orderNo: 8,
    categoryThai: "8. ลมยาง / สภาพยาง",
    categoryEnglish: "ลมยางตามกำหนด ดอกยางไม่สึกหรอ",
    criteriaLines: ["ลมยางตามกำหนด ดอกยางไม่สึกหรอ"],
    imageUrl: check08Img,
  },
  {
    id: "daily-09",
    orderNo: 9,
    categoryThai: "9. การรั่วซึม",
    categoryEnglish: "น้ำมันเครื่อง / น้ำมันเชื้อเพลิง / น้ำมันไฮดรอลิก / น้ำหล่อเย็น",
    criteriaLines: ["น้ำมันเครื่อง / น้ำมันเชื้อเพลิง", "น้ำมันไฮดรอลิก / น้ำหล่อเย็น"],
    imageUrl: check09Img,
  },
  {
    id: "daily-10",
    orderNo: 10,
    categoryThai: "10. ระบบเบรก",
    categoryEnglish: "เบรกทำงานปกติ ไม่จม / ไม่แข็ง",
    criteriaLines: ["เบรกทำงานปกติ ไม่จม / ไม่แข็ง"],
    imageUrl: check10Img,
  },
  {
    id: "daily-11",
    orderNo: 11,
    categoryThai: "11. พวงมาลัย",
    categoryEnglish: "หมุนได้ลื่น ไม่หลวม",
    criteriaLines: ["หมุนได้ลื่น ไม่หลวม"],
    imageUrl: check11Img,
  },
  {
    id: "daily-12",
    orderNo: 12,
    categoryThai: "12. ข้อต่อลาก / ชุดลาก",
    categoryEnglish: "สลักล็อกแน่นหนา ไม่มีการชำรุด",
    criteriaLines: ["สลักล็อกแน่นหนา ไม่มีการชำรุด"],
    imageUrl: check12Img,
  },
];

/**
 * มาตรฐานจุดตรวจสอบประจำวัน (ก่อนใช้งานทุกครั้ง) เฉพาะรถหัวลากไฟฟ้า EV 9 รายการ พร้อมรูปภาพประกอบความละเอียดสูง
 */
const EV_CHECKLIST_TEMPLATE: ChecklistTemplateItem[] = [
  {
    id: "ev-01",
    orderNo: 1,
    categoryThai: "1. ระบบเบรก",
    categoryEnglish: "ตรวจความแน่นของแป้นเบรก / ระยะฟรีของแป้น / เบรกมือทำงานปกติ",
    criteriaLines: [
      "ตรวจความแน่นของแป้นเบรก",
      "ระยะฟรีของแป้น",
      "เบรกมือทำงานปกติ",
    ],
    imageUrl: evCheck01Img,
  },
  {
    id: "ev-02",
    orderNo: 2,
    categoryThai: "2. พวงมาลัย",
    categoryEnglish: "หมุนเลี้ยวได้ปกติ / ไม่มีเสียงผิดปกติ / พวงมาลัยไม่หลวม",
    criteriaLines: [
      "หมุนเลี้ยวได้ปกติ",
      "ไม่มีเสียงผิดปกติ",
      "พวงมาลัยไม่หลวม",
    ],
    imageUrl: evCheck02Img,
  },
  {
    id: "ev-03",
    orderNo: 3,
    categoryThai: "3. สัญญาณไฟ / แตร",
    categoryEnglish: "ไฟหน้า / ไฟท้าย / ไฟเลี้ยว / ไฟเบรก / ไฟสัญญาณ / ไฟฉุกเฉิน / แตรดังปกติ",
    criteriaLines: [
      "ไฟหน้า / ไฟท้าย",
      "ไฟเลี้ยว / ไฟเบรก",
      "ไฟสัญญาณ / ไฟฉุกเฉิน",
      "แตรดังปกติ",
    ],
    imageUrl: evCheck03Img,
  },
  {
    id: "ev-04",
    orderNo: 4,
    categoryThai: "4. ล้อ / ยาง",
    categoryEnglish: "ลมยางเหมาะสม / ดอกยางไม่สึกผิดปกติ / ไม่มีรอยบวม ฉีกขาด / น็อตล้อแน่น",
    criteriaLines: [
      "ลมยางเหมาะสม",
      "ดอกยางไม่สึกผิดปกติ",
      "ไม่มีรอยบวม / ฉีกขาด",
      "น็อตล้อแน่น",
    ],
    imageUrl: evCheck04Img,
  },
  {
    id: "ev-05",
    orderNo: 5,
    categoryThai: "5. อุปกรณ์ลากจูง",
    categoryEnglish: "สลักล็อกแน่น / ไม่มีรอยแตกร้าว / สลักตัวล็อกทำงานปกติ / ไม่สึกหรอผิดปกติ",
    criteriaLines: [
      "สลักล็อกแน่น",
      "ไม่มีรอยแตกร้าว",
      "สลัก/ตัวล็อกทำงานปกติ",
      "ไม่มีการสึกหรอผิดปกติ",
    ],
    imageUrl: evCheck05Img,
  },
  {
    id: "ev-06",
    orderNo: 6,
    categoryThai: "6. แบตเตอรี่ (รถไฟฟ้า)",
    categoryEnglish: "ระดับน้ำกลั่น (ถ้ามี) / ขั้วแบตเตอรี่แน่น / ไม่มีคราบขาว การกัดกร่อน / สายไฟไม่ชำรุด",
    criteriaLines: [
      "ระดับน้ำกลั่น (ถ้ามี)",
      "ขั้วแบตเตอรี่แน่น",
      "ไม่มีคราบขาว / การกัดกร่อน",
      "สายไฟไม่ชำรุด",
    ],
    imageUrl: evCheck06Img,
  },
  {
    id: "ev-07",
    orderNo: 7,
    categoryThai: "7. ของเหลว",
    categoryEnglish: "ระดับน้ำมันเบรก / ระดับน้ำหล่อเย็น (ถ้ามี) / ไม่มีรอยรั่วซึม",
    criteriaLines: [
      "ระดับน้ำมันเบรก",
      "ระดับน้ำหล่อเย็น (ถ้ามี)",
      "ไม่มีรอยรั่วซึม",
    ],
    imageUrl: evCheck07Img,
  },
  {
    id: "ev-08",
    orderNo: 8,
    categoryThai: "8. ระบบไฟ / หน้าจอ",
    categoryEnglish: "หน้าจอแสดงผลปกติ / ไม่มี Code แจ้งเตือน / เกจวัดต่างๆ ทำงานปกติ",
    criteriaLines: [
      "หน้าจอแสดงผลปกติ",
      "ไม่มี Code แจ้งเตือน",
      "เกจวัดต่างๆ ทำงานปกติ",
    ],
    imageUrl: evCheck08Img,
  },
  {
    id: "ev-09",
    orderNo: 9,
    categoryThai: "9. ความสะอาด / ความปลอดภัย",
    categoryEnglish: "กระจกมองหลัง / กระจกไฟส่องสว่าง / ไม่มีสิ่งกีดขวางการขับขี่ / อุปกรณ์เซฟตี้ครบ",
    criteriaLines: [
      "กระจกมองหลัง",
      "กระจก/ไฟส่องสว่าง",
      "ไม่มีสิ่งกีดขวางการขับขี่",
      "อุปกรณ์เซฟตี้ครบ",
    ],
    imageUrl: evCheck09Img,
  },
];

/**
 * มาตรฐานจุดตรวจสอบประจำวัน (ก่อนใช้งานทุกครั้ง) เฉพาะหางลาก 11 รายการ พร้อมรูปภาพประกอบความละเอียดสูง
 */
const TRAILER_CHECKLIST_TEMPLATE: ChecklistTemplateItem[] = [
  {
    id: "trailer-01",
    orderNo: 1,
    categoryThai: "1. หัวลาก / ห่วงลาก",
    categoryEnglish: "ตรวจสอบการสึกหรอ แตกหัก / ห่วงลากไม่บิดเบี้ยว / สลักล็อกแน่นหนา / จาระบีหล่อลื่น",
    criteriaLines: [
      "ตรวจสอบการสึกหรอ / แตกหัก",
      "ห่วงลากไม่บิดเบี้ยว",
      "สลักล็อกแน่นหนา",
      "จาระบีหล่อลื่น",
    ],
    imageUrl: trailerCheck01Img,
  },
  {
    id: "trailer-02",
    orderNo: 2,
    categoryThai: "2. แกนลาก (Drawbar)",
    categoryEnglish: "ตรวจสอบการบิดงอ รอยแตก / น็อตยึดแน่น ไม่หลวม / สภาพโดยรวมแข็งแรงดี",
    criteriaLines: [
      "ตรวจสอบการบิดงอ / รอยแตก",
      "น็อตยึดแน่น ไม่หลวม",
      "สภาพโดยรวมแข็งแรงดี",
    ],
    imageUrl: trailerCheck02Img,
  },
  {
    id: "trailer-03",
    orderNo: 3,
    categoryThai: "3. สายลม / สายไฟ",
    categoryEnglish: "สายลมไม่แตกร้าว รั่วซึม / ข้อต่อลมแน่น ไม่รั่ว / สายไฟไม่ชำรุด / ไฟทุกดวงใช้งานได้",
    criteriaLines: [
      "สายลมไม่แตกร้าว/รั่วซึม",
      "ข้อต่อลมแน่น ไม่รั่ว",
      "สายไฟไม่ชำรุด",
      "ไฟทุกดวงใช้งานได้",
    ],
    imageUrl: trailerCheck03Img,
  },
  {
    id: "trailer-04",
    orderNo: 4,
    categoryThai: "4. พื้นหางลาก (Deck)",
    categoryEnglish: "พื้นไม่บิดงอ แตกหัก / เชื่อมต่อแน่นหนา / ไม่มีของหลวมบนพื้น",
    criteriaLines: [
      "พื้นไม่บิดงอ / แตกหัก",
      "เชื่อมต่อแน่นหนา",
      "ไม่มีของหลวมบนพื้น",
    ],
    imageUrl: trailerCheck04Img,
  },
  {
    id: "trailer-05",
    orderNo: 5,
    categoryThai: "5. ล้อ และยาง",
    categoryEnglish: "ลมยางเหมาะสม / ดอกยางไม่สึกหรอเกินไป / ไม่มีบาดแผล ฉีกขาด / น็อตล้อแน่นครบทุกตัว",
    criteriaLines: [
      "ลมยางเหมาะสม",
      "ดอกยางไม่สึกหรอเกินไป",
      "ไม่มีบาดแผล / ฉีกขาด",
      "น็อตล้อแน่นครบทุกตัว",
    ],
    imageUrl: trailerCheck05Img,
  },
  {
    id: "trailer-06",
    orderNo: 6,
    categoryThai: "6. ระบบเบรก",
    categoryEnglish: "เบรกทำงานปกติ / ผ้าเบรกไม่สึกหรอเกินไป / ไม่มีรอยรั่วของลม / ปรับตั้งระยะเบรกเหมาะสม",
    criteriaLines: [
      "เบรกทำงานปกติ",
      "ผ้าเบรกไม่สึกหรอเกินไป",
      "ไม่มีรอยรั่วของลม",
      "ปรับตั้งระยะเบรกเหมาะสม",
    ],
    imageUrl: trailerCheck06Img,
  },
  {
    id: "trailer-07",
    orderNo: 7,
    categoryThai: "7. แหนบ / ช่วงล่าง",
    categoryEnglish: "แหนบไม่แตก หัก / น็อตยึดแน่น / ไม่มีเสียงผิดปกติ / โช้คอัพไม่รั่ว",
    criteriaLines: [
      "แหนบไม่แตก / หัก",
      "น็อตยึดแน่น",
      "ไม่มีเสียงผิดปกติ",
      "โช้คอัพไม่รั่ว",
    ],
    imageUrl: trailerCheck07Img,
  },
  {
    id: "trailer-08",
    orderNo: 8,
    categoryThai: "8. ตัวรองรับ (ขาตั้ง)",
    categoryEnglish: "ขาตั้งยกขึ้น-ลงได้ปกติ / แข็งแรง ไม่บิดงอ / สลักล็อกใช้งานได้",
    criteriaLines: [
      "ขาตั้งยกขึ้น-ลงได้ปกติ",
      "แข็งแรง ไม่บิดงอ",
      "สลักล็อกใช้งานได้",
    ],
    imageUrl: trailerCheck08Img,
  },
  {
    id: "trailer-09",
    orderNo: 9,
    categoryThai: "9. อุปกรณ์ยึดสินค้า",
    categoryEnglish: "ห่วงยึดไม่หลวม ไม่หัก / ใช้งานได้ดีทุกจุด / ไม่มีการเชื่อมที่แตกหัก",
    criteriaLines: [
      "ห่วงยึดไม่หลวม / ไม่หัก",
      "ใช้งานได้ดีทุกจุด",
      "ไม่มีการเชื่อมที่แตกหัก",
    ],
    imageUrl: trailerCheck09Img,
  },
  {
    id: "trailer-10",
    orderNo: 10,
    categoryThai: "10. ไฟ / แผ่นสะท้อนแสง",
    categoryEnglish: "ไฟท้าย ไฟเบรก ไฟเลี้ยว / ไฟส่องป้ายทะเบียน / แผ่นสะท้อนแสงครบ / สะอาด มองเห็นชัดเจน",
    criteriaLines: [
      "ไฟท้าย, ไฟเบรก, ไฟเลี้ยว",
      "ไฟส่องป้ายทะเบียน",
      "แผ่นสะท้อนแสงครบ",
      "สะอาด มองเห็นชัดเจน",
    ],
    imageUrl: trailerCheck10Img,
  },
  {
    id: "trailer-11",
    orderNo: 11,
    categoryThai: "11. โครงสร้างโดยรวม",
    categoryEnglish: "โครงสร้างไม่บิดงอ / ไม่มีรอยแตก รอยเชื่อมฉีก / สีไม่หลุดกร่อนมากผิดปกติ / ความสะอาดเรียบร้อย",
    criteriaLines: [
      "โครงสร้างไม่บิดงอ",
      "ไม่มีรอยแตก / รอยเชื่อมฉีก",
      "สีไม่หลุดกร่อนมากผิดปกติ",
      "ความสะอาดเรียบร้อย",
    ],
    imageUrl: trailerCheck11Img,
  },
];

/**
 * มาตรฐานจุดตรวจสอบประจำวัน (ก่อนใช้งานทุกครั้ง) เฉพาะรถโฟล์คลิฟท์ 12 รายการ พร้อมรูปภาพประกอบความละเอียดสูง
 */
const FORKLIFT_CHECKLIST_TEMPLATE: ChecklistTemplateItem[] = [
  {
    id: "forklift-01",
    orderNo: 1,
    categoryThai: "1. ระบบไฟ / สัญญาณ",
    categoryEnglish: "ไฟหน้า, ไฟท้าย / ไฟเลี้ยว, ไฟเบรก / ไฟสัญญาณถอยหลัง / แตร",
    criteriaLines: [
      "ไฟหน้า, ไฟท้าย",
      "ไฟเลี้ยว, ไฟเบรก",
      "ไฟสัญญาณถอยหลัง",
      "แตร",
    ],
    imageUrl: forkliftCheck01Img,
  },
  {
    id: "forklift-02",
    orderNo: 2,
    categoryThai: "2. ยาง / ล้อ",
    categoryEnglish: "สภาพดอกยาง / แรงดันลม (ถ้าเป็นลม) / น็อตล้อแน่น",
    criteriaLines: [
      "สภาพดอกยาง",
      "แรงดันลม (ถ้าเป็นลม)",
      "น็อตล้อแน่น",
    ],
    imageUrl: forkliftCheck02Img,
  },
  {
    id: "forklift-03",
    orderNo: 3,
    categoryThai: "3. งา / โครงงา",
    categoryEnglish: "งาไม่บิดงอ แตกร้าว / สลักล็อกแน่น / โครงงาไม่ร้าว หัก",
    criteriaLines: [
      "งาไม่บิดงอ / แตกร้าว",
      "สลักล็อกแน่น",
      "โครงงาไม่ร้าว / หัก",
    ],
    imageUrl: forkliftCheck03Img,
  },
  {
    id: "forklift-04",
    orderNo: 4,
    categoryThai: "4. โซ่ / สายไฮดรอลิก",
    categoryEnglish: "โซ่ไม่หย่อน หล่อลื่น / สายไฮดรอลิกไม่รั่ว / ข้อต่อไม่หลวม",
    criteriaLines: [
      "โซ่ไม่หย่อน / หล่อลื่น",
      "สายไฮดรอลิกไม่รั่ว",
      "ข้อต่อไม่หลวม",
    ],
    imageUrl: forkliftCheck04Img,
  },
  {
    id: "forklift-05",
    orderNo: 5,
    categoryThai: "5. น้ำมันไฮดรอลิก",
    categoryEnglish: "ระดับน้ำมันอยู่ในเกณฑ์ / น้ำมันไม่ขุ่น ไม่มีกลิ่นไหม้",
    criteriaLines: [
      "ระดับน้ำมันอยู่ในเกณฑ์",
      "น้ำมันไม่ขุ่น / ไม่มีกลิ่นไหม้",
    ],
    imageUrl: forkliftCheck05Img,
  },
  {
    id: "forklift-06",
    orderNo: 6,
    categoryThai: "6. ระดับน้ำ / ของเหลว",
    categoryEnglish: "น้ำหล่อเย็น (Radiator) / น้ำกลั่นแบตเตอรี่ / น้ำมันเบรก",
    criteriaLines: [
      "น้ำหล่อเย็น (Radiator)",
      "น้ำกลั่นแบตเตอรี่",
      "น้ำมันเบรก",
    ],
    imageUrl: forkliftCheck06Img,
  },
  {
    id: "forklift-07",
    orderNo: 7,
    categoryThai: "7. แบตเตอรี่ (ไฟฟ้า)",
    categoryEnglish: "ระดับน้ำกลั่น / ขั้วแบตไม่หลวม ไม่เป็นสนิม / สายไฟไม่ชำรุด",
    criteriaLines: [
      "ระดับน้ำกลั่น",
      "ขั้วแบตไม่หลวม / ไม่เป็นสนิม",
      "สายไฟไม่ชำรุด",
    ],
    imageUrl: forkliftCheck07Img,
  },
  {
    id: "forklift-08",
    orderNo: 8,
    categoryThai: "8. เบรก",
    categoryEnglish: "เบรกเท้าเหยียบแล้วอยู่ / เบรกมือใช้งานได้ดี",
    criteriaLines: [
      "เบรกเท้าเหยียบแล้วอยู่",
      "เบรกมือใช้งานได้ดี",
    ],
    imageUrl: forkliftCheck08Img,
  },
  {
    id: "forklift-09",
    orderNo: 9,
    categoryThai: "9. พวงมาลัย / ชุดบังคับเลี้ยว (Power Steering)",
    categoryEnglish: "พวงมาลัยหมุนปกติ / ไม่มีเสียงผิดปกติ / Power Steering น้ำมันไม่รั่ว",
    criteriaLines: [
      "พวงมาลัยหมุนปกติ",
      "ไม่มีเสียงผิดปกติ",
      "Power Steering น้ำมันไม่รั่ว",
    ],
    imageUrl: forkliftCheck09Img,
  },
  {
    id: "forklift-10",
    orderNo: 10,
    categoryThai: "10. กระจก / ที่นั่ง / เข็มขัด",
    categoryEnglish: "กระจกมองหลัง / ที่นั่งไม่ชำรุด / เข็มขัดนิรภัยใช้งานได้",
    criteriaLines: [
      "กระจกมองหลัง",
      "ที่นั่งไม่ชำรุด",
      "เข็มขัดนิรภัยใช้งานได้",
    ],
    imageUrl: forkliftCheck10Img,
  },
  {
    id: "forklift-11",
    orderNo: 11,
    categoryThai: "11. เสายก / ไฮดรอลิก",
    categoryEnglish: "ยกขึ้น-ลง นิ่ม ไหลลื่น / ไม่รั่วซึม / เอียงหน้า-หลังปกติ",
    criteriaLines: [
      "ยกขึ้น-ลง นิ่ม ไหลลื่น",
      "ไม่รั่วซึม",
      "เอียงหน้า-หลังปกติ",
    ],
    imageUrl: forkliftCheck11Img,
  },
  {
    id: "forklift-12",
    orderNo: 12,
    categoryThai: "12. โครงหลังคา / ไฟสัญญาณ",
    categoryEnglish: "โครงหลังคาแน่นหนา / ไฟสัญญาณหมุน / สติกเกอร์ความปลอดภัย",
    criteriaLines: [
      "โครงหลังคาแน่นหนา",
      "ไฟสัญญาณหมุน",
      "สติกเกอร์ความปลอดภัย",
    ],
    imageUrl: forkliftCheck12Img,
  },
];

function getDefaultChecklistTemplateForCategory(
  category: PreStartVehicleCategoryKey
): ChecklistTemplateItem[] {
  switch (category) {
    case "diesel_tractor":
      return DEFAULT_CHECKLIST_TEMPLATE.map((item) => ({
        ...item,
        criteriaLines: item.criteriaLines ? [...item.criteriaLines] : undefined,
      }));
    case "ev_tractor":
      return EV_CHECKLIST_TEMPLATE.map((item) => ({
        ...item,
        criteriaLines: item.criteriaLines ? [...item.criteriaLines] : undefined,
      }));
    case "trailer":
      return TRAILER_CHECKLIST_TEMPLATE.map((item) => ({
        ...item,
        criteriaLines: item.criteriaLines ? [...item.criteriaLines] : undefined,
      }));
    case "forklift":
      return FORKLIFT_CHECKLIST_TEMPLATE.map((item) => ({
        ...item,
        criteriaLines: item.criteriaLines ? [...item.criteriaLines] : undefined,
      }));
    case "clamp_truck":
      return [];
  }
}

function resolveTemplateMetaForItem(
  item: ChecklistItem,
  scopedTemplates: ChecklistTemplateItem[],
  fallbackTemplates: ChecklistTemplateItem[] = []
): ChecklistTemplateItem | undefined {
  const searchIn = (sources: ChecklistTemplateItem[]) => {
    if (item.id) {
      const byId = sources.find((t) => t.id === item.id);
      if (byId) return byId;
    }
    const cleanTitle = (item.categoryThai || "").trim();
    const exactTitle = sources.find((t) => t.categoryThai === cleanTitle);
    if (exactTitle) return exactTitle;
    return sources.find((t) => {
      const stripped = t.categoryThai.replace(/^\d+\.\s*/, "").trim();
      return stripped.length > 0 && cleanTitle.includes(stripped);
    });
  };

  return searchIn(scopedTemplates) ?? (fallbackTemplates.length > 0 ? searchIn(fallbackTemplates) : undefined);
}

function isSafeImageSrc(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith("data:image/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/")
  );
}

async function compressChecklistImageFile(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("กรุณาเลือกไฟล์รูปภาพเท่านั้น (JPG, PNG, WebP)");
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error("ไฟล์รูปภาพมีขนาดใหญ่เกิน 15 MB กรุณาเลือกรูปที่เล็กลง");
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("ไม่สามารถอ่านไฟล์รูปภาพได้"));
      }
    };
    reader.onerror = () => reject(new Error("ไม่สามารถอ่านไฟล์รูปภาพได้"));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("ไม่สามารถประมวลผลรูปภาพนี้ได้"));
    el.src = rawDataUrl;
  });

  const encodeAt = (maxW: number, maxH: number, quality: number): string => {
    const scale = Math.min(1, maxW / img.width, maxH / img.height);
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("เบราว์เซอร์ไม่รองรับการย่อขนาดรูปภาพ");
    }
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);
    return canvas.toDataURL("image/jpeg", quality);
  };

  let compressed = encodeAt(640, 480, 0.72);
  if (compressed.length > 105_000) {
    compressed = encodeAt(480, 360, 0.62);
  }
  if (compressed.length > 115_000) {
    compressed = encodeAt(400, 300, 0.52);
  }
  return compressed;
}

function sanitizeTemplateList(
  rawList: unknown,
  category: PreStartVehicleCategoryKey
): ChecklistTemplateItem[] {
  if (!Array.isArray(rawList)) return [];
  const defaults = getDefaultChecklistTemplateForCategory(category);
  const defaultById = new Map(defaults.map((item) => [item.id, item]));

  return rawList
    .filter(
      (item): item is ChecklistTemplateItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as ChecklistTemplateItem).categoryThai === "string" &&
        (item as ChecklistTemplateItem).categoryThai.trim().length > 0
    )
    .map((item, idx) => {
      const id =
        typeof item.id === "string" && item.id.trim()
          ? item.id.trim()
          : `${category}-item-${idx + 1}`;
      const matchedDefault = defaultById.get(id);
      const rawImage = isSafeImageSrc(item.imageUrl) ? item.imageUrl.trim() : undefined;
      const criteriaLines = Array.isArray(item.criteriaLines)
        ? item.criteriaLines.filter((line): line is string => typeof line === "string" && line.trim().length > 0)
        : matchedDefault?.criteriaLines;
      return {
        id,
        orderNo: typeof item.orderNo === "number" ? item.orderNo : idx + 1,
        categoryThai: item.categoryThai.trim(),
        categoryEnglish:
          typeof item.categoryEnglish === "string" ? item.categoryEnglish.trim() : "",
        criteriaLines: criteriaLines && criteriaLines.length > 0 ? criteriaLines : undefined,
        imageUrl: item.photoCleared ? undefined : rawImage,
        photoCleared: item.photoCleared === true ? true : undefined,
        isCustom: Boolean(item.isCustom),
        sectionId: isInspectionSectionKey(item.sectionId) ? item.sectionId : undefined,
      };
    });
}

function loadLegacyCustomItems(): ChecklistTemplateItem[] {
  try {
    const raw = window.localStorage.getItem(LEGACY_CUSTOM_CHECKLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sanitizeTemplateList(parsed, "diesel_tractor").map((item) => ({
      ...item,
      isCustom: true,
    }));
  } catch {
    return [];
  }
}

function loadCategoryChecklistTemplates(): CategoryChecklistTemplateMap {
  const defaultsMap: CategoryChecklistTemplateMap = {
    diesel_tractor: getDefaultChecklistTemplateForCategory("diesel_tractor"),
    ev_tractor: getDefaultChecklistTemplateForCategory("ev_tractor"),
    trailer: getDefaultChecklistTemplateForCategory("trailer"),
    forklift: getDefaultChecklistTemplateForCategory("forklift"),
    clamp_truck: getDefaultChecklistTemplateForCategory("clamp_truck"),
  };

  try {
    const raw = window.localStorage.getItem(CATEGORY_CHECKLIST_TEMPLATES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const result = { ...defaultsMap };
        for (const cat of ALL_PRESTART_CATEGORIES) {
          if (Array.isArray((parsed as Record<string, unknown>)[cat])) {
            result[cat] = sanitizeTemplateList((parsed as Record<string, unknown>)[cat], cat);
          }
        }
        return result;
      }
    }
  } catch {
    // Ignore storage read errors and fall back to defaults
  }

  // First-time migration from legacy v1 key: attach legacy items ONLY to diesel_tractor
  const legacyItems = loadLegacyCustomItems();
  if (legacyItems.length > 0) {
    const existingTitles = new Set(
      defaultsMap.diesel_tractor.map((item) => item.categoryThai.trim().toLowerCase())
    );
    const dedupedLegacy = legacyItems.filter(
      (item) => !existingTitles.has(item.categoryThai.trim().toLowerCase())
    );
    defaultsMap.diesel_tractor = [...defaultsMap.diesel_tractor, ...dedupedLegacy];
  }

  return defaultsMap;
}

function saveCategoryChecklistTemplates(map: CategoryChecklistTemplateMap): void {
  try {
    window.localStorage.setItem(CATEGORY_CHECKLIST_TEMPLATES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Fallback: strip large base64 data URLs only if localStorage quota is exceeded
    try {
      const stripped = {} as CategoryChecklistTemplateMap;
      for (const cat of ALL_PRESTART_CATEGORIES) {
        stripped[cat] = map[cat].map((item) => {
          if (item.imageUrl && item.imageUrl.startsWith("data:image/")) {
            const { imageUrl: _img, ...rest } = item;
            return rest;
          }
          return item;
        });
      }
      window.localStorage.setItem(CATEGORY_CHECKLIST_TEMPLATES_STORAGE_KEY, JSON.stringify(stripped));
    } catch {
      // Ignore private browsing or storage restrictions
    }
  }
}

// SAP Fiori Horizon Enterprise Design Tokens (Unified with Material Handling SAP Fiori standard)
const FIORI_BTN_BASE =
  "inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-[6px] border px-3.5 py-1.5 text-[12.5px] font-semibold leading-none whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6ED1]/35 dark:focus-visible:ring-[#4DB1FF]/40";

const FIORI_BTN_PRIMARY = `${FIORI_BTN_BASE} border-[#0A6ED1] bg-[#0A6ED1] text-white hover:bg-[#085CAF] hover:border-[#085CAF] active:bg-[#074D93] dark:border-[#1B90FF] dark:bg-[#1B90FF] dark:text-white dark:hover:bg-[#339CFF] dark:hover:border-[#339CFF]`;

const FIORI_BTN_SECONDARY = `${FIORI_BTN_BASE} border-[#BCC6D0] bg-white text-[#0A6ED1] hover:bg-[#EEF4FA] hover:border-[#0A6ED1] active:bg-[#E2EFFB] dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-[#4DB1FF] dark:hover:bg-[#152646] dark:hover:border-[#4DB1FF]`;

const FIORI_BTN_COMPACT_BASE =
  "inline-flex min-h-[30px] items-center justify-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-[12px] font-semibold leading-none whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6ED1]/35 dark:focus-visible:ring-[#4DB1FF]/40";

const FIORI_BTN_COMPACT_PRIMARY = `${FIORI_BTN_COMPACT_BASE} border-[#0A6ED1] bg-[#0A6ED1] text-white hover:bg-[#085CAF] hover:border-[#085CAF] dark:border-[#1B90FF] dark:bg-[#1B90FF] dark:text-white dark:hover:bg-[#339CFF]`;

const FIORI_BTN_COMPACT_SECONDARY = `${FIORI_BTN_COMPACT_BASE} border-[#BCC6D0] bg-white text-[#0A6ED1] hover:bg-[#EEF4FA] hover:border-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-[#4DB1FF] dark:hover:bg-[#152646] dark:hover:border-[#4DB1FF]`;

const FIORI_BTN_COMPACT_ACTIVE = `${FIORI_BTN_COMPACT_BASE} border-[#0A6ED1] bg-[#EBF5FE] text-[#085CAF] hover:bg-[#DDEEFD] dark:border-[#4DB1FF] dark:bg-[#152D52] dark:text-[#7DD3FC]`;

const FIORI_BTN_COMPACT_POSITIVE = `${FIORI_BTN_COMPACT_BASE} border-[#A7E3BE] bg-[#F1FDF6] text-[#107E3E] hover:bg-[#E1FAEA] hover:border-[#107E3E] dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50`;

const FIORI_BTN_COMPACT_NEGATIVE = `${FIORI_BTN_COMPACT_BASE} border-[#F5B7B1] bg-white text-[#BB0000] hover:bg-[#FFF2F2] hover:border-[#BB0000] dark:border-rose-800 dark:bg-[#0C1930] dark:text-rose-300 dark:hover:bg-rose-950/60 dark:hover:border-rose-500`;

const FIORI_BTN_GHOST_COMPACT = `${FIORI_BTN_COMPACT_BASE} border-transparent bg-transparent text-[#0A6ED1] hover:border-[#0A6ED1]/25 hover:bg-[#EBF5FE] dark:text-[#4DB1FF] dark:hover:border-[#1E3A5F] dark:hover:bg-[#152646]`;

const FIORI_BTN_MINI_SECONDARY =
  "inline-flex min-h-[26px] items-center justify-center gap-1 rounded-[5px] border border-[#BCC6D0] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0A6ED1] hover:bg-[#EEF4FA] hover:border-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-[#4DB1FF] dark:hover:bg-[#152646] leading-none whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45";

const FIORI_BTN_MINI_NEGATIVE =
  "inline-flex min-h-[26px] items-center justify-center gap-1 rounded-[5px] border border-[#F5B7B1] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#BB0000] hover:bg-[#FFF2F2] hover:border-[#BB0000] dark:border-rose-800 dark:bg-[#0C1930] dark:text-rose-300 dark:hover:bg-rose-950/60 leading-none whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45";

const FIORI_BTN_ICON_BASE =
  "inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[6px] border transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6ED1]/35";

const FIORI_BTN_ICON_SECONDARY = `${FIORI_BTN_ICON_BASE} border-[#BCC6D0] bg-white text-[#475E75] hover:bg-[#EEF4FA] hover:border-[#0A6ED1] hover:text-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-slate-300 dark:hover:bg-[#152646] dark:hover:border-[#4DB1FF] dark:hover:text-[#4DB1FF]`;

const FIORI_BTN_ICON_DANGER = `${FIORI_BTN_ICON_BASE} border-[#DCE2E8] bg-white text-[#556B82] hover:border-[#BB0000] hover:bg-[#FFF2F2] hover:text-[#BB0000] dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-slate-400 dark:hover:border-rose-500 dark:hover:bg-rose-950/50 dark:hover:text-rose-300`;

const FIORI_CONTROL_INPUT =
  "h-[36px] rounded-[6px] border border-[#BCC6D0] bg-white px-2.5 text-[13px] font-medium text-[#1D2D3E] placeholder:text-[#788FA6] hover:border-[#0A6ED1] focus:border-[#0A6ED1] focus:outline-none focus:ring-2 focus:ring-[#0A6ED1]/15 transition-colors dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-[#F5F6F7] dark:placeholder:text-[#6E86A3] dark:hover:border-[#4DB1FF] dark:focus:border-[#1B90FF]";

const FIORI_CONTROL_COMPACT =
  "h-[32px] rounded-[6px] border border-[#BCC6D0] bg-white px-2.5 text-[12px] font-medium text-[#1D2D3E] placeholder:text-[#788FA6] hover:border-[#0A6ED1] focus:border-[#0A6ED1] focus:outline-none focus:ring-2 focus:ring-[#0A6ED1]/15 transition-colors dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-[#F5F6F7] dark:placeholder:text-[#6E86A3] dark:hover:border-[#4DB1FF] dark:focus:border-[#1B90FF]";

const FIORI_SEGMENT_GROUP =
  "inline-flex h-[30px] items-stretch overflow-hidden rounded-[6px] border border-[#BCC6D0] bg-white divide-x divide-[#BCC6D0] dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:divide-[#1E3A5F]";

interface VehicleCategoryTabMeta {
  key: PreStartVehicleCategoryKey;
  label: string;
  shortCode: string;
  helperNote: string;
  defaultNaItemIds: string[];
  accentTextClass: string;
}

const VEHICLE_CATEGORY_TABS: VehicleCategoryTabMeta[] = [
  {
    key: "diesel_tractor",
    label: "รถหัวลากดีเซล",
    shortCode: "TT-",
    helperNote: "ชุดหัวข้อตรวจเช็คเฉพาะรถหัวลากดีเซล (แบ่ง 3 หัวข้อหลัก · แยกอิสระจากชนิดรถอื่น)",
    defaultNaItemIds: [],
    accentTextClass: "text-[#087eaf] dark:text-[#38bdf8]",
  },
  {
    key: "ev_tractor",
    label: "หัวลากไฟฟ้า EV",
    shortCode: "TTEV-",
    helperNote: "ชุดหัวข้อตรวจเช็คเฉพาะรถหัวลากไฟฟ้า EV (แบ่ง 3 หัวข้อหลัก · แยกอิสระจากชนิดรถอื่น)",
    defaultNaItemIds: [],
    accentTextClass: "text-[#107e3e] dark:text-emerald-400",
  },
  {
    key: "trailer",
    label: "หางลาก",
    shortCode: "TTL-",
    helperNote: "ชุดหัวข้อตรวจเช็คเฉพาะหางลาก (แบ่ง 3 หัวข้อหลัก · ไม่บังคับกรอกเลขไมล์ · แยกอิสระจากชนิดรถอื่น)",
    defaultNaItemIds: [],
    accentTextClass: "text-[#b45309] dark:text-amber-400",
  },
  {
    key: "forklift",
    label: "โฟล์คลิฟท์",
    shortCode: "FL-",
    helperNote: "ชุดหัวข้อตรวจเช็คเฉพาะรถโฟล์คลิฟท์ (แบ่ง 3 หัวข้อหลัก · แยกอิสระจากชนิดรถอื่น)",
    defaultNaItemIds: [],
    accentTextClass: "text-[#075985] dark:text-sky-400",
  },
  {
    key: "clamp_truck",
    label: "รถคีบ (SC-01)",
    shortCode: "SC-01",
    helperNote: "ชุดหัวข้อตรวจเช็คเฉพาะรถคีบ SC-01 (แบ่ง 3 หัวข้อหลัก · แยกอิสระจากชนิดรถอื่น)",
    defaultNaItemIds: [],
    accentTextClass: "text-[#5b738b] dark:text-slate-300",
  },
];

const VEHICLE_CATEGORY_MAP: Record<PreStartVehicleCategoryKey, VehicleCategoryTabMeta> = {
  diesel_tractor: VEHICLE_CATEGORY_TABS[0],
  ev_tractor: VEHICLE_CATEGORY_TABS[1],
  trailer: VEHICLE_CATEGORY_TABS[2],
  forklift: VEHICLE_CATEGORY_TABS[3],
  clamp_truck: VEHICLE_CATEGORY_TABS[4],
};

const BUILTIN_CLAMP_VEHICLE: Vehicle = {
  id: "BUILTIN-CLAMP-01",
  vehicleId: "SC-01",
  number: "SC-01",
  vehicleType: "Other",
  type: "รถคีบ (SC)",
  description: "รถคีบเหล็ก (Clamp Truck)",
  registrationNumber: "SC-01",
  activeStatus: "Active",
  operationalStatus: "Available",
  department: "Material Handling - Fleet",
  status: "Available",
  createdAt: "",
  updatedAt: "",
};

function renderCategoryIcon(key: PreStartVehicleCategoryKey, size = 14) {
  switch (key) {
    case "diesel_tractor":
      return <Truck size={size} />;
    case "ev_tractor":
      return <Zap size={size} />;
    case "trailer":
      return <Link2 size={size} />;
    case "forklift":
      return <Box size={size} />;
    case "clamp_truck":
      return <Wrench size={size} />;
  }
}

function buildChecklistFormItems(
  templateItems: ChecklistTemplateItem[],
  category: PreStartVehicleCategoryKey = "diesel_tractor"
): ChecklistItem[] {
  const defaultNaSet = new Set(VEHICLE_CATEGORY_MAP[category]?.defaultNaItemIds || []);
  return templateItems.map((t, idx) => {
    const id = t.id || `${category}-${String(idx + 1).padStart(2, "0")}`;
    return {
      id,
      categoryThai: t.categoryThai,
      categoryEnglish: t.categoryEnglish,
      status: defaultNaSet.has(id) ? "NA" : "Pass",
      imageUrl: t.imageUrl,
      isCustom: Boolean(t.isCustom),
      sectionId: t.sectionId,
    };
  });
}

function InspectionThumb({
  src,
  alt,
  className = "h-28 w-full",
  imgClassName = "",
}: {
  src?: string;
  alt: string;
  className?: string;
  imgClassName?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-[4px] bg-[#F5F7FA] text-[#788FA6] dark:bg-[#0C1930] dark:text-slate-500 ${className}`}
      >
        <ImageIcon size={20} />
        <span className="mt-1 text-[10px] font-medium">ยังไม่มีรูปภาพ</span>
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center overflow-hidden rounded-[4px] bg-[#F5F7FA] dark:bg-[#081326] ${className}`}
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`h-full w-full object-contain ${imgClassName}`}
      />
    </div>
  );
}

type ShiftPeriodValue = "กะเช้า" | "กะดึก";

function getLocalTodayYmd(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;
}

function inferCurrentShiftPeriod(date: Date = new Date()): ShiftPeriodValue {
  const hour = date.getHours();
  return hour >= 6 && hour < 19 ? "กะเช้า" : "กะดึก";
}

function formatShiftWithCurrentTime(
  shiftPeriod: ShiftPeriodValue,
  date: Date = new Date()
): string {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${shiftPeriod} (${hh}:${mm} น.)`;
}

function normalizeDutyName(name?: string): string {
  return String(name || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function stripThaiHonorific(normalizedName: string): string {
  return normalizedName.replace(/^(นางสาว|นาย|นาง|น\.ส\.?)\s*/i, "").trim();
}

function isValidAssignedVehicleNumber(raw?: string): boolean {
  const clean = String(raw || "").trim();
  if (!clean) return false;
  const lower = clean.toLowerCase();
  if (
    clean === "-" ||
    clean === "--" ||
    clean === "ไม่มี" ||
    lower === "n/a" ||
    lower === "none" ||
    clean.startsWith("รอใช้งาน") ||
    clean.startsWith("รอสรรหา") ||
    clean.startsWith("รอรถ")
  ) {
    return false;
  }
  return true;
}

function findMatchingDailyDutyForUser(
  duties: MhDailyDutyRecord[],
  user: { employeeId?: string; employeeName?: string } | null,
  targetDate: string,
  targetShift: ShiftPeriodValue
): MhDailyDutyRecord | null {
  if (!user || !targetDate) return null;

  const targetEmpId = String(user.employeeId || "").trim().toUpperCase();
  const targetNameNorm = normalizeDutyName(user.employeeName);
  const targetNameBare = stripThaiHonorific(targetNameNorm);

  const scoped = duties.filter(
    (d) =>
      String(d.workingDate || "").trim() === targetDate &&
      String(d.shift || "").trim() === targetShift
  );
  if (scoped.length === 0) return null;

  const scoreDuty = (d: MhDailyDutyRecord): number => {
    const dutyEmpId = String(d.employeeId || "").trim().toUpperCase();
    const dutyNameNorm = normalizeDutyName(d.employeeName);
    const dutyNameBare = stripThaiHonorific(dutyNameNorm);

    let matchScore = 0;
    if (targetEmpId && dutyEmpId && dutyEmpId === targetEmpId) {
      matchScore = 300;
    } else if (targetNameNorm && dutyNameNorm && dutyNameNorm === targetNameNorm) {
      matchScore = 200;
    } else if (
      targetNameBare &&
      dutyNameBare &&
      targetNameBare.length >= 3 &&
      dutyNameBare === targetNameBare
    ) {
      matchScore = 100;
    }
    if (matchScore === 0) return 0;
    return matchScore + (isValidAssignedVehicleNumber(d.vehicleNumber) ? 50 : 0);
  };

  let best: MhDailyDutyRecord | null = null;
  let bestScore = 0;
  for (const duty of scoped) {
    const sc = scoreDuty(duty);
    if (sc === 0) continue;
    if (
      sc > bestScore ||
      (sc === bestScore &&
        best &&
        String(duty.updatedAt || "").localeCompare(String(best.updatedAt || "")) > 0)
    ) {
      best = duty;
      bestScore = sc;
    }
  }
  return best;
}

export function PreStartInspection({ vehicles }: PreStartInspectionProps) {
  const { currentUser } = useAuth();
  const [inspections, setInspections] = useState<InspectionRecord[]>(INITIAL_INSPECTIONS);
  const [dailyDuties, setDailyDuties] = useState<MhDailyDutyRecord[]>(() =>
    loadCachedMhDailyDuties()
  );
  const [isLoadingDuties, setIsLoadingDuties] = useState<boolean>(true);
  const [isRefreshingDuties, setIsRefreshingDuties] = useState<boolean>(false);
  const [activePageTab, setActivePageTab] = useState<"all" | PreStartVehicleCategoryKey>("all");
  const [modalCategoryTab, setModalCategoryTab] =
    useState<PreStartVehicleCategoryKey>("diesel_tractor");
  const [searchQuery, setSearchQuery] = useState("");
  const [resultFilter, setResultFilter] = useState("All");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedInspection, setSelectedInspection] = useState<InspectionRecord | null>(null);
  const [pmMileageNotice, setPmMileageNotice] = useState<string | null>(null);
  const [showVisualGuide, setShowVisualGuide] = useState<boolean>(true);
  const [showPosterModal, setShowPosterModal] = useState<boolean>(false);
  const [posterVariant, setPosterVariant] = useState<"standard" | "ev" | "trailer" | "forklift">(
    "standard"
  );
  const [previewItem, setPreviewItem] = useState<ChecklistTemplateItem | null>(null);

  // Saved Per-Vehicle-Category Checklist Templates (synced with Firestore + cached locally, strictly isolated per vehicle type)
  const [categoryTemplates, setCategoryTemplates] = useState<CategoryChecklistTemplateMap>(() =>
    loadCategoryChecklistTemplates()
  );

  // Configurable 3 Main Sections per Vehicle Category (synced with Firestore + cached locally)
  const [categorySections, setCategorySections] = useState<CategorySectionsMap>(() =>
    loadCategorySections()
  );
  const categoryTemplatesRef = useRef<CategoryChecklistTemplateMap>(categoryTemplates);
  const categorySectionsRef = useRef<CategorySectionsMap>(categorySections);
  const cloudInitializedCategoriesRef = useRef<Set<PreStartVehicleCategoryKey>>(new Set());
  const cloudItemDocIdsByCatRef = useRef<Record<PreStartVehicleCategoryKey, string[]>>({
    diesel_tractor: [],
    ev_tractor: [],
    trailer: [],
    forklift: [],
    clamp_truck: [],
  });
  const [isSavingTemplate, setIsSavingTemplate] = useState(false);
  const [templateSyncNotice, setTemplateSyncNotice] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [showGuideSectionConfig, setShowGuideSectionConfig] = useState(false);
  const [showModalSectionConfig, setShowModalSectionConfig] = useState(false);
  const [modalViewMode, setModalViewMode] = useState<"list" | "grid">("list");
  const [isModalManageMode, setIsModalManageMode] = useState(false);
  const [modalSectionFilter, setModalSectionFilter] = useState<"all" | InspectionSectionKey>("all");

  // Per-item photo upload/change state (shared across Visual Guide & Inspection Modal)
  const [editingPhotoTarget, setEditingPhotoTarget] = useState<{
    category: PreStartVehicleCategoryKey;
    itemId: string;
  } | null>(null);
  const [isUpdatingItemPhoto, setIsUpdatingItemPhoto] = useState(false);
  const [photoActionError, setPhotoActionError] = useState("");
  const editItemPhotoInputRef = useRef<HTMLInputElement | null>(null);

  // Visual Guide Inline Add-Item Form State (scoped strictly to activePageTab)
  const [showGuideAddForm, setShowGuideAddForm] = useState(false);
  const [guideItemThai, setGuideItemThai] = useState("");
  const [guideItemEnglish, setGuideItemEnglish] = useState("");
  const [guideItemSectionId, setGuideItemSectionId] = useState<InspectionSectionKey>("before_use");
  const [guideItemImageUrl, setGuideItemImageUrl] = useState("");
  const [guideItemImageName, setGuideItemImageName] = useState("");
  const [isCompressingGuideImage, setIsCompressingGuideImage] = useState(false);
  const [guideAddError, setGuideAddError] = useState("");
  const guidePhotoInputRef = useRef<HTMLInputElement | null>(null);

  // Group vehicles cleanly into the 5 requested categories (naturally sorted by vehicleId)
  const vehiclesByCategory = useMemo(() => {
    const grouped: Record<PreStartVehicleCategoryKey, Vehicle[]> = {
      diesel_tractor: [],
      ev_tractor: [],
      trailer: [],
      forklift: [],
      clamp_truck: [],
    };

    for (const v of vehicles) {
      const cat = classifyPreStartVehicleCategory(v);
      grouped[cat].push(v);
    }

    (Object.keys(grouped) as PreStartVehicleCategoryKey[]).forEach((key) => {
      grouped[key].sort((a, b) =>
        (a.vehicleId || "").localeCompare(b.vehicleId || "", undefined, {
          numeric: true,
          sensitivity: "base",
        })
      );
    });

    // Ensure SC-01 (รถคีบ) is always available for inspection even if not yet registered in Vehicle Management
    if (grouped.clamp_truck.length === 0) {
      grouped.clamp_truck.push(BUILTIN_CLAMP_VEHICLE);
    }

    return grouped;
  }, [vehicles]);

  const modalTabVehicles = vehiclesByCategory[modalCategoryTab];
  const activeModalTabMeta = VEHICLE_CATEGORY_MAP[modalCategoryTab];
  const activeModalTemplate = categoryTemplates[modalCategoryTab];
  const activeModalSections = categorySections[modalCategoryTab];
  const isEvPageTab = activePageTab === "ev_tractor";
  const isTrailerPageTab = activePageTab === "trailer";
  const isForkliftPageTab = activePageTab === "forklift";
  const isClampPageTab = activePageTab === "clamp_truck";
  const activePageGuideTemplate: ChecklistTemplateItem[] =
    activePageTab === "all" ? [] : categoryTemplates[activePageTab];
  const activePageSections: InspectionSectionConfig[] =
    activePageTab === "all" ? DEFAULT_INSPECTION_SECTIONS : categorySections[activePageTab];

  // Form State
  const [vehicleId, setVehicleId] = useState(
    () => vehiclesByCategory.diesel_tractor[0]?.vehicleId || vehicles[0]?.vehicleId || ""
  );
  const [operatorName, setOperatorName] = useState(
    () => currentUser?.employeeName || getActiveRecorderDisplay("").employeeName
  );
  const [shiftPeriod, setShiftPeriod] = useState<ShiftPeriodValue>(() =>
    inferCurrentShiftPeriod()
  );
  const [shift, setShift] = useState(() =>
    formatShiftWithCurrentTime(inferCurrentShiftPeriod())
  );
  const [mileageKm, setMileageKm] = useState<string>("");
  const [mileageError, setMileageError] = useState<string>("");
  const mileageInputRef = useRef<HTMLInputElement | null>(null);
  const [operatingHours, setOperatingHours] = useState<string>("");
  const [inspectionDate, setInspectionDate] = useState(() => getLocalTodayYmd());
  const [formItems, setFormItems] = useState<ChecklistItem[]>(() =>
    buildChecklistFormItems(loadCategoryChecklistTemplates().diesel_tractor, "diesel_tractor")
  );
  const [isManualVehicleOverride, setIsManualVehicleOverride] = useState<boolean>(false);
  const lastAppliedDutySignatureRef = useRef<string>("");

  // Latest recorded odometer reading for the currently selected vehicle
  const previousMileageInfo = useMemo(() => {
    const targetId = vehicleId.trim().toUpperCase();
    if (!targetId) return null;

    const matching = inspections
      .filter((ins) => ins.vehicleId.trim().toUpperCase() === targetId)
      .map((ins) => {
        const rawVal =
          typeof ins.mileageKm === "number" && !Number.isNaN(ins.mileageKm)
            ? ins.mileageKm
            : typeof ins.operatingHours === "number" && !Number.isNaN(ins.operatingHours)
            ? ins.operatingHours
            : 0;
        return {
          mileageKm: Math.max(0, Math.round(rawVal)),
          inspectionDate: ins.inspectionDate || (ins.createdAt ? ins.createdAt.slice(0, 10) : ""),
          createdAt: ins.createdAt || "",
        };
      })
      .filter((item) => item.mileageKm > 0)
      .sort((a, b) => {
        const dtA = a.inspectionDate || a.createdAt || "";
        const dtB = b.inspectionDate || b.createdAt || "";
        if (dtA !== dtB) return dtB.localeCompare(dtA);
        if (a.createdAt !== b.createdAt) return b.createdAt.localeCompare(a.createdAt);
        return b.mileageKm - a.mileageKm;
      });

    return matching[0] ?? null;
  }, [inspections, vehicleId]);

  const trimmedMileageInput = mileageKm.trim();
  const hasEnteredMileage = trimmedMileageInput !== "";
  const parsedMileageInput = hasEnteredMileage ? Number(trimmedMileageInput) : NaN;
  const isMileageInvalidNumber =
    hasEnteredMileage && (Number.isNaN(parsedMileageInput) || parsedMileageInput < 0);
  const isMileageBelowPrevious =
    previousMileageInfo !== null &&
    hasEnteredMileage &&
    !Number.isNaN(parsedMileageInput) &&
    (parsedMileageInput < previousMileageInfo.mileageKm ||
      Math.round(parsedMileageInput) < previousMileageInfo.mileageKm);
  const effectiveMileageError =
    isMileageBelowPrevious && previousMileageInfo
      ? `ห้ามระบุเลขไมล์ต่ำกว่าครั้งก่อน (${previousMileageInfo.mileageKm.toLocaleString()} กม.${
          previousMileageInfo.inspectionDate ? ` · ${previousMileageInfo.inspectionDate}` : ""
        })`
      : isMileageInvalidNumber
      ? "กรุณาระบุเลขไมล์เป็นตัวเลขที่ถูกต้อง (0 ขึ้นไป)"
      : mileageError;

  // Add New Inspection Item UI State (inside Modal)
  const [showAddItemForm, setShowAddItemForm] = useState(false);
  const [newItemThai, setNewItemThai] = useState("");
  const [newItemEnglish, setNewItemEnglish] = useState("");
  const [newItemSectionId, setNewItemSectionId] = useState<InspectionSectionKey>("before_use");
  const [newItemImageUrl, setNewItemImageUrl] = useState("");
  const [newItemImageName, setNewItemImageName] = useState("");
  const [isCompressingImage, setIsCompressingImage] = useState(false);
  const [saveAsTemplateItem, setSaveAsTemplateItem] = useState(true);
  const [addItemError, setAddItemError] = useState("");
  const addItemPhotoInputRef = useRef<HTMLInputElement | null>(null);

  const preStartWindowStart = useMemo(() => {
    const dt = new Date();
    dt.setDate(dt.getDate() - 90);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
      dt.getDate()
    ).padStart(2, "0")}`;
  }, []);

  const dutyWindowOptions = useMemo(() => {
    const base = /^\d{4}-\d{2}-\d{2}$/.test(inspectionDate)
      ? inspectionDate
      : getLocalTodayYmd();
    const [y, m, d] = base.split("-").map(Number);
    const startDt = new Date(y, (m || 1) - 1, (d || 1) - 7);
    const endDt = new Date(y, (m || 1) - 1, (d || 1) + 3);
    return {
      startDate: getLocalTodayYmd(startDt),
      endDate: getLocalTodayYmd(endDt),
    };
  }, [inspectionDate]);

  useEffect(() => {
    const unsub = subscribeToMhPreStartInspections(
      (records) => {
        setInspections(records);
      },
      undefined,
      { startDate: preStartWindowStart }
    );
    return () => unsub();
  }, [preStartWindowStart]);

  // Keep refs synchronized with latest template & section state
  useEffect(() => {
    categoryTemplatesRef.current = categoryTemplates;
  }, [categoryTemplates]);

  useEffect(() => {
    categorySectionsRef.current = categorySections;
  }, [categorySections]);

  // Auto-dismiss success template sync notice after 5 seconds
  useEffect(() => {
    if (!templateSyncNotice || templateSyncNotice.type !== "success") return;
    const timer = window.setTimeout(() => setTemplateSyncNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [templateSyncNotice]);

  // Subscribe to cloud Pre-Start Checklist Templates (mh_prestart_templates)
  // Hydrates per-category custom items, reference photos, and 3-section configs across devices
  useEffect(() => {
    let active = true;
    const unsub = subscribeToMhPreStartTemplates((docs: MhPreStartTemplateDoc[], fromCloud) => {
      if (!active || !fromCloud) return;

      const configByCat = new Map<PreStartVehicleCategoryKey, MhPreStartTemplateDoc>();
      const itemsByCat: Record<PreStartVehicleCategoryKey, MhPreStartTemplateDoc[]> = {
        diesel_tractor: [],
        ev_tractor: [],
        trailer: [],
        forklift: [],
        clamp_truck: [],
      };
      const docIdsByCat: Record<PreStartVehicleCategoryKey, string[]> = {
        diesel_tractor: [],
        ev_tractor: [],
        trailer: [],
        forklift: [],
        clamp_truck: [],
      };

      for (const d of docs) {
        if (d.recordKind === "category_config") {
          configByCat.set(d.category, d);
        } else if (d.recordKind === "item") {
          itemsByCat[d.category].push(d);
          docIdsByCat[d.category].push(d.id);
        }
      }

      const nextInitSet = new Set<PreStartVehicleCategoryKey>();
      const nextTemplates: CategoryChecklistTemplateMap = { ...categoryTemplatesRef.current };
      const nextSections: CategorySectionsMap = { ...categorySectionsRef.current };
      let templatesChanged = false;
      let sectionsChanged = false;

      for (const cat of ALL_PRESTART_CATEGORIES) {
        const cfgDoc = configByCat.get(cat);
        const catItemDocs = itemsByCat[cat];
        const hasCloudData = Boolean(cfgDoc && cfgDoc.initialized !== false) || catItemDocs.length > 0;
        if (!hasCloudData) continue;

        nextInitSet.add(cat);
        const defaults = getDefaultChecklistTemplateForCategory(cat);
        const defaultById = new Map(defaults.map((it) => [it.id, it]));

        const sortedDocs = [...catItemDocs].sort((a, b) => {
          const orderDiff = (a.orderNo || 0) - (b.orderNo || 0);
          if (orderDiff !== 0) return orderDiff;
          const numA = extractLeadingItemNumber(a.categoryThai);
          const numB = extractLeadingItemNumber(b.categoryThai);
          if (numA !== null && numB !== null && numA !== numB) return numA - numB;
          if (numA !== null && numB === null) return -1;
          if (numA === null && numB !== null) return 1;
          const timeDiff = String(a.updatedAt || "").localeCompare(String(b.updatedAt || ""));
          if (timeDiff !== 0) return timeDiff;
          return String(a.id || "").localeCompare(String(b.id || ""));
        });
        const hydratedItems: ChecklistTemplateItem[] = sortedDocs.map((docItem, idx) => {
          const itemId = docItem.itemId || docItem.id || `${cat}-item-${idx + 1}`;
          const matchedDefault = defaultById.get(itemId);
          const resolvedImage = docItem.photoCleared
            ? undefined
            : isSafeImageSrc(docItem.imageUrl)
            ? docItem.imageUrl!.trim()
            : matchedDefault?.imageUrl;
          const criteriaLines =
            Array.isArray(docItem.criteriaLines) && docItem.criteriaLines.length > 0
              ? docItem.criteriaLines
              : matchedDefault?.criteriaLines;
          return {
            id: itemId,
            orderNo: idx + 1,
            categoryThai: String(docItem.categoryThai || matchedDefault?.categoryThai || "หัวข้อตรวจเช็ค").trim(),
            categoryEnglish:
              typeof docItem.categoryEnglish === "string"
                ? docItem.categoryEnglish.trim()
                : matchedDefault?.categoryEnglish || "",
            criteriaLines,
            imageUrl: resolvedImage,
            photoCleared: docItem.photoCleared === true ? true : undefined,
            isCustom: Boolean(docItem.isCustom),
            sectionId: isInspectionSectionKey(docItem.sectionId) ? docItem.sectionId : undefined,
          };
        });

        nextTemplates[cat] = hydratedItems;
        templatesChanged = true;

        if (cfgDoc && Array.isArray(cfgDoc.sections) && cfgDoc.sections.length > 0) {
          nextSections[cat] = sanitizeSectionConfigList(cfgDoc.sections);
          sectionsChanged = true;
        }
      }

      cloudInitializedCategoriesRef.current = nextInitSet;
      cloudItemDocIdsByCatRef.current = docIdsByCat;

      if (templatesChanged) {
        categoryTemplatesRef.current = nextTemplates;
        setCategoryTemplates(nextTemplates);
        saveCategoryChecklistTemplates(nextTemplates);
      }
      if (sectionsChanged) {
        categorySectionsRef.current = nextSections;
        setCategorySections(nextSections);
        saveCategorySections(nextSections);
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Subscribe to Manpower Planning (mh_daily_duty) for the narrow date window around inspectionDate
  useEffect(() => {
    let active = true;
    setIsLoadingDuties(true);
    const unsub = subscribeToMhDailyDuties(
      (records) => {
        if (!active) return;
        setDailyDuties(records);
        setIsLoadingDuties(false);
      },
      () => {
        if (!active) return;
        setIsLoadingDuties(false);
      },
      dutyWindowOptions
    );
    return () => {
      active = false;
      unsub();
    };
  }, [dutyWindowOptions]);

  // Match logged-in employee's Manpower Planning duty for current inspectionDate & shiftPeriod
  const matchedManpowerDuty = useMemo(
    () =>
      findMatchingDailyDutyForUser(
        dailyDuties,
        currentUser,
        inspectionDate,
        shiftPeriod
      ),
    [dailyDuties, currentUser, inspectionDate, shiftPeriod]
  );

  // Check if the logged-in user has an assignment on the opposite shift of the same date
  const alternateShiftDuty = useMemo(() => {
    if (matchedManpowerDuty) return null;
    const otherShift: ShiftPeriodValue = shiftPeriod === "กะเช้า" ? "กะดึก" : "กะเช้า";
    return findMatchingDailyDutyForUser(
      dailyDuties,
      currentUser,
      inspectionDate,
      otherShift
    );
  }, [dailyDuties, currentUser, inspectionDate, shiftPeriod, matchedManpowerDuty]);

  // Resolve assigned vehicle & auto-mapped Pre-Start category from Manpower Planning ("2. รถที่ขึ้นขับ")
  const resolvedDutyAssignment = useMemo(() => {
    if (!matchedManpowerDuty) return null;
    const rawVehicleCode = String(matchedManpowerDuty.vehicleNumber || "").trim();
    const hasAssignedVehicle = isValidAssignedVehicleNumber(rawVehicleCode);
    if (!hasAssignedVehicle) {
      return {
        duty: matchedManpowerDuty,
        hasAssignedVehicle: false as const,
        vehicleId: "",
        matchedVehicle: null as Vehicle | null,
        category: null as PreStartVehicleCategoryKey | null,
      };
    }

    const codeUpper = rawVehicleCode.toUpperCase();
    const matchedVeh =
      vehicles.find(
        (v) =>
          String(v.vehicleId || "").trim().toUpperCase() === codeUpper ||
          String(v.number || "").trim().toUpperCase() === codeUpper
      ) ||
      (codeUpper === "SC-01" || codeUpper === "SC01" ? BUILTIN_CLAMP_VEHICLE : null);

    const mappedCategory = classifyPreStartVehicleCategory(
      matchedVeh || { vehicleId: codeUpper }
    );

    return {
      duty: matchedManpowerDuty,
      hasAssignedVehicle: true as const,
      vehicleId: matchedVeh?.vehicleId || codeUpper,
      matchedVehicle: matchedVeh,
      category: mappedCategory,
    };
  }, [matchedManpowerDuty, vehicles]);

  const applyResolvedDutyToForm = (
    assignment: NonNullable<typeof resolvedDutyAssignment>,
    templatesMap: CategoryChecklistTemplateMap,
    forceChecklistReload = false
  ) => {
    if (!assignment.hasAssignedVehicle || !assignment.category) return;
    const targetCategory = assignment.category;
    const targetVehicleId = assignment.vehicleId;
    const categoryChanged = modalCategoryTab !== targetCategory;

    setModalCategoryTab(targetCategory);
    setVehicleId(targetVehicleId);
    if (categoryChanged || forceChecklistReload) {
      setFormItems(buildChecklistFormItems(templatesMap[targetCategory], targetCategory));
      setModalSectionFilter("all");
      if (targetCategory === "trailer") {
        setMileageKm("");
      }
    }
    setMileageError("");
    setAddItemError("");
    setPhotoActionError("");
    setIsManualVehicleOverride(false);
  };

  // Auto-apply Manpower Planning assignment when modal is open and user/date/shift/duties resolve
  useEffect(() => {
    if (!isModalOpen || isManualVehicleOverride) return;
    if (!resolvedDutyAssignment?.hasAssignedVehicle || !resolvedDutyAssignment.category) {
      return;
    }

    const signature = [
      currentUser?.employeeId || "",
      inspectionDate,
      shiftPeriod,
      resolvedDutyAssignment.duty.id,
      resolvedDutyAssignment.vehicleId,
      resolvedDutyAssignment.category,
    ].join("|");

    if (lastAppliedDutySignatureRef.current === signature) return;
    lastAppliedDutySignatureRef.current = signature;

    applyResolvedDutyToForm(resolvedDutyAssignment, categoryTemplates, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isModalOpen,
    isManualVehicleOverride,
    resolvedDutyAssignment,
    currentUser?.employeeId,
    inspectionDate,
    shiftPeriod,
    categoryTemplates,
  ]);

  // Keep operatorName synced with logged-in user when opening modal
  useEffect(() => {
    if (currentUser?.employeeName) {
      setOperatorName(currentUser.employeeName);
    }
  }, [currentUser?.employeeName]);

  useEffect(() => {
    const isPlannedVehicleSelected =
      Boolean(resolvedDutyAssignment?.hasAssignedVehicle) &&
      resolvedDutyAssignment?.category === modalCategoryTab &&
      resolvedDutyAssignment?.vehicleId === vehicleId;
    if (isPlannedVehicleSelected) return;
    if (!modalTabVehicles.some((v) => v.vehicleId === vehicleId)) {
      setVehicleId(modalTabVehicles[0]?.vehicleId || "");
    }
  }, [modalTabVehicles, vehicleId, resolvedDutyAssignment, modalCategoryTab]);

  useEffect(() => {
    if (!pmMileageNotice) return;
    const t = setTimeout(() => setPmMileageNotice(null), 6000);
    return () => clearTimeout(t);
  }, [pmMileageNotice]);

  useEffect(() => {
    if (!isModalOpen) return;
    setShift(formatShiftWithCurrentTime(shiftPeriod));
    const timer = window.setInterval(() => {
      setShift(formatShiftWithCurrentTime(shiftPeriod));
    }, 10000);
    return () => window.clearInterval(timer);
  }, [isModalOpen, shiftPeriod]);

  // Reset guide add form cleanly whenever switching vehicle category tabs
  useEffect(() => {
    setShowGuideAddForm(false);
    setShowGuideSectionConfig(false);
    setGuideItemThai("");
    setGuideItemEnglish("");
    setGuideItemSectionId("before_use");
    setGuideItemImageUrl("");
    setGuideItemImageName("");
    setGuideAddError("");
    setPhotoActionError("");
    if (guidePhotoInputRef.current) {
      guidePhotoInputRef.current.value = "";
    }
  }, [activePageTab]);

  const getTemplateUpdatedBy = (): string => {
    return (
      currentUser?.employeeName ||
      getActiveRecorderDisplay("").employeeName ||
      "System"
    );
  };

  const toCloudSectionsPayload = (
    sections: InspectionSectionConfig[]
  ): MhPreStartSectionConfigDoc[] =>
    sections.map((s, idx) => ({
      id: s.id,
      code: String(idx + 1),
      title: s.title,
      startOrder: s.startOrder,
      endOrder: s.endOrder,
    }));

  const toCloudItemPayload = (
    category: PreStartVehicleCategoryKey,
    item: ChecklistTemplateItem,
    index: number
  ) => {
    const defaults = getDefaultChecklistTemplateForCategory(category);
    const itemId = item.id || `${category}-item-${index + 1}`;
    const matchedDefault = defaults.find((d) => d.id === itemId);
    const rawImg = typeof item.imageUrl === "string" ? item.imageUrl.trim() : "";
    // Only persist custom uploaded data URLs or external HTTPS URLs to Firestore.
    // Built-in Vite /assets/... paths are re-resolved automatically from defaults on hydration.
    const isCustomStoredPhoto =
      rawImg.startsWith("data:image/") ||
      rawImg.startsWith("https://") ||
      rawImg.startsWith("http://");
    const cloudImageUrl = item.photoCleared
      ? undefined
      : isCustomStoredPhoto && rawImg !== matchedDefault?.imageUrl
      ? rawImg
      : undefined;

    return {
      itemId,
      orderNo: index + 1,
      categoryThai: item.categoryThai,
      categoryEnglish: item.categoryEnglish,
      criteriaLines: item.criteriaLines,
      imageUrl: cloudImageUrl,
      photoCleared: item.photoCleared === true ? true : undefined,
      isCustom: item.isCustom === true ? true : undefined,
      sectionId: item.sectionId,
    };
  };

  const applyLocalCategoryTemplateChange = (
    category: PreStartVehicleCategoryKey,
    nextList: ChecklistTemplateItem[]
  ): ChecklistTemplateItem[] => {
    const normalized = nextList.map((it, idx) => ({
      ...it,
      id: it.id || `${category}-item-${idx + 1}`,
      orderNo: idx + 1,
    }));
    const nextMap: CategoryChecklistTemplateMap = {
      ...categoryTemplatesRef.current,
      [category]: normalized,
    };
    categoryTemplatesRef.current = nextMap;
    setCategoryTemplates(nextMap);
    saveCategoryChecklistTemplates(nextMap);
    return normalized;
  };

  const persistFullCategoryToCloud = async (
    category: PreStartVehicleCategoryKey,
    nextItems: ChecklistTemplateItem[],
    nextSections?: InspectionSectionConfig[],
    successMessage?: string
  ): Promise<boolean> => {
    const sectionsToSave =
      nextSections || categorySectionsRef.current[category] || getDefaultSectionsForCategory(category);
    setIsSavingTemplate(true);
    try {
      const result = await syncMhPreStartCategoryTemplatesToCloud({
        category,
        items: nextItems.map((it, idx) => toCloudItemPayload(category, it, idx)),
        sections: toCloudSectionsPayload(sectionsToSave),
        existingCloudItemDocIds: cloudItemDocIdsByCatRef.current[category] || [],
        updatedBy: getTemplateUpdatedBy(),
      });
      if (result.ok) {
        cloudInitializedCategoriesRef.current.add(category);
        cloudItemDocIdsByCatRef.current = {
          ...cloudItemDocIdsByCatRef.current,
          [category]: nextItems.map((it, idx) =>
            buildPreStartTemplateItemDocId(category, it.id || `${category}-item-${idx + 1}`)
          ),
        };
        if (successMessage) {
          setTemplateSyncNotice({ type: "success", message: successMessage });
        }
        return true;
      }
      setTemplateSyncNotice({
        type: "error",
        message: "ไม่สามารถบันทึกการเปลี่ยนแปลงบางส่วนลงฐานข้อมูลกลางได้ กรุณาลองใหม่อีกครั้ง",
      });
      return false;
    } finally {
      setIsSavingTemplate(false);
    }
  };

  const persistSingleItemUpsertToCloud = async (
    category: PreStartVehicleCategoryKey,
    item: ChecklistTemplateItem,
    nextFullList: ChecklistTemplateItem[],
    successMessage?: string
  ): Promise<boolean> => {
    // First cloud customization for this category: materialize all items + category_config so defaults stay intact
    if (!cloudInitializedCategoriesRef.current.has(category)) {
      return persistFullCategoryToCloud(category, nextFullList, undefined, successMessage);
    }

    const idx = Math.max(
      0,
      nextFullList.findIndex((it) => it.id === item.id)
    );
    const payload = toCloudItemPayload(category, item, idx);
    const docId = buildPreStartTemplateItemDocId(category, payload.itemId);
    setIsSavingTemplate(true);
    try {
      const ok = await saveMhPreStartTemplateDocToCloud({
        id: docId,
        recordKind: "item",
        category,
        ...payload,
        updatedBy: getTemplateUpdatedBy(),
      });
      if (ok) {
        const existingIds = new Set(cloudItemDocIdsByCatRef.current[category] || []);
        existingIds.add(docId);
        cloudItemDocIdsByCatRef.current = {
          ...cloudItemDocIdsByCatRef.current,
          [category]: Array.from(existingIds),
        };
        if (successMessage) {
          setTemplateSyncNotice({ type: "success", message: successMessage });
        }
        return true;
      }
      setTemplateSyncNotice({
        type: "error",
        message: "ไม่สามารถบันทึกหัวข้อลงฐานข้อมูลกลางได้ กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่อีกครั้ง",
      });
      return false;
    } finally {
      setIsSavingTemplate(false);
    }
  };

  const persistSingleItemDeleteToCloud = async (
    category: PreStartVehicleCategoryKey,
    itemId: string,
    nextFullList: ChecklistTemplateItem[],
    successMessage?: string
  ): Promise<boolean> => {
    if (!cloudInitializedCategoriesRef.current.has(category)) {
      return persistFullCategoryToCloud(category, nextFullList, undefined, successMessage);
    }
    const docId = buildPreStartTemplateItemDocId(category, itemId);
    setIsSavingTemplate(true);
    try {
      const ok = await deleteMhPreStartTemplateDocFromCloud(docId);
      if (ok) {
        cloudItemDocIdsByCatRef.current = {
          ...cloudItemDocIdsByCatRef.current,
          [category]: (cloudItemDocIdsByCatRef.current[category] || []).filter(
            (id) => id !== docId
          ),
        };
        if (successMessage) {
          setTemplateSyncNotice({ type: "success", message: successMessage });
        }
        return true;
      }
      setTemplateSyncNotice({
        type: "error",
        message: "ไม่สามารถลบหัวข้อจากฐานข้อมูลกลางได้ กรุณาลองใหม่อีกครั้ง",
      });
      return false;
    } finally {
      setIsSavingTemplate(false);
    }
  };

  // --- Per-Category 3-Section Config & Reorder/Reassign Handlers ---
  const handleUpdateCategorySectionConfig = (
    category: PreStartVehicleCategoryKey,
    sectionId: InspectionSectionKey,
    patch: Partial<Pick<InspectionSectionConfig, "title" | "startOrder" | "endOrder">>
  ) => {
    setCategorySections((prev) => {
      const currentList = prev[category] || getDefaultSectionsForCategory(category);
      const nextList = currentList.map((sec) => {
        if (sec.id !== sectionId) return sec;
        const startOrder =
          patch.startOrder !== undefined
            ? Math.max(1, Math.round(patch.startOrder) || 1)
            : sec.startOrder;
        const rawEnd =
          patch.endOrder !== undefined
            ? Math.max(1, Math.round(patch.endOrder) || startOrder)
            : sec.endOrder;
        return {
          ...sec,
          title: patch.title !== undefined ? patch.title : sec.title,
          startOrder,
          endOrder: Math.max(startOrder, rawEnd),
        };
      });
      const nextMap: CategorySectionsMap = {
        ...prev,
        [category]: nextList,
      };
      categorySectionsRef.current = nextMap;
      saveCategorySections(nextMap);
      return nextMap;
    });
  };

  const handleApplyCategorySectionRanges = async (category: PreStartVehicleCategoryKey) => {
    const currentList =
      categorySectionsRef.current[category] || getDefaultSectionsForCategory(category);
    const cleanedSections = currentList.map((sec) => {
      const fallback = DEFAULT_INSPECTION_SECTIONS.find((d) => d.id === sec.id)!;
      return {
        ...sec,
        title: sec.title.trim() || fallback.title,
      };
    });
    const nextSectionsMap: CategorySectionsMap = {
      ...categorySectionsRef.current,
      [category]: cleanedSections,
    };
    categorySectionsRef.current = nextSectionsMap;
    setCategorySections(nextSectionsMap);
    saveCategorySections(nextSectionsMap);

    const nextItems = applyLocalCategoryTemplateChange(
      category,
      (categoryTemplatesRef.current[category] || []).map((item, idx) => ({
        ...item,
        sectionId: inferSectionByOrder(
          extractItemSequenceNumber(item, idx),
          cleanedSections
        ),
      }))
    );

    if (isModalOpen && modalCategoryTab === category) {
      setFormItems((prev) =>
        prev.map((item, idx) => ({
          ...item,
          sectionId: inferSectionByOrder(
            extractItemSequenceNumber(item, idx),
            cleanedSections
          ),
        }))
      );
    }

    await persistFullCategoryToCloud(
      category,
      nextItems,
      cleanedSections,
      `บันทึกการจัดกลุ่มหัวข้อหลักของ "${VEHICLE_CATEGORY_MAP[category].label}" เรียบร้อยแล้ว`
    );
  };

  const handleResetCategorySections = async (category: PreStartVehicleCategoryKey) => {
    const defaults = getDefaultSectionsForCategory(category);
    const nextSectionsMap: CategorySectionsMap = {
      ...categorySectionsRef.current,
      [category]: defaults,
    };
    categorySectionsRef.current = nextSectionsMap;
    setCategorySections(nextSectionsMap);
    saveCategorySections(nextSectionsMap);

    const nextItems = applyLocalCategoryTemplateChange(
      category,
      (categoryTemplatesRef.current[category] || []).map((item) => {
        const { sectionId: _removed, ...rest } = item;
        return rest;
      })
    );

    if (isModalOpen && modalCategoryTab === category) {
      setFormItems((prev) =>
        prev.map((item) => {
          const { sectionId: _removed, ...rest } = item;
          return rest;
        })
      );
    }

    await persistFullCategoryToCloud(
      category,
      nextItems,
      defaults,
      `คืนค่าช่วงหัวข้อหลักเริ่มต้นของ "${VEHICLE_CATEGORY_MAP[category].label}" เรียบร้อยแล้ว`
    );
  };

  const handleChangeItemSection = async (
    category: PreStartVehicleCategoryKey,
    itemId: string,
    nextSectionId: InspectionSectionKey
  ) => {
    const nextItems = applyLocalCategoryTemplateChange(
      category,
      (categoryTemplatesRef.current[category] || []).map((item) =>
        item.id === itemId ? { ...item, sectionId: nextSectionId } : item
      )
    );
    if (isModalOpen && modalCategoryTab === category) {
      setFormItems((prev) =>
        prev.map((item) =>
          item.id === itemId ? { ...item, sectionId: nextSectionId } : item
        )
      );
    }
    const updatedItem = nextItems.find((item) => item.id === itemId);
    if (updatedItem) {
      await persistSingleItemUpsertToCloud(
        category,
        updatedItem,
        nextItems,
        `ย้ายกลุ่มหัวข้อ "${updatedItem.categoryThai}" เรียบร้อยแล้ว`
      );
    }
  };

  const handleMoveSectionItem = async (
    category: PreStartVehicleCategoryKey,
    itemId: string,
    direction: "up" | "down"
  ) => {
    const currentList = categoryTemplatesRef.current[category] || [];
    const targetSections =
      categorySectionsRef.current[category] || getDefaultSectionsForCategory(category);
    const targetIdx = currentList.findIndex((it) => it.id === itemId);

    if (targetIdx !== -1) {
      const targetSection = resolveItemSection(
        currentList[targetIdx],
        targetIdx,
        targetSections
      );
      const sectionIndices: number[] = [];
      currentList.forEach((it, idx) => {
        if (resolveItemSection(it, idx, targetSections) === targetSection) {
          sectionIndices.push(idx);
        }
      });
      const posInSection = sectionIndices.indexOf(targetIdx);
      const swapPos = direction === "up" ? posInSection - 1 : posInSection + 1;
      if (posInSection === -1 || swapPos < 0 || swapPos >= sectionIndices.length) return;

      const swapMasterIdx = sectionIndices[swapPos];
      const nextList = [...currentList];
      const temp = nextList[targetIdx];
      nextList[targetIdx] = nextList[swapMasterIdx];
      nextList[swapMasterIdx] = temp;

      const normalized = applyLocalCategoryTemplateChange(category, nextList);

      if (isModalOpen && modalCategoryTab === category) {
        setFormItems((prev) => {
          const byId = new Map(prev.map((it) => [it.id, it]));
          const reordered: ChecklistItem[] = [];
          for (const tpl of normalized) {
            const existing = tpl.id ? byId.get(tpl.id) : undefined;
            if (existing) {
              reordered.push({ ...existing, sectionId: tpl.sectionId });
              byId.delete(tpl.id!);
            }
          }
          for (const remaining of byId.values()) {
            reordered.push(remaining);
          }
          return reordered;
        });
      }

      if (!cloudInitializedCategoriesRef.current.has(category)) {
        await persistFullCategoryToCloud(category, normalized);
      } else {
        // Update the two swapped items' orderNo in Firestore
        const itemA = normalized[targetIdx];
        const itemB = normalized[swapMasterIdx];
        if (itemA) await persistSingleItemUpsertToCloud(category, itemA, normalized);
        if (itemB) await persistSingleItemUpsertToCloud(category, itemB, normalized);
      }
      return;
    }

    // Fallback for transient items that exist only in modal formItems
    if (isModalOpen && modalCategoryTab === category) {
      setFormItems((prev) => {
        const idx = prev.findIndex((it) => it.id === itemId);
        if (idx === -1) return prev;
        const targetSec = resolveItemSection(prev[idx], idx, targetSections);
        const secIndices: number[] = [];
        prev.forEach((it, i) => {
          if (resolveItemSection(it, i, targetSections) === targetSec) {
            secIndices.push(i);
          }
        });
        const pos = secIndices.indexOf(idx);
        const swapPos = direction === "up" ? pos - 1 : pos + 1;
        if (pos === -1 || swapPos < 0 || swapPos >= secIndices.length) return prev;
        const next = [...prev];
        const swapIdx = secIndices[swapPos];
        const tmp = next[idx];
        next[idx] = next[swapIdx];
        next[swapIdx] = tmp;
        return next;
      });
    }
  };

  const triggerEditItemPhoto = (category: PreStartVehicleCategoryKey, itemId: string) => {
    setPhotoActionError("");
    setEditingPhotoTarget({ category, itemId });
    if (editItemPhotoInputRef.current) {
      editItemPhotoInputRef.current.value = "";
      editItemPhotoInputRef.current.click();
    }
  };

  const handleEditItemPhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const target = editingPhotoTarget;
    if (!file || !target) return;
    setPhotoActionError("");
    setIsUpdatingItemPhoto(true);
    try {
      const compressedDataUrl = await compressChecklistImageFile(file);
      const nextItems = applyLocalCategoryTemplateChange(
        target.category,
        (categoryTemplatesRef.current[target.category] || []).map((item) =>
          item.id === target.itemId
            ? { ...item, imageUrl: compressedDataUrl, photoCleared: undefined }
            : item
        )
      );
      if (isModalOpen && modalCategoryTab === target.category) {
        setFormItems((prev) =>
          prev.map((item) =>
            item.id === target.itemId ? { ...item, imageUrl: compressedDataUrl } : item
          )
        );
      }
      const updatedItem = nextItems.find((item) => item.id === target.itemId);
      if (updatedItem) {
        const ok = await persistSingleItemUpsertToCloud(
          target.category,
          updatedItem,
          nextItems,
          `บันทึกรูปภาพประกอบหัวข้อ "${updatedItem.categoryThai}" ลงฐานข้อมูลเรียบร้อยแล้ว`
        );
        if (!ok) {
          setPhotoActionError("ไม่สามารถบันทึกรูปภาพลงฐานข้อมูลกลางได้ กรุณาลองใหม่อีกครั้ง");
        }
      }
    } catch (err) {
      setPhotoActionError(
        err instanceof Error ? err.message : "ไม่สามารถอัพโหลดรูปภาพได้ กรุณาลองใหม่อีกครั้ง"
      );
    } finally {
      setIsUpdatingItemPhoto(false);
      setEditingPhotoTarget(null);
      if (editItemPhotoInputRef.current) {
        editItemPhotoInputRef.current.value = "";
      }
    }
  };

  const handleClearTemplateItemPhoto = async (
    category: PreStartVehicleCategoryKey,
    itemId: string
  ) => {
    setPhotoActionError("");
    const nextItems = applyLocalCategoryTemplateChange(
      category,
      (categoryTemplatesRef.current[category] || []).map((item) =>
        item.id === itemId ? { ...item, imageUrl: undefined, photoCleared: true } : item
      )
    );
    if (isModalOpen && modalCategoryTab === category) {
      setFormItems((prev) =>
        prev.map((item) =>
          item.id === itemId ? { ...item, imageUrl: undefined } : item
        )
      );
    }
    const updatedItem = nextItems.find((item) => item.id === itemId);
    if (updatedItem) {
      await persistSingleItemUpsertToCloud(
        category,
        updatedItem,
        nextItems,
        `ลบรูปภาพประกอบหัวข้อ "${updatedItem.categoryThai}" เรียบร้อยแล้ว`
      );
    }
  };

  const handleRemoveGuideChecklistItem = async (
    category: PreStartVehicleCategoryKey,
    itemId: string
  ) => {
    setGuideAddError("");
    setPhotoActionError("");
    const removedTitle =
      (categoryTemplatesRef.current[category] || []).find((it) => it.id === itemId)
        ?.categoryThai || "";
    const nextItems = applyLocalCategoryTemplateChange(
      category,
      (categoryTemplatesRef.current[category] || []).filter((item) => item.id !== itemId)
    );
    if (isModalOpen && modalCategoryTab === category) {
      setFormItems((prev) => prev.filter((item) => item.id !== itemId));
    }
    await persistSingleItemDeleteToCloud(
      category,
      itemId,
      nextItems,
      removedTitle
        ? `ลบหัวข้อ "${removedTitle}" ออกจากชุด "${VEHICLE_CATEGORY_MAP[category].label}" เรียบร้อยแล้ว`
        : "ลบหัวข้อตรวจเช็คเรียบร้อยแล้ว"
    );
  };

  const handleClearCategoryChecklist = async (category: PreStartVehicleCategoryKey) => {
    setGuideAddError("");
    setAddItemError("");
    setPhotoActionError("");
    const nextItems = applyLocalCategoryTemplateChange(category, []);
    if (isModalOpen && modalCategoryTab === category) {
      setFormItems([]);
    }
    await persistFullCategoryToCloud(
      category,
      nextItems,
      undefined,
      `ล้างรายการตรวจเช็คทั้งหมดของ "${VEHICLE_CATEGORY_MAP[category].label}" เรียบร้อยแล้ว`
    );
  };

  const handleRestoreCategoryDefaults = async (category: PreStartVehicleCategoryKey) => {
    const defaults = getDefaultChecklistTemplateForCategory(category);
    setGuideAddError("");
    setAddItemError("");
    setPhotoActionError("");
    const nextItems = applyLocalCategoryTemplateChange(category, defaults);
    if (isModalOpen && modalCategoryTab === category) {
      setFormItems(buildChecklistFormItems(nextItems, category));
    }
    await persistFullCategoryToCloud(
      category,
      nextItems,
      undefined,
      `กู้คืนชุดมาตรฐานของ "${VEHICLE_CATEGORY_MAP[category].label}" (${nextItems.length} รายการ) เรียบร้อยแล้ว`
    );
  };

  const resetGuideAddForm = (closeForm = false) => {
    setGuideItemThai("");
    setGuideItemEnglish("");
    setGuideItemImageUrl("");
    setGuideItemImageName("");
    setIsCompressingGuideImage(false);
    setGuideAddError("");
    if (guidePhotoInputRef.current) {
      guidePhotoInputRef.current.value = "";
    }
    if (closeForm) {
      setShowGuideAddForm(false);
    }
  };

  const handleGuideItemImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setGuideAddError("");
    setIsCompressingGuideImage(true);
    try {
      const compressedDataUrl = await compressChecklistImageFile(file);
      setGuideItemImageUrl(compressedDataUrl);
      setGuideItemImageName(file.name);
    } catch (err) {
      setGuideAddError(
        err instanceof Error ? err.message : "ไม่สามารถอัพโหลดรูปภาพได้ กรุณาลองใหม่อีกครั้ง"
      );
      if (guidePhotoInputRef.current) {
        guidePhotoInputRef.current.value = "";
      }
    } finally {
      setIsCompressingGuideImage(false);
    }
  };

  const handleClearGuideItemImage = () => {
    setGuideItemImageUrl("");
    setGuideItemImageName("");
    if (guidePhotoInputRef.current) {
      guidePhotoInputRef.current.value = "";
    }
  };

  const handleSortCategoryItemsByNumber = async (category: PreStartVehicleCategoryKey) => {
    if (isSavingTemplate) return;
    const currentItems = categoryTemplatesRef.current[category] || [];
    if (currentItems.length <= 1) return;
    const sorted = sortTemplateItemsByLeadingNumber(currentItems);
    const nextItems = applyLocalCategoryTemplateChange(category, sorted);
    if (isModalOpen && modalCategoryTab === category) {
      setFormItems((prev) => {
        const byId = new Map(prev.map((it) => [it.id, it]));
        const reordered: ChecklistItem[] = [];
        for (const tpl of nextItems) {
          const existing = tpl.id ? byId.get(tpl.id) : undefined;
          if (existing) {
            reordered.push({ ...existing, sectionId: tpl.sectionId });
            byId.delete(tpl.id!);
          }
        }
        for (const remaining of byId.values()) {
          reordered.push(remaining);
        }
        return reordered;
      });
    }
    await persistFullCategoryToCloud(
      category,
      nextItems,
      undefined,
      `เรียงลำดับหัวข้อตรวจเช็คของ "${VEHICLE_CATEGORY_MAP[category].label}" ตามเลขข้อเรียบร้อยแล้ว`
    );
  };

  const handleAddGuideChecklistItem = async (category: PreStartVehicleCategoryKey) => {
    if (isCompressingGuideImage || isSavingTemplate) return;
    const thai = guideItemThai.trim();
    const eng = guideItemEnglish.trim();
    if (!thai) {
      setGuideAddError("กรุณาระบุชื่อหัวข้อตรวจสอบ (ภาษาไทย)");
      return;
    }

    const currentItems = categoryTemplatesRef.current[category] || [];
    const exists = currentItems.some(
      (item) => item.categoryThai.trim().toLowerCase() === thai.toLowerCase()
    );
    if (exists) {
      setGuideAddError(`มีหัวข้อตรวจสอบนี้อยู่ในชุด "${VEHICLE_CATEGORY_MAP[category].label}" แล้ว`);
      return;
    }

    const newId = `${category}-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const safePhoto = guideItemImageUrl || undefined;
    const criteriaText = eng || "เกณฑ์ตรวจสอบเพิ่มเติม";
    const newTemplateItem: ChecklistTemplateItem = {
      id: newId,
      orderNo: currentItems.length + 1,
      categoryThai: thai,
      categoryEnglish: criteriaText,
      criteriaLines: [criteriaText],
      imageUrl: safePhoto,
      isCustom: true,
      sectionId: guideItemSectionId,
    };

    const { nextList, insertedAtEnd } = insertTemplateItemInOrder(currentItems, newTemplateItem);
    const nextItems = applyLocalCategoryTemplateChange(category, nextList);
    const savedItem = nextItems.find((it) => it.id === newId) || newTemplateItem;

    if (isModalOpen && modalCategoryTab === category) {
      setFormItems((prev) => {
        const byId = new Map(prev.map((it) => [it.id, it]));
        byId.set(newId, {
          id: newId,
          categoryThai: thai,
          categoryEnglish: criteriaText,
          status: "Pass",
          imageUrl: safePhoto,
          isCustom: true,
          sectionId: guideItemSectionId,
        });
        const reordered: ChecklistItem[] = [];
        for (const tpl of nextItems) {
          const existing = tpl.id ? byId.get(tpl.id) : undefined;
          if (existing) {
            reordered.push(existing);
            byId.delete(tpl.id!);
          }
        }
        for (const remaining of byId.values()) {
          reordered.push(remaining);
        }
        return reordered;
      });
    }

    const successMsg = `บันทึกหัวข้อ "${thai}" เข้าชุด "${VEHICLE_CATEGORY_MAP[category].label}" ลงฐานข้อมูลเรียบร้อยแล้ว`;
    const ok = insertedAtEnd
      ? await persistSingleItemUpsertToCloud(category, savedItem, nextItems, successMsg)
      : await persistFullCategoryToCloud(category, nextItems, undefined, successMsg);

    if (ok) {
      resetGuideAddForm(true);
    } else {
      setGuideAddError(
        "เพิ่มหัวข้อบนหน้าจอแล้ว แต่ไม่สามารถบันทึกลงฐานข้อมูลกลางได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง"
      );
    }
  };

  const handleSelectModalCategoryTab = (tab: PreStartVehicleCategoryKey) => {
    setIsManualVehicleOverride(true);
    setModalCategoryTab(tab);
    const nextList = vehiclesByCategory[tab];
    const plannedMatchesTab =
      resolvedDutyAssignment?.hasAssignedVehicle &&
      resolvedDutyAssignment.category === tab
        ? resolvedDutyAssignment.vehicleId
        : "";
    setVehicleId(plannedMatchesTab || nextList[0]?.vehicleId || "");
    const liveTemplate = categoryTemplatesRef.current[tab] || [];
    const liveSections = categorySectionsRef.current[tab] || getDefaultSectionsForCategory(tab);
    setFormItems(buildChecklistFormItems(liveTemplate, tab));
    setModalSectionFilter("all");
    setNewItemSectionId(
      inferSectionByOrder(liveTemplate.length + 1, liveSections)
    );
    setAddItemError("");
    setPhotoActionError("");
    setMileageError("");
    setShowAddItemForm(false);
    setShowModalSectionConfig(false);
    if (tab === "trailer") {
      setMileageKm("");
    }
  };

  const handleRefreshDutiesFromCloud = async () => {
    if (isRefreshingDuties) return;
    setIsRefreshingDuties(true);
    try {
      const fresh = await fetchMhDailyDutiesOnce({
        ...dutyWindowOptions,
        forceRefresh: true,
      });
      setDailyDuties(fresh);
      setIsManualVehicleOverride(false);
      lastAppliedDutySignatureRef.current = "";
    } catch {
      // keep existing duties
    } finally {
      setIsRefreshingDuties(false);
    }
  };

  const openNewChecklistModal = (preferredCategory?: PreStartVehicleCategoryKey) => {
    // Always use latest cloud-synced in-memory templates & sections (never overwrite with stale localStorage)
    const freshTemplates = categoryTemplatesRef.current;
    const freshSections = categorySectionsRef.current;

    const todayYmd = getLocalTodayYmd();
    const currentPeriod = inferCurrentShiftPeriod();
    const matchedOnOpen = findMatchingDailyDutyForUser(
      dailyDuties,
      currentUser,
      todayYmd,
      currentPeriod
    );

    let targetCategory: PreStartVehicleCategoryKey =
      preferredCategory || (activePageTab !== "all" ? activePageTab : "diesel_tractor");
    let targetVehicleId = vehiclesByCategory[targetCategory][0]?.vehicleId || "";
    let appliedSignature = "";

    if (matchedOnOpen && isValidAssignedVehicleNumber(matchedOnOpen.vehicleNumber)) {
      const codeUpper = matchedOnOpen.vehicleNumber.trim().toUpperCase();
      const matchedVeh =
        vehicles.find(
          (v) =>
            String(v.vehicleId || "").trim().toUpperCase() === codeUpper ||
            String(v.number || "").trim().toUpperCase() === codeUpper
        ) ||
        (codeUpper === "SC-01" || codeUpper === "SC01" ? BUILTIN_CLAMP_VEHICLE : null);

      targetCategory = classifyPreStartVehicleCategory(
        matchedVeh || { vehicleId: codeUpper }
      );
      targetVehicleId = matchedVeh?.vehicleId || codeUpper;
      appliedSignature = [
        currentUser?.employeeId || "",
        todayYmd,
        currentPeriod,
        matchedOnOpen.id,
        targetVehicleId,
        targetCategory,
      ].join("|");
    }

    lastAppliedDutySignatureRef.current = appliedSignature;
    setIsManualVehicleOverride(false);
    setModalCategoryTab(targetCategory);
    setVehicleId(targetVehicleId);
    setFormItems(buildChecklistFormItems(freshTemplates[targetCategory], targetCategory));
    setOperatorName(currentUser?.employeeName || getActiveRecorderDisplay("").employeeName);
    setShiftPeriod(currentPeriod);
    setShift(formatShiftWithCurrentTime(currentPeriod));
    setInspectionDate(todayYmd);
    setModalSectionFilter("all");
    setMileageKm("");
    setMileageError("");
    setOperatingHours("");
    setShowAddItemForm(false);
    setShowModalSectionConfig(false);
    setNewItemThai("");
    setNewItemEnglish("");
    setNewItemSectionId(
      inferSectionByOrder(
        (freshTemplates[targetCategory]?.length || 0) + 1,
        freshSections[targetCategory]
      )
    );
    setNewItemImageUrl("");
    setNewItemImageName("");
    setIsCompressingImage(false);
    if (addItemPhotoInputRef.current) {
      addItemPhotoInputRef.current.value = "";
    }
    setSaveAsTemplateItem(true);
    setAddItemError("");
    setPhotoActionError("");
    setIsModalOpen(true);
  };

  const resetAddItemForm = (closeForm = false) => {
    setNewItemThai("");
    setNewItemEnglish("");
    setNewItemImageUrl("");
    setNewItemImageName("");
    setIsCompressingImage(false);
    setAddItemError("");
    if (addItemPhotoInputRef.current) {
      addItemPhotoInputRef.current.value = "";
    }
    if (closeForm) {
      setShowAddItemForm(false);
    }
  };

  const handleNewItemImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAddItemError("");
    setIsCompressingImage(true);
    try {
      const compressedDataUrl = await compressChecklistImageFile(file);
      setNewItemImageUrl(compressedDataUrl);
      setNewItemImageName(file.name);
    } catch (err) {
      setAddItemError(
        err instanceof Error ? err.message : "ไม่สามารถอัพโหลดรูปภาพได้ กรุณาลองใหม่อีกครั้ง"
      );
      if (addItemPhotoInputRef.current) {
        addItemPhotoInputRef.current.value = "";
      }
    } finally {
      setIsCompressingImage(false);
    }
  };

  const handleClearNewItemImage = () => {
    setNewItemImageUrl("");
    setNewItemImageName("");
    if (addItemPhotoInputRef.current) {
      addItemPhotoInputRef.current.value = "";
    }
  };

  const updateItemStatus = (index: number, status: "Pass" | "Fail" | "NA") => {
    setFormItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, status } : item))
    );
  };

  const updateItemRemark = (index: number, remark: string) => {
    setFormItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, remark } : item))
    );
  };

  const handleAddChecklistItem = async () => {
    if (isCompressingImage || isSavingTemplate) return;
    const thai = newItemThai.trim();
    const eng = newItemEnglish.trim();
    if (!thai) {
      setAddItemError("กรุณาระบุชื่อรายการตรวจสอบ (ภาษาไทย)");
      return;
    }

    const exists = formItems.some(
      (item) => item.categoryThai.trim().toLowerCase() === thai.toLowerCase()
    );
    if (exists) {
      setAddItemError("มีรายการตรวจสอบนี้อยู่ในแบบฟอร์มแล้ว");
      return;
    }

    const newId = `${modalCategoryTab}-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const safePhoto = newItemImageUrl || undefined;
    const criteriaText = eng || "เกณฑ์ตรวจสอบเพิ่มเติม";
    const resolvedSec = newItemSectionId;
    const newChecklistItem: ChecklistItem = {
      id: newId,
      categoryThai: thai,
      categoryEnglish: criteriaText,
      status: "Pass",
      imageUrl: safePhoto,
      isCustom: true,
      sectionId: resolvedSec,
    };

    setFormItems((prev) => [...prev, newChecklistItem]);

    if (saveAsTemplateItem) {
      const prevCatItems = categoryTemplatesRef.current[modalCategoryTab] || [];
      const alreadyInTemplate = prevCatItems.some(
        (t) => t.categoryThai.trim().toLowerCase() === thai.toLowerCase()
      );
      if (!alreadyInTemplate) {
        const newTemplateItem: ChecklistTemplateItem = {
          id: newId,
          orderNo: prevCatItems.length + 1,
          categoryThai: thai,
          categoryEnglish: criteriaText,
          criteriaLines: [criteriaText],
          imageUrl: safePhoto,
          isCustom: true,
          sectionId: resolvedSec,
        };
        const { nextList, insertedAtEnd } = insertTemplateItemInOrder(
          prevCatItems,
          newTemplateItem
        );
        const nextItems = applyLocalCategoryTemplateChange(modalCategoryTab, nextList);
        const savedItem = nextItems.find((it) => it.id === newId) || newTemplateItem;

        if (!insertedAtEnd) {
          setFormItems((prev) => {
            const byId = new Map(prev.map((it) => [it.id, it]));
            const reordered: ChecklistItem[] = [];
            for (const tpl of nextItems) {
              const existing = tpl.id ? byId.get(tpl.id) : undefined;
              if (existing) {
                reordered.push(existing);
                byId.delete(tpl.id!);
              }
            }
            for (const remaining of byId.values()) {
              reordered.push(remaining);
            }
            return reordered;
          });
        }

        const successMsg = `บันทึกหัวข้อ "${thai}" เข้าชุด "${VEHICLE_CATEGORY_MAP[modalCategoryTab].label}" ลงฐานข้อมูลเรียบร้อยแล้ว`;
        const ok = insertedAtEnd
          ? await persistSingleItemUpsertToCloud(modalCategoryTab, savedItem, nextItems, successMsg)
          : await persistFullCategoryToCloud(modalCategoryTab, nextItems, undefined, successMsg);
        if (!ok) {
          setAddItemError(
            "เพิ่มในแบบฟอร์มแล้ว แต่ไม่สามารถบันทึกเข้าชุดหัวข้อบนฐานข้อมูลกลางได้ กรุณาลองใหม่อีกครั้ง"
          );
          return;
        }
      }
    }

    resetAddItemForm(true);
  };

  const handleRemoveChecklistItem = async (itemId: string) => {
    setAddItemError("");
    setPhotoActionError("");
    setFormItems((prev) => prev.filter((item) => item.id !== itemId));
    const prevCatItems = categoryTemplatesRef.current[modalCategoryTab] || [];
    const existsInTemplate = prevCatItems.some((item) => item.id === itemId);
    if (existsInTemplate) {
      const nextItems = applyLocalCategoryTemplateChange(
        modalCategoryTab,
        prevCatItems.filter((item) => item.id !== itemId)
      );
      await persistSingleItemDeleteToCloud(
        modalCategoryTab,
        itemId,
        nextItems,
        "ลบหัวข้อออกจากชุดตรวจเช็คเรียบร้อยแล้ว"
      );
    }
  };

  const handleResetDefaultChecklist = () => {
    handleRestoreCategoryDefaults(modalCategoryTab);
  };

  const handleMarkAllPass = () => {
    setFormItems((prev) => prev.map((item) => ({ ...item, status: "Pass" })));
  };

  const hasAnyFail = formItems.some((item) => item.status === "Fail");
  const passedFormCount = formItems.filter((item) => item.status === "Pass").length;
  const failedFormCount = formItems.filter((item) => item.status === "Fail").length;
  const naFormCount = formItems.filter((item) => item.status === "NA").length;
  const applicableFormCount = formItems.length - naFormCount;
  const overallResult: "Passed (พร้อมใช้งาน)" | "Grounded / Needs Repair (งดใช้ชั่วคราว)" = hasAnyFail
    ? "Grounded / Needs Repair (งดใช้ชั่วคราว)"
    : "Passed (พร้อมใช้งาน)";

  const getInspectionCategory = (ins: InspectionRecord): PreStartVehicleCategoryKey => {
    const matchedVeh = vehicles.find((v) => v.vehicleId === ins.vehicleId);
    return classifyPreStartVehicleCategory({
      vehicleId: ins.vehicleId,
      vehicleDescription: ins.vehicleDescription,
      vehicleType: matchedVeh?.vehicleType,
      type: matchedVeh?.type,
      description: matchedVeh?.description,
      registrationNumber: matchedVeh?.registrationNumber,
    });
  };

  const handleCreateInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicleId) return;

    if (formItems.length === 0) {
      setAddItemError(
        `ยังไม่มีรายการตรวจสอบสำหรับ "${activeModalTabMeta.label}" กรุณาเพิ่มรายการตรวจสอบอย่างน้อย 1 รายการก่อนบันทึก`
      );
      return;
    }

    if (modalCategoryTab !== "trailer" && !trimmedMileageInput) {
      setMileageError("กรุณาระบุเลขไมล์ปัจจุบัน");
      mileageInputRef.current?.focus();
      return;
    }

    if (isMileageInvalidNumber) {
      setMileageError("กรุณาระบุเลขไมล์เป็นตัวเลขที่ถูกต้อง (0 ขึ้นไป)");
      mileageInputRef.current?.focus();
      return;
    }

    if (
      previousMileageInfo &&
      (modalCategoryTab !== "trailer" || hasEnteredMileage) &&
      isMileageBelowPrevious
    ) {
      setMileageError(
        `ห้ามระบุเลขไมล์ต่ำกว่าครั้งก่อน (${previousMileageInfo.mileageKm.toLocaleString()} กม.${
          previousMileageInfo.inspectionDate ? ` · ${previousMileageInfo.inspectionDate}` : ""
        })`
      );
      mileageInputRef.current?.focus();
      return;
    }

    setMileageError("");

    const targetVehicle =
      modalTabVehicles.find((v) => v.vehicleId === vehicleId) ||
      vehicles.find((v) => v.vehicleId === vehicleId);
    const vehicleDescription = targetVehicle
      ? `${targetVehicle.vehicleId} - ${activeModalTabMeta.label} (${targetVehicle.description || getVehicleTypeDisplayLabel(targetVehicle.vehicleType, targetVehicle)})`
      : `${vehicleId} - ${activeModalTabMeta.label}`;

    const resolvedOperator = operatorName.trim() || getActiveRecorderDisplay("WMS Operator").label;
    const currentShiftValue = formatShiftWithCurrentTime(shiftPeriod, new Date());
    const parsedMileage = hasEnteredMileage ? Math.max(0, Math.round(parsedMileageInput)) : 0;
    const parsedHours = operatingHours.trim()
      ? Math.max(0, Math.round(Number(operatingHours) || 0))
      : parsedMileage;

    const newRecord: InspectionRecord = {
      id: `INS-${new Date().getFullYear()}-${String(inspections.length + 1).padStart(3, "0")}-${Date.now().toString().slice(-3)}`,
      vehicleId,
      vehicleDescription,
      operatorName: resolvedOperator,
      shift: currentShiftValue,
      operatingHours: parsedHours,
      mileageKm: parsedMileage,
      items: formItems.map((item, idx) => {
        const secKey = resolveItemSection(item, idx, activeModalSections);
        const secMeta = activeModalSections.find((s) => s.id === secKey);
        return {
          ...item,
          sectionId: secKey,
          sectionTitle: secMeta?.title,
        };
      }),
      overallResult,
      inspectorSignature: resolvedOperator,
      inspectionDate,
      createdAt: new Date().toISOString().replace("T", " ").substring(0, 16),
    };

    setInspections((prev) => [newRecord, ...prev]);
    setIsModalOpen(false);

    const { duePmSchedules } = await saveMhPreStartInspectionToCloud(newRecord);
    if (duePmSchedules.length > 0) {
      setPmMileageNotice(
        `แจ้งเตือน PM ตามเลขไมล์: รถ ${vehicleId} เลขไมล์ปัจจุบัน ${parsedMileage.toLocaleString()} กม. ครบรอบที่ต้องทำ PM แล้ว (ระบบแจ้งเตือนในปฏิทินหน้า กำหนดการ PM เรียบร้อยแล้ว)`
      );
    } else {
      setPmMileageNotice(
        `บันทึกตรวจเช็ค${activeModalTabMeta.label} ${vehicleId} สำเร็จ (${passedFormCount}/${applicableFormCount} รายการที่ตรวจปกติ${naFormCount > 0 ? ` · ไม่เกี่ยว ${naFormCount}` : ""}${parsedMileage > 0 ? ` · เลขไมล์ ${parsedMileage.toLocaleString()} กม.` : ""})`
      );
    }

    void appendWmsActivityLog({
      module: "Pre-Start Inspection",
      sectionId: "fleet_ops",
      reference: newRecord.id,
      activity: `ตรวจเช็คก่อนเริ่มงาน [${activeModalTabMeta.label}] ${vehicleId} (${passedFormCount}/${applicableFormCount} รายการปกติ) เลขไมล์ ${parsedMileage.toLocaleString()} กม. (${overallResult})`,
      status: hasAnyFail ? "Attention" : "Completed",
    });
  };

  const inspectionCountsByCategory = useMemo(() => {
    const counts: Record<PreStartVehicleCategoryKey, number> = {
      diesel_tractor: 0,
      ev_tractor: 0,
      trailer: 0,
      forklift: 0,
      clamp_truck: 0,
    };
    for (const ins of inspections) {
      const cat = getInspectionCategory(ins);
      counts[cat] += 1;
    }
    return counts;
  }, [inspections, vehicles]);

  const tabScopedInspections = useMemo(() => {
    if (activePageTab === "all") return inspections;
    return inspections.filter((ins) => getInspectionCategory(ins) === activePageTab);
  }, [inspections, activePageTab, vehicles]);

  const passedCount = tabScopedInspections.filter((i) => i.overallResult.includes("Passed")).length;
  const groundedCount = tabScopedInspections.filter((i) =>
    i.overallResult.includes("Grounded")
  ).length;

  const filteredInspections = tabScopedInspections.filter((i) => {
    const q = searchQuery.trim().toLowerCase();
    const matchedVeh = vehicles.find((v) => v.vehicleId === i.vehicleId);
    const catLabel = VEHICLE_CATEGORY_MAP[getInspectionCategory(i)].label.toLowerCase();
    const matchesSearch =
      !q ||
      i.id.toLowerCase().includes(q) ||
      i.vehicleId.toLowerCase().includes(q) ||
      i.operatorName.toLowerCase().includes(q) ||
      i.vehicleDescription.toLowerCase().includes(q) ||
      catLabel.includes(q) ||
      getVehicleSearchableText({
        vehicleId: i.vehicleId,
        vehicleDescription: i.vehicleDescription,
        vehicleType: matchedVeh?.vehicleType,
        description: matchedVeh?.description,
      }).includes(q);

    const matchesResult = resultFilter === "All" || i.overallResult.includes(resultFilter);
    return matchesSearch && matchesResult;
  });

  return (
    <div className="space-y-3 w-full max-w-none">
      {/* SAP Fiori Message Strip */}
      {pmMileageNotice && (
        <div
          className={`flex items-center justify-between gap-3 rounded-[4px] border px-3.5 py-2.5 text-[13px] font-medium ${
            pmMileageNotice.includes("ครบรอบที่ต้องทำ PM แล้ว")
              ? "border-[#f5c78a] bg-[#fff7ed] text-[#9a3412] dark:border-amber-700/80 dark:bg-amber-950/50 dark:text-amber-200"
              : "border-[#a7f3d0] bg-[#ecfdf5] text-[#107e3e] dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {pmMileageNotice.includes("ครบรอบที่ต้องทำ PM แล้ว") ? (
              <AlertTriangle size={15} className="shrink-0" />
            ) : (
              <CheckCircle2 size={15} className="shrink-0" />
            )}
            <span>{pmMileageNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setPmMileageNotice(null)}
            aria-label="ปิดการแจ้งเตือน"
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] opacity-70 transition-opacity hover:opacity-100 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Shared hidden file input for updating individual item reference photos */}
      <input
        ref={editItemPhotoInputRef}
        type="file"
        accept="image/*"
        onChange={handleEditItemPhotoFileChange}
        className="hidden"
      />

      {/* SAP Fiori Object Page Header Card */}
      <div className="rounded-[6px] border border-[#d9e2e8] bg-white px-4 py-3.5 shadow-xs dark:border-[#1e3a5f] dark:bg-[#08152d]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1">
            <h2 className="text-[16px] sm:text-[17px] font-bold tracking-tight text-[#1d2d3e] dark:text-white">
              {activePageTab === "all"
                ? "ตรวจเช็ครถประจำวัน (Pre-Start Inspection)"
                : `ตรวจเช็ครถประจำวัน — ${VEHICLE_CATEGORY_MAP[activePageTab].label}`}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] text-slate-500 dark:text-slate-400">
              <span>บันทึกผลตรวจสภาพรถก่อนใช้งานพร้อมเลขไมล์เชื่อมโยงรอบ PM อัตโนมัติ</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums font-semibold text-[#075985] dark:text-[#38bdf8]">
                {activePageTab === "all"
                  ? `${inspections.length} รายการบันทึก`
                  : `${activePageGuideTemplate.length} หัวข้อตรวจเช็ค · ${vehiclesByCategory[activePageTab].length} คัน`}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isClampPageTab && (
              <button
                type="button"
                className={FIORI_BTN_SECONDARY}
                onClick={() => {
                  setPosterVariant(
                    isEvPageTab
                      ? "ev"
                      : isTrailerPageTab
                      ? "trailer"
                      : isForkliftPageTab
                      ? "forklift"
                      : "standard"
                  );
                  setShowPosterModal(true);
                }}
              >
                <ImageIcon size={15} />
                <span>ดูผังภาพต้นฉบับ</span>
              </button>
            )}
            <button
              type="button"
              className={FIORI_BTN_PRIMARY}
              onClick={() => openNewChecklistModal()}
            >
              <Plus size={15} />
              <span>
                {activePageTab === "all"
                  ? `บันทึกตรวจสภาพรถ (${categoryTemplates.diesel_tractor.length} ข้อ)`
                  : `บันทึกตรวจ${VEHICLE_CATEGORY_MAP[activePageTab].label} (${activePageGuideTemplate.length} ข้อ)`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* SAP Fiori IconTabBar (5 Vehicle Categories + History) */}
      <div className="rounded-[6px] border border-[#d9e2e8] bg-white px-3 pt-1.5 shadow-xs dark:border-[#1e3a5f] dark:bg-[#08152d]">
        <div className="flex items-center justify-between gap-2 overflow-x-auto">
          <div className="flex items-center gap-1" role="tablist" aria-label="หมวดหมู่ยานพาหนะตรวจเช็คประจำวัน">
            <button
              type="button"
              role="tab"
              aria-selected={activePageTab === "all"}
              onClick={() => setActivePageTab("all")}
              className={`relative inline-flex items-center gap-1.5 px-3 py-2.5 text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-[2.5px] ${
                activePageTab === "all"
                  ? "border-[#087eaf] text-[#087eaf] dark:border-[#38bdf8] dark:text-[#38bdf8]"
                  : "border-transparent text-[#5b738b] hover:bg-[#f5f8fa] hover:text-[#1d2d3e] dark:text-slate-300 dark:hover:bg-[#0f2240] dark:hover:text-white"
              }`}
            >
              <History size={14} />
              <span>ประวัติตรวจเช็ครถประจำวัน</span>
              <span className="font-mono tabular-nums text-[11.5px] opacity-80">
                ({inspections.length})
              </span>
            </button>

            {VEHICLE_CATEGORY_TABS.map((tab) => {
              const isActive = activePageTab === tab.key;
              const recordCount = inspectionCountsByCategory[tab.key];
              const unitCount = vehiclesByCategory[tab.key].length;
              const templateItemCount = categoryTemplates[tab.key].length;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActivePageTab(tab.key)}
                  className={`relative inline-flex items-center gap-1.5 px-3 py-2.5 text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-[2.5px] ${
                    isActive
                      ? "border-[#087eaf] text-[#087eaf] dark:border-[#38bdf8] dark:text-[#38bdf8]"
                      : "border-transparent text-[#5b738b] hover:bg-[#f5f8fa] hover:text-[#1d2d3e] dark:text-slate-300 dark:hover:bg-[#0f2240] dark:hover:text-white"
                  }`}
                  title={`${tab.label} · หัวข้อตรวจเช็ค ${templateItemCount} รายการ · มีรถในกลุ่ม ${unitCount} คัน · ผลตรวจ ${recordCount} รายการ`}
                >
                  {renderCategoryIcon(tab.key, 14)}
                  <span>{tab.label}</span>
                  <span className="font-mono tabular-nums text-[11.5px] opacity-80">
                    ({templateItemCount})
                  </span>
                </button>
              );
            })}
          </div>

          {activePageTab !== "all" && (
            <div className="pb-1.5 pl-2 shrink-0">
              <button
                type="button"
                onClick={() => openNewChecklistModal(activePageTab)}
                className={FIORI_BTN_COMPACT_SECONDARY}
              >
                <Plus size={13} />
                <span>บันทึกตรวจ {VEHICLE_CATEGORY_MAP[activePageTab].label}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* SAP Fiori 4-Column Analytical KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-[6px] border border-[#d9e2e8] bg-white p-3.5 sm:p-4 shadow-xs dark:border-[#1e3a5f] dark:bg-[#08152d]">
          <div className="text-[12.5px] font-semibold text-[#5b738b] dark:text-slate-400">
            ผ่านเกณฑ์พร้อมใช้งาน (Passed)
          </div>
          <div className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#107e3e] dark:text-emerald-400">
            {passedCount}{" "}
            <span className="text-[12.5px] font-semibold text-slate-500 dark:text-slate-400">
              รายการ
            </span>
          </div>
          <div className="mt-1 text-[11.5px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {tabScopedInspections.length > 0
              ? `อัตราผ่าน ${Math.round((passedCount / tabScopedInspections.length) * 100)}%`
              : "รอการบันทึกผลตรวจ"}
          </div>
        </div>

        <div className="rounded-[6px] border border-[#d9e2e8] bg-white p-3.5 sm:p-4 shadow-xs dark:border-[#1e3a5f] dark:bg-[#08152d]">
          <div className="text-[12.5px] font-semibold text-[#5b738b] dark:text-slate-400">
            งดใช้ชั่วคราว / แจ้งซ่อม (Grounded)
          </div>
          <div
            className={`mt-1 text-2xl font-extrabold font-mono tabular-nums ${
              groundedCount > 0
                ? "text-[#bb0000] dark:text-rose-400"
                : "text-[#1d2d3e] dark:text-slate-200"
            }`}
          >
            {groundedCount}{" "}
            <span className="text-[12.5px] font-semibold text-slate-500 dark:text-slate-400">
              รายการ
            </span>
          </div>
          <div className="mt-1 text-[11.5px] text-slate-500 dark:text-slate-400">
            {groundedCount > 0 ? "พบจุดชำรุดต้องดำเนินการซ่อม" : "ไม่พบรถที่ต้องหยุดใช้งาน"}
          </div>
        </div>

        <div className="rounded-[6px] border border-[#d9e2e8] bg-white p-3.5 sm:p-4 shadow-xs dark:border-[#1e3a5f] dark:bg-[#08152d]">
          <div className="text-[12.5px] font-semibold text-[#5b738b] dark:text-slate-400">
            ถึงรอบบำรุงรักษา (250km / 250h)
          </div>
          <div className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#b45309] dark:text-amber-400">
            {tabScopedInspections.filter((i) => (i.mileageKm ?? i.operatingHours) >= 250).length}{" "}
            <span className="text-[12.5px] font-semibold text-slate-500 dark:text-slate-400">
              คัน
            </span>
          </div>
          <div className="mt-1 text-[11.5px] text-slate-500 dark:text-slate-400">
            เชื่อมโยงปฏิทินกำหนดการ PM อัตโนมัติ
          </div>
        </div>

        <div className="rounded-[6px] border border-[#d9e2e8] bg-white p-3.5 sm:p-4 shadow-xs dark:border-[#1e3a5f] dark:bg-[#08152d]">
          <div className="text-[12.5px] font-semibold text-[#5b738b] dark:text-slate-400">
            รายการตรวจทั้งหมด (Total)
          </div>
          <div className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#087eaf] dark:text-[#38bdf8]">
            {tabScopedInspections.length}{" "}
            <span className="text-[12.5px] font-semibold text-slate-500 dark:text-slate-400">
              ฉบับ
            </span>
          </div>
          <div className="mt-1 text-[11.5px] text-slate-500 dark:text-slate-400">
            {activePageTab === "all"
              ? "ครอบคลุมทุกหมวดรถย้อนหลัง 90 วัน"
              : `เฉพาะหมวด ${VEHICLE_CATEGORY_MAP[activePageTab].label}`}
          </div>
        </div>
      </div>

      {/* SAP Fiori Object Section: Visual Daily Pre-Start Inspection Guide */}
      {activePageTab !== "all" && (
        <section className="overflow-hidden rounded-[6px] border border-[#d9e2e8] bg-white shadow-xs dark:border-[#1e3a5f] dark:bg-[#08152d]">
          {/* SAP Fiori Section Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#d9e2e8] bg-[#f5f8fa] px-4 py-3 dark:border-[#1e3a5f] dark:bg-[#0c1930]">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className={`shrink-0 ${VEHICLE_CATEGORY_MAP[activePageTab].accentTextClass}`}>
                {renderCategoryIcon(activePageTab, 16)}
              </span>
              <h3 className="text-[14px] font-bold text-[#1d2d3e] dark:text-white">
                จุดตรวจสอบประจำวัน (ก่อนใช้งานทุกครั้ง) — {VEHICLE_CATEGORY_MAP[activePageTab].label}
              </h3>
              <span className="text-[12px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                · {activePageGuideTemplate.length} รายการ (แยกเฉพาะชนิดรถนี้)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowVisualGuide(true);
                  setShowGuideSectionConfig((prev) => !prev);
                }}
                className={
                  showGuideSectionConfig ? FIORI_BTN_COMPACT_ACTIVE : FIORI_BTN_COMPACT_SECONDARY
                }
                title={`กำหนดหัวข้อหลักและช่วงลำดับหัวข้อย่อย (${VEHICLE_CATEGORY_MAP[activePageTab].label})`}
              >
                <SlidersHorizontal size={13} />
                <span>ตั้งค่าหัวข้อหลัก (3 กลุ่ม)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowVisualGuide(true);
                  if (!showGuideAddForm) {
                    setGuideItemSectionId(
                      inferSectionByOrder(activePageGuideTemplate.length + 1, activePageSections)
                    );
                  }
                  setShowGuideAddForm((prev) => !prev);
                  setGuideAddError("");
                }}
                className={showGuideAddForm ? FIORI_BTN_COMPACT_ACTIVE : FIORI_BTN_COMPACT_SECONDARY}
              >
                <Plus size={13} />
                <span>เพิ่มหัวข้อ/รูปตรวจเช็ค</span>
              </button>
              {activePageGuideTemplate.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleSortCategoryItemsByNumber(activePageTab)}
                  disabled={isSavingTemplate}
                  className={FIORI_BTN_COMPACT_SECONDARY}
                  title={`เรียงลำดับหัวข้อตรวจเช็คตามเลขข้อ (1→N) เฉพาะ ${VEHICLE_CATEGORY_MAP[activePageTab].label}`}
                >
                  <ArrowUpDown size={13} />
                  <span>เรียงเลขข้อ</span>
                </button>
              )}
              {activePageGuideTemplate.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleClearCategoryChecklist(activePageTab)}
                  disabled={isSavingTemplate}
                  className={FIORI_BTN_COMPACT_NEGATIVE}
                  title={`ลบหัวข้อตรวจเช็คทั้งหมดของ ${VEHICLE_CATEGORY_MAP[activePageTab].label} (ไม่กระทบชนิดรถอื่น)`}
                >
                  <Trash2 size={13} />
                  <span>ล้างทั้งหมด</span>
                </button>
              )}
              {getDefaultChecklistTemplateForCategory(activePageTab).length > 0 && (
                <button
                  type="button"
                  onClick={() => handleRestoreCategoryDefaults(activePageTab)}
                  className={FIORI_BTN_COMPACT_SECONDARY}
                  title={`กู้คืนชุดมาตรฐานเฉพาะ ${VEHICLE_CATEGORY_MAP[activePageTab].label}`}
                >
                  <RotateCcw size={13} />
                  <span>คืนค่ามาตรฐาน</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => openNewChecklistModal(activePageTab)}
                className={FIORI_BTN_COMPACT_PRIMARY}
              >
                <Check size={13} />
                <span>เริ่มบันทึกตรวจเช็ค ({activePageGuideTemplate.length} ข้อ)</span>
              </button>
              <button
                type="button"
                onClick={() => setShowVisualGuide((prev) => !prev)}
                className={FIORI_BTN_COMPACT_SECONDARY}
              >
                {showVisualGuide ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                <span>
                  {showVisualGuide
                    ? "ย่อคู่มือภาพ"
                    : `แสดงคู่มือภาพ (${activePageGuideTemplate.length})`}
                </span>
              </button>
            </div>
          </div>

          {photoActionError && (
            <div className="border-b border-[#f5b7b1] bg-[#ffebeb] px-4 py-2 text-[12.5px] font-medium text-[#bb0000] dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
              {photoActionError}
            </div>
          )}

          {templateSyncNotice && (
            <div
              className={`flex items-center justify-between gap-2 border-b px-4 py-2 text-[12.5px] font-medium ${
                templateSyncNotice.type === "success"
                  ? "border-[#a7e3be] bg-[#f1fdf6] text-[#107e3e] dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "border-[#f5b7b1] bg-[#ffebeb] text-[#bb0000] dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
              }`}
            >
              <div className="flex items-center gap-2">
                {templateSyncNotice.type === "success" ? (
                  <CheckCircle2 size={14} className="shrink-0" />
                ) : (
                  <AlertTriangle size={14} className="shrink-0" />
                )}
                <span>{templateSyncNotice.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setTemplateSyncNotice(null)}
                className="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
                aria-label="ปิดการแจ้งเตือน"
              >
                <X size={13} />
              </button>
            </div>
          )}

          {showVisualGuide && (
            <>
              {/* Per-Category 3-Main-Section Configuration Panel (SAP Fiori Form Strip) */}
              {showGuideSectionConfig && (
                <div className="border-b border-[#d9e2e8] bg-[#f5f8fa] p-4 dark:border-[#1e3a5f] dark:bg-[#0c1930]">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[13px] font-bold text-[#1d2d3e] dark:text-white">
                        ตั้งค่าหัวข้อหลักและช่วงลำดับหัวข้อย่อย — {VEHICLE_CATEGORY_MAP[activePageTab].label}
                      </div>
                      <div className="text-[12px] text-slate-500 dark:text-slate-400">
                        ปรับชื่อกลุ่มหลักหรือช่วงลำดับเริ่มต้น–สิ้นสุดได้อิสระเฉพาะชนิดรถนี้ และสามารถย้าย/สลับลำดับหัวข้อย่อยได้บนการ์ดแต่ละรายการ
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowGuideSectionConfig(false)}
                      className={FIORI_BTN_ICON_SECONDARY}
                      aria-label="ปิดหน้าต่างตั้งค่าหัวข้อหลัก"
                    >
                      <X size={14} />
                    </button>
                  </div>

                  <div className="space-y-2">
                    {activePageSections.map((sec, idx) => (
                      <div
                        key={sec.id}
                        className="grid grid-cols-1 items-end gap-2.5 rounded-[4px] border border-[#d9e2e8] bg-white p-3 sm:grid-cols-12 dark:border-[#1e3a5f] dark:bg-[#08152d]"
                      >
                        <div className="sm:col-span-7">
                          <label className="mb-1 block text-[11.5px] font-semibold text-[#5b738b] dark:text-slate-400">
                            ชื่อหัวข้อหลักที่ {idx + 1}
                          </label>
                          <input
                            type="text"
                            value={sec.title}
                            onChange={(e) =>
                              handleUpdateCategorySectionConfig(activePageTab, sec.id, {
                                title: e.target.value,
                              })
                            }
                            className={`${FIORI_CONTROL_INPUT} w-full font-semibold`}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-[11.5px] font-semibold text-[#5b738b] dark:text-slate-400">
                            ลำดับเริ่มต้น
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={sec.startOrder}
                            onChange={(e) =>
                              handleUpdateCategorySectionConfig(activePageTab, sec.id, {
                                startOrder: Number(e.target.value),
                              })
                            }
                            className={`${FIORI_CONTROL_INPUT} w-full font-mono tabular-nums`}
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="mb-1 block text-[11.5px] font-semibold text-[#5b738b] dark:text-slate-400">
                            ถึงลำดับที่
                          </label>
                          <input
                            type="number"
                            min={sec.startOrder}
                            value={sec.endOrder}
                            onChange={(e) =>
                              handleUpdateCategorySectionConfig(activePageTab, sec.id, {
                                endOrder: Number(e.target.value),
                              })
                            }
                            className={`${FIORI_CONTROL_INPUT} w-full font-mono tabular-nums`}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => handleResetCategorySections(activePageTab)}
                      className={FIORI_BTN_COMPACT_SECONDARY}
                    >
                      <RotateCcw size={13} />
                      <span>คืนค่าเริ่มต้น (1–17 / 18–21 / 22–27)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyCategorySectionRanges(activePageTab)}
                      className={FIORI_BTN_COMPACT_PRIMARY}
                    >
                      <Check size={13} />
                      <span>จัดกลุ่มหัวข้อตามช่วงลำดับที่กำหนด</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Add Checklist Item Form (SAP Fiori Inline Form Strip) */}
              {showGuideAddForm && (
                <div className="border-b border-[#d9e2e8] bg-[#f5f8fa] p-4 dark:border-[#1e3a5f] dark:bg-[#0c1930]">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="text-[13px] font-bold text-[#1d2d3e] dark:text-white">
                      เพิ่มหัวข้อและรูปภาพตรวจเช็คเฉพาะ "{VEHICLE_CATEGORY_MAP[activePageTab].label}" (ไม่แสดงในชนิดรถอื่น)
                    </span>
                    <button
                      type="button"
                      onClick={() => resetGuideAddForm(true)}
                      className={FIORI_BTN_ICON_SECONDARY}
                      aria-label="ปิดฟอร์มเพิ่มหัวข้อ"
                    >
                      <X size={14} />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[12px] font-semibold text-[#354a5f] dark:text-slate-300">
                        หัวข้อหลักที่สังกัด ({VEHICLE_CATEGORY_MAP[activePageTab].label}) *
                      </label>
                      <select
                        value={guideItemSectionId}
                        onChange={(e) =>
                          setGuideItemSectionId(e.target.value as InspectionSectionKey)
                        }
                        className={`${FIORI_CONTROL_INPUT} w-full font-medium`}
                      >
                        {activePageSections.map((sec) => (
                          <option key={sec.id} value={sec.id}>
                            หัวข้อหลักที่ {sec.title} (ลำดับที่ {sec.startOrder}–{sec.endOrder})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-[12px] font-semibold text-[#354a5f] dark:text-slate-300">
                        ชื่อหัวข้อตรวจสอบ (ภาษาไทย) *
                      </label>
                      <input
                        type="text"
                        value={guideItemThai}
                        onChange={(e) => {
                          setGuideItemThai(e.target.value);
                          if (guideAddError) setGuideAddError("");
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddGuideChecklistItem(activePageTab);
                          }
                        }}
                        placeholder={`เช่น ${activePageGuideTemplate.length + 1}. ตรวจสอบสภาพอุปกรณ์เฉพาะ ${VEHICLE_CATEGORY_MAP[activePageTab].label}`}
                        className={`${FIORI_CONTROL_INPUT} w-full`}
                        autoFocus
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[12px] font-semibold text-[#354a5f] dark:text-slate-300">
                        เกณฑ์การตรวจสอบ / รายละเอียด (ถ้ามี)
                      </label>
                      <input
                        type="text"
                        value={guideItemEnglish}
                        onChange={(e) => setGuideItemEnglish(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddGuideChecklistItem(activePageTab);
                          }
                        }}
                        placeholder="เช่น สภาพสมบูรณ์ ไม่มีรอยรั่วซึม ใช้งานได้ปกติ"
                        className={`${FIORI_CONTROL_INPUT} w-full`}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[12px] font-semibold text-[#354a5f] dark:text-slate-300">
                        รูปภาพประกอบหัวข้อตรวจสอบ (ถ้ามี)
                      </label>
                      <input
                        ref={guidePhotoInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleGuideItemImageChange}
                        className="hidden"
                      />
                      {guideItemImageUrl ? (
                        <div className="flex flex-wrap items-center gap-3 rounded-[4px] border border-[#d9e2e8] bg-white p-2.5 dark:border-[#1e3a5f] dark:bg-[#08152d]">
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewItem({
                                categoryThai: guideItemThai.trim() || "ตัวอย่างรูปภาพประกอบ",
                                categoryEnglish: guideItemEnglish.trim() || "เกณฑ์ตรวจสอบเพิ่มเติม",
                                imageUrl: guideItemImageUrl,
                                isCustom: true,
                              })
                            }
                            className="h-16 w-24 shrink-0 overflow-hidden rounded-[4px] border border-[#d9e2e8] bg-[#F5F7FA] p-0.5 cursor-zoom-in dark:border-[#1e3a5f] dark:bg-[#081326]"
                          >
                            <img
                              src={guideItemImageUrl}
                              alt="ตัวอย่างรูปภาพประกอบ"
                              className="h-full w-full object-contain"
                            />
                          </button>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[13px] font-semibold text-[#1d2d3e] dark:text-slate-100">
                              {guideItemImageName || "รูปภาพประกอบที่อัพโหลด"}
                            </div>
                            <div className="mt-0.5 text-[11.5px] text-[#107e3e] dark:text-emerald-400">
                              พร้อมบันทึกเฉพาะ "{VEHICLE_CATEGORY_MAP[activePageTab].label}"
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => guidePhotoInputRef.current?.click()}
                              disabled={isCompressingGuideImage}
                              className={FIORI_BTN_COMPACT_SECONDARY}
                            >
                              <Upload size={13} />
                              <span>เปลี่ยนรูป</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleClearGuideItemImage}
                              disabled={isCompressingGuideImage}
                              className={FIORI_BTN_COMPACT_NEGATIVE}
                            >
                              <Trash2 size={13} />
                              <span>ลบรูป</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => guidePhotoInputRef.current?.click()}
                          disabled={isCompressingGuideImage}
                          className="flex w-full items-center justify-center gap-2 rounded-[4px] border border-dashed border-[#b9c9d2] bg-white px-3 py-2.5 text-[12.5px] text-[#354a5f] transition hover:border-[#087eaf] hover:bg-[#edf7fb] hover:text-[#075985] disabled:cursor-wait disabled:opacity-60 dark:border-[#1e3a5f] dark:bg-[#08152d] dark:text-slate-300 dark:hover:border-[#38bdf8] cursor-pointer"
                        >
                          <Upload size={15} className="shrink-0 text-[#087eaf] dark:text-[#38bdf8]" />
                          <span className="font-semibold">
                            {isCompressingGuideImage
                              ? "กำลังประมวลผลและปรับขนาดรูปภาพ..."
                              : "คลิกเพื่ออัพโหลดรูปภาพประกอบ (JPG, PNG, WebP)"}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {guideAddError && (
                    <div className="mt-2.5 text-[12px] font-semibold text-[#bb0000] dark:text-rose-400">
                      {guideAddError}
                    </div>
                  )}

                  <div className="mt-3 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => resetGuideAddForm(true)}
                      disabled={isSavingTemplate}
                      className={FIORI_BTN_COMPACT_SECONDARY}
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddGuideChecklistItem(activePageTab)}
                      disabled={isCompressingGuideImage || isSavingTemplate}
                      className={FIORI_BTN_COMPACT_PRIMARY}
                    >
                      {isSavingTemplate ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Check size={13} />
                      )}
                      <span>
                        {isSavingTemplate
                          ? "กำลังบันทึกลงฐานข้อมูล..."
                          : `บันทึกหัวข้อเข้าชุด ${VEHICLE_CATEGORY_MAP[activePageTab].label}`}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              <div className="divide-y divide-[#d9e2e8] bg-white dark:divide-[#1e3a5f] dark:bg-[#08152d]">
                {activePageGuideTemplate.length === 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#f7f9fb] px-4 py-3 dark:bg-[#0b182e]">
                    <div className="flex items-center gap-2 text-[12.5px] text-[#354a5f] dark:text-slate-300">
                      <span className={`shrink-0 ${VEHICLE_CATEGORY_MAP[activePageTab].accentTextClass}`}>
                        {renderCategoryIcon(activePageTab, 16)}
                      </span>
                      <span>
                        ยังไม่มีหัวข้อตรวจเช็คสำหรับ "{VEHICLE_CATEGORY_MAP[activePageTab].label}" (0 รายการ) — สามารถเพิ่มหัวข้อและรูปภาพลงในแต่ละหัวข้อหลักด้านล่างได้ทันที
                      </span>
                    </div>
                    {getDefaultChecklistTemplateForCategory(activePageTab).length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleRestoreCategoryDefaults(activePageTab)}
                        className={FIORI_BTN_COMPACT_SECONDARY}
                      >
                        <RotateCcw size={13} />
                        <span>
                          โหลดชุดมาตรฐาน ({getDefaultChecklistTemplateForCategory(activePageTab).length} รายการ)
                        </span>
                      </button>
                    )}
                  </div>
                )}
                {activePageSections.map((sec) => {
                  const sectionItems = activePageGuideTemplate
                    .map((item, idx) => ({ item, idx }))
                    .filter(
                      ({ item, idx }) =>
                        resolveItemSection(item, idx, activePageSections) === sec.id
                    );
                  const sectionAccent =
                    sec.id === "before_use"
                      ? "text-[#087eaf] dark:text-[#38bdf8]"
                      : sec.id === "after_start"
                      ? "text-[#107e3e] dark:text-emerald-400"
                      : "text-[#b45309] dark:text-amber-400";

                  return (
                    <div key={sec.id}>
                      {/* SAP Fiori Group Sub-Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5ecf0] bg-[#f7f9fb] px-4 py-2.5 dark:border-[#1e3a5f] dark:bg-[#0b182e]">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className={`text-[13px] font-bold ${sectionAccent}`}>
                            หัวข้อหลักที่ {sec.title}
                          </span>
                          <span className="text-[12px] text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono tabular-nums text-[12px] font-medium text-[#5b738b] dark:text-slate-300">
                            ลำดับที่ {sec.startOrder}–{sec.endOrder}
                          </span>
                          <span className="text-[12px] text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono tabular-nums text-[12px] text-slate-500 dark:text-slate-400">
                            {sectionItems.length} รายการ
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setGuideItemSectionId(sec.id);
                            setShowGuideAddForm(true);
                            setGuideAddError("");
                          }}
                          className={FIORI_BTN_MINI_SECONDARY}
                        >
                          <Plus size={12} />
                          <span>เพิ่มในกลุ่มนี้</span>
                        </button>
                      </div>

                      {sectionItems.length === 0 ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-4 text-[12.5px] text-slate-500 dark:text-slate-400">
                          <span>
                            ยังไม่มีหัวข้อย่อยในกลุ่ม "{sec.title}" (ช่วงลำดับที่ {sec.startOrder}–{sec.endOrder})
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setGuideItemSectionId(sec.id);
                              setShowGuideAddForm(true);
                              setGuideAddError("");
                            }}
                            className={FIORI_BTN_COMPACT_SECONDARY}
                          >
                            <Plus size={12} />
                            <span>เพิ่มหัวข้อย่อย</span>
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 divide-x divide-y divide-[#e5ecf0] bg-white sm:grid-cols-3 lg:grid-cols-4 dark:divide-[#1e3a5f] dark:bg-[#08152d]">
                          {sectionItems.map(({ item, idx }, posInSection) => {
                            const itemId = item.id || `${activePageTab}-${idx}`;
                            return (
                              <div
                                key={itemId}
                                className="flex flex-col p-3.5 transition-colors hover:bg-[#f7fafc] dark:hover:bg-[#0e203d]"
                              >
                                <div className="mb-2 flex items-start justify-between gap-1.5">
                                  <div className="min-w-0 text-[12.5px] font-bold leading-snug text-[#1d2d3e] dark:text-slate-100">
                                    {item.categoryThai}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRemoveGuideChecklistItem(activePageTab, itemId)
                                    }
                                    title={`ลบหัวข้อ "${item.categoryThai}" ออกจาก ${VEHICLE_CATEGORY_MAP[activePageTab].label}`}
                                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] border border-[#d9e2e8] bg-white text-slate-400 transition hover:border-[#bb0000] hover:bg-[#ffebeb] hover:text-[#bb0000] dark:border-[#1e3a5f] dark:bg-[#0d1b33] cursor-pointer"
                                    aria-label={`ลบหัวข้อ ${item.categoryThai}`}
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </div>

                                {item.imageUrl ? (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewItem(item)}
                                    className="mb-2 block w-full overflow-hidden rounded-[4px] border border-[#d9e2e8] bg-[#F5F7FA] dark:border-[#1e3a5f] dark:bg-[#081326] cursor-zoom-in group"
                                    title={`คลิกเพื่อขยายภาพ ${item.categoryThai}`}
                                  >
                                    <InspectionThumb
                                      src={item.imageUrl}
                                      alt={item.categoryThai}
                                      className="aspect-[4/3] w-full p-1"
                                      imgClassName="transition-transform duration-200 group-hover:scale-[1.02]"
                                    />
                                  </button>
                                ) : (
                                  <div className="mb-2 overflow-hidden rounded-[4px] border border-[#d9e2e8] dark:border-[#1e3a5f]">
                                    <InspectionThumb
                                      src={undefined}
                                      alt={item.categoryThai}
                                      className="aspect-[4/3] w-full"
                                    />
                                  </div>
                                )}

                                <div className="mb-2 flex flex-wrap items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={isUpdatingItemPhoto}
                                    onClick={() => triggerEditItemPhoto(activePageTab, itemId)}
                                    className={FIORI_BTN_MINI_SECONDARY}
                                  >
                                    <Upload size={11} />
                                    <span>{item.imageUrl ? "เปลี่ยนรูป" : "เพิ่มรูป"}</span>
                                  </button>
                                  {item.imageUrl && (
                                    <button
                                      type="button"
                                      disabled={isUpdatingItemPhoto}
                                      onClick={() =>
                                        handleClearTemplateItemPhoto(activePageTab, itemId)
                                      }
                                      className={FIORI_BTN_MINI_NEGATIVE}
                                    >
                                      <Trash2 size={11} />
                                      <span>ลบรูป</span>
                                    </button>
                                  )}
                                </div>

                                <div className="mb-2.5 space-y-0.5 text-[11.5px] leading-snug text-[#354a5f] dark:text-slate-300">
                                  {(item.criteriaLines || [item.categoryEnglish])
                                    .filter(Boolean)
                                    .map((line, i) => (
                                      <div key={i} className="flex items-start gap-1.5">
                                        <span className="mt-0.5 font-bold text-[#107e3e] dark:text-emerald-400">
                                          •
                                        </span>
                                        <span>{line}</span>
                                      </div>
                                    ))}
                                </div>

                                {/* Section Reassignment & Order Swap Controls */}
                                <div className="mt-auto flex items-center gap-1 border-t border-[#e5ecf0] pt-2 dark:border-[#1e3a5f]">
                                  <select
                                    value={sec.id}
                                    onChange={(e) =>
                                      handleChangeItemSection(
                                        activePageTab,
                                        itemId,
                                        e.target.value as InspectionSectionKey
                                      )
                                    }
                                    title="ย้ายหัวข้อหลัก"
                                    className="h-[26px] min-w-0 flex-1 rounded-[4px] border border-[#b9c9d2] bg-white px-1.5 text-[11px] font-medium text-[#1d2d3e] focus:border-[#087eaf] focus:outline-none dark:border-[#1e3a5f] dark:bg-[#041029] dark:text-slate-200"
                                  >
                                    {activePageSections.map((s) => (
                                      <option key={s.id} value={s.id}>
                                        {s.title}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    disabled={posInSection === 0}
                                    onClick={() =>
                                      handleMoveSectionItem(activePageTab, itemId, "up")
                                    }
                                    title="เลื่อนขึ้น"
                                    className="inline-flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[4px] border border-[#b9c9d2] bg-white text-[#354a5f] hover:border-[#087eaf] hover:bg-[#edf7fb] hover:text-[#075985] disabled:opacity-35 dark:border-[#1e3a5f] dark:bg-[#0d1b33] dark:text-slate-300 cursor-pointer"
                                  >
                                    <ArrowUp size={11} />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={posInSection === sectionItems.length - 1}
                                    onClick={() =>
                                      handleMoveSectionItem(activePageTab, itemId, "down")
                                    }
                                    title="เลื่อนลง"
                                    className="inline-flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[4px] border border-[#b9c9d2] bg-white text-[#354a5f] hover:border-[#087eaf] hover:bg-[#edf7fb] hover:text-[#075985] disabled:opacity-35 dark:border-[#1e3a5f] dark:bg-[#0d1b33] dark:text-slate-300 cursor-pointer"
                                  >
                                    <ArrowDown size={11} />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      )}

      {/* SAP Fiori List Report: Pre-Start Inspection Records */}
      <section className="overflow-hidden rounded-[6px] border border-[#d9e2e8] bg-white shadow-xs dark:border-[#1e3a5f] dark:bg-[#08152d]">
        {/* Section Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d9e2e8] bg-white px-4 py-3 dark:border-[#1e3a5f] dark:bg-[#08152d]">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[14px] font-bold text-[#1d2d3e] dark:text-white">
              {activePageTab === "all"
                ? "ประวัติตรวจเช็ครถประจำวัน (Pre-Start Inspection Records)"
                : `ประวัติตรวจเช็ค — ${VEHICLE_CATEGORY_MAP[activePageTab].label}`}
            </h3>
            <span className="font-mono tabular-nums text-[12px] text-slate-500 dark:text-slate-400">
              · {filteredInspections.length} / {tabScopedInspections.length} รายการ
            </span>
          </div>
          <span className="text-[12px] text-slate-500 dark:text-slate-400">
            WMS Material Handling · Pre-Start Safety Register
          </span>
        </div>

        {/* SAP Fiori Filter Bar */}
        <div className="flex flex-wrap items-center gap-2.5 border-b border-[#d9e2e8] bg-[#f5f8fa] px-4 py-2.5 dark:border-[#1e3a5f] dark:bg-[#0c1930]">
          <div className="relative min-w-[240px] flex-1">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="ค้นหาเลขที่เอกสาร, รหัสรถ, ชื่อพนักงานขับรถ หรือประเภทรถ..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`${FIORI_CONTROL_INPUT} w-full pl-9 pr-3`}
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter size={14} className="text-[#5b738b] dark:text-slate-400 shrink-0" />
            <label className="text-[12.5px] font-semibold text-[#354a5f] dark:text-slate-300 whitespace-nowrap">
              ผลการประเมิน:
            </label>
            <select
              value={resultFilter}
              onChange={(e) => setResultFilter(e.target.value)}
              className={`${FIORI_CONTROL_INPUT} min-w-[180px]`}
            >
              <option value="All">ทุกสถานะ (All Results)</option>
              <option value="Passed">ผ่านเกณฑ์ (Passed)</option>
              <option value="Grounded">งดใช้ชั่วคราว (Grounded)</option>
            </select>
          </div>
        </div>

        {/* SAP Fiori Responsive Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#dce2e8] bg-[#f7f8fa] text-[12px] font-semibold text-[#354a5f] dark:border-[#1e3a5f] dark:bg-[#0c1930] dark:text-[#93c5fd]">
                <th className="px-4 py-2.5 whitespace-nowrap">เลขที่เอกสาร / วันที่ตรวจ</th>
                <th className="px-4 py-2.5 whitespace-nowrap">ยานพาหนะ / เลขไมล์</th>
                <th className="px-4 py-2.5 whitespace-nowrap">ผู้ตรวจสอบ / กะทำงาน</th>
                <th className="px-4 py-2.5 whitespace-nowrap">สรุปผลรายการตรวจ</th>
                <th className="px-4 py-2.5 whitespace-nowrap">สถานะความปลอดภัย</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">ดำเนินการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e8edf2] text-[13px] dark:divide-[#172b4d]">
              {filteredInspections.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[13px] text-slate-500 dark:text-slate-400">
                    ไม่พบประวัติการตรวจเช็ครถประจำวันที่ตรงกับเงื่อนไขที่เลือก
                  </td>
                </tr>
              ) : (
                filteredInspections.map((ins) => {
                  const insCat = getInspectionCategory(ins);
                  const insCatMeta = VEHICLE_CATEGORY_MAP[insCat];
                  const passCount = ins.items.filter((i) => i.status === "Pass").length;
                  const failCount = ins.items.filter((i) => i.status === "Fail").length;
                  const naCount = ins.items.filter((i) => i.status === "NA").length;
                  const checkedTotal = ins.items.length - naCount;
                  const isPassed = ins.overallResult.includes("Passed");
                  return (
                    <tr
                      key={ins.id}
                      className="transition-colors hover:bg-[#edf7fb]/60 dark:hover:bg-[#102242]"
                    >
                      <td className="px-4 py-3 align-middle whitespace-nowrap">
                        <div className="font-mono tabular-nums text-[13px] font-bold text-[#075985] dark:text-[#38bdf8]">
                          {ins.id}
                        </div>
                        <div className="mt-0.5 font-mono tabular-nums text-[11.5px] text-slate-500 dark:text-slate-400">
                          {ins.inspectionDate}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-middle">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-[#1d2d3e] dark:text-white">
                            {ins.vehicleId}
                          </span>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className={`text-[12px] font-semibold ${insCatMeta.accentTextClass}`}>
                            {insCatMeta.label}
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono tabular-nums text-[12px] text-[#5b738b] dark:text-slate-300">
                          {insCat === "trailer" && !(ins.mileageKm ?? ins.operatingHours)
                            ? "หางลาก (ไม่ใช้เลขไมล์)"
                            : `เลขไมล์ ${(ins.mileageKm ?? ins.operatingHours ?? 0).toLocaleString()} กม.`}
                          {ins.operatingHours && ins.operatingHours !== ins.mileageKm
                            ? ` · ${ins.operatingHours.toLocaleString()} ชม.`
                            : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-middle">
                        <div className="font-semibold text-[#1d2d3e] dark:text-slate-100">
                          {ins.operatorName}
                        </div>
                        <div className="mt-0.5 text-[11.5px] text-slate-500 dark:text-slate-400">
                          {ins.shift}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-middle whitespace-nowrap">
                        <div className="font-mono tabular-nums text-[12.5px] font-semibold text-[#1d2d3e] dark:text-slate-100">
                          ปกติ {passCount} / {checkedTotal} รายการ
                          {naCount > 0 ? (
                            <span className="ml-1.5 text-[11.5px] font-normal text-slate-500 dark:text-slate-400">
                              (ไม่เกี่ยว {naCount})
                            </span>
                          ) : null}
                        </div>
                        {failCount > 0 && (
                          <div className="mt-0.5 text-[11.5px] font-semibold text-[#bb0000] dark:text-rose-400">
                            พบรายการชำรุด {failCount} จุด
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 align-middle whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[12.5px] font-bold ${
                            isPassed
                              ? "text-[#107e3e] dark:text-emerald-400"
                              : "text-[#bb0000] dark:text-rose-400"
                          }`}
                        >
                          {isPassed ? (
                            <CheckCircle2 size={14} className="shrink-0" />
                          ) : (
                            <AlertTriangle size={14} className="shrink-0" />
                          )}
                          <span>{ins.overallResult}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right align-middle whitespace-nowrap">
                        <button
                          type="button"
                          className={FIORI_BTN_COMPACT_SECONDARY}
                          onClick={() => setSelectedInspection(ins)}
                        >
                          <FileText size={13} />
                          <span>ดูรายละเอียด</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* SAP Fiori Table Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#d9e2e8] bg-[#f5f8fa] px-4 py-2.5 text-[12px] text-slate-500 dark:border-[#1e3a5f] dark:bg-[#0c1930] dark:text-slate-400">
          <span className="font-mono tabular-nums">
            แสดง {filteredInspections.length} จากทั้งหมด {tabScopedInspections.length} รายการ
            {activePageTab !== "all" ? ` (${VEHICLE_CATEGORY_MAP[activePageTab].label})` : ""}
          </span>
          <span>WMS Material Handling · Pre-Start Safety Inspection</span>
        </div>
      </section>

      {/* Single Inspection Item Full-Size Image Lightbox (SAP Fiori Dialog) */}
      {previewItem && previewItem.imageUrl && (
        <div
          className="fixed inset-0 z-[1060] flex items-center justify-center bg-slate-900/75 p-4"
          onMouseDown={() => setPreviewItem(null)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-[840px] flex-col overflow-hidden rounded-[6px] border border-[#d9e2e8] bg-white shadow-2xl dark:border-[#1e3a5f] dark:bg-[#08152d]"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#d9e2e8] bg-[#f5f8fa] px-5 py-3 dark:border-[#1e3a5f] dark:bg-[#0c1930]">
              <div className="text-[14px] font-bold text-[#1d2d3e] dark:text-white">
                {previewItem.categoryThai}
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className={FIORI_BTN_ICON_SECONDARY}
                aria-label="ปิดหน้าต่าง"
              >
                <X size={15} />
              </button>
            </div>
            <div className="overflow-y-auto p-4">
              <img
                src={previewItem.imageUrl}
                alt={previewItem.categoryThai}
                referrerPolicy="no-referrer"
                className="mx-auto max-h-[74vh] w-full rounded-[4px] border border-[#d9e2e8] bg-[#F5F7FA] p-2 object-contain dark:border-[#1e3a5f] dark:bg-[#060F20]"
              />
              <div className="mt-3 space-y-1 text-[12.5px] text-[#354a5f] dark:text-slate-200">
                {(previewItem.criteriaLines || [previewItem.categoryEnglish]).map((line, idx) => (
                  <div key={idx} className="flex items-start gap-1.5 font-medium">
                    <span className="font-bold text-[#107e3e] dark:text-emerald-400">•</span>
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-end border-t border-[#d9e2e8] bg-[#f5f8fa] px-5 py-2.5 dark:border-[#1e3a5f] dark:bg-[#0c1930]">
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className={FIORI_BTN_COMPACT_SECONDARY}
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Original Reference Poster Modal (SAP Fiori Dialog) */}
      {showPosterModal && (
        <div
          className="fixed inset-0 z-[1050] flex items-center justify-center bg-slate-900/70 p-4"
          onMouseDown={() => setShowPosterModal(false)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-[920px] flex-col overflow-hidden rounded-[6px] border border-[#d9e2e8] bg-white shadow-2xl dark:border-[#1e3a5f] dark:bg-[#08152d]"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d9e2e8] bg-[#f5f8fa] px-5 py-3 dark:border-[#1e3a5f] dark:bg-[#0c1930]">
              <div className="text-[14px] font-bold text-[#1d2d3e] dark:text-white">
                {posterVariant === "ev"
                  ? "ผังภาพประกอบจุดตรวจสอบประจำวัน — หัวลากไฟฟ้า EV (9 รายการ)"
                  : posterVariant === "trailer"
                  ? "ผังภาพประกอบจุดตรวจสอบประจำวัน — หางลาก (11 รายการ)"
                  : posterVariant === "forklift"
                  ? "ผังภาพประกอบจุดตรวจสอบประจำวัน — โฟล์คลิฟท์ (12 รายการ)"
                  : "ผังภาพประกอบจุดตรวจสอบประจำวัน (ก่อนใช้งานทุกครั้ง) 12 รายการ"}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPosterVariant("standard")}
                  className={
                    posterVariant === "standard"
                      ? FIORI_BTN_COMPACT_PRIMARY
                      : FIORI_BTN_COMPACT_SECONDARY
                  }
                >
                  มาตรฐานทั่วไป (12 ข้อ)
                </button>
                <button
                  type="button"
                  onClick={() => setPosterVariant("ev")}
                  className={
                    posterVariant === "ev"
                      ? FIORI_BTN_COMPACT_PRIMARY
                      : FIORI_BTN_COMPACT_SECONDARY
                  }
                >
                  หัวลากไฟฟ้า EV (9 ข้อ)
                </button>
                <button
                  type="button"
                  onClick={() => setPosterVariant("trailer")}
                  className={
                    posterVariant === "trailer"
                      ? FIORI_BTN_COMPACT_PRIMARY
                      : FIORI_BTN_COMPACT_SECONDARY
                  }
                >
                  หางลาก (11 ข้อ)
                </button>
                <button
                  type="button"
                  onClick={() => setPosterVariant("forklift")}
                  className={
                    posterVariant === "forklift"
                      ? FIORI_BTN_COMPACT_PRIMARY
                      : FIORI_BTN_COMPACT_SECONDARY
                  }
                >
                  โฟล์คลิฟท์ (12 ข้อ)
                </button>
                <button
                  type="button"
                  onClick={() => setShowPosterModal(false)}
                  className={`ml-1 ${FIORI_BTN_ICON_SECONDARY}`}
                  aria-label="ปิดหน้าต่าง"
                >
                  <X size={15} />
                </button>
              </div>
            </div>
            <div className="overflow-y-auto p-4 text-center">
              <img
                src={
                  posterVariant === "ev"
                    ? EV_REFERENCE_POSTER_URL
                    : posterVariant === "trailer"
                    ? TRAILER_REFERENCE_POSTER_URL
                    : posterVariant === "forklift"
                    ? FORKLIFT_REFERENCE_POSTER_URL
                    : FULL_REFERENCE_POSTER_URL
                }
                alt={
                  posterVariant === "ev"
                    ? "จุดตรวจสอบประจำวันหัวลากไฟฟ้า EV 9 รายการ"
                    : posterVariant === "trailer"
                    ? "จุดตรวจสอบประจำวันหางลาก 11 รายการ"
                    : posterVariant === "forklift"
                    ? "จุดตรวจสอบประจำวันโฟล์คลิฟท์ 12 รายการ"
                    : "จุดตรวจสอบประจำวันก่อนใช้งานทุกครั้ง 12 รายการ"
                }
                referrerPolicy="no-referrer"
                className="mx-auto max-h-[75vh] max-w-full w-auto object-contain rounded-[4px] border border-[#d9e2e8] bg-[#F5F7FA] dark:border-[#1e3a5f] dark:bg-[#060F20]"
              />
            </div>
          </div>
        </div>
      )}

      {/* New Pre-Start Inspection Dialog (SAP Fiori Horizon Enterprise Dialog) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-[#0B1329]/65 p-2.5 sm:p-5 backdrop-blur-[1px]">
          <div className="flex max-h-[93vh] w-full max-w-[1240px] flex-col overflow-hidden rounded-[8px] border border-[#DCE2E8] bg-[#F5F6F7] shadow-[0_14px_40px_rgba(29,45,62,0.24)] dark:border-[#1E3A5F] dark:bg-[#0B1329]">
            {/* SAP Fiori Horizon Dialog Header */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#DCE2E8] bg-white px-5 py-3.5 dark:border-[#1E3A5F] dark:bg-[#111E38]">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border border-[#D4E6F9] bg-[#EBF5FE] text-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#152646] dark:text-[#4DB1FF]">
                  {renderCategoryIcon(modalCategoryTab, 18)}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <h3 className="text-[16px] font-bold tracking-tight text-[#1D2D3E] dark:text-[#F5F6F7]">
                      แบบตรวจสอบรถประจำวันก่อนใช้งาน — {activeModalTabMeta.label}
                    </h3>
                    <span className="font-mono tabular-nums text-[12.5px] font-semibold text-[#0A6ED1] dark:text-[#4DB1FF]">
                      ({formItems.length} รายการ)
                    </span>
                  </div>
                  <p className="mt-0.5 text-[12px] text-[#556B82] dark:text-[#94A3B8]">
                    แต่ละชนิดรถแยกหัวข้อตรวจเช็คและรูปภาพอิสระ · ระบบจะเชื่อมโยงเลขไมล์เข้าสู่รอบบำรุงรักษา PM อัตโนมัติ
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-3">
                {formItems.length > 0 && (
                  <div className="hidden items-center gap-3 border-r border-[#DCE2E8] pr-3 text-right sm:flex dark:border-[#1E3A5F]">
                    <div>
                      <div
                        className={`inline-flex items-center gap-1 text-[12.5px] font-bold ${
                          hasAnyFail
                            ? "text-[#BB0000] dark:text-rose-400"
                            : "text-[#107E3E] dark:text-emerald-400"
                        }`}
                      >
                        {hasAnyFail ? (
                          <AlertTriangle size={13} className="shrink-0" />
                        ) : (
                          <CheckCircle2 size={13} className="shrink-0" />
                        )}
                        <span>{hasAnyFail ? `พบชำรุด ${failedFormCount} จุด` : "ผ่านเกณฑ์พร้อมใช้"}</span>
                      </div>
                      <div className="font-mono tabular-nums text-[11px] text-[#556B82] dark:text-[#94A3B8]">
                        ปกติ {passedFormCount}/{applicableFormCount}
                        {naFormCount > 0 ? ` · ไม่เกี่ยว ${naFormCount}` : ""}
                      </div>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className={FIORI_BTN_ICON_SECONDARY}
                  aria-label="ปิดหน้าต่าง"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* SAP Fiori Horizon IconTabBar (5 Vehicle Types) */}
            <div className="shrink-0 border-b border-[#DCE2E8] bg-white dark:border-[#1E3A5F] dark:bg-[#111E38]">
              <div className="flex items-center gap-1 overflow-x-auto px-5" role="tablist">
                {VEHICLE_CATEGORY_TABS.map((tab) => {
                  const isActive = modalCategoryTab === tab.key;
                  const unitCount = vehiclesByCategory[tab.key].length;
                  const templateItemCount = categoryTemplates[tab.key].length;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => {
                        handleSelectModalCategoryTab(tab.key);
                        setModalSectionFilter("all");
                      }}
                      title={`${tab.label} · หัวข้อตรวจเช็ค ${templateItemCount} รายการ · รถในกลุ่ม ${unitCount} คัน`}
                      className={`relative inline-flex items-center gap-1.5 px-3.5 py-2.5 text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? "text-[#0A6ED1] dark:text-[#4DB1FF]"
                          : "text-[#556B82] hover:bg-[#F7F8FA] hover:text-[#1D2D3E] dark:text-[#94A3B8] dark:hover:bg-[#152646] dark:hover:text-[#F5F6F7]"
                      }`}
                    >
                      {renderCategoryIcon(tab.key, 14)}
                      <span>{tab.label}</span>
                      <span className="font-mono tabular-nums text-[11.5px] opacity-80">
                        ({templateItemCount})
                      </span>
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-[2px] bg-[#0A6ED1] dark:bg-[#4DB1FF]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E9EE] bg-[#F7F8FA] px-5 py-1.5 text-[11.5px] text-[#556B82] dark:border-[#1E3A5F] dark:bg-[#0D1B33] dark:text-[#94A3B8]">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-semibold text-[#1D2D3E] dark:text-[#F5F6F7]">
                    หมวดที่เลือก: {activeModalTabMeta.label} ({activeModalTabMeta.shortCode})
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeModalTabMeta.helperNote}</span>
                </div>
                <div className="font-mono tabular-nums">
                  หัวข้อตรวจ {activeModalTemplate.length} รายการ · รถในกลุ่ม {modalTabVehicles.length} คัน
                </div>
              </div>
            </div>

            <form
              onSubmit={handleCreateInspection}
              className="flex min-h-0 flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
                {/* SAP Fiori Horizon Context Strip — Manpower Planning Assignment Integration */}
                {resolvedDutyAssignment?.hasAssignedVehicle && resolvedDutyAssignment.category ? (
                  (() => {
                    const plannedCat = resolvedDutyAssignment.category;
                    const plannedCatMeta = VEHICLE_CATEGORY_MAP[plannedCat];
                    const plannedChecklistCount = categoryTemplates[plannedCat].length;
                    const isUsingPlanned =
                      modalCategoryTab === plannedCat &&
                      vehicleId === resolvedDutyAssignment.vehicleId;
                    const duty = resolvedDutyAssignment.duty;
                    const displayArea =
                      duty.workArea && duty.workArea.trim() && duty.workArea.trim() !== "-"
                        ? duty.workArea.trim()
                        : "ไม่ระบุพื้นที่";

                    return (
                      <div className="overflow-hidden rounded-[8px] border border-[#BDE0F7] bg-[#F2F8FD] dark:border-[#1E4470] dark:bg-[#0D1E3A]">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6E8F7] px-4 py-2.5 dark:border-[#1E3A5F]">
                          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                            <UserCheck
                              size={15}
                              className="shrink-0 text-[#0A6ED1] dark:text-[#4DB1FF]"
                            />
                            <span className="text-[13px] font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                              ข้อมูลการมอบหมายงานจากวางแผนกำลังคน
                            </span>
                            <span
                              aria-hidden="true"
                              className="text-[#8CA2B8] dark:text-[#475E75]"
                            >
                              ·
                            </span>
                            {isUsingPlanned ? (
                              <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#107E3E] dark:text-emerald-400">
                                <CheckCircle2 size={13} className="shrink-0" />
                                <span>ดึงรถและชนิดรถอัตโนมัติแล้ว</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#B45309] dark:text-amber-300">
                                <Info size={13} className="shrink-0" />
                                <span>กำลังเลือกรถเองแทนค่าจากแผน</span>
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {!isUsingPlanned && (
                              <button
                                type="button"
                                onClick={() => {
                                  lastAppliedDutySignatureRef.current = "";
                                  applyResolvedDutyToForm(
                                    resolvedDutyAssignment,
                                    categoryTemplates,
                                    false
                                  );
                                }}
                                className={FIORI_BTN_COMPACT_ACTIVE}
                              >
                                <RotateCcw size={12} />
                                <span>ใช้รถตามแผน ({resolvedDutyAssignment.vehicleId})</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={handleRefreshDutiesFromCloud}
                              disabled={isRefreshingDuties}
                              className={FIORI_BTN_COMPACT_SECONDARY}
                            >
                              <RefreshCw
                                size={12}
                                className={isRefreshingDuties ? "animate-spin" : ""}
                              />
                              <span>{isRefreshingDuties ? "กำลังซิงค์..." : "ซิงค์แผนล่าสุด"}</span>
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 divide-y divide-[#D6E8F7] sm:grid-cols-3 sm:divide-y-0 sm:divide-x lg:grid-cols-5 dark:divide-[#1E3A5F]">
                          <div className="px-4 py-2.5">
                            <div className="text-[11px] font-medium text-[#556B82] dark:text-[#94A3B8]">
                              พนักงานที่เข้าสู่ระบบ
                            </div>
                            <div className="mt-0.5 truncate text-[12.5px] font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                              {currentUser?.employeeName || duty.employeeName}
                            </div>
                            {(currentUser?.employeeId || duty.employeeId) && (
                              <div className="font-mono tabular-nums text-[11px] text-[#556B82] dark:text-[#94A3B8]">
                                รหัส {currentUser?.employeeId || duty.employeeId}
                              </div>
                            )}
                          </div>

                          <div className="px-4 py-2.5">
                            <div className="text-[11px] font-medium text-[#556B82] dark:text-[#94A3B8]">
                              รถที่ขึ้นขับ (ตามแผน)
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 font-mono tabular-nums text-[14px] font-bold text-[#0A6ED1] dark:text-[#4DB1FF]">
                              {renderCategoryIcon(plannedCat, 14)}
                              <span>{resolvedDutyAssignment.vehicleId}</span>
                            </div>
                            {resolvedDutyAssignment.matchedVehicle?.description && (
                              <div className="truncate text-[11px] text-[#556B82] dark:text-[#94A3B8]">
                                {resolvedDutyAssignment.matchedVehicle.description}
                              </div>
                            )}
                          </div>

                          <div className="px-4 py-2.5">
                            <div className="text-[11px] font-medium text-[#556B82] dark:text-[#94A3B8]">
                              ชนิดรถ (แมปอัตโนมัติ)
                            </div>
                            <div className="mt-0.5 truncate text-[12.5px] font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                              {plannedCatMeta.label}
                            </div>
                            <div className="font-mono tabular-nums text-[11px] text-[#556B82] dark:text-[#94A3B8]">
                              ชุดตรวจเช็ค {plannedChecklistCount} รายการ
                            </div>
                          </div>

                          <div className="px-4 py-2.5">
                            <div className="text-[11px] font-medium text-[#556B82] dark:text-[#94A3B8]">
                              ทีม / กะทำงาน
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12.5px] font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                              <Users size={12} className="shrink-0 text-[#0A6ED1] dark:text-[#4DB1FF]" />
                              <span>{duty.team || "-"}</span>
                              <span aria-hidden="true" className="font-normal text-[#8CA2B8]">
                                ·
                              </span>
                              <span>{duty.shift}</span>
                            </div>
                            <div className="font-mono tabular-nums text-[11px] text-[#556B82] dark:text-[#94A3B8]">
                              วันที่ {duty.workingDate}
                              {duty.endTime ? ` · เลิก ${duty.endTime} น.` : ""}
                            </div>
                          </div>

                          <div className="col-span-2 px-4 py-2.5 sm:col-span-1">
                            <div className="text-[11px] font-medium text-[#556B82] dark:text-[#94A3B8]">
                              พื้นที่รับผิดชอบ
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 truncate text-[12.5px] font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                              <MapPin size={12} className="shrink-0 text-[#0A6ED1] dark:text-[#4DB1FF]" />
                              <span className="truncate">{displayArea}</span>
                            </div>
                            {duty.supervisorName && (
                              <div className="truncate text-[11px] text-[#556B82] dark:text-[#94A3B8]">
                                หัวหน้า: {duty.supervisorName}
                              </div>
                            )}
                          </div>
                        </div>

                        {duty.notes && duty.notes.trim() && (
                          <div className="border-t border-[#D6E8F7] bg-[#EBF5FE]/60 px-4 py-1.5 text-[11.5px] text-[#475E75] dark:border-[#1E3A5F] dark:bg-[#0B1931] dark:text-[#A3B8D0]">
                            <span className="font-semibold">หมายเหตุแผนงาน:</span> {duty.notes.trim()}
                          </div>
                        )}
                      </div>
                    );
                  })()
                ) : isLoadingDuties ? (
                  <div className="flex items-center justify-between gap-3 rounded-[8px] border border-[#DCE2E8] bg-white px-4 py-2.5 text-[12.5px] text-[#475E75] dark:border-[#1E3A5F] dark:bg-[#111E38] dark:text-[#A3B8D0]">
                    <div className="flex items-center gap-2 min-w-0">
                      <Loader2
                        size={14}
                        className="shrink-0 animate-spin text-[#0A6ED1] dark:text-[#4DB1FF]"
                      />
                      <span className="truncate">
                        กำลังตรวจสอบข้อมูลการมอบหมายรถจากวางแผนกำลังคนสำหรับวันที่{" "}
                        <span className="font-mono tabular-nums font-semibold">{inspectionDate}</span>{" "}
                        ({shiftPeriod})...
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5 rounded-[8px] border border-[#F5D099] bg-[#FFF9F0] px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-amber-800/70 dark:bg-amber-950/35">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <Info
                        size={16}
                        className="mt-0.5 shrink-0 text-[#B45309] dark:text-amber-400"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-[13px] font-bold text-[#92400E] dark:text-amber-200">
                          {resolvedDutyAssignment && !resolvedDutyAssignment.hasAssignedVehicle
                            ? "พบรายชื่อในวางแผนกำลังคน แต่ยังไม่ได้ระบุรถที่ขึ้นขับสำหรับกะนี้"
                            : "ยังไม่พบข้อมูลการมอบหมายรถในวางแผนกำลังคนสำหรับวันนี้/กะนี้"}
                        </div>
                        <div className="text-[12px] text-[#9A5B13] dark:text-amber-300/90">
                          {resolvedDutyAssignment && !resolvedDutyAssignment.hasAssignedVehicle ? (
                            <>
                              {currentUser?.employeeName || resolvedDutyAssignment.duty.employeeName}{" "}
                              · {resolvedDutyAssignment.duty.team || "-"} ·{" "}
                              {resolvedDutyAssignment.duty.shift}
                              {resolvedDutyAssignment.duty.workArea &&
                              resolvedDutyAssignment.duty.workArea !== "-"
                                ? ` · พื้นที่ ${resolvedDutyAssignment.duty.workArea}`
                                : ""}{" "}
                              — กรุณาเลือกชนิดรถและรหัส/ทะเบียนรถด้านล่างด้วยตนเองได้ตามปกติ
                            </>
                          ) : (
                            <>
                              ไม่พบแผนของ{" "}
                              <strong>
                                {currentUser?.employeeName || operatorName || "ผู้ใช้งานปัจจุบัน"}
                              </strong>{" "}
                              วันที่{" "}
                              <span className="font-mono tabular-nums font-semibold">
                                {inspectionDate}
                              </span>{" "}
                              · {shiftPeriod} — สามารถเลือกชนิดรถและรหัส/ทะเบียนรถด้วยตนเองได้ตามปกติ
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {alternateShiftDuty && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextShift: ShiftPeriodValue =
                              alternateShiftDuty.shift === "กะดึก" ? "กะดึก" : "กะเช้า";
                            setIsManualVehicleOverride(false);
                            lastAppliedDutySignatureRef.current = "";
                            setShiftPeriod(nextShift);
                            setShift(formatShiftWithCurrentTime(nextShift));
                          }}
                          className={FIORI_BTN_COMPACT_ACTIVE}
                        >
                          {alternateShiftDuty.shift === "กะดึก" ? (
                            <Moon size={12} />
                          ) : (
                            <Sun size={12} />
                          )}
                          <span>
                            พบแผนใน{alternateShiftDuty.shift}
                            {isValidAssignedVehicleNumber(alternateShiftDuty.vehicleNumber)
                              ? ` (${alternateShiftDuty.vehicleNumber.trim().toUpperCase()})`
                              : ""}{" "}
                            · สลับกะ
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleRefreshDutiesFromCloud}
                        disabled={isRefreshingDuties}
                        className={FIORI_BTN_COMPACT_SECONDARY}
                      >
                        <RefreshCw
                          size={12}
                          className={isRefreshingDuties ? "animate-spin" : ""}
                        />
                        <span>{isRefreshingDuties ? "กำลังซิงค์..." : "ซิงค์แผนล่าสุด"}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* SECTION 1: SAP Fiori SimpleForm Object Card — Vehicle & Operator Header */}
                <div className="overflow-hidden rounded-[8px] border border-[#DCE2E8] bg-white shadow-[0_1px_2px_rgba(29,45,62,0.05)] dark:border-[#1E3A5F] dark:bg-[#111E38] dark:shadow-none">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E9EE] bg-[#F7F8FA] px-4 py-2.5 dark:border-[#1E3A5F] dark:bg-[#0D1B33]">
                    <div className="flex items-center gap-2">
                      <FileText size={14} className="shrink-0 text-[#0A6ED1] dark:text-[#4DB1FF]" />
                      <span className="text-[13.5px] font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                        1. ข้อมูลรถและผู้ปฏิบัติงาน
                      </span>
                    </div>
                    {previousMileageInfo && (
                      <div className="font-mono tabular-nums text-[12px] text-[#556B82] dark:text-[#94A3B8]">
                        เลขไมล์ล่าสุดของรถ:{" "}
                        <strong className="text-[#1D2D3E] dark:text-[#F5F6F7]">
                          {previousMileageInfo.mileageKm.toLocaleString()} กม.
                        </strong>
                        {previousMileageInfo.inspectionDate
                          ? ` (${previousMileageInfo.inspectionDate})`
                          : ""}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 p-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label className="block text-[12px] font-semibold text-[#475E75] dark:text-[#A3B8D0]">
                          เลือกรถในกลุ่ม: {activeModalTabMeta.label}{" "}
                          <span className="text-[#BB0000] dark:text-rose-400">*</span>
                        </label>
                        {resolvedDutyAssignment?.hasAssignedVehicle &&
                          resolvedDutyAssignment.category === modalCategoryTab &&
                          resolvedDutyAssignment.vehicleId === vehicleId && (
                            <span className="text-[11px] font-semibold text-[#107E3E] dark:text-emerald-400 whitespace-nowrap shrink-0">
                              ตามแผนกำลังคน
                            </span>
                          )}
                      </div>
                      <select
                        value={vehicleId}
                        onChange={(e) => {
                          const nextVeh = e.target.value;
                          setVehicleId(nextVeh);
                          setMileageError("");
                          if (
                            resolvedDutyAssignment?.hasAssignedVehicle &&
                            nextVeh !== resolvedDutyAssignment.vehicleId
                          ) {
                            setIsManualVehicleOverride(true);
                          }
                        }}
                        required
                        className={`${FIORI_CONTROL_INPUT} w-full cursor-pointer`}
                      >
                        {modalTabVehicles.length === 0 &&
                        !(
                          resolvedDutyAssignment?.hasAssignedVehicle &&
                          resolvedDutyAssignment.category === modalCategoryTab
                        ) ? (
                          <option value="">-- ยังไม่มีข้อมูลรถในกลุ่ม {activeModalTabMeta.label} --</option>
                        ) : (
                          <>
                            <option value="">-- เลือกรถในกลุ่ม {activeModalTabMeta.label} --</option>
                            {resolvedDutyAssignment?.hasAssignedVehicle &&
                              resolvedDutyAssignment.category === modalCategoryTab &&
                              !modalTabVehicles.some(
                                (v) => v.vehicleId === resolvedDutyAssignment.vehicleId
                              ) && (
                                <option value={resolvedDutyAssignment.vehicleId}>
                                  {resolvedDutyAssignment.vehicleId} - {activeModalTabMeta.label} (จากแผนวางแผนกำลังคน)
                                </option>
                              )}
                            {modalTabVehicles.map((v) => (
                              <option key={v.id} value={v.vehicleId}>
                                {v.vehicleId} - {activeModalTabMeta.label} (
                                {v.description || getVehicleTypeDisplayLabel(v.vehicleType, v)})
                              </option>
                            ))}
                          </>
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-[12px] font-semibold text-[#475E75] dark:text-[#A3B8D0]">
                        ชื่อผู้ตรวจสอบ / พนักงานขับรถ{" "}
                        <span className="text-[#BB0000] dark:text-rose-400">*</span>
                      </label>
                      <input
                        type="text"
                        value={operatorName}
                        onChange={(e) => setOperatorName(e.target.value)}
                        required
                        className={`${FIORI_CONTROL_INPUT} w-full`}
                      />
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label className="block text-[12px] font-semibold text-[#475E75] dark:text-[#A3B8D0]">
                          กะการทำงาน (Operation Shift){" "}
                          <span className="text-[#BB0000] dark:text-rose-400">*</span>
                        </label>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[11px] text-[#556B82] dark:text-[#94A3B8]">
                          <Clock size={11} className="shrink-0 text-[#0A6ED1] dark:text-[#4DB1FF]" />
                          <span>{shift.replace(/^(กะเช้า|กะดึก)\s*/, "")}</span>
                        </span>
                      </div>
                      <div
                        role="group"
                        aria-label="เลือกกะการทำงาน"
                        className="grid h-[36px] grid-cols-2 gap-1 rounded-[6px] border border-[#DCE2E8] bg-[#F7F8FA] p-1 dark:border-[#1E3A5F] dark:bg-[#0D1B33]"
                      >
                        {MH_SHIFTS.map((sOpt) => {
                          const isSelectedShift = shiftPeriod === sOpt;
                          return (
                            <button
                              key={sOpt}
                              type="button"
                              aria-pressed={isSelectedShift}
                              onClick={() => {
                                if (shiftPeriod === sOpt) return;
                                setIsManualVehicleOverride(false);
                                lastAppliedDutySignatureRef.current = "";
                                setShiftPeriod(sOpt);
                                setShift(formatShiftWithCurrentTime(sOpt));
                              }}
                              className={`inline-flex items-center justify-center gap-1.5 rounded-[4px] px-2 text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                isSelectedShift
                                  ? "bg-[#0A6ED1] text-white shadow-2xs dark:bg-[#1B90FF] dark:text-white"
                                  : "text-[#556B82] hover:bg-white hover:text-[#1D2D3E] dark:text-[#94A3B8] dark:hover:bg-[#152646] dark:hover:text-[#F5F6F7]"
                              }`}
                            >
                              {sOpt === "กะเช้า" ? <Sun size={12} /> : <Moon size={12} />}
                              <span>{sOpt}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-[12px] font-semibold text-[#475E75] dark:text-[#A3B8D0]">
                        วันที่ตรวจเช็ค (Inspection Date){" "}
                        <span className="text-[#BB0000] dark:text-rose-400">*</span>
                      </label>
                      <input
                        type="date"
                        value={inspectionDate}
                        onChange={(e) => {
                          setInspectionDate(e.target.value);
                          setIsManualVehicleOverride(false);
                          lastAppliedDutySignatureRef.current = "";
                        }}
                        required
                        className={`${FIORI_CONTROL_INPUT} w-full font-mono tabular-nums`}
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-[12px] font-semibold text-[#475E75] dark:text-[#A3B8D0]">
                        <Gauge size={13} className="mr-1 inline text-[#0A6ED1] dark:text-[#4DB1FF]" />
                        {modalCategoryTab === "trailer" ? (
                          "เลขไมล์ปัจจุบัน (กม. - ไม่บังคับสำหรับหางลาก)"
                        ) : (
                          <>
                            เลขไมล์ปัจจุบัน (กม. / Odometer){" "}
                            <span className="text-[#BB0000] dark:text-rose-400">*</span>
                          </>
                        )}
                      </label>
                      <input
                        ref={mileageInputRef}
                        type="number"
                        step={1}
                        min={
                          modalCategoryTab === "trailer" && !hasEnteredMileage
                            ? 0
                            : previousMileageInfo?.mileageKm ?? 0
                        }
                        placeholder={
                          modalCategoryTab === "trailer"
                            ? "ไม่บังคับสำหรับหางลาก (ใส่ 0 หากไม่มี)"
                            : previousMileageInfo
                            ? `ต้องไม่ต่ำกว่า ${previousMileageInfo.mileageKm.toLocaleString()} กม.`
                            : "เช่น 300 (คำนวณรอบ PM อัตโนมัติ)"
                        }
                        value={mileageKm}
                        onChange={(e) => {
                          setMileageKm(e.target.value);
                          if (mileageError) setMileageError("");
                        }}
                        required={modalCategoryTab !== "trailer"}
                        aria-invalid={Boolean(effectiveMileageError)}
                        className={`${FIORI_CONTROL_INPUT} w-full font-mono tabular-nums ${
                          effectiveMileageError
                            ? "!border-[#BB0000] !bg-[#FFF8F8] text-[#BB0000] ring-2 ring-[#BB0000]/15 dark:!border-rose-500 dark:!bg-rose-950/30 dark:text-rose-200"
                            : ""
                        }`}
                      />
                      {effectiveMileageError ? (
                        <p className="mt-1 flex items-start gap-1 text-[11.5px] font-semibold text-[#BB0000] dark:text-rose-400">
                          <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                          <span>{effectiveMileageError}</span>
                        </p>
                      ) : previousMileageInfo ? (
                        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11.5px] text-[#556B82] dark:text-[#94A3B8]">
                          <span>
                            ครั้งก่อน:{" "}
                            <span className="font-mono font-semibold tabular-nums text-[#1D2D3E] dark:text-[#F5F6F7]">
                              {previousMileageInfo.mileageKm.toLocaleString()} กม.
                            </span>
                          </span>
                          {hasEnteredMileage && !isMileageInvalidNumber && (
                            <span className="font-mono font-semibold tabular-nums text-[#107E3E] dark:text-emerald-400">
                              (+{(Math.round(parsedMileageInput) - previousMileageInfo.mileageKm).toLocaleString()} กม.)
                            </span>
                          )}
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <label className="mb-1.5 block text-[12px] font-semibold text-[#475E75] dark:text-[#A3B8D0]">
                        ชั่วโมงการทำงาน (Operating Hours - ถ้ามี)
                      </label>
                      <input
                        type="number"
                        min={0}
                        placeholder="ระบุชั่วโมงทำงาน (ถ้ามี)"
                        value={operatingHours}
                        onChange={(e) => setOperatingHours(e.target.value)}
                        className={`${FIORI_CONTROL_INPUT} w-full font-mono tabular-nums`}
                      />
                    </div>
                  </div>
                </div>

                {/* SECTION 2: SAP Fiori Inspection Checklist Object Card */}
                <div className="overflow-hidden rounded-[8px] border border-[#DCE2E8] bg-white shadow-[0_1px_2px_rgba(29,45,62,0.05)] dark:border-[#1E3A5F] dark:bg-[#111E38] dark:shadow-none">
                  {/* SAP Fiori Checklist Primary Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E5E9EE] bg-[#F7F8FA] px-4 py-3 dark:border-[#1E3A5F] dark:bg-[#0D1B33]">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <span className="text-[13.5px] font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                        2. จุดตรวจสอบประจำวัน — {activeModalTabMeta.label}
                      </span>
                      <span className="font-mono tabular-nums text-[12px] text-[#556B82] dark:text-[#94A3B8]">
                        ทั้งหมด {formItems.length}
                        {formItems.length > 0 && (
                          <>
                            {" · "}
                            <span className="font-semibold text-[#107E3E] dark:text-emerald-400">
                              ปกติ {passedFormCount}
                            </span>
                          </>
                        )}
                        {failedFormCount > 0 && (
                          <>
                            {" · "}
                            <span className="font-semibold text-[#BB0000] dark:text-rose-400">
                              ชำรุด {failedFormCount}
                            </span>
                          </>
                        )}
                        {naFormCount > 0 && (
                          <>
                            {" · "}
                            <span>ไม่เกี่ยว {naFormCount}</span>
                          </>
                        )}
                      </span>
                    </div>

                    {/* Uniform SAP Fiori Horizon Toolbar Controls */}
                    <div className="flex flex-wrap items-center gap-2">
                      {/* SAP Fiori Segmented View Switcher (List / Card Grid) */}
                      <div className={FIORI_SEGMENT_GROUP} role="group" aria-label="รูปแบบการแสดงผล">
                        <button
                          type="button"
                          onClick={() => setModalViewMode("list")}
                          className={`inline-flex items-center gap-1.5 px-2.5 text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            modalViewMode === "list"
                              ? "bg-[#0A6ED1] text-white dark:bg-[#1B90FF] dark:text-white"
                              : "bg-white text-[#475E75] hover:bg-[#EEF4FA] dark:bg-[#0C1930] dark:text-[#CBD5E1] dark:hover:bg-[#152646]"
                          }`}
                          title="มุมมองตารางรายการแบบ SAP Fiori"
                        >
                          <List size={13} />
                          <span>รายการ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setModalViewMode("grid")}
                          className={`inline-flex items-center gap-1.5 px-2.5 text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            modalViewMode === "grid"
                              ? "bg-[#0A6ED1] text-white dark:bg-[#1B90FF] dark:text-white"
                              : "bg-white text-[#475E75] hover:bg-[#EEF4FA] dark:bg-[#0C1930] dark:text-[#CBD5E1] dark:hover:bg-[#152646]"
                          }`}
                          title="มุมมองการ์ดภาพประกอบ"
                        >
                          <LayoutGrid size={13} />
                          <span>การ์ดภาพ</span>
                        </button>
                      </div>

                      {formItems.length > 0 && (failedFormCount > 0 || naFormCount > 0) && (
                        <button
                          type="button"
                          onClick={handleMarkAllPass}
                          className={FIORI_BTN_COMPACT_POSITIVE}
                          title="ตั้งทุกรายการเป็นปกติ (Pass)"
                        >
                          <Check size={13} />
                          <span>ปกติทั้งหมด</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setShowModalSectionConfig((prev) => !prev)}
                        className={
                          showModalSectionConfig
                            ? FIORI_BTN_COMPACT_ACTIVE
                            : FIORI_BTN_COMPACT_SECONDARY
                        }
                        title={`กำหนดหัวข้อหลักและช่วงลำดับ (${activeModalTabMeta.label})`}
                      >
                        <SlidersHorizontal size={13} />
                        <span>ตั้งค่า 3 กลุ่ม</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsModalManageMode((prev) => !prev)}
                        className={
                          isModalManageMode
                            ? FIORI_BTN_COMPACT_ACTIVE
                            : FIORI_BTN_COMPACT_SECONDARY
                        }
                        title="เปิด/ปิดเครื่องมือเปลี่ยนรูป ลบรูป สลับลำดับ ย้ายกลุ่ม และลบรายการ"
                      >
                        <Pencil size={12} />
                        <span>{isModalManageMode ? "กำลังจัดการหัวข้อ" : "จัดการหัวข้อ/รูป"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (!showAddItemForm) {
                            setNewItemSectionId(
                              modalSectionFilter !== "all"
                                ? modalSectionFilter
                                : inferSectionByOrder(formItems.length + 1, activeModalSections)
                            );
                          }
                          setShowAddItemForm((prev) => !prev);
                          setAddItemError("");
                        }}
                        className={FIORI_BTN_COMPACT_PRIMARY}
                      >
                        <Plus size={13} />
                        <span>เพิ่มรายการ</span>
                      </button>
                    </div>
                  </div>

                  {/* SAP Fiori Manage Template Utility Strip (visible when Manage Mode is active) */}
                  {isModalManageMode && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#BFDBFE] bg-[#EBF5FE] px-4 py-2 text-[12px] text-[#085CAF] dark:border-[#1E3A5F] dark:bg-[#122645] dark:text-[#93C5FD]">
                      <div className="flex items-center gap-2 font-medium">
                        <Pencil size={13} className="shrink-0" />
                        <span>
                          โหมดจัดการหัวข้อ/รูปภาพ ({activeModalTabMeta.label}):
                          สามารถเปลี่ยนรูป ลบรูป สลับลำดับ ย้ายกลุ่ม หรือลบรายการได้เฉพาะหมวดนี้
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {getDefaultChecklistTemplateForCategory(modalCategoryTab).length > 0 && (
                          <button
                            type="button"
                            onClick={handleResetDefaultChecklist}
                            className={FIORI_BTN_COMPACT_SECONDARY}
                            title={`กู้คืนรายการมาตรฐานเฉพาะ ${activeModalTabMeta.label}`}
                          >
                            <RotateCcw size={12} />
                            <span>คืนค่ามาตรฐาน</span>
                          </button>
                        )}
                        {formItems.length > 0 && (
                          <button
                            type="button"
                            onClick={() => handleClearCategoryChecklist(modalCategoryTab)}
                            className={FIORI_BTN_COMPACT_NEGATIVE}
                            title={`ลบรายการทั้งหมดของ ${activeModalTabMeta.label} (ไม่กระทบชนิดรถอื่น)`}
                          >
                            <Trash2 size={12} />
                            <span>ล้างรายการหมวดนี้</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setIsModalManageMode(false)}
                          className={FIORI_BTN_COMPACT_PRIMARY}
                        >
                          <Check size={12} />
                          <span>เสร็จสิ้น</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 3-Main-Section Quick Filter Bar (SAP Fiori Segmented Navigation) */}
                  <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E5E9EE] bg-white px-4 py-2.5 dark:border-[#1E3A5F] dark:bg-[#111E38]">
                    <button
                      type="button"
                      onClick={() => setModalSectionFilter("all")}
                      className={`inline-flex h-[28px] items-center gap-1.5 rounded-[6px] border px-2.5 text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        modalSectionFilter === "all"
                          ? "border-[#0A6ED1] bg-[#0A6ED1] text-white dark:border-[#1B90FF] dark:bg-[#1B90FF]"
                          : "border-[#DCE2E8] bg-[#F7F8FA] text-[#475E75] hover:border-[#0A6ED1] hover:text-[#0A6ED1] dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-[#CBD5E1]"
                      }`}
                    >
                      <span>ทุกหัวข้อหลัก</span>
                      <span className="font-mono tabular-nums text-[11px] opacity-85">
                        ({formItems.length})
                      </span>
                    </button>

                    {activeModalSections.map((sec) => {
                      const secEntries = formItems
                        .map((item, formIdx) => ({ item, formIdx }))
                        .filter(
                          ({ item, formIdx }) =>
                            resolveItemSection(item, formIdx, activeModalSections) === sec.id
                        );
                      const secFailCount = secEntries.filter(
                        ({ item }) => item.status === "Fail"
                      ).length;
                      const isSecActive = modalSectionFilter === sec.id;
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() => setModalSectionFilter(sec.id)}
                          className={`inline-flex h-[28px] items-center gap-1.5 rounded-[6px] border px-2.5 text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            isSecActive
                              ? "border-[#0A6ED1] bg-[#EBF5FE] text-[#085CAF] dark:border-[#4DB1FF] dark:bg-[#152D52] dark:text-[#7DD3FC]"
                              : "border-[#DCE2E8] bg-white text-[#475E75] hover:border-[#0A6ED1] hover:bg-[#F7F8FA] dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-[#CBD5E1]"
                          }`}
                        >
                          <span>{sec.title}</span>
                          <span className="font-mono tabular-nums text-[11px] opacity-80">
                            ({sec.startOrder}–{sec.endOrder})
                          </span>
                          {secFailCount > 0 && (
                            <span className="font-mono tabular-nums text-[11px] font-bold text-[#BB0000] dark:text-rose-400">
                              · ชำรุด {secFailCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Inline Configuration / Add Item / Error Strips */}
                  {(showModalSectionConfig || showAddItemForm || (!showAddItemForm && (addItemError || photoActionError))) && (
                    <div className="space-y-3 border-b border-[#E5E9EE] bg-[#F7F8FA] p-4 dark:border-[#1E3A5F] dark:bg-[#0D1B33]">
                      {/* Per-Category 3-Section Configuration Panel inside Modal */}
                      {showModalSectionConfig && (
                        <div className="rounded-[8px] border border-[#DCE2E8] bg-white p-4 dark:border-[#1E3A5F] dark:bg-[#111E38]">
                          <div className="mb-3 flex items-center justify-between gap-2">
                            <div>
                              <div className="text-[13.5px] font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                                ตั้งค่าหัวข้อหลักและช่วงลำดับหัวข้อย่อย ({activeModalTabMeta.label})
                              </div>
                              <div className="text-[12px] text-[#556B82] dark:text-[#94A3B8]">
                                กำหนดช่วงลำดับเริ่มต้น–สิ้นสุดของแต่ละกลุ่มหลักเฉพาะชนิดรถนี้ หรือเปิด "จัดการหัวข้อ/รูป" เพื่อสลับลำดับและย้ายกลุ่มรายข้อ
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setShowModalSectionConfig(false)}
                              className={FIORI_BTN_ICON_SECONDARY}
                              aria-label="ปิดตั้งค่าหัวข้อหลัก"
                            >
                              <X size={14} />
                            </button>
                          </div>

                          <div className="space-y-2">
                            {activeModalSections.map((sec, idx) => (
                              <div
                                key={sec.id}
                                className="grid grid-cols-1 items-end gap-2.5 rounded-[6px] border border-[#E5E9EE] bg-[#F7F8FA] p-3 sm:grid-cols-12 dark:border-[#1E3A5F] dark:bg-[#0C1930]"
                              >
                                <div className="sm:col-span-7">
                                  <label className="mb-1 block text-[11.5px] font-semibold text-[#475E75] dark:text-[#A3B8D0]">
                                    หัวข้อหลักที่ {idx + 1}
                                  </label>
                                  <input
                                    type="text"
                                    value={sec.title}
                                    onChange={(e) =>
                                      handleUpdateCategorySectionConfig(modalCategoryTab, sec.id, {
                                        title: e.target.value,
                                      })
                                    }
                                    className={`${FIORI_CONTROL_COMPACT} w-full font-semibold`}
                                  />
                                </div>
                                <div className="sm:col-span-2">
                                  <label className="mb-1 block text-[11.5px] font-semibold text-[#475E75] dark:text-[#A3B8D0]">
                                    ลำดับเริ่มต้น
                                  </label>
                                  <input
                                    type="number"
                                    min={1}
                                    value={sec.startOrder}
                                    onChange={(e) =>
                                      handleUpdateCategorySectionConfig(modalCategoryTab, sec.id, {
                                        startOrder: Number(e.target.value),
                                      })
                                    }
                                    className={`${FIORI_CONTROL_COMPACT} w-full font-mono tabular-nums`}
                                  />
                                </div>
                                <div className="sm:col-span-3">
                                  <label className="mb-1 block text-[11.5px] font-semibold text-[#475E75] dark:text-[#A3B8D0]">
                                    ถึงลำดับที่
                                  </label>
                                  <input
                                    type="number"
                                    min={sec.startOrder}
                                    value={sec.endOrder}
                                    onChange={(e) =>
                                      handleUpdateCategorySectionConfig(modalCategoryTab, sec.id, {
                                        endOrder: Number(e.target.value),
                                      })
                                    }
                                    className={`${FIORI_CONTROL_COMPACT} w-full font-mono tabular-nums`}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleResetCategorySections(modalCategoryTab)}
                              className={FIORI_BTN_COMPACT_SECONDARY}
                            >
                              <RotateCcw size={12} />
                              <span>คืนค่าเริ่มต้น (1–17 / 18–21 / 22–27)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApplyCategorySectionRanges(modalCategoryTab)}
                              className={FIORI_BTN_COMPACT_PRIMARY}
                            >
                              <Check size={12} />
                              <span>จัดกลุ่มหัวข้อตามช่วงลำดับที่กำหนด</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Inline Add Item Panel inside Modal */}
                      {showAddItemForm && (
                        <div className="rounded-[8px] border border-[#DCE2E8] bg-white p-4 dark:border-[#1E3A5F] dark:bg-[#111E38]">
                          <div className="mb-3 flex items-center justify-between">
                            <span className="text-[13.5px] font-bold text-[#1D2D3E] dark:text-[#F5F6F7]">
                              เพิ่มรายการตรวจสอบใหม่เฉพาะ "{activeModalTabMeta.label}"
                            </span>
                            <button
                              type="button"
                              onClick={() => resetAddItemForm(true)}
                              className={FIORI_BTN_ICON_SECONDARY}
                              aria-label="ปิดฟอร์มเพิ่มรายการ"
                            >
                              <X size={14} />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div className="sm:col-span-2">
                              <label className="mb-1.5 block text-[12px] font-semibold text-[#475E75] dark:text-[#A3B8D0]">
                                หัวข้อหลักที่สังกัด ({activeModalTabMeta.label}){" "}
                                <span className="text-[#BB0000] dark:text-rose-400">*</span>
                              </label>
                              <select
                                value={newItemSectionId}
                                onChange={(e) =>
                                  setNewItemSectionId(e.target.value as InspectionSectionKey)
                                }
                                className={`${FIORI_CONTROL_INPUT} w-full cursor-pointer`}
                              >
                                {activeModalSections.map((sec) => (
                                  <option key={sec.id} value={sec.id}>
                                    หัวข้อหลักที่ {sec.title} (ลำดับที่ {sec.startOrder}–{sec.endOrder})
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="mb-1.5 block text-[12px] font-semibold text-[#475E75] dark:text-[#A3B8D0]">
                                ชื่อรายการตรวจสอบ (ภาษาไทย){" "}
                                <span className="text-[#BB0000] dark:text-rose-400">*</span>
                              </label>
                              <input
                                type="text"
                                value={newItemThai}
                                onChange={(e) => {
                                  setNewItemThai(e.target.value);
                                  if (addItemError) setAddItemError("");
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    handleAddChecklistItem();
                                  }
                                }}
                                placeholder={`เช่น ${formItems.length + 1}. หัวข้อตรวจเช็คเฉพาะ ${activeModalTabMeta.label}`}
                                className={`${FIORI_CONTROL_INPUT} w-full`}
                                autoFocus
                              />
                            </div>

                            <div>
                              <label className="mb-1.5 block text-[12px] font-semibold text-[#475E75] dark:text-[#A3B8D0]">
                                เกณฑ์การตรวจสอบ / รายละเอียด (ถ้ามี)
                              </label>
                              <input
                                type="text"
                                value={newItemEnglish}
                                onChange={(e) => setNewItemEnglish(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    handleAddChecklistItem();
                                  }
                                }}
                                placeholder="เช่น สภาพสมบูรณ์ ไม่ฉีกขาด ล็อกได้ปกติ"
                                className={`${FIORI_CONTROL_INPUT} w-full`}
                              />
                            </div>

                            <div className="sm:col-span-2">
                              <label className="mb-1.5 block text-[12px] font-semibold text-[#475E75] dark:text-[#A3B8D0]">
                                รูปภาพประกอบจุดตรวจสอบ (ถ้ามี)
                              </label>
                              <input
                                ref={addItemPhotoInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handleNewItemImageChange}
                                className="hidden"
                              />

                              {newItemImageUrl ? (
                                <div className="flex flex-wrap items-center gap-3 rounded-[6px] border border-[#DCE2E8] bg-[#F7F8FA] p-2.5 dark:border-[#1E3A5F] dark:bg-[#0C1930]">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewItem({
                                        categoryThai: newItemThai.trim() || "ตัวอย่างรูปภาพประกอบ",
                                        categoryEnglish:
                                          newItemEnglish.trim() || "เกณฑ์ตรวจสอบเพิ่มเติม",
                                        imageUrl: newItemImageUrl,
                                        isCustom: true,
                                      })
                                    }
                                    className="h-14 w-20 shrink-0 overflow-hidden rounded-[6px] border border-[#DCE2E8] bg-[#F5F7FA] p-0.5 cursor-zoom-in dark:border-[#1E3A5F] dark:bg-[#081326]"
                                    title="คลิกเพื่อดูภาพขนาดเต็ม"
                                  >
                                    <img
                                      src={newItemImageUrl}
                                      alt="ตัวอย่างรูปภาพประกอบ"
                                      className="h-full w-full object-contain"
                                    />
                                  </button>

                                  <div className="min-w-0 flex-1">
                                    <div className="truncate text-[13px] font-semibold text-[#1D2D3E] dark:text-[#F5F6F7]">
                                      {newItemImageName || "รูปภาพประกอบที่อัพโหลด"}
                                    </div>
                                    <div className="mt-0.5 text-[11.5px] text-[#107E3E] dark:text-emerald-400">
                                      อัพโหลดและปรับขนาดภาพเรียบร้อยแล้ว (คลิกที่ภาพเพื่อขยาย)
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => addItemPhotoInputRef.current?.click()}
                                      disabled={isCompressingImage}
                                      className={FIORI_BTN_COMPACT_SECONDARY}
                                    >
                                      <Upload size={12} />
                                      <span>เปลี่ยนรูป</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={handleClearNewItemImage}
                                      disabled={isCompressingImage}
                                      className={FIORI_BTN_COMPACT_NEGATIVE}
                                    >
                                      <Trash2 size={12} />
                                      <span>ลบรูป</span>
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => addItemPhotoInputRef.current?.click()}
                                  disabled={isCompressingImage}
                                  className="flex w-full items-center justify-center gap-2 rounded-[6px] border border-dashed border-[#BCC6D0] bg-[#F7F8FA] px-3 py-2.5 text-[12.5px] text-[#475E75] transition hover:border-[#0A6ED1] hover:bg-[#EBF5FE] hover:text-[#0A6ED1] disabled:cursor-wait disabled:opacity-60 dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-[#CBD5E1] dark:hover:border-[#4DB1FF] cursor-pointer"
                                >
                                  <Upload size={15} className="shrink-0 text-[#0A6ED1] dark:text-[#4DB1FF]" />
                                  <span className="font-semibold">
                                    {isCompressingImage
                                      ? "กำลังประมวลผลและปรับขนาดรูปภาพ..."
                                      : "คลิกเพื่ออัพโหลดรูปภาพประกอบ (JPG, PNG, WebP)"}
                                  </span>
                                  <span className="hidden text-[11.5px] text-[#788FA6] sm:inline">
                                    · ย่อขนาดอัตโนมัติ
                                  </span>
                                </button>
                              )}
                            </div>
                          </div>

                          {addItemError && (
                            <div className="mt-2.5 text-[12px] font-semibold text-[#BB0000] dark:text-rose-400">
                              {addItemError}
                            </div>
                          )}

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E9EE] pt-3 dark:border-[#1E3A5F]">
                            <label className="flex cursor-pointer items-center gap-2 text-[12px] text-[#475E75] select-none dark:text-[#CBD5E1]">
                              <input
                                type="checkbox"
                                checked={saveAsTemplateItem}
                                onChange={(e) => setSaveAsTemplateItem(e.target.checked)}
                                className="h-3.5 w-3.5 rounded border-[#BCC6D0] accent-[#0A6ED1]"
                              />
                              บันทึกเป็นรายการประจำเฉพาะ "{activeModalTabMeta.label}" (ไม่แสดงในชนิดรถอื่น)
                            </label>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => resetAddItemForm(true)}
                                disabled={isSavingTemplate}
                                className={FIORI_BTN_COMPACT_SECONDARY}
                              >
                                ยกเลิก
                              </button>
                              <button
                                type="button"
                                onClick={handleAddChecklistItem}
                                disabled={isCompressingImage || isSavingTemplate}
                                className={FIORI_BTN_COMPACT_PRIMARY}
                              >
                                {isSavingTemplate ? (
                                  <Loader2 size={12} className="animate-spin" />
                                ) : (
                                  <Check size={12} />
                                )}
                                <span>
                                  {isSavingTemplate ? "กำลังบันทึก..." : "เพิ่มลงรายการ"}
                                </span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {!showAddItemForm && (addItemError || photoActionError) && (
                        <div className="rounded-[6px] border border-[#F5B7B1] bg-[#FFF2F2] px-3.5 py-2.5 text-[12px] font-semibold text-[#BB0000] dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
                          {addItemError || photoActionError}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Checklist Items Area (SAP Fiori List Table OR Visual Card Grid) */}
                  {(() => {
                    const renderSegmentedDecision = (
                      item: ChecklistItem,
                      formIdx: number,
                      compactWidth = false
                    ) => {
                      const isFail = item.status === "Fail";
                      const isNa = item.status === "NA";
                      return (
                        <div
                          className={`grid grid-cols-3 overflow-hidden rounded-[6px] border border-[#BCC6D0] divide-x divide-[#BCC6D0] dark:border-[#1E3A5F] dark:divide-[#1E3A5F] ${
                            compactWidth ? "w-full min-w-[210px]" : "w-full"
                          }`}
                          role="group"
                          aria-label={`ผลการตรวจสอบ ${item.categoryThai}`}
                        >
                          <button
                            type="button"
                            onClick={() => updateItemStatus(formIdx, "Pass")}
                            className={`h-[32px] px-2 text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              item.status === "Pass"
                                ? "bg-[#107E3E] text-white"
                                : "bg-white text-[#107E3E] hover:bg-[#F1FDF6] dark:bg-[#0C1930] dark:text-emerald-300 dark:hover:bg-emerald-950/40"
                            }`}
                          >
                            ✓ ปกติ
                          </button>
                          <button
                            type="button"
                            onClick={() => updateItemStatus(formIdx, "Fail")}
                            className={`h-[32px] px-2 text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              isFail
                                ? "bg-[#BB0000] text-white"
                                : "bg-white text-[#BB0000] hover:bg-[#FFF2F2] dark:bg-[#0C1930] dark:text-rose-300 dark:hover:bg-rose-950/40"
                            }`}
                          >
                            ✗ ชำรุด
                          </button>
                          <button
                            type="button"
                            onClick={() => updateItemStatus(formIdx, "NA")}
                            className={`h-[32px] px-2 text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              isNa
                                ? "bg-[#556B82] text-white"
                                : "bg-white text-[#556B82] hover:bg-[#F5F6F7] dark:bg-[#0C1930] dark:text-[#CBD5E1] dark:hover:bg-[#152646]"
                            }`}
                          >
                            — ไม่เกี่ยว
                          </button>
                        </div>
                      );
                    };

                    const renderManageBar = (
                      item: ChecklistItem,
                      resolvedImageUrl: string | undefined,
                      sectionCtx?: {
                        secId: InspectionSectionKey;
                        posInSection: number;
                        sectionLength: number;
                      }
                    ) => {
                      if (!isModalManageMode) return null;
                      return (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-[6px] border border-[#DCE2E8] bg-[#F7F8FA] p-1.5 dark:border-[#1E3A5F] dark:bg-[#0D1B33]">
                          <button
                            type="button"
                            disabled={isUpdatingItemPhoto}
                            onClick={() => triggerEditItemPhoto(modalCategoryTab, item.id)}
                            className={FIORI_BTN_MINI_SECONDARY}
                          >
                            <Upload size={11} />
                            <span>{resolvedImageUrl ? "เปลี่ยนรูป" : "เพิ่มรูป"}</span>
                          </button>
                          {resolvedImageUrl && (
                            <button
                              type="button"
                              disabled={isUpdatingItemPhoto}
                              onClick={() =>
                                handleClearTemplateItemPhoto(modalCategoryTab, item.id)
                              }
                              className={FIORI_BTN_MINI_NEGATIVE}
                            >
                              <Trash2 size={11} />
                              <span>ลบรูป</span>
                            </button>
                          )}

                          {sectionCtx && (
                            <>
                              <select
                                value={sectionCtx.secId}
                                onChange={(e) =>
                                  handleChangeItemSection(
                                    modalCategoryTab,
                                    item.id,
                                    e.target.value as InspectionSectionKey
                                  )
                                }
                                title="เปลี่ยนกลุ่มหัวข้อหลักของรายการนี้"
                                className="h-[26px] rounded-[5px] border border-[#BCC6D0] bg-white px-2 text-[11px] font-semibold text-[#1D2D3E] focus:border-[#0A6ED1] focus:outline-none dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-[#F5F6F7]"
                              >
                                {activeModalSections.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    กลุ่ม: {s.title}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={sectionCtx.posInSection === 0}
                                onClick={() =>
                                  handleMoveSectionItem(modalCategoryTab, item.id, "up")
                                }
                                title="สลับขึ้นลำดับก่อนหน้า"
                                className="inline-flex h-[26px] w-[26px] items-center justify-center rounded-[5px] border border-[#BCC6D0] bg-white text-[#475E75] hover:border-[#0A6ED1] hover:bg-[#EEF4FA] hover:text-[#0A6ED1] disabled:opacity-35 dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-slate-300 cursor-pointer"
                              >
                                <ArrowUp size={11} />
                              </button>
                              <button
                                type="button"
                                disabled={sectionCtx.posInSection === sectionCtx.sectionLength - 1}
                                onClick={() =>
                                  handleMoveSectionItem(modalCategoryTab, item.id, "down")
                                }
                                title="สลับลงลำดับถัดไป"
                                className="inline-flex h-[26px] w-[26px] items-center justify-center rounded-[5px] border border-[#BCC6D0] bg-white text-[#475E75] hover:border-[#0A6ED1] hover:bg-[#EEF4FA] hover:text-[#0A6ED1] disabled:opacity-35 dark:border-[#1E3A5F] dark:bg-[#0C1930] dark:text-slate-300 cursor-pointer"
                              >
                                <ArrowDown size={11} />
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => handleRemoveChecklistItem(item.id)}
                            title={`ลบรายการนี้เฉพาะ ${activeModalTabMeta.label}`}
                            className={`ml-auto ${FIORI_BTN_MINI_NEGATIVE}`}
                          >
                            <Trash2 size={11} />
                            <span>ลบรายการ</span>
                          </button>
                        </div>
                      );
                    };

                    const renderListRow = (
                      item: ChecklistItem,
                      formIdx: number,
                      displayNumber: number,
                      sectionCtx?: {
                        secId: InspectionSectionKey;
                        posInSection: number;
                        sectionLength: number;
                      }
                    ) => {
                      const meta = resolveTemplateMetaForItem(item, activeModalTemplate);
                      const resolvedImageUrl = item.imageUrl || meta?.imageUrl;
                      const isFail = item.status === "Fail";
                      const isNa = item.status === "NA";
                      const criteriaList = (meta?.criteriaLines || [item.categoryEnglish]).filter(
                        Boolean
                      );

                      return (
                        <div
                          key={item.id}
                          className={`grid grid-cols-1 items-center gap-3 px-4 py-3 transition-colors md:grid-cols-[40px_96px_minmax(0,1fr)_224px_210px] ${
                            isFail
                              ? "bg-[#FFF5F5] dark:bg-rose-950/25"
                              : isNa
                              ? "bg-[#F7F8FA]/80 opacity-80 dark:bg-[#0D1B33]/60"
                              : "bg-white hover:bg-[#F5F9FD] dark:bg-[#111E38] dark:hover:bg-[#152646]/70"
                          }`}
                        >
                          {/* Col 1: Tabular Index */}
                          <div className="hidden font-mono tabular-nums text-[12.5px] font-bold text-[#556B82] md:block dark:text-[#94A3B8]">
                            {String(displayNumber).padStart(2, "0")}
                          </div>

                          {/* Col 2: Clickable Photo Thumbnail */}
                          <div className="flex items-center gap-3 md:block">
                            <span className="font-mono tabular-nums text-[12px] font-bold text-[#556B82] md:hidden dark:text-[#94A3B8]">
                              {String(displayNumber).padStart(2, "0")}
                            </span>
                            {resolvedImageUrl ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewItem({
                                    id: item.id,
                                    categoryThai: item.categoryThai,
                                    categoryEnglish: item.categoryEnglish,
                                    criteriaLines: criteriaList,
                                    imageUrl: resolvedImageUrl,
                                    isCustom: item.isCustom,
                                  })
                                }
                                className="block h-[64px] w-[92px] shrink-0 overflow-hidden rounded-[6px] border border-[#DCE2E8] bg-[#F5F7FA] cursor-zoom-in group dark:border-[#1E3A5F] dark:bg-[#081326]"
                                title={`คลิกเพื่อขยายภาพ ${item.categoryThai}`}
                              >
                                <InspectionThumb
                                  src={resolvedImageUrl}
                                  alt={item.categoryThai}
                                  className="h-full w-full p-0.5"
                                  imgClassName="transition-transform duration-200 group-hover:scale-[1.04]"
                                />
                              </button>
                            ) : (
                              <div className="h-[64px] w-[92px] shrink-0 overflow-hidden rounded-[6px] border border-[#DCE2E8] dark:border-[#1E3A5F]">
                                <InspectionThumb
                                  src={undefined}
                                  alt={item.categoryThai}
                                  className="h-full w-full"
                                />
                              </div>
                            )}
                          </div>

                          {/* Col 3: Title, Criteria & Optional Manage Bar */}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-x-2">
                              <span className="text-[13px] font-bold leading-snug text-[#1D2D3E] dark:text-[#F5F6F7]">
                                {item.categoryThai}
                              </span>
                              {item.isCustom && (
                                <span className="text-[11px] font-semibold text-[#0A6ED1] dark:text-[#4DB1FF]">
                                  · รายการเฉพาะหมวด
                                </span>
                              )}
                            </div>
                            {criteriaList.length > 0 && (
                              <div className="mt-0.5 space-y-0.5 text-[11.5px] leading-snug text-[#556B82] dark:text-[#94A3B8]">
                                {criteriaList.map((line, lineIdx) => (
                                  <div key={lineIdx} className="flex items-start gap-1.5">
                                    <span className="font-bold text-[#107E3E] dark:text-emerald-400">
                                      •
                                    </span>
                                    <span>{line}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                            {renderManageBar(item, resolvedImageUrl, sectionCtx)}
                          </div>

                          {/* Col 4: SAP Fiori Segmented Decision */}
                          <div>{renderSegmentedDecision(item, formIdx, true)}</div>

                          {/* Col 5: SAP Fiori Inline Remark Input */}
                          <div>
                            <input
                              type="text"
                              placeholder={
                                isFail
                                  ? "ระบุอาการชำรุดที่พบ *"
                                  : "หมายเหตุเพิ่มเติม (ถ้ามี)..."
                              }
                              value={item.remark || ""}
                              onChange={(e) => updateItemRemark(formIdx, e.target.value)}
                              className={`${FIORI_CONTROL_COMPACT} w-full ${
                                isFail
                                  ? "!border-[#BB0000] bg-white text-[#BB0000] placeholder:text-rose-400 focus:!border-[#BB0000] dark:!border-rose-600 dark:bg-[#1a0f18] dark:text-rose-100"
                                  : ""
                              }`}
                            />
                          </div>
                        </div>
                      );
                    };

                    const renderGridCard = (
                      item: ChecklistItem,
                      formIdx: number,
                      sectionCtx?: {
                        secId: InspectionSectionKey;
                        posInSection: number;
                        sectionLength: number;
                      }
                    ) => {
                      const meta = resolveTemplateMetaForItem(item, activeModalTemplate);
                      const resolvedImageUrl = item.imageUrl || meta?.imageUrl;
                      const isFail = item.status === "Fail";
                      const isNa = item.status === "NA";
                      const criteriaList = (meta?.criteriaLines || [item.categoryEnglish]).filter(
                        Boolean
                      );

                      return (
                        <div
                          key={item.id}
                          className={`flex flex-col rounded-[8px] border p-3.5 transition-colors ${
                            isFail
                              ? "border-[#F5B7B1] bg-[#FFF5F5] dark:border-rose-800 dark:bg-rose-950/25"
                              : isNa
                              ? "border-[#E5E9EE] bg-[#F7F8FA] opacity-80 dark:border-[#1E3A5F] dark:bg-[#0D1B33]"
                              : "border-[#DCE2E8] bg-white hover:border-[#BCC6D0] dark:border-[#1E3A5F] dark:bg-[#0E1C36]"
                          }`}
                        >
                          <div className="mb-2 flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[13px] font-bold leading-snug text-[#1D2D3E] dark:text-[#F5F6F7]">
                                {item.categoryThai}
                              </div>
                              {item.isCustom && (
                                <div className="mt-0.5 text-[11px] font-semibold text-[#0A6ED1] dark:text-[#4DB1FF]">
                                  รายการเฉพาะ {activeModalTabMeta.label}
                                </div>
                              )}
                            </div>
                          </div>

                          {resolvedImageUrl ? (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewItem({
                                  id: item.id,
                                  categoryThai: item.categoryThai,
                                  categoryEnglish: item.categoryEnglish,
                                  criteriaLines: criteriaList,
                                  imageUrl: resolvedImageUrl,
                                  isCustom: item.isCustom,
                                })
                              }
                              className="mb-2.5 block w-full overflow-hidden rounded-[6px] border border-[#DCE2E8] bg-[#F5F7FA] dark:border-[#1E3A5F] dark:bg-[#081326] cursor-zoom-in group"
                              title={`คลิกเพื่อขยายภาพ ${item.categoryThai}`}
                            >
                              <InspectionThumb
                                src={resolvedImageUrl}
                                alt={item.categoryThai}
                                className="aspect-[4/3] w-full p-1"
                                imgClassName="transition-transform duration-200 group-hover:scale-[1.02]"
                              />
                            </button>
                          ) : (
                            <div className="mb-2.5 overflow-hidden rounded-[6px] border border-[#DCE2E8] dark:border-[#1E3A5F]">
                              <InspectionThumb
                                src={undefined}
                                alt={item.categoryThai}
                                className="aspect-[4/3] w-full"
                              />
                            </div>
                          )}

                          {criteriaList.length > 0 && (
                            <div className="mb-3 space-y-0.5 text-[11.5px] leading-snug text-[#556B82] dark:text-[#94A3B8]">
                              {criteriaList.map((line, lineIdx) => (
                                <div key={lineIdx} className="flex items-start gap-1.5">
                                  <span className="font-bold text-[#107E3E] dark:text-emerald-400">
                                    •
                                  </span>
                                  <span>{line}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="mt-auto space-y-2">
                            {renderSegmentedDecision(item, formIdx)}
                            <input
                              type="text"
                              placeholder={
                                isFail
                                  ? "ระบุอาการชำรุดที่พบ *"
                                  : "หมายเหตุเพิ่มเติม (ถ้ามี)..."
                              }
                              value={item.remark || ""}
                              onChange={(e) => updateItemRemark(formIdx, e.target.value)}
                              className={`${FIORI_CONTROL_COMPACT} w-full ${
                                isFail
                                  ? "!border-[#BB0000] bg-white text-[#BB0000] placeholder:text-rose-400 focus:!border-[#BB0000] dark:!border-rose-600 dark:bg-[#1a0f18] dark:text-rose-100"
                                  : ""
                              }`}
                            />
                            {renderManageBar(item, resolvedImageUrl, sectionCtx)}
                          </div>
                        </div>
                      );
                    };

                    const renderListHeader = () => (
                      <div className="hidden grid-cols-[40px_96px_minmax(0,1fr)_224px_210px] items-center gap-3 border-b border-[#DCE2E8] bg-[#F7F8FA] px-4 py-2 text-[11.5px] font-bold text-[#475E75] md:grid dark:border-[#1E3A5F] dark:bg-[#0D1B33] dark:text-[#93C5FD]">
                        <div>ลำดับ</div>
                        <div>ภาพอ้างอิง</div>
                        <div>จุดตรวจสอบและเกณฑ์การประเมิน</div>
                        <div className="text-center">ผลการตรวจ</div>
                        <div>หมายเหตุ / อาการชำรุด</div>
                      </div>
                    );

                    const visibleSections =
                      modalSectionFilter === "all"
                        ? activeModalSections
                        : activeModalSections.filter((s) => s.id === modalSectionFilter);

                    return (
                      <div className="divide-y divide-[#DCE2E8] dark:divide-[#1E3A5F]">
                        {formItems.length === 0 && (
                          <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#F7F8FA] px-4 py-3 dark:bg-[#0D1B33]">
                            <div className="text-[12.5px] text-[#475E75] dark:text-[#CBD5E1]">
                              ยังไม่มีรายการตรวจสอบสำหรับ "{activeModalTabMeta.label}" (0 รายการ) — สามารถเพิ่มหัวข้อย่อยลงในแต่ละหัวข้อหลักด้านล่างได้ทันที
                            </div>
                            {getDefaultChecklistTemplateForCategory(modalCategoryTab).length > 0 && (
                              <button
                                type="button"
                                onClick={handleResetDefaultChecklist}
                                className={FIORI_BTN_COMPACT_SECONDARY}
                              >
                                <RotateCcw size={12} />
                                <span>
                                  โหลดชุดมาตรฐาน (
                                  {getDefaultChecklistTemplateForCategory(modalCategoryTab).length}{" "}
                                  รายการ)
                                </span>
                              </button>
                            )}
                          </div>
                        )}
                        {visibleSections.map((sec) => {
                          const sectionEntries = formItems
                            .map((item, formIdx) => ({ item, formIdx }))
                            .filter(
                              ({ item, formIdx }) =>
                                resolveItemSection(item, formIdx, activeModalSections) === sec.id
                            );
                          const secPass = sectionEntries.filter(
                            ({ item }) => item.status === "Pass"
                          ).length;
                          const secFail = sectionEntries.filter(
                            ({ item }) => item.status === "Fail"
                          ).length;
                          const sectionAccent =
                            sec.id === "before_use"
                              ? "text-[#0A6ED1] dark:text-[#4DB1FF]"
                              : sec.id === "after_start"
                              ? "text-[#107E3E] dark:text-emerald-400"
                              : "text-[#B45309] dark:text-amber-400";

                          return (
                            <div key={sec.id}>
                              {/* SAP Fiori Section Group Header */}
                              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E9EE] bg-[#F7F8FA] px-4 py-2.5 dark:border-[#1E3A5F] dark:bg-[#0D1B33]">
                                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                  <span className={`text-[13px] font-bold ${sectionAccent}`}>
                                    หัวข้อหลักที่ {sec.title}
                                  </span>
                                  <span className="text-[12px] text-[#94A3B8]" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="font-mono tabular-nums text-[12px] font-semibold text-[#475E75] dark:text-[#CBD5E1]">
                                    ลำดับที่ {sec.startOrder}–{sec.endOrder}
                                  </span>
                                  <span className="text-[12px] text-[#94A3B8]" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="font-mono tabular-nums text-[12px] text-[#556B82] dark:text-[#94A3B8]">
                                    {sectionEntries.length} รายการ
                                    {sectionEntries.length > 0 && (
                                      <>
                                        {" "}
                                        (ปกติ {secPass}
                                        {secFail > 0 ? ` · ชำรุด ${secFail}` : ""})
                                      </>
                                    )}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNewItemSectionId(sec.id);
                                    setShowAddItemForm(true);
                                    setAddItemError("");
                                  }}
                                  className={FIORI_BTN_GHOST_COMPACT}
                                >
                                  <Plus size={12} />
                                  <span>เพิ่มในกลุ่มนี้</span>
                                </button>
                              </div>

                              {sectionEntries.length === 0 ? (
                                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-5 text-[12.5px] text-[#556B82] dark:text-[#94A3B8]">
                                  <span>
                                    ยังไม่มีหัวข้อย่อยในกลุ่ม "{sec.title}" (ช่วงลำดับที่ {sec.startOrder}–{sec.endOrder})
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setNewItemSectionId(sec.id);
                                      setShowAddItemForm(true);
                                      setAddItemError("");
                                    }}
                                    className={FIORI_BTN_COMPACT_SECONDARY}
                                  >
                                    <Plus size={12} />
                                    <span>เพิ่มหัวข้อย่อยในกลุ่มนี้</span>
                                  </button>
                                </div>
                              ) : modalViewMode === "list" ? (
                                <div>
                                  {renderListHeader()}
                                  <div className="divide-y divide-[#E8EDF2] dark:divide-[#172B4D]">
                                    {sectionEntries.map(({ item, formIdx }, posInSection) =>
                                      renderListRow(item, formIdx, formIdx + 1, {
                                        secId: sec.id,
                                        posInSection,
                                        sectionLength: sectionEntries.length,
                                      })
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <div className="grid grid-cols-1 gap-3.5 bg-[#F5F6F7]/50 p-4 sm:grid-cols-2 lg:grid-cols-3 dark:bg-[#0B1329]/40">
                                  {sectionEntries.map(({ item, formIdx }, posInSection) =>
                                    renderGridCard(item, formIdx, {
                                      secId: sec.id,
                                      posInSection,
                                      sectionLength: sectionEntries.length,
                                    })
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {/* SAP Fiori Overall Clearance MessageStrip */}
                  {formItems.length > 0 && (
                    <div className="border-t border-[#E5E9EE] bg-white p-4 dark:border-[#1E3A5F] dark:bg-[#111E38]">
                      <div
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-[6px] border px-4 py-3 ${
                          overallResult.includes("Passed")
                            ? "border-[#A7E3BE] bg-[#F1FDF6] text-[#107E3E] dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                            : "border-[#F5B7B1] bg-[#FFF2F2] text-[#BB0000] dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
                        }`}
                      >
                        <div className="inline-flex items-center gap-2 text-[13px] font-bold">
                          {overallResult.includes("Passed") ? (
                            <CheckCircle2 size={16} className="shrink-0" />
                          ) : (
                            <AlertTriangle size={16} className="shrink-0" />
                          )}
                          <span>สรุปผลการตรวจเช็ค: {overallResult}</span>
                        </div>
                        <div className="text-[12px] font-medium opacity-90">
                          {hasAnyFail
                            ? `ตรวจพบจุดชำรุด ${failedFormCount} รายการ — ควรงดใช้งานชั่วคราวและแจ้งซ่อมในระบบแจ้งซ่อม`
                            : "รถผ่านเกณฑ์ความปลอดภัยครบทุกจุด พร้อมปฏิบัติงาน"}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* SAP Fiori Horizon Sticky Dialog Footer */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#DCE2E8] bg-white px-5 py-3 dark:border-[#1E3A5F] dark:bg-[#111E38]">
                <div className="min-w-0">
                  {effectiveMileageError ? (
                    <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#BB0000] dark:text-rose-400">
                      <AlertTriangle size={14} className="shrink-0" />
                      <span>{effectiveMileageError}</span>
                    </span>
                  ) : (
                    <span className="font-mono tabular-nums text-[12px] text-[#556B82] dark:text-[#94A3B8]">
                      สรุปหน้าฟอร์ม: {formItems.length} รายการ · ปกติ {passedFormCount}
                      {failedFormCount > 0 ? ` · ชำรุด ${failedFormCount}` : ""}
                      {naFormCount > 0 ? ` · ไม่เกี่ยว ${naFormCount}` : ""}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className={FIORI_BTN_SECONDARY}
                    onClick={() => setIsModalOpen(false)}
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    disabled={
                      formItems.length === 0 || isMileageBelowPrevious || isMileageInvalidNumber
                    }
                    title={
                      formItems.length === 0
                        ? `กรุณาเพิ่มรายการตรวจสอบสำหรับ ${activeModalTabMeta.label} อย่างน้อย 1 รายการ`
                        : effectiveMileageError || undefined
                    }
                    className={FIORI_BTN_PRIMARY}
                  >
                    <Check size={15} />
                    <span>บันทึกผลตรวจเช็ครถประจำวัน</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inspection Details Modal (SAP Fiori Object Report Dialog) */}
      {selectedInspection && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/65 p-4"
          onMouseDown={() => setSelectedInspection(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-[820px] flex-col overflow-hidden rounded-[6px] border border-[#d9e2e8] bg-white shadow-2xl dark:border-[#1e3a5f] dark:bg-[#08152d]"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#d9e2e8] bg-[#f5f8fa] px-5 py-3.5 dark:border-[#1e3a5f] dark:bg-[#0c1930]">
              <div>
                <div className="text-[15px] font-bold text-[#1d2d3e] dark:text-white">
                  รายงานตรวจเช็ครถประจำวัน:{" "}
                  <span className="font-mono tabular-nums text-[#075985] dark:text-[#38bdf8]">
                    {selectedInspection.id}
                  </span>
                </div>
                <div className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">
                  วันที่ตรวจ {selectedInspection.inspectionDate} · ผู้ตรวจสอบ{" "}
                  {selectedInspection.operatorName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInspection(null)}
                className={FIORI_BTN_ICON_SECONDARY}
                aria-label="ปิดหน้าต่าง"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 text-[13px] sm:grid-cols-2">
              <div className="rounded-[4px] border border-[#e5ecf0] bg-[#f7f9fb] p-3 dark:border-[#1e3a5f] dark:bg-[#0c1930]">
                <div className="text-[11.5px] font-semibold text-[#5b738b] dark:text-slate-400">
                  รถที่ตรวจเช็ค
                </div>
                <div className="mt-0.5 font-bold text-[#1d2d3e] dark:text-white">
                  {selectedInspection.vehicleDescription}
                </div>
              </div>
              <div className="rounded-[4px] border border-[#e5ecf0] bg-[#f7f9fb] p-3 dark:border-[#1e3a5f] dark:bg-[#0c1930]">
                <div className="text-[11.5px] font-semibold text-[#5b738b] dark:text-slate-400">
                  ผลการประเมิน
                </div>
                <div
                  className={`mt-0.5 inline-flex items-center gap-1.5 font-bold ${
                    selectedInspection.overallResult.includes("Passed")
                      ? "text-[#107e3e] dark:text-emerald-400"
                      : "text-[#bb0000] dark:text-rose-400"
                  }`}
                >
                  {selectedInspection.overallResult.includes("Passed") ? (
                    <CheckCircle2 size={14} />
                  ) : (
                    <AlertTriangle size={14} />
                  )}
                  <span>{selectedInspection.overallResult}</span>
                </div>
              </div>

              <div className="rounded-[4px] border border-[#e5ecf0] bg-[#f7f9fb] p-3 dark:border-[#1e3a5f] dark:bg-[#0c1930]">
                <div className="text-[11.5px] font-semibold text-[#5b738b] dark:text-slate-400">
                  ผู้ตรวจสอบและกะทำงาน
                </div>
                <div className="mt-0.5 font-bold text-[#1d2d3e] dark:text-white">
                  {selectedInspection.operatorName} ({selectedInspection.shift})
                </div>
              </div>
              <div className="rounded-[4px] border border-[#e5ecf0] bg-[#f7f9fb] p-3 dark:border-[#1e3a5f] dark:bg-[#0c1930]">
                <div className="text-[11.5px] font-semibold text-[#5b738b] dark:text-slate-400">
                  เลขไมล์ / ชั่วโมงใช้งาน
                </div>
                <div className="mt-0.5 font-mono tabular-nums font-bold text-[#1d2d3e] dark:text-white">
                  {(selectedInspection.mileageKm ?? selectedInspection.operatingHours ?? 0).toLocaleString()}{" "}
                  กม.
                  {selectedInspection.operatingHours
                    ? ` (${selectedInspection.operatingHours.toLocaleString()} HRS)`
                    : ""}
                </div>
              </div>

              <div className="sm:col-span-2">
                <div className="mb-2 text-[12.5px] font-semibold text-[#354a5f] dark:text-slate-300">
                  รายละเอียดผลการตรวจสอบ ({selectedInspection.items.length} รายการ)
                </div>
                <div className="overflow-hidden rounded-[6px] border border-[#d9e2e8] dark:border-[#1e3a5f]">
                  <table className="w-full border-collapse text-[12px]">
                    <thead>
                      <tr className="border-b border-[#dce2e8] bg-[#f7f8fa] text-[#354a5f] dark:border-[#1e3a5f] dark:bg-[#0c1930] dark:text-[#93c5fd]">
                        <th className="px-3.5 py-2.5 text-left font-semibold">จุดตรวจสอบและภาพประกอบ</th>
                        <th className="px-3.5 py-2.5 text-center font-semibold">ผลตรวจ</th>
                        <th className="px-3.5 py-2.5 text-left font-semibold">หมายเหตุ / อาการชำรุด</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e8edf2] dark:divide-[#172b4d]">
                      {(() => {
                        const inspectionCategory = getInspectionCategory(selectedInspection);
                        const renderReportRow = (item: ChecklistItem, key: string | number) => {
                          const meta = resolveTemplateMetaForItem(
                            item,
                            categoryTemplates[inspectionCategory],
                            getDefaultChecklistTemplateForCategory(inspectionCategory)
                          );
                          const resolvedImageUrl = item.imageUrl || meta?.imageUrl;
                          return (
                            <tr
                              key={key}
                              className="transition-colors hover:bg-[#edf7fb]/50 dark:hover:bg-[#102242]"
                            >
                              <td className="px-3.5 py-2.5">
                                <div className="flex items-center gap-2.5">
                                  {resolvedImageUrl && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewItem({
                                          id: item.id,
                                          categoryThai: item.categoryThai,
                                          categoryEnglish: item.categoryEnglish,
                                          criteriaLines: meta?.criteriaLines || [
                                            item.categoryEnglish,
                                          ],
                                          imageUrl: resolvedImageUrl,
                                          isCustom: item.isCustom,
                                        })
                                      }
                                      className="h-12 w-16 shrink-0 overflow-hidden rounded-[4px] border border-[#d9e2e8] bg-[#F5F7FA] p-0.5 cursor-zoom-in dark:border-[#1e3a5f] dark:bg-[#081326]"
                                      title={`คลิกเพื่อขยายภาพ ${item.categoryThai}`}
                                    >
                                      <img
                                        src={resolvedImageUrl}
                                        alt={item.categoryThai}
                                        referrerPolicy="no-referrer"
                                        className="h-full w-full object-contain"
                                      />
                                    </button>
                                  )}
                                  <div>
                                    <div className="font-bold text-[#1d2d3e] dark:text-slate-100">
                                      {item.categoryThai}
                                    </div>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                      {item.categoryEnglish}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-3.5 py-2.5 text-center whitespace-nowrap">
                                <span
                                  className={`font-bold ${
                                    item.status === "Pass"
                                      ? "text-[#107e3e] dark:text-emerald-400"
                                      : item.status === "NA"
                                      ? "text-[#5b738b] dark:text-slate-400"
                                      : "text-[#bb0000] dark:text-rose-400"
                                  }`}
                                >
                                  {item.status === "Pass"
                                    ? "✓ ปกติ"
                                    : item.status === "NA"
                                    ? "— ไม่เกี่ยว (N/A)"
                                    : "✗ ชำรุด"}
                                </span>
                              </td>
                              <td className="px-3.5 py-2.5 text-[#354a5f] dark:text-slate-300">
                                {item.remark || "-"}
                              </td>
                            </tr>
                          );
                        };

                        const reportSections =
                          categorySections[inspectionCategory] ||
                          getDefaultSectionsForCategory(inspectionCategory);

                        return reportSections.map((sec) => {
                          const secRows = selectedInspection.items
                            .map((item, idx) => ({ item, idx }))
                            .filter(
                              ({ item, idx }) =>
                                resolveItemSection(item, idx, reportSections) === sec.id
                            );
                          if (secRows.length === 0) return null;
                          const secAccent =
                            sec.id === "before_use"
                              ? "text-[#087eaf] dark:text-[#38bdf8]"
                              : sec.id === "after_start"
                              ? "text-[#107e3e] dark:text-emerald-400"
                              : "text-[#b45309] dark:text-amber-400";
                          return (
                            <React.Fragment key={sec.id}>
                              <tr className="bg-[#f5f8fa] dark:bg-[#0c1930]">
                                <td
                                  colSpan={3}
                                  className={`px-3.5 py-2 text-[12px] font-bold ${secAccent}`}
                                >
                                  หัวข้อหลักที่ {sec.title}{" "}
                                  <span className="font-mono font-medium text-slate-500 dark:text-slate-400">
                                    (ลำดับที่ {sec.startOrder}–{sec.endOrder} · {secRows.length} รายการ)
                                  </span>
                                </td>
                              </tr>
                              {secRows.map(({ item, idx }) =>
                                renderReportRow(item, `${sec.id}-${idx}`)
                              )}
                            </React.Fragment>
                          );
                        });
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#d9e2e8] bg-[#f5f8fa] px-5 py-3 dark:border-[#1e3a5f] dark:bg-[#0c1930]">
              <button
                type="button"
                className={FIORI_BTN_PRIMARY}
                onClick={() => setSelectedInspection(null)}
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
