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
} from "lucide-react";
import { Vehicle } from "../types/officer";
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
  MhPreStartChecklistItem,
  MhPreStartInspectionRecord,
  saveMhPreStartInspectionToCloud,
  subscribeToMhPreStartInspections,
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

type DieselSectionKey = "before_use" | "after_start" | "after_use_running";

interface DieselSectionConfig {
  id: DieselSectionKey;
  title: string;
  shortTitle: string;
  startOrder: number;
  endOrder: number;
}

const DIESEL_SECTIONS_STORAGE_KEY = "tmt_prestart_diesel_sections_v1";

const DEFAULT_DIESEL_SECTIONS: DieselSectionConfig[] = [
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

function isDieselSectionKey(value: unknown): value is DieselSectionKey {
  return value === "before_use" || value === "after_start" || value === "after_use_running";
}

function loadDieselSections(): DieselSectionConfig[] {
  try {
    const raw = window.localStorage.getItem(DIESEL_SECTIONS_STORAGE_KEY);
    if (!raw) return DEFAULT_DIESEL_SECTIONS.map((s) => ({ ...s }));
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_DIESEL_SECTIONS.map((s) => ({ ...s }));
    const byId = new Map<DieselSectionKey, DieselSectionConfig>();
    for (const entry of parsed) {
      if (entry && typeof entry === "object" && isDieselSectionKey((entry as DieselSectionConfig).id)) {
        const cfg = entry as DieselSectionConfig;
        const fallback = DEFAULT_DIESEL_SECTIONS.find((d) => d.id === cfg.id)!;
        const startOrder =
          typeof cfg.startOrder === "number" && Number.isFinite(cfg.startOrder) && cfg.startOrder >= 1
            ? Math.round(cfg.startOrder)
            : fallback.startOrder;
        const endOrder =
          typeof cfg.endOrder === "number" && Number.isFinite(cfg.endOrder) && cfg.endOrder >= startOrder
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
    return DEFAULT_DIESEL_SECTIONS.map((fallback) => byId.get(fallback.id) || { ...fallback });
  } catch {
    return DEFAULT_DIESEL_SECTIONS.map((s) => ({ ...s }));
  }
}

function saveDieselSections(sections: DieselSectionConfig[]): void {
  try {
    window.localStorage.setItem(DIESEL_SECTIONS_STORAGE_KEY, JSON.stringify(sections));
  } catch {
    // Ignore storage restrictions
  }
}

function extractItemSequenceNumber(
  item: { categoryThai?: string; orderNo?: number },
  fallbackIndex: number
): number {
  const title = (item.categoryThai || "").trim();
  const match = title.match(/^(\d+)\s*(?:[.):\-]|\s)/);
  if (match) {
    const num = Number(match[1]);
    if (Number.isFinite(num) && num >= 1) return num;
  }
  if (typeof item.orderNo === "number" && Number.isFinite(item.orderNo) && item.orderNo >= 1) {
    return Math.round(item.orderNo);
  }
  return fallbackIndex + 1;
}

function inferDieselSectionByOrder(
  orderNum: number,
  sections: DieselSectionConfig[]
): DieselSectionKey {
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

function resolveDieselItemSection(
  item: { sectionId?: string; categoryThai?: string; orderNo?: number },
  index: number,
  sections: DieselSectionConfig[]
): DieselSectionKey {
  if (isDieselSectionKey(item.sectionId)) {
    return item.sectionId;
  }
  const seq = extractItemSequenceNumber(item, index);
  return inferDieselSectionByOrder(seq, sections);
}

interface ChecklistTemplateItem {
  id?: string;
  orderNo?: number;
  categoryThai: string;
  categoryEnglish: string;
  criteriaLines?: string[];
  imageUrl?: string;
  isCustom?: boolean;
  sectionId?: DieselSectionKey;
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
        imageUrl: rawImage,
        isCustom: Boolean(item.isCustom),
        sectionId: isDieselSectionKey(item.sectionId) ? item.sectionId : undefined,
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

interface VehicleCategoryTabMeta {
  key: PreStartVehicleCategoryKey;
  label: string;
  shortCode: string;
  helperNote: string;
  defaultNaItemIds: string[];
  activeTabClass: string;
  badgeClass: string;
}

const VEHICLE_CATEGORY_TABS: VehicleCategoryTabMeta[] = [
  {
    key: "diesel_tractor",
    label: "รถหัวลากดีเซล",
    shortCode: "TT-",
    helperNote: "ชุดหัวข้อตรวจเช็คเฉพาะรถหัวลากดีเซล (แยกอิสระจากชนิดรถอื่น)",
    defaultNaItemIds: [],
    activeTabClass:
      "border-[#0b2a5b] bg-[#0b2a5b] text-white shadow-sm dark:border-sky-500 dark:bg-sky-600",
    badgeClass:
      "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
  },
  {
    key: "ev_tractor",
    label: "หัวลากไฟฟ้า EV",
    shortCode: "TTEV-",
    helperNote: "ชุดหัวข้อตรวจเช็คเฉพาะรถหัวลากไฟฟ้า EV (แยกอิสระจากชนิดรถอื่น)",
    defaultNaItemIds: [],
    activeTabClass:
      "border-emerald-700 bg-emerald-600 text-white shadow-sm dark:border-emerald-500 dark:bg-emerald-600",
    badgeClass:
      "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
  },
  {
    key: "trailer",
    label: "หางลาก",
    shortCode: "TTL-",
    helperNote: "ชุดหัวข้อตรวจเช็คเฉพาะหางลาก (ไม่บังคับกรอกเลขไมล์ · แยกอิสระจากชนิดรถอื่น)",
    defaultNaItemIds: [],
    activeTabClass:
      "border-amber-700 bg-amber-600 text-white shadow-sm dark:border-amber-500 dark:bg-amber-600",
    badgeClass:
      "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
  },
  {
    key: "forklift",
    label: "โฟล์คลิฟท์",
    shortCode: "FL-",
    helperNote: "ชุดหัวข้อตรวจเช็คเฉพาะรถโฟล์คลิฟท์ (แยกอิสระจากชนิดรถอื่น)",
    defaultNaItemIds: [],
    activeTabClass:
      "border-indigo-700 bg-indigo-600 text-white shadow-sm dark:border-indigo-500 dark:bg-indigo-600",
    badgeClass:
      "bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800",
  },
  {
    key: "clamp_truck",
    label: "รถคีบ (SC-01)",
    shortCode: "SC-01",
    helperNote: "ชุดหัวข้อตรวจเช็คเฉพาะรถคีบ SC-01 (แยกอิสระจากชนิดรถอื่น)",
    defaultNaItemIds: [],
    activeTabClass:
      "border-purple-700 bg-purple-600 text-white shadow-sm dark:border-purple-500 dark:bg-purple-600",
    badgeClass:
      "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800",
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
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-md bg-slate-100 text-slate-400 dark:bg-[#10203a] dark:text-slate-500 ${className}`}
      >
        <ImageIcon size={20} />
        <span className="mt-1 text-[10px] font-medium">ยังไม่มีรูปภาพ</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`rounded-md object-cover bg-slate-900 ${className}`}
    />
  );
}

function formatMorningShiftWithTime(date: Date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `กะเช้า (${hh}:${mm} น.)`;
}

export function PreStartInspection({ vehicles }: PreStartInspectionProps) {
  const [inspections, setInspections] = useState<InspectionRecord[]>(INITIAL_INSPECTIONS);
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

  // Saved Per-Vehicle-Category Checklist Templates (strictly isolated per vehicle type)
  const [categoryTemplates, setCategoryTemplates] = useState<CategoryChecklistTemplateMap>(() =>
    loadCategoryChecklistTemplates()
  );

  // Configurable 3 Main Sections for Diesel Tractor (1-17 / 18-21 / 22-27)
  const [dieselSections, setDieselSections] = useState<DieselSectionConfig[]>(() =>
    loadDieselSections()
  );
  const [showGuideSectionConfig, setShowGuideSectionConfig] = useState(false);
  const [showModalSectionConfig, setShowModalSectionConfig] = useState(false);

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
  const [guideItemSectionId, setGuideItemSectionId] = useState<DieselSectionKey>("before_use");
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
  const isEvPageTab = activePageTab === "ev_tractor";
  const isTrailerPageTab = activePageTab === "trailer";
  const isForkliftPageTab = activePageTab === "forklift";
  const isClampPageTab = activePageTab === "clamp_truck";
  const activePageGuideTemplate: ChecklistTemplateItem[] =
    activePageTab === "all" ? [] : categoryTemplates[activePageTab];

  // Form State
  const [vehicleId, setVehicleId] = useState(
    () => vehiclesByCategory.diesel_tractor[0]?.vehicleId || vehicles[0]?.vehicleId || ""
  );
  const [operatorName, setOperatorName] = useState(() => getActiveRecorderDisplay("").employeeName);
  const [shift, setShift] = useState(() => formatMorningShiftWithTime());
  const [mileageKm, setMileageKm] = useState<string>("");
  const [mileageError, setMileageError] = useState<string>("");
  const mileageInputRef = useRef<HTMLInputElement | null>(null);
  const [operatingHours, setOperatingHours] = useState<string>("");
  const [inspectionDate, setInspectionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formItems, setFormItems] = useState<ChecklistItem[]>(() =>
    buildChecklistFormItems(loadCategoryChecklistTemplates().diesel_tractor, "diesel_tractor")
  );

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
  const [newItemSectionId, setNewItemSectionId] = useState<DieselSectionKey>("before_use");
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

  useEffect(() => {
    if (!modalTabVehicles.some((v) => v.vehicleId === vehicleId)) {
      setVehicleId(modalTabVehicles[0]?.vehicleId || "");
    }
  }, [modalTabVehicles, vehicleId]);

  useEffect(() => {
    if (!pmMileageNotice) return;
    const t = setTimeout(() => setPmMileageNotice(null), 6000);
    return () => clearTimeout(t);
  }, [pmMileageNotice]);

  useEffect(() => {
    if (!isModalOpen) return;
    setShift(formatMorningShiftWithTime());
    const timer = window.setInterval(() => {
      setShift(formatMorningShiftWithTime());
    }, 10000);
    return () => window.clearInterval(timer);
  }, [isModalOpen]);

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

  const updateCategoryTemplate = (
    category: PreStartVehicleCategoryKey,
    updater: (prevItems: ChecklistTemplateItem[]) => ChecklistTemplateItem[]
  ) => {
    setCategoryTemplates((prev) => {
      const nextList = updater(prev[category] || []);
      const nextMap: CategoryChecklistTemplateMap = {
        ...prev,
        [category]: nextList,
      };
      saveCategoryChecklistTemplates(nextMap);
      return nextMap;
    });
  };

  // --- Diesel Tractor 3-Section Config & Reorder/Reassign Handlers ---
  const handleUpdateDieselSectionConfig = (
    sectionId: DieselSectionKey,
    patch: Partial<Pick<DieselSectionConfig, "title" | "startOrder" | "endOrder">>
  ) => {
    setDieselSections((prev) => {
      const next = prev.map((sec) => {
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
      saveDieselSections(next);
      return next;
    });
  };

  const handleApplyDieselSectionRanges = () => {
    const cleanedSections = dieselSections.map((sec) => {
      const fallback = DEFAULT_DIESEL_SECTIONS.find((d) => d.id === sec.id)!;
      return {
        ...sec,
        title: sec.title.trim() || fallback.title,
      };
    });
    setDieselSections(cleanedSections);
    saveDieselSections(cleanedSections);

    updateCategoryTemplate("diesel_tractor", (items) =>
      items.map((item, idx) => ({
        ...item,
        sectionId: inferDieselSectionByOrder(
          extractItemSequenceNumber(item, idx),
          cleanedSections
        ),
      }))
    );

    if (isModalOpen && modalCategoryTab === "diesel_tractor") {
      setFormItems((prev) =>
        prev.map((item, idx) => ({
          ...item,
          sectionId: inferDieselSectionByOrder(
            extractItemSequenceNumber(item, idx),
            cleanedSections
          ),
        }))
      );
    }
  };

  const handleResetDieselSections = () => {
    const defaults = DEFAULT_DIESEL_SECTIONS.map((s) => ({ ...s }));
    setDieselSections(defaults);
    saveDieselSections(defaults);

    updateCategoryTemplate("diesel_tractor", (items) =>
      items.map((item) => {
        const { sectionId: _removed, ...rest } = item;
        return rest;
      })
    );

    if (isModalOpen && modalCategoryTab === "diesel_tractor") {
      setFormItems((prev) =>
        prev.map((item) => {
          const { sectionId: _removed, ...rest } = item;
          return rest;
        })
      );
    }
  };

  const handleChangeDieselItemSection = (itemId: string, nextSectionId: DieselSectionKey) => {
    updateCategoryTemplate("diesel_tractor", (items) =>
      items.map((item) =>
        item.id === itemId ? { ...item, sectionId: nextSectionId } : item
      )
    );
    if (isModalOpen && modalCategoryTab === "diesel_tractor") {
      setFormItems((prev) =>
        prev.map((item) =>
          item.id === itemId ? { ...item, sectionId: nextSectionId } : item
        )
      );
    }
  };

  const handleMoveDieselItem = (itemId: string, direction: "up" | "down") => {
    const currentList = categoryTemplates.diesel_tractor || [];
    const targetIdx = currentList.findIndex((it) => it.id === itemId);

    if (targetIdx !== -1) {
      const targetSection = resolveDieselItemSection(
        currentList[targetIdx],
        targetIdx,
        dieselSections
      );
      const sectionIndices: number[] = [];
      currentList.forEach((it, idx) => {
        if (resolveDieselItemSection(it, idx, dieselSections) === targetSection) {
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

      const normalized = nextList.map((it, idx) => ({ ...it, orderNo: idx + 1 }));
      updateCategoryTemplate("diesel_tractor", () => normalized);

      if (isModalOpen && modalCategoryTab === "diesel_tractor") {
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
      return;
    }

    // Fallback for transient items that exist only in modal formItems
    if (isModalOpen && modalCategoryTab === "diesel_tractor") {
      setFormItems((prev) => {
        const idx = prev.findIndex((it) => it.id === itemId);
        if (idx === -1) return prev;
        const targetSec = resolveDieselItemSection(prev[idx], idx, dieselSections);
        const secIndices: number[] = [];
        prev.forEach((it, i) => {
          if (resolveDieselItemSection(it, i, dieselSections) === targetSec) {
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
      updateCategoryTemplate(target.category, (items) =>
        items.map((item) =>
          item.id === target.itemId ? { ...item, imageUrl: compressedDataUrl } : item
        )
      );
      if (isModalOpen && modalCategoryTab === target.category) {
        setFormItems((prev) =>
          prev.map((item) =>
            item.id === target.itemId ? { ...item, imageUrl: compressedDataUrl } : item
          )
        );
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

  const handleClearTemplateItemPhoto = (category: PreStartVehicleCategoryKey, itemId: string) => {
    setPhotoActionError("");
    updateCategoryTemplate(category, (items) =>
      items.map((item) =>
        item.id === itemId ? { ...item, imageUrl: undefined } : item
      )
    );
    if (isModalOpen && modalCategoryTab === category) {
      setFormItems((prev) =>
        prev.map((item) =>
          item.id === itemId ? { ...item, imageUrl: undefined } : item
        )
      );
    }
  };

  const handleRemoveGuideChecklistItem = (
    category: PreStartVehicleCategoryKey,
    itemId: string
  ) => {
    setGuideAddError("");
    setPhotoActionError("");
    updateCategoryTemplate(category, (items) => items.filter((item) => item.id !== itemId));
    if (isModalOpen && modalCategoryTab === category) {
      setFormItems((prev) => prev.filter((item) => item.id !== itemId));
    }
  };

  const handleClearCategoryChecklist = (category: PreStartVehicleCategoryKey) => {
    setGuideAddError("");
    setAddItemError("");
    setPhotoActionError("");
    updateCategoryTemplate(category, () => []);
    if (isModalOpen && modalCategoryTab === category) {
      setFormItems([]);
    }
  };

  const handleRestoreCategoryDefaults = (category: PreStartVehicleCategoryKey) => {
    const defaults = getDefaultChecklistTemplateForCategory(category);
    setGuideAddError("");
    setAddItemError("");
    setPhotoActionError("");
    updateCategoryTemplate(category, () => defaults);
    if (isModalOpen && modalCategoryTab === category) {
      setFormItems(buildChecklistFormItems(defaults, category));
    }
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

  const handleAddGuideChecklistItem = (category: PreStartVehicleCategoryKey) => {
    if (isCompressingGuideImage) return;
    const thai = guideItemThai.trim();
    const eng = guideItemEnglish.trim();
    if (!thai) {
      setGuideAddError("กรุณาระบุชื่อหัวข้อตรวจสอบ (ภาษาไทย)");
      return;
    }

    const currentItems = categoryTemplates[category] || [];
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
      sectionId: category === "diesel_tractor" ? guideItemSectionId : undefined,
    };

    updateCategoryTemplate(category, (items) => [...items, newTemplateItem]);

    if (isModalOpen && modalCategoryTab === category) {
      setFormItems((prev) => [
        ...prev,
        {
          id: newId,
          categoryThai: thai,
          categoryEnglish: criteriaText,
          status: "Pass",
          imageUrl: safePhoto,
          isCustom: true,
          sectionId: category === "diesel_tractor" ? guideItemSectionId : undefined,
        },
      ]);
    }

    resetGuideAddForm(true);
  };

  const handleSelectModalCategoryTab = (tab: PreStartVehicleCategoryKey) => {
    setModalCategoryTab(tab);
    const nextList = vehiclesByCategory[tab];
    setVehicleId(nextList[0]?.vehicleId || "");
    setFormItems(buildChecklistFormItems(categoryTemplates[tab], tab));
    setAddItemError("");
    setPhotoActionError("");
    setMileageError("");
    setShowAddItemForm(false);
    setShowModalSectionConfig(false);
    if (tab === "trailer") {
      setMileageKm("");
    }
  };

  const openNewChecklistModal = (preferredCategory?: PreStartVehicleCategoryKey) => {
    const freshTemplates = loadCategoryChecklistTemplates();
    setCategoryTemplates(freshTemplates);
    const freshSections = loadDieselSections();
    setDieselSections(freshSections);

    const targetCategory: PreStartVehicleCategoryKey =
      preferredCategory || (activePageTab !== "all" ? activePageTab : "diesel_tractor");
    setModalCategoryTab(targetCategory);
    setVehicleId(vehiclesByCategory[targetCategory][0]?.vehicleId || "");
    setFormItems(buildChecklistFormItems(freshTemplates[targetCategory], targetCategory));
    setShift(formatMorningShiftWithTime());
    setInspectionDate(new Date().toISOString().slice(0, 10));
    setMileageKm("");
    setMileageError("");
    setOperatingHours("");
    setShowAddItemForm(false);
    setShowModalSectionConfig(false);
    setNewItemThai("");
    setNewItemEnglish("");
    setNewItemSectionId(
      inferDieselSectionByOrder(freshTemplates.diesel_tractor.length + 1, freshSections)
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

  const handleAddChecklistItem = () => {
    if (isCompressingImage) return;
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
    const resolvedDieselSec =
      modalCategoryTab === "diesel_tractor" ? newItemSectionId : undefined;
    const newChecklistItem: ChecklistItem = {
      id: newId,
      categoryThai: thai,
      categoryEnglish: criteriaText,
      status: "Pass",
      imageUrl: safePhoto,
      isCustom: true,
      sectionId: resolvedDieselSec,
    };

    setFormItems((prev) => [...prev, newChecklistItem]);

    if (saveAsTemplateItem) {
      updateCategoryTemplate(modalCategoryTab, (prevCatItems) => {
        const alreadyInTemplate = prevCatItems.some(
          (t) => t.categoryThai.trim().toLowerCase() === thai.toLowerCase()
        );
        if (alreadyInTemplate) return prevCatItems;
        return [
          ...prevCatItems,
          {
            id: newId,
            orderNo: prevCatItems.length + 1,
            categoryThai: thai,
            categoryEnglish: criteriaText,
            criteriaLines: [criteriaText],
            imageUrl: safePhoto,
            isCustom: true,
            sectionId: resolvedDieselSec,
          },
        ];
      });
    }

    resetAddItemForm(true);
  };

  const handleRemoveChecklistItem = (itemId: string) => {
    setAddItemError("");
    setPhotoActionError("");
    setFormItems((prev) => prev.filter((item) => item.id !== itemId));
    updateCategoryTemplate(modalCategoryTab, (prevCatItems) =>
      prevCatItems.filter((item) => item.id !== itemId)
    );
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
    const currentShiftValue = formatMorningShiftWithTime(new Date());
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
        if (modalCategoryTab === "diesel_tractor") {
          const secKey = resolveDieselItemSection(item, idx, dieselSections);
          const secMeta = dieselSections.find((s) => s.id === secKey);
          return {
            ...item,
            sectionId: secKey,
            sectionTitle: secMeta?.title,
          };
        }
        return { ...item };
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
    <div className="pre-start-inspection">
      {pmMileageNotice && (
        <div
          className={`mb-3 px-4 py-2.5 rounded-lg border text-xs font-semibold flex items-center justify-between gap-3 ${
            pmMileageNotice.includes("ครบรอบที่ต้องทำ PM แล้ว")
              ? "bg-amber-50 border-amber-300 text-amber-800 dark:bg-amber-950/50 dark:border-amber-700 dark:text-amber-200"
              : "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {pmMileageNotice.includes("ครบรอบที่ต้องทำ PM แล้ว") ? (
              <AlertTriangle size={15} />
            ) : (
              <CheckCircle2 size={15} />
            )}
            {pmMileageNotice}
          </span>
          <button
            type="button"
            onClick={() => setPmMileageNotice(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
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

      {/* Top Header */}
      <div className="prestart-header-card mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-5 py-3 dark:border-[#1e3a5f] dark:bg-[#0d1d35]">
        <div>
          <div className="prestart-modal-title text-base font-bold text-[#1e3648] dark:text-slate-100">
            {activePageTab === "all"
              ? "ประวัติตรวจเช็ครถประจำวัน"
              : `ตรวจเช็ครถประจำวัน — ${VEHICLE_CATEGORY_MAP[activePageTab].label} (${activePageGuideTemplate.length} รายการ)`}
          </div>
          <div className="prestart-modal-sub mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Pre-Start Safety Inspection Checklist · บันทึกผลตรวจพร้อมเลขไมล์เชื่อมโยงรอบ PM อัตโนมัติ (แยกชุดหัวข้อและรูปภาพตามชนิดรถอิสระ)
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isClampPageTab && (
            <button
              type="button"
              className="button secondary whitespace-nowrap shrink-0"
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
              <ImageIcon size={14} /> ดูผังภาพต้นฉบับ
            </button>
          )}
          <button
            type="button"
            className="button primary whitespace-nowrap shrink-0"
            onClick={() => openNewChecklistModal()}
          >
            <Plus size={14} />{" "}
            {activePageTab === "all"
              ? `ตรวจสภาพรถ (${categoryTemplates.diesel_tractor.length} รายการ)`
              : `ตรวจสภาพ${VEHICLE_CATEGORY_MAP[activePageTab].label} (${activePageGuideTemplate.length} รายการ)`}
          </button>
        </div>
      </div>

      {/* Separated 5-Category Vehicle Tabs Bar */}
      <div className="mb-4 flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-white p-2 dark:border-[#1e3a5f] dark:bg-[#0d1d35]">
        <button
          type="button"
          onClick={() => setActivePageTab("all")}
          className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activePageTab === "all"
              ? "border-[#0b2a5b] bg-[#0b2a5b] text-white shadow-sm dark:border-sky-500 dark:bg-sky-600"
              : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-200 dark:hover:bg-[#112645]"
          }`}
        >
          <History size={14} />
          <span>ประวัติตรวจเช็ครถประจำวัน</span>
          <span className="font-mono text-[10px] opacity-80">({inspections.length})</span>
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
              onClick={() => setActivePageTab(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? tab.activeTabClass
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-200 dark:hover:bg-[#112645]"
              }`}
              title={`${tab.label} · หัวข้อตรวจเช็ค ${templateItemCount} รายการ · มีรถในกลุ่ม ${unitCount} คัน · ผลตรวจ ${recordCount} รายการ`}
            >
              {renderCategoryIcon(tab.key, 14)}
              <span>{tab.label}</span>
              <span className="font-mono text-[10px] opacity-80">({templateItemCount})</span>
            </button>
          );
        })}

        {activePageTab !== "all" && (
          <button
            type="button"
            onClick={() => openNewChecklistModal(activePageTab)}
            className="ml-auto inline-flex items-center gap-1 rounded-md border border-sky-300 bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-700 transition-colors hover:bg-sky-100 whitespace-nowrap shrink-0 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-300 cursor-pointer"
          >
            <Plus size={13} /> บันทึกตรวจ {VEHICLE_CATEGORY_MAP[activePageTab].label}
          </button>
        )}
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid mb-4">
        <div className="kpi" style={{ borderTopColor: "#10b981" }}>
          <div className="kpi-label">Passed Safety Inspection</div>
          <div className="kpi-value font-mono tabular-nums" style={{ color: "#10b981" }}>
            {passedCount}
          </div>
        </div>

        <div className="kpi" style={{ borderTopColor: "#ef4444" }}>
          <div className="kpi-label">Grounded / Needs Maintenance</div>
          <div className="kpi-value font-mono tabular-nums" style={{ color: "#ef4444" }}>
            {groundedCount}
          </div>
        </div>

        <div className="kpi" style={{ borderTopColor: "#f59e0b" }}>
          <div className="kpi-label">Service Interval Alert (250km/250h)</div>
          <div className="kpi-value font-mono tabular-nums" style={{ color: "#d97706" }}>
            {tabScopedInspections.filter((i) => (i.mileageKm ?? i.operatingHours) >= 250).length}{" "}
            Units
          </div>
        </div>

        <div className="kpi" style={{ borderTopColor: "#087eaf" }}>
          <div className="kpi-label">Total Daily Checklists</div>
          <div className="kpi-value font-mono tabular-nums" style={{ color: "#087eaf" }}>
            {tabScopedInspections.length}
          </div>
        </div>
      </div>

      {/* Visual Daily Pre-Start Inspection Guide Grid (Per-Category Isolated Checklist & Photos) */}
      {activePageTab !== "all" && (
        <section className="panel mb-4 overflow-hidden">
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-white ${
            isEvPageTab
              ? "bg-emerald-800 dark:bg-emerald-950"
              : isTrailerPageTab
              ? "bg-amber-700 dark:bg-amber-950"
              : isForkliftPageTab
              ? "bg-indigo-800 dark:bg-indigo-950"
              : isClampPageTab
              ? "bg-purple-800 dark:bg-purple-950"
              : "bg-[#0b2a5b] dark:bg-[#0a234c]"
          }`}
        >
          <div className="flex flex-wrap items-center gap-2 text-sm font-bold tracking-tight">
            <span>
              จุดตรวจสอบประจำวัน (ก่อนใช้งานทุกครั้ง) — {VEHICLE_CATEGORY_MAP[activePageTab].label}
            </span>
            <span
              className={`text-xs font-normal ${
                isEvPageTab
                  ? "text-emerald-200"
                  : isTrailerPageTab
                  ? "text-amber-100"
                  : isForkliftPageTab
                  ? "text-indigo-200"
                  : isClampPageTab
                  ? "text-purple-200"
                  : "text-sky-200"
              }`}
            >
              · {activePageGuideTemplate.length} รายการที่กำหนดเฉพาะชนิดรถนี้
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {activePageTab === "diesel_tractor" && (
              <button
                type="button"
                onClick={() => {
                  setShowVisualGuide(true);
                  setShowGuideSectionConfig((prev) => !prev);
                }}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showGuideSectionConfig
                    ? "border-sky-300 bg-sky-500/80"
                    : "border-white/30 bg-white/10 hover:bg-white/20"
                }`}
                title="กำหนดหัวข้อหลักและช่วงลำดับหัวข้อย่อย (1-17 / 18-21 / 22-27)"
              >
                <SlidersHorizontal size={12} /> ตั้งค่าหัวข้อหลัก (3 กลุ่ม)
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setShowVisualGuide(true);
                if (!showGuideAddForm && activePageTab === "diesel_tractor") {
                  setGuideItemSectionId(
                    inferDieselSectionByOrder(activePageGuideTemplate.length + 1, dieselSections)
                  );
                }
                setShowGuideAddForm((prev) => !prev);
                setGuideAddError("");
              }}
              className="inline-flex items-center gap-1 rounded-md border border-white/30 bg-white/15 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-white/25 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus size={13} /> เพิ่มหัวข้อ/รูปตรวจเช็ค
            </button>
            {activePageGuideTemplate.length > 0 && (
              <button
                type="button"
                onClick={() => handleClearCategoryChecklist(activePageTab)}
                className="inline-flex items-center gap-1 rounded-md border border-white/25 px-2.5 py-1 text-xs font-medium text-white/90 transition-colors hover:bg-rose-600/80 hover:border-rose-400 whitespace-nowrap shrink-0 cursor-pointer"
                title={`ลบหัวข้อตรวจเช็คทั้งหมดของ ${VEHICLE_CATEGORY_MAP[activePageTab].label} (ไม่กระทบชนิดรถอื่น)`}
              >
                <Trash2 size={12} /> ล้างทั้งหมด
              </button>
            )}
            {getDefaultChecklistTemplateForCategory(activePageTab).length > 0 && (
              <button
                type="button"
                onClick={() => handleRestoreCategoryDefaults(activePageTab)}
                className="inline-flex items-center gap-1 rounded-md border border-white/25 px-2.5 py-1 text-xs font-medium text-white/90 transition-colors hover:bg-white/15 whitespace-nowrap shrink-0 cursor-pointer"
                title={`กู้คืนชุดมาตรฐานเฉพาะ ${VEHICLE_CATEGORY_MAP[activePageTab].label}`}
              >
                <RotateCcw size={12} /> คืนค่ามาตรฐาน
              </button>
            )}
            <button
              type="button"
              onClick={() => openNewChecklistModal(activePageTab)}
              className={`rounded-md px-3 py-1 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isEvPageTab
                  ? "bg-emerald-600 hover:bg-emerald-500"
                  : isTrailerPageTab
                  ? "bg-amber-500 hover:bg-amber-400"
                  : isForkliftPageTab
                  ? "bg-indigo-600 hover:bg-indigo-500"
                  : isClampPageTab
                  ? "bg-purple-600 hover:bg-purple-500"
                  : "bg-sky-500 hover:bg-sky-400"
              }`}
            >
              เริ่มบันทึกตรวจเช็ค ({activePageGuideTemplate.length} ข้อ)
            </button>
            <button
              type="button"
              onClick={() => setShowVisualGuide((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-md border border-white/25 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {showVisualGuide ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              {showVisualGuide
                ? "ย่อคู่มือภาพ"
                : `แสดงคู่มือภาพ (${activePageGuideTemplate.length})`}
            </button>
          </div>
        </div>

        {photoActionError && (
          <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
            {photoActionError}
          </div>
        )}

        {showVisualGuide && (
          <>
            {/* Diesel Tractor Main Section Configuration Panel (Visual Guide) */}
            {activePageTab === "diesel_tractor" && showGuideSectionConfig && (
              <div className="border-b border-sky-200 bg-sky-50/70 p-4 dark:border-sky-900 dark:bg-[#09182f]">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#0b2a5b] dark:text-sky-200">
                      ตั้งค่าหัวข้อหลักและช่วงลำดับหัวข้อย่อย — รถหัวลากดีเซล
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400">
                      ปรับชื่อกลุ่มหลักหรือช่วงลำดับเริ่มต้น–สิ้นสุดได้ตามต้องการ และสามารถย้าย/สลับลำดับหัวข้อย่อยได้บนการ์ดแต่ละรายการ
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowGuideSectionConfig(false)}
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label="ปิดหน้าต่างตั้งค่าหัวข้อหลัก"
                  >
                    <X size={15} />
                  </button>
                </div>

                <div className="space-y-2">
                  {dieselSections.map((sec, idx) => (
                    <div
                      key={sec.id}
                      className="grid grid-cols-1 items-center gap-2 rounded-md border border-slate-200 bg-white p-2.5 sm:grid-cols-12 dark:border-[#1e3a5f] dark:bg-[#0d1d35]"
                    >
                      <div className="sm:col-span-7">
                        <label className="mb-0.5 block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          ชื่อหัวข้อหลักที่ {idx + 1}
                        </label>
                        <input
                          type="text"
                          value={sec.title}
                          onChange={(e) =>
                            handleUpdateDieselSectionConfig(sec.id, { title: e.target.value })
                          }
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold outline-none dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-100"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-0.5 block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          ลำดับเริ่มต้น
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={sec.startOrder}
                          onChange={(e) =>
                            handleUpdateDieselSectionConfig(sec.id, {
                              startOrder: Number(e.target.value),
                            })
                          }
                          className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs outline-none dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-100"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="mb-0.5 block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          ถึงลำดับที่
                        </label>
                        <input
                          type="number"
                          min={sec.startOrder}
                          value={sec.endOrder}
                          onChange={(e) =>
                            handleUpdateDieselSectionConfig(sec.id, {
                              endOrder: Number(e.target.value),
                            })
                          }
                          className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs outline-none dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-100"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleResetDieselSections}
                    className="button secondary whitespace-nowrap shrink-0 !px-2.5 !py-1 !text-[11px]"
                  >
                    <RotateCcw size={12} /> คืนค่าเริ่มต้น (1–17 / 18–21 / 22–27)
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyDieselSectionRanges}
                    className="button primary whitespace-nowrap shrink-0 !px-3 !py-1 !text-[11px]"
                  >
                    <Check size={12} /> จัดกลุ่มหัวข้อตามช่วงลำดับที่กำหนด
                  </button>
                </div>
              </div>
            )}

            {showGuideAddForm && (
              <div className="border-b border-slate-200 bg-slate-50/90 p-4 dark:border-[#1e3a5f] dark:bg-[#091529]">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    เพิ่มหัวข้อและรูปภาพตรวจเช็คเฉพาะ "{VEHICLE_CATEGORY_MAP[activePageTab].label}" (ไม่แสดงในชนิดรถอื่น)
                  </span>
                  <button
                    type="button"
                    onClick={() => resetGuideAddForm(true)}
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label="ปิดฟอร์มเพิ่มหัวข้อ"
                  >
                    <X size={15} />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {activePageTab === "diesel_tractor" && (
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        หัวข้อหลักที่สังกัด (รถหัวลากดีเซล) *
                      </label>
                      <select
                        value={guideItemSectionId}
                        onChange={(e) => setGuideItemSectionId(e.target.value as DieselSectionKey)}
                        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold outline-none dark:border-[#1e3a5f] dark:bg-[#0d1d35] dark:text-slate-100"
                      >
                        {dieselSections.map((sec) => (
                          <option key={sec.id} value={sec.id}>
                            หัวข้อหลักที่ {sec.title} (ลำดับที่ {sec.startOrder}–{sec.endOrder})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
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
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none dark:border-[#1e3a5f] dark:bg-[#0d1d35] dark:text-slate-100"
                      autoFocus
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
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
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none dark:border-[#1e3a5f] dark:bg-[#0d1d35] dark:text-slate-100"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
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
                      <div className="flex flex-wrap items-center gap-3 rounded-md border border-slate-200 bg-white p-2 dark:border-[#1e3a5f] dark:bg-[#0d1d35]">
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
                          className="h-16 w-24 shrink-0 overflow-hidden rounded border border-slate-200 cursor-zoom-in dark:border-[#1e3a5f]"
                        >
                          <img
                            src={guideItemImageUrl}
                            alt="ตัวอย่างรูปภาพประกอบ"
                            className="h-full w-full object-cover"
                          />
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {guideItemImageName || "รูปภาพประกอบที่อัพโหลด"}
                          </div>
                          <div className="mt-0.5 text-[11px] text-emerald-600 dark:text-emerald-400">
                            พร้อมบันทึกเฉพาะ "{VEHICLE_CATEGORY_MAP[activePageTab].label}"
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => guidePhotoInputRef.current?.click()}
                            disabled={isCompressingGuideImage}
                            className="button secondary whitespace-nowrap shrink-0 !px-2.5 !py-1 !text-[11px]"
                          >
                            <Upload size={12} /> เปลี่ยนรูป
                          </button>
                          <button
                            type="button"
                            onClick={handleClearGuideItemImage}
                            disabled={isCompressingGuideImage}
                            className="inline-flex items-center gap-1 rounded border border-rose-200 bg-white px-2 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-rose-800 dark:bg-[#0d1d35] dark:text-rose-400 cursor-pointer"
                          >
                            <Trash2 size={12} /> ลบรูป
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => guidePhotoInputRef.current?.click()}
                        disabled={isCompressingGuideImage}
                        className="flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-slate-300 bg-white px-3 py-2.5 text-xs text-slate-600 transition hover:border-sky-400 hover:bg-sky-50/50 hover:text-sky-700 disabled:cursor-wait disabled:opacity-60 dark:border-[#1e3a5f] dark:bg-[#0d1d35] dark:text-slate-300 cursor-pointer"
                      >
                        <Upload size={15} className="shrink-0 text-sky-600 dark:text-sky-400" />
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
                  <div className="mt-2 text-[11px] font-semibold text-rose-600">{guideAddError}</div>
                )}

                <div className="mt-3 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => resetGuideAddForm(true)}
                    className="button secondary whitespace-nowrap shrink-0 !px-2.5 !py-1 !text-[11px]"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddGuideChecklistItem(activePageTab)}
                    disabled={isCompressingGuideImage}
                    className="button primary whitespace-nowrap shrink-0 !px-3 !py-1 !text-[11px] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Check size={12} /> บันทึกหัวข้อเข้าชุด {VEHICLE_CATEGORY_MAP[activePageTab].label}
                  </button>
                </div>
              </div>
            )}

            {activePageTab === "diesel_tractor" ? (
              <div className="space-y-4 bg-slate-50/60 p-3 dark:bg-[#091529]">
                {dieselSections.map((sec) => {
                  const sectionItems = activePageGuideTemplate
                    .map((item, idx) => ({ item, idx }))
                    .filter(
                      ({ item, idx }) =>
                        resolveDieselItemSection(item, idx, dieselSections) === sec.id
                    );
                  const headerTone =
                    sec.id === "before_use"
                      ? "border-sky-200 bg-sky-50 text-[#0b2a5b] dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200"
                      : sec.id === "after_start"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                      : "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200";

                  return (
                    <div
                      key={sec.id}
                      className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-[#1e3a5f] dark:bg-[#0d1d35]"
                    >
                      <div
                        className={`flex flex-wrap items-center justify-between gap-2 border-b px-3.5 py-2 ${headerTone}`}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold">หัวข้อหลักที่ {sec.title}</span>
                          <span className="rounded border border-current/25 bg-white/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold dark:bg-black/20">
                            ลำดับที่ {sec.startOrder}–{sec.endOrder}
                          </span>
                          <span className="font-mono text-[11px] opacity-80">
                            · {sectionItems.length} รายการ
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setGuideItemSectionId(sec.id);
                            setShowGuideAddForm(true);
                            setGuideAddError("");
                          }}
                          className="inline-flex items-center gap-1 rounded border border-current/25 bg-white/80 px-2 py-0.5 text-[11px] font-semibold transition hover:bg-white dark:bg-black/20 dark:hover:bg-black/35 cursor-pointer"
                        >
                          <Plus size={11} /> เพิ่มในกลุ่มนี้
                        </button>
                      </div>

                      {sectionItems.length === 0 ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 dark:text-slate-400">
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
                            className="button secondary whitespace-nowrap shrink-0 !px-2.5 !py-1 !text-[11px]"
                          >
                            <Plus size={12} /> เพิ่มหัวข้อย่อย
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 divide-x divide-y divide-slate-200 bg-white sm:grid-cols-3 lg:grid-cols-4 dark:divide-[#1e3a5f] dark:bg-[#0d1d35]">
                          {sectionItems.map(({ item, idx }, posInSection) => {
                            const itemId = item.id || `diesel_tractor-${idx}`;
                            return (
                              <div
                                key={itemId}
                                className="flex flex-col p-3 transition-colors hover:bg-slate-50/80 dark:hover:bg-[#112645]"
                              >
                                <div className="mb-2 flex items-start justify-between gap-1.5">
                                  <div className="min-w-0 text-xs font-bold text-slate-900 dark:text-slate-100">
                                    {item.categoryThai}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRemoveGuideChecklistItem("diesel_tractor", itemId)
                                    }
                                    title={`ลบหัวข้อ "${item.categoryThai}" ออกจาก รถหัวลากดีเซล`}
                                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-200 text-slate-400 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-[#1e3a5f] cursor-pointer"
                                    aria-label={`ลบหัวข้อ ${item.categoryThai}`}
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </div>

                                {item.imageUrl ? (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewItem(item)}
                                    className="mb-2 block w-full overflow-hidden rounded-md border border-slate-200 dark:border-[#22406d] cursor-zoom-in group"
                                    title={`คลิกเพื่อขยายภาพ ${item.categoryThai}`}
                                  >
                                    <InspectionThumb
                                      src={item.imageUrl}
                                      alt={item.categoryThai}
                                      className="aspect-[4/3] w-full transition-transform duration-200 group-hover:scale-[1.03]"
                                    />
                                  </button>
                                ) : (
                                  <div className="mb-2 overflow-hidden rounded-md border border-slate-200 dark:border-[#22406d]">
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
                                    onClick={() => triggerEditItemPhoto("diesel_tractor", itemId)}
                                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-50 dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-300 cursor-pointer"
                                  >
                                    <Upload size={10} /> {item.imageUrl ? "เปลี่ยนรูป" : "เพิ่มรูป"}
                                  </button>
                                  {item.imageUrl && (
                                    <button
                                      type="button"
                                      disabled={isUpdatingItemPhoto}
                                      onClick={() =>
                                        handleClearTemplateItemPhoto("diesel_tractor", itemId)
                                      }
                                      className="inline-flex items-center gap-1 rounded border border-rose-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900 dark:bg-[#091529] dark:text-rose-400 cursor-pointer"
                                    >
                                      <Trash2 size={10} /> ลบรูป
                                    </button>
                                  )}
                                </div>

                                <div className="mb-2 space-y-0.5 text-[11px] leading-snug text-slate-700 dark:text-slate-300">
                                  {(item.criteriaLines || [item.categoryEnglish])
                                    .filter(Boolean)
                                    .map((line, i) => (
                                      <div key={i} className="flex items-start gap-1.5">
                                        <span className="mt-0.5 font-bold text-emerald-600 dark:text-emerald-400">
                                          •
                                        </span>
                                        <span>{line}</span>
                                      </div>
                                    ))}
                                </div>

                                {/* Section Reassignment & Order Swap Controls */}
                                <div className="mt-auto flex items-center gap-1 border-t border-slate-100 pt-2 dark:border-[#1e3a5f]">
                                  <select
                                    value={sec.id}
                                    onChange={(e) =>
                                      handleChangeDieselItemSection(
                                        itemId,
                                        e.target.value as DieselSectionKey
                                      )
                                    }
                                    title="ย้ายหัวข้อหลัก"
                                    className="min-w-0 flex-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 outline-none dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-200"
                                  >
                                    {dieselSections.map((s) => (
                                      <option key={s.id} value={s.id}>
                                        {s.title}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    disabled={posInSection === 0}
                                    onClick={() => handleMoveDieselItem(itemId, "up")}
                                    title="เลื่อนขึ้น"
                                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-slate-200 text-slate-500 hover:bg-slate-100 disabled:opacity-35 dark:border-[#1e3a5f] dark:text-slate-300 cursor-pointer"
                                  >
                                    <ArrowUp size={10} />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={posInSection === sectionItems.length - 1}
                                    onClick={() => handleMoveDieselItem(itemId, "down")}
                                    title="เลื่อนลง"
                                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-slate-200 text-slate-500 hover:bg-slate-100 disabled:opacity-35 dark:border-[#1e3a5f] dark:text-slate-300 cursor-pointer"
                                  >
                                    <ArrowDown size={10} />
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
            ) : activePageGuideTemplate.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2.5 bg-white px-6 py-10 text-center dark:bg-[#0d1d35]">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-[#10203a] dark:text-slate-500">
                  {renderCategoryIcon(activePageTab, 20)}
                </div>
                <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  ยังไม่มีหัวข้อตรวจเช็คสำหรับ "{VEHICLE_CATEGORY_MAP[activePageTab].label}" (0 รายการ)
                </div>
                <div className="max-w-md text-xs text-slate-500 dark:text-slate-400">
                  แต่ละชนิดรถใช้ข้อมูลหัวข้อและรูปภาพแยกกันอิสระ ไม่ดึงข้อมูลจากชนิดรถอื่นมาแสดง สามารถเพิ่มหัวข้อและรูปภาพเฉพาะของ "{VEHICLE_CATEGORY_MAP[activePageTab].label}" ได้ทันที
                </div>
                <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowGuideAddForm(true)}
                    className="button primary whitespace-nowrap shrink-0"
                  >
                    <Plus size={14} /> เพิ่มหัวข้อ/รูปตรวจเช็ค ({VEHICLE_CATEGORY_MAP[activePageTab].label})
                  </button>
                  {getDefaultChecklistTemplateForCategory(activePageTab).length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleRestoreCategoryDefaults(activePageTab)}
                      className="button secondary whitespace-nowrap shrink-0"
                    >
                      <RotateCcw size={13} /> โหลดชุดมาตรฐาน ({getDefaultChecklistTemplateForCategory(activePageTab).length} รายการ)
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div
                className={`grid grid-cols-2 divide-x divide-y divide-slate-200 bg-white sm:grid-cols-3 ${
                  isEvPageTab ? "lg:grid-cols-3" : "lg:grid-cols-4"
                } dark:divide-[#1e3a5f] dark:bg-[#0d1d35]`}
              >
                {activePageGuideTemplate.map((item, idx) => {
                  const itemId = item.id || `${activePageTab}-${idx}`;
                  return (
                    <div
                      key={itemId}
                      className="flex flex-col p-3 transition-colors hover:bg-slate-50/80 dark:hover:bg-[#112645]"
                    >
                      <div className="mb-2 flex items-start justify-between gap-1.5">
                        <div className="min-w-0 text-xs font-bold text-slate-900 dark:text-slate-100">
                          {item.categoryThai}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveGuideChecklistItem(activePageTab, itemId)}
                          title={`ลบหัวข้อ "${item.categoryThai}" ออกจาก ${VEHICLE_CATEGORY_MAP[activePageTab].label}`}
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-200 text-slate-400 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-[#1e3a5f] cursor-pointer"
                          aria-label={`ลบหัวข้อ ${item.categoryThai}`}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>

                      {item.imageUrl ? (
                        <button
                          type="button"
                          onClick={() => setPreviewItem(item)}
                          className="mb-2 block w-full overflow-hidden rounded-md border border-slate-200 dark:border-[#22406d] cursor-zoom-in group"
                          title={`คลิกเพื่อขยายภาพ ${item.categoryThai}`}
                        >
                          <InspectionThumb
                            src={item.imageUrl}
                            alt={item.categoryThai}
                            className="aspect-[4/3] w-full transition-transform duration-200 group-hover:scale-[1.03]"
                          />
                        </button>
                      ) : (
                        <div className="mb-2 overflow-hidden rounded-md border border-slate-200 dark:border-[#22406d]">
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
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-50 dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-300 cursor-pointer"
                        >
                          <Upload size={10} /> {item.imageUrl ? "เปลี่ยนรูป" : "เพิ่มรูป"}
                        </button>
                        {item.imageUrl && (
                          <button
                            type="button"
                            disabled={isUpdatingItemPhoto}
                            onClick={() => handleClearTemplateItemPhoto(activePageTab, itemId)}
                            className="inline-flex items-center gap-1 rounded border border-rose-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900 dark:bg-[#091529] dark:text-rose-400 cursor-pointer"
                          >
                            <Trash2 size={10} /> ลบรูป
                          </button>
                        )}
                      </div>

                      <div className="mt-auto space-y-0.5 text-[11px] leading-snug text-slate-700 dark:text-slate-300">
                        {(item.criteriaLines || [item.categoryEnglish]).filter(Boolean).map((line, i) => (
                          <div key={i} className="flex items-start gap-1.5">
                            <span className="mt-0.5 font-bold text-emerald-600 dark:text-emerald-400">
                              •
                            </span>
                            <span>{line}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
        </section>
      )}

      {/* Main Table Section */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <div className="panel-title">
              {activePageTab === "all"
                ? "ประวัติตรวจเช็ครถประจำวัน (Pre-Start Inspection Records)"
                : "Pre-Start Inspection Records Register"}
            </div>
          </div>
        </div>

        {/* Toolbar & Filter */}
        <div className="prestart-filterbar flex flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-[#1e3a5f] dark:bg-[#0a1628]">
          <div className="relative min-w-[240px] flex-1">
            <Search
              size={14}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Search by ID, vehicle, operator name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="prestart-form-input h-[35px] w-full rounded-md border border-slate-300 bg-white pl-8 pr-3 text-xs outline-none dark:border-[#1e3a5f] dark:bg-[#0d1d35] dark:text-slate-100"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter size={14} className="text-slate-500" />
            <span className="prestart-modal-label text-xs font-semibold text-slate-600 dark:text-slate-300">
              Inspection Result:
            </span>
            <select
              value={resultFilter}
              onChange={(e) => setResultFilter(e.target.value)}
              className="prestart-form-select h-[35px] rounded-md border border-slate-300 bg-white px-2.5 text-xs dark:border-[#1e3a5f] dark:bg-[#0d1d35] dark:text-slate-100"
            >
              <option value="All">All Results</option>
              <option value="Passed">Passed (พร้อมใช้งาน)</option>
              <option value="Grounded">Grounded (งดใช้ชั่วคราว)</option>
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Inspection ID &amp; Date</th>
                <th>Vehicle &amp; Mileage (เลขไมล์)</th>
                <th>Operator &amp; Shift</th>
                <th>Checklist Summary</th>
                <th>Overall Safety Clearance</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredInspections.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-slate-500">
                    No safety inspection records found matching your criteria.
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
                  return (
                    <tr key={ins.id}>
                      <td>
                        <span className="code font-mono font-bold">{ins.id}</span>
                        <div className="prestart-modal-sub mt-0.5 font-mono tabular-nums text-[10px] text-slate-500">
                          {ins.inspectionDate}
                        </div>
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="prestart-modal-val font-bold text-[#1e3648] dark:text-slate-100">
                            {ins.vehicleId}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${insCatMeta.badgeClass}`}
                          >
                            {insCatMeta.label}
                          </span>
                        </div>
                        <div className="prestart-modal-sub mt-0.5 font-mono tabular-nums text-[11px] font-semibold text-[#087eaf] dark:text-sky-400">
                          {insCat === "trailer" && !(ins.mileageKm ?? ins.operatingHours)
                            ? "หางลาก (ไม่ใช้เลขไมล์)"
                            : `เลขไมล์: ${(ins.mileageKm ?? ins.operatingHours ?? 0).toLocaleString()} กม.`}
                          {ins.operatingHours && ins.operatingHours !== ins.mileageKm
                            ? ` · ${ins.operatingHours.toLocaleString()} ชม.`
                            : ""}
                        </div>
                      </td>
                      <td>
                        <div className="prestart-modal-val font-semibold text-slate-700 dark:text-slate-200">
                          {ins.operatorName}
                        </div>
                        <div className="prestart-modal-sub text-[10px] text-slate-500">
                          {ins.shift}
                        </div>
                      </td>
                      <td>
                        <div className="prestart-modal-val font-mono tabular-nums text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                          {passCount} / {checkedTotal} รายการปกติ
                          {naCount > 0 ? (
                            <span className="ml-1 text-[10px] font-normal text-slate-500">
                              (ไม่เกี่ยว {naCount})
                            </span>
                          ) : null}
                        </div>
                        {failCount > 0 && (
                          <div className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                            พบรายการชำรุด {failCount} จุด
                          </div>
                        )}
                      </td>
                      <td>
                        <span
                          className="status"
                          style={{
                            background: ins.overallResult.includes("Passed")
                              ? "#dcfce7"
                              : "#fee2e2",
                            color: ins.overallResult.includes("Passed") ? "#15803d" : "#b91c1c",
                            border: `1px solid ${ins.overallResult.includes("Passed") ? "#86efac" : "#fca5a5"}`,
                          }}
                        >
                          {ins.overallResult}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="button secondary whitespace-nowrap shrink-0 !px-2.5 !py-1 !text-[11px]"
                          onClick={() => setSelectedInspection(ins)}
                        >
                          <FileText size={12} /> View Checklist
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="prestart-filterbar flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] text-slate-500 dark:border-[#1e3a5f] dark:bg-[#0a1628] dark:text-slate-400">
          <span className="prestart-modal-sub font-mono tabular-nums">
            Showing {filteredInspections.length} of {tabScopedInspections.length} pre-start safety
            checklists
            {activePageTab !== "all" ? ` (${VEHICLE_CATEGORY_MAP[activePageTab].label})` : ""}.
          </span>
          <span className="prestart-modal-sub">WMS Material Handling · Pre-Start Inspection</span>
        </div>
      </section>

      {/* Single Inspection Item Full-Size Image Lightbox */}
      {previewItem && previewItem.imageUrl && (
        <div
          className="prestart-modal-backdrop fixed inset-0 z-[1060] flex items-center justify-center bg-slate-900/80 p-4"
          onMouseDown={() => setPreviewItem(null)}
        >
          <div
            className="prestart-modal-card flex max-h-[92vh] w-full max-w-[680px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-[#1e3a5f] dark:bg-[#0d1d35]"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="prestart-modal-header flex items-center justify-between border-b border-slate-200 bg-[#0b2a5b] px-5 py-3 text-white dark:border-[#1e3a5f]">
              <div className="text-sm font-bold">{previewItem.categoryThai}</div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="rounded p-1 text-sky-100 hover:bg-white/15 cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X size={18} />
              </button>
            </div>
            <div className="overflow-y-auto p-4">
              <img
                src={previewItem.imageUrl}
                alt={previewItem.categoryThai}
                referrerPolicy="no-referrer"
                className="mx-auto max-h-[68vh] w-full rounded-lg border border-slate-200 object-contain bg-slate-950 dark:border-[#1e3a5f]"
              />
              <div className="mt-3 space-y-1 text-xs text-slate-700 dark:text-slate-200">
                {(previewItem.criteriaLines || [previewItem.categoryEnglish]).map((line, idx) => (
                  <div key={idx} className="flex items-start gap-1.5 font-medium">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">•</span>
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Original Reference Poster Modal */}
      {showPosterModal && (
        <div
          className="prestart-modal-backdrop fixed inset-0 z-[1050] flex items-center justify-center bg-slate-900/70 p-4"
          onMouseDown={() => setShowPosterModal(false)}
        >
          <div
            className="prestart-modal-card flex max-h-[92vh] w-full max-w-[920px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-[#1e3a5f] dark:bg-[#0d1d35]"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="prestart-modal-header flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 dark:border-[#1e3a5f] dark:bg-[#0a1628]">
              <div className="prestart-modal-title text-sm font-bold text-slate-900 dark:text-slate-100">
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
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    posterVariant === "standard"
                      ? "border-[#0b2a5b] bg-[#0b2a5b] text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-[#1e3a5f] dark:bg-[#0d1d35] dark:text-slate-300"
                  }`}
                >
                  มาตรฐานทั่วไป (12 ข้อ)
                </button>
                <button
                  type="button"
                  onClick={() => setPosterVariant("ev")}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    posterVariant === "ev"
                      ? "border-emerald-700 bg-emerald-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-[#1e3a5f] dark:bg-[#0d1d35] dark:text-slate-300"
                  }`}
                >
                  หัวลากไฟฟ้า EV (9 ข้อ)
                </button>
                <button
                  type="button"
                  onClick={() => setPosterVariant("trailer")}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    posterVariant === "trailer"
                      ? "border-amber-700 bg-amber-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-[#1e3a5f] dark:bg-[#0d1d35] dark:text-slate-300"
                  }`}
                >
                  หางลาก (11 ข้อ)
                </button>
                <button
                  type="button"
                  onClick={() => setPosterVariant("forklift")}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    posterVariant === "forklift"
                      ? "border-indigo-700 bg-indigo-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-[#1e3a5f] dark:bg-[#0d1d35] dark:text-slate-300"
                  }`}
                >
                  โฟล์คลิฟท์ (12 ข้อ)
                </button>
                <button
                  type="button"
                  onClick={() => setShowPosterModal(false)}
                  className="ml-1 rounded p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <X size={18} />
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
                className="mx-auto max-h-[75vh] w-auto rounded-lg border border-slate-200 dark:border-[#1e3a5f]"
              />
            </div>
          </div>
        </div>
      )}

      {/* New Pre-Start Inspection Modal (Per-Category Isolated Visual Photo Cards) */}
      {isModalOpen && (
        <div className="prestart-modal-backdrop fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/65 p-3 sm:p-5">
          <div className="prestart-modal-card flex max-h-[92vh] w-full max-w-[1080px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-[#1e3a5f] dark:bg-[#0d1d35]">
            <div
              className={`prestart-modal-header flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-3.5 text-white dark:border-[#1e3a5f] ${
                modalCategoryTab === "ev_tractor"
                  ? "bg-emerald-800"
                  : modalCategoryTab === "trailer"
                  ? "bg-amber-700"
                  : modalCategoryTab === "forklift"
                  ? "bg-indigo-800"
                  : modalCategoryTab === "clamp_truck"
                  ? "bg-purple-800"
                  : "bg-[#0b2a5b]"
              }`}
            >
              <div>
                <div className="text-base font-bold">
                  แบบตรวจสอบรถประจำวันก่อนใช้งาน — {activeModalTabMeta.label} ({formItems.length} รายการ)
                </div>
                <div
                  className={`mt-0.5 text-xs ${
                    modalCategoryTab === "ev_tractor"
                      ? "text-emerald-100"
                      : modalCategoryTab === "trailer"
                      ? "text-amber-100"
                      : modalCategoryTab === "forklift"
                      ? "text-indigo-100"
                      : modalCategoryTab === "clamp_truck"
                      ? "text-purple-100"
                      : "text-sky-200"
                  }`}
                >
                  แต่ละชนิดรถใช้หัวข้อตรวจเช็คและรูปภาพแยกกันอิสระ — แก้ไข/เพิ่ม/ลบเฉพาะในหมวดที่เลือก
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-md p-1 text-sky-100 transition-colors hover:bg-white/15 cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X size={20} />
              </button>
            </div>

            {/* 5 Separated Vehicle Type Tabs inside Modal */}
            <div className="shrink-0 border-b border-slate-200 bg-slate-50 px-5 py-2.5 dark:border-[#1e3a5f] dark:bg-[#0a1628]">
              <div className="flex flex-wrap items-center gap-1.5">
                {VEHICLE_CATEGORY_TABS.map((tab) => {
                  const isActive = modalCategoryTab === tab.key;
                  const unitCount = vehiclesByCategory[tab.key].length;
                  const templateItemCount = categoryTemplates[tab.key].length;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => handleSelectModalCategoryTab(tab.key)}
                      title={`${tab.label} · หัวข้อตรวจเช็ค ${templateItemCount} รายการ · รถในกลุ่ม ${unitCount} คัน`}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? tab.activeTabClass
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-[#1e3a5f] dark:bg-[#0d1d35] dark:text-slate-200 dark:hover:bg-[#112645]"
                      }`}
                    >
                      {renderCategoryIcon(tab.key, 14)}
                      <span>{tab.label}</span>
                      <span className="font-mono text-[10px] opacity-80">({templateItemCount})</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                <span>
                  <strong className="text-slate-900 dark:text-slate-100">
                    หมวดที่เลือก: {activeModalTabMeta.label} ({activeModalTabMeta.shortCode})
                  </strong>{" "}
                  · {activeModalTabMeta.helperNote}
                </span>
                <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                  หัวข้อตรวจ: {activeModalTemplate.length} รายการ · รถในแท็บนี้: {modalTabVehicles.length} คัน
                </span>
              </div>
            </div>

            <form
              onSubmit={handleCreateInspection}
              className="flex-1 overflow-y-auto p-5"
            >
              {/* Vehicle & Operator Metadata Inputs */}
              <div className="mb-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="prestart-modal-label mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    เลือกรถในกลุ่ม: {activeModalTabMeta.label} *
                  </label>
                  <select
                    value={vehicleId}
                    onChange={(e) => {
                      setVehicleId(e.target.value);
                      setMileageError("");
                    }}
                    required
                    className="prestart-form-select h-[36px] w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-100"
                  >
                    {modalTabVehicles.length === 0 ? (
                      <option value="">-- ยังไม่มีข้อมูลรถในกลุ่ม {activeModalTabMeta.label} --</option>
                    ) : (
                      <>
                        <option value="">-- เลือกรถในกลุ่ม {activeModalTabMeta.label} --</option>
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
                  <label className="prestart-modal-label mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    ชื่อผู้ตรวจสอบ / พนักงานขับรถ *
                  </label>
                  <input
                    type="text"
                    value={operatorName}
                    onChange={(e) => setOperatorName(e.target.value)}
                    required
                    className="prestart-form-input h-[36px] w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="prestart-modal-label mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    กะการทำงาน (Operation Shift) *
                  </label>
                  <div
                    aria-readonly="true"
                    className="prestart-form-input flex h-[36px] w-full items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 dark:border-[#1e3a5f] dark:bg-[#0d1f3a] dark:text-slate-100"
                  >
                    <Clock size={14} className="shrink-0 text-[#087eaf]" />
                    <span className="font-mono tabular-nums">{shift}</span>
                  </div>
                </div>

                <div>
                  <label className="prestart-modal-label mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    วันที่ตรวจเช็ค (Inspection Date) *
                  </label>
                  <input
                    type="date"
                    value={inspectionDate}
                    onChange={(e) => setInspectionDate(e.target.value)}
                    required
                    className="prestart-form-input h-[36px] w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="prestart-modal-label mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <Gauge size={13} className="mr-1 inline text-[#087eaf]" />
                    {modalCategoryTab === "trailer"
                      ? "เลขไมล์ปัจจุบัน (กม. - ไม่บังคับสำหรับหางลาก)"
                      : "เลขไมล์ปัจจุบัน (กม. / Odometer) *"}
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
                    className={`prestart-form-input h-[36px] w-full rounded-md border bg-white px-2.5 font-mono text-xs dark:bg-[#091529] dark:text-slate-100 ${
                      effectiveMileageError
                        ? "border-rose-500 text-rose-700 ring-1 ring-rose-500/25 focus:border-rose-500 focus:outline-none dark:border-rose-500 dark:text-rose-200"
                        : "border-slate-300 dark:border-[#1e3a5f]"
                    }`}
                  />
                  {effectiveMileageError ? (
                    <p className="mt-1 flex items-start gap-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                      <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                      <span>{effectiveMileageError}</span>
                    </p>
                  ) : previousMileageInfo ? (
                    <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>
                        เลขไมล์ครั้งก่อน:{" "}
                        <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                          {previousMileageInfo.mileageKm.toLocaleString()} กม.
                        </span>
                        {previousMileageInfo.inspectionDate
                          ? ` (${previousMileageInfo.inspectionDate})`
                          : ""}
                      </span>
                      {hasEnteredMileage && !isMileageInvalidNumber && (
                        <span className="font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                          (+{(Math.round(parsedMileageInput) - previousMileageInfo.mileageKm).toLocaleString()} กม.)
                        </span>
                      )}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label className="prestart-modal-label mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    ชั่วโมงการทำงาน (Operating Hours - ถ้ามี)
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="ระบุชั่วโมงทำงาน (ถ้ามี)"
                    value={operatingHours}
                    onChange={(e) => setOperatingHours(e.target.value)}
                    className="prestart-form-input h-[36px] w-full rounded-md border border-slate-300 bg-white px-2.5 font-mono text-xs dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-100"
                  />
                </div>
              </div>

              {/* Per-Category Visual Photo Checklist Section */}
              <div className="prestart-item-box rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-[#1e3a5f] dark:bg-[#091529]">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="prestart-modal-title text-sm font-bold text-slate-900 dark:text-slate-100">
                      จุดตรวจสอบประจำวัน — {activeModalTabMeta.label}
                    </span>
                    <span className="prestart-modal-sub font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                      · {formItems.length} รายการ
                      {formItems.length > 0 ? ` · ปกติ ${passedFormCount}` : ""}
                      {failedFormCount > 0 ? ` · ชำรุด ${failedFormCount}` : ""}
                      {naFormCount > 0 ? ` · ไม่เกี่ยว ${naFormCount}` : ""}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {modalCategoryTab === "diesel_tractor" && (
                      <button
                        type="button"
                        onClick={() => setShowModalSectionConfig((prev) => !prev)}
                        className={`button secondary whitespace-nowrap shrink-0 !px-2.5 !py-1 !text-[11px] ${
                          showModalSectionConfig
                            ? "!border-sky-500 !bg-sky-50 !text-sky-800 dark:!bg-sky-950/60 dark:!text-sky-200"
                            : ""
                        }`}
                        title="กำหนดหัวข้อหลักและช่วงลำดับ (1–17 / 18–21 / 22–27)"
                      >
                        <SlidersHorizontal size={12} /> ตั้งค่าหัวข้อหลัก (3 กลุ่ม)
                      </button>
                    )}
                    {formItems.length > 0 && (failedFormCount > 0 || naFormCount > 0) && (
                      <button
                        type="button"
                        onClick={handleMarkAllPass}
                        className="button secondary whitespace-nowrap shrink-0 !px-2.5 !py-1 !text-[11px]"
                        title="ตั้งทุกรายการเป็นปกติ (Pass)"
                      >
                        <Check size={12} /> ปกติทั้งหมด
                      </button>
                    )}
                    {formItems.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleClearCategoryChecklist(modalCategoryTab)}
                        className="button secondary whitespace-nowrap shrink-0 !px-2.5 !py-1 !text-[11px] !text-rose-600"
                        title={`ลบรายการทั้งหมดของ ${activeModalTabMeta.label} (ไม่กระทบชนิดรถอื่น)`}
                      >
                        <Trash2 size={12} /> ล้างรายการหมวดนี้
                      </button>
                    )}
                    {getDefaultChecklistTemplateForCategory(modalCategoryTab).length > 0 && (
                      <button
                        type="button"
                        onClick={handleResetDefaultChecklist}
                        className="button secondary whitespace-nowrap shrink-0 !px-2.5 !py-1 !text-[11px]"
                        title={`กู้คืนรายการมาตรฐานเฉพาะ ${activeModalTabMeta.label}`}
                      >
                        <RotateCcw size={12} /> คืนค่ามาตรฐาน
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (!showAddItemForm && modalCategoryTab === "diesel_tractor") {
                          setNewItemSectionId(
                            inferDieselSectionByOrder(formItems.length + 1, dieselSections)
                          );
                        }
                        setShowAddItemForm((prev) => !prev);
                        setAddItemError("");
                      }}
                      className="button primary whitespace-nowrap shrink-0 !px-2.5 !py-1 !text-[11px]"
                    >
                      <Plus size={13} /> เพิ่มรายการตรวจสอบ
                    </button>
                  </div>
                </div>

                {/* Diesel Tractor 3-Section Configuration Panel inside Modal */}
                {modalCategoryTab === "diesel_tractor" && showModalSectionConfig && (
                  <div className="mb-4 rounded-md border border-sky-200 bg-sky-50/70 p-3 dark:border-sky-800 dark:bg-[#0d1d35]">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[#0b2a5b] dark:text-sky-200">
                          ตั้งค่าหัวข้อหลักและช่วงลำดับหัวข้อย่อย (รถหัวลากดีเซล)
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400">
                          กำหนดช่วงลำดับเริ่มต้น–สิ้นสุดของแต่ละกลุ่มหลัก หรือสลับกลุ่ม/ลำดับโดยตรงบนการ์ดแต่ละรายการ
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowModalSectionConfig(false)}
                        className="text-slate-400 hover:text-slate-600 cursor-pointer"
                        aria-label="ปิดตั้งค่าหัวข้อหลัก"
                      >
                        <X size={15} />
                      </button>
                    </div>

                    <div className="space-y-2">
                      {dieselSections.map((sec, idx) => (
                        <div
                          key={sec.id}
                          className="grid grid-cols-1 items-center gap-2 rounded border border-slate-200 bg-white p-2 sm:grid-cols-12 dark:border-[#1e3a5f] dark:bg-[#091529]"
                        >
                          <div className="sm:col-span-7">
                            <label className="mb-0.5 block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                              หัวข้อหลักที่ {idx + 1}
                            </label>
                            <input
                              type="text"
                              value={sec.title}
                              onChange={(e) =>
                                handleUpdateDieselSectionConfig(sec.id, { title: e.target.value })
                              }
                              className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold outline-none dark:border-[#1e3a5f] dark:bg-[#0d1d35] dark:text-slate-100"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="mb-0.5 block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                              ลำดับเริ่มต้น
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={sec.startOrder}
                              onChange={(e) =>
                                handleUpdateDieselSectionConfig(sec.id, {
                                  startOrder: Number(e.target.value),
                                })
                              }
                              className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs outline-none dark:border-[#1e3a5f] dark:bg-[#0d1d35] dark:text-slate-100"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="mb-0.5 block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                              ถึงลำดับที่
                            </label>
                            <input
                              type="number"
                              min={sec.startOrder}
                              value={sec.endOrder}
                              onChange={(e) =>
                                handleUpdateDieselSectionConfig(sec.id, {
                                  endOrder: Number(e.target.value),
                                })
                              }
                              className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs outline-none dark:border-[#1e3a5f] dark:bg-[#0d1d35] dark:text-slate-100"
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={handleResetDieselSections}
                        className="button secondary whitespace-nowrap shrink-0 !px-2.5 !py-1 !text-[11px]"
                      >
                        <RotateCcw size={12} /> คืนค่าเริ่มต้น (1–17 / 18–21 / 22–27)
                      </button>
                      <button
                        type="button"
                        onClick={handleApplyDieselSectionRanges}
                        className="button primary whitespace-nowrap shrink-0 !px-3 !py-1 !text-[11px]"
                      >
                        <Check size={12} /> จัดกลุ่มหัวข้อตามช่วงลำดับที่กำหนด
                      </button>
                    </div>
                  </div>
                )}

                {showAddItemForm && (
                  <div className="prestart-item-box mb-4 rounded-md border border-sky-200 bg-white p-3 dark:border-sky-800 dark:bg-[#0d1d35]">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="prestart-item-title text-xs font-bold text-slate-800 dark:text-slate-100">
                        เพิ่มรายการตรวจสอบใหม่เฉพาะ "{activeModalTabMeta.label}"
                      </span>
                      <button
                        type="button"
                        onClick={() => resetAddItemForm(true)}
                        className="text-slate-400 hover:text-slate-600 cursor-pointer"
                        aria-label="ปิดฟอร์มเพิ่มรายการ"
                      >
                        <X size={15} />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {modalCategoryTab === "diesel_tractor" && (
                        <div className="sm:col-span-2">
                          <label className="prestart-modal-label mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            หัวข้อหลักที่สังกัด (รถหัวลากดีเซล) *
                          </label>
                          <select
                            value={newItemSectionId}
                            onChange={(e) =>
                              setNewItemSectionId(e.target.value as DieselSectionKey)
                            }
                            className="prestart-form-select w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold outline-none dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-100"
                          >
                            {dieselSections.map((sec) => (
                              <option key={sec.id} value={sec.id}>
                                หัวข้อหลักที่ {sec.title} (ลำดับที่ {sec.startOrder}–{sec.endOrder})
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div>
                        <label className="prestart-modal-label mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          ชื่อรายการตรวจสอบ (ภาษาไทย) *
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
                          className="prestart-form-input w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-100"
                          autoFocus
                        />
                      </div>

                      <div>
                        <label className="prestart-modal-label mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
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
                          className="prestart-form-input w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-100"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="prestart-modal-label mb-1 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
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
                          <div className="flex flex-wrap items-center gap-3 rounded-md border border-slate-200 bg-slate-50/80 p-2 dark:border-[#1e3a5f] dark:bg-[#091529]">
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
                              className="h-16 w-24 shrink-0 overflow-hidden rounded border border-slate-200 bg-slate-100 cursor-zoom-in dark:border-[#1e3a5f] dark:bg-[#0d1d35]"
                              title="คลิกเพื่อดูภาพขนาดเต็ม"
                            >
                              <img
                                src={newItemImageUrl}
                                alt="ตัวอย่างรูปภาพประกอบ"
                                className="h-full w-full object-cover"
                              />
                            </button>

                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                                {newItemImageName || "รูปภาพประกอบที่อัพโหลด"}
                              </div>
                              <div className="mt-0.5 text-[11px] text-emerald-600 dark:text-emerald-400">
                                อัพโหลดและปรับขนาดภาพเรียบร้อยแล้ว (คลิกที่ภาพเพื่อขยาย)
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => addItemPhotoInputRef.current?.click()}
                                disabled={isCompressingImage}
                                className="button secondary whitespace-nowrap shrink-0 !px-2.5 !py-1 !text-[11px]"
                              >
                                <Upload size={12} /> เปลี่ยนรูป
                              </button>
                              <button
                                type="button"
                                onClick={handleClearNewItemImage}
                                disabled={isCompressingImage}
                                className="inline-flex items-center gap-1 rounded border border-rose-200 bg-white px-2 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-rose-800 dark:bg-[#0d1d35] dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
                              >
                                <Trash2 size={12} /> ลบรูป
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addItemPhotoInputRef.current?.click()}
                            disabled={isCompressingImage}
                            className="flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-slate-300 bg-slate-50/70 px-3 py-2.5 text-xs text-slate-600 transition hover:border-sky-400 hover:bg-sky-50/50 hover:text-sky-700 disabled:cursor-wait disabled:opacity-60 dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-300 dark:hover:border-sky-500 dark:hover:bg-sky-950/30 dark:hover:text-sky-300 cursor-pointer"
                          >
                            <Upload size={15} className="shrink-0 text-sky-600 dark:text-sky-400" />
                            <span className="font-semibold">
                              {isCompressingImage
                                ? "กำลังประมวลผลและปรับขนาดรูปภาพ..."
                                : "คลิกเพื่ออัพโหลดรูปภาพประกอบ (JPG, PNG, WebP)"}
                            </span>
                            <span className="hidden text-[11px] text-slate-400 sm:inline dark:text-slate-400">
                              · ย่อขนาดอัตโนมัติ
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    {addItemError && (
                      <div className="mt-2 text-[11px] font-semibold text-rose-600">
                        {addItemError}
                      </div>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <label className="prestart-modal-sub flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-600 select-none dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={saveAsTemplateItem}
                          onChange={(e) => setSaveAsTemplateItem(e.target.checked)}
                          className="h-3.5 w-3.5 rounded border-slate-300 accent-sky-600"
                        />
                        บันทึกเป็นรายการประจำเฉพาะ "{activeModalTabMeta.label}" (ไม่แสดงในชนิดรถอื่น)
                      </label>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => resetAddItemForm(true)}
                          className="button secondary whitespace-nowrap shrink-0 !px-2.5 !py-1 !text-[11px]"
                        >
                          ยกเลิก
                        </button>
                        <button
                          type="button"
                          onClick={handleAddChecklistItem}
                          disabled={isCompressingImage}
                          className="button primary whitespace-nowrap shrink-0 !px-3 !py-1 !text-[11px] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Check size={12} /> เพิ่มลงรายการ
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {!showAddItemForm && (addItemError || photoActionError) && (
                  <div className="mb-2 text-[11px] font-semibold text-rose-600">
                    {addItemError || photoActionError}
                  </div>
                )}

                {/* Visual Photo-Illustrated Checklist Grid (Grouped into 3 Main Sections for Diesel Tractor) */}
                {modalCategoryTab === "diesel_tractor" ? (
                  <div className="space-y-4">
                    {dieselSections.map((sec) => {
                      const sectionEntries = formItems
                        .map((item, formIdx) => ({ item, formIdx }))
                        .filter(
                          ({ item, formIdx }) =>
                            resolveDieselItemSection(item, formIdx, dieselSections) === sec.id
                        );
                      const secPass = sectionEntries.filter(
                        ({ item }) => item.status === "Pass"
                      ).length;
                      const secFail = sectionEntries.filter(
                        ({ item }) => item.status === "Fail"
                      ).length;
                      const headerTone =
                        sec.id === "before_use"
                          ? "border-sky-200 bg-sky-50 text-[#0b2a5b] dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200"
                          : sec.id === "after_start"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                          : "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200";

                      return (
                        <div
                          key={sec.id}
                          className="overflow-hidden rounded-lg border border-slate-200 bg-white/80 dark:border-[#1e3a5f] dark:bg-[#0b1930]"
                        >
                          <div
                            className={`flex flex-wrap items-center justify-between gap-2 border-b px-3.5 py-2 ${headerTone}`}
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold">
                                หัวข้อหลักที่ {sec.title}
                              </span>
                              <span className="rounded border border-current/25 bg-white/75 px-1.5 py-0.5 font-mono text-[10px] font-semibold dark:bg-black/20">
                                ลำดับที่ {sec.startOrder}–{sec.endOrder}
                              </span>
                              <span className="font-mono text-[11px] opacity-85">
                                · {sectionEntries.length} รายการ
                                {sectionEntries.length > 0 ? ` (ปกติ ${secPass}` : ""}
                                {secFail > 0 ? ` · ชำรุด ${secFail}` : ""}
                                {sectionEntries.length > 0 ? ")" : ""}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setNewItemSectionId(sec.id);
                                setShowAddItemForm(true);
                                setAddItemError("");
                              }}
                              className="inline-flex items-center gap-1 rounded border border-current/25 bg-white/80 px-2 py-0.5 text-[11px] font-semibold transition hover:bg-white dark:bg-black/20 dark:hover:bg-black/35 cursor-pointer"
                            >
                              <Plus size={11} /> เพิ่มในกลุ่มนี้
                            </button>
                          </div>

                          {sectionEntries.length === 0 ? (
                            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 dark:text-slate-400">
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
                                className="button secondary whitespace-nowrap shrink-0 !px-2.5 !py-1 !text-[11px]"
                              >
                                <Plus size={12} /> เพิ่มหัวข้อย่อยในกลุ่มนี้
                              </button>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 lg:grid-cols-3">
                              {sectionEntries.map(({ item, formIdx }, posInSection) => {
                                const meta = resolveTemplateMetaForItem(item, activeModalTemplate);
                                const resolvedImageUrl = item.imageUrl || meta?.imageUrl;
                                const isFail = item.status === "Fail";
                                const isNa = item.status === "NA";
                                const criteriaList = meta?.criteriaLines || [item.categoryEnglish];

                                return (
                                  <div
                                    key={item.id}
                                    className={`prestart-item-box flex flex-col rounded-lg border p-3 transition-colors ${
                                      isFail
                                        ? "border-rose-300 bg-rose-50/60 dark:border-rose-800 dark:bg-rose-950/30"
                                        : isNa
                                        ? "border-slate-200 bg-slate-100/70 opacity-75 dark:border-[#1e3a5f] dark:bg-[#081223]"
                                        : "border-slate-200 bg-white dark:border-[#1e3a5f] dark:bg-[#0d1d35]"
                                    }`}
                                  >
                                    <div className="mb-2 flex items-start justify-between gap-2">
                                      <div className="min-w-0">
                                        <div className="prestart-item-title text-xs font-bold text-slate-900 dark:text-slate-100">
                                          {item.categoryThai}
                                        </div>
                                        {item.isCustom && (
                                          <div className="text-[10px] font-medium text-sky-600 dark:text-sky-400">
                                            รายการเฉพาะ {activeModalTabMeta.label}
                                          </div>
                                        )}
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() => handleRemoveChecklistItem(item.id)}
                                        title={`ลบรายการนี้เฉพาะ ${activeModalTabMeta.label}`}
                                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-200 text-slate-400 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-[#1e3a5f] cursor-pointer"
                                        aria-label={`ลบรายการ ${item.categoryThai}`}
                                      >
                                        <Trash2 size={12} />
                                      </button>
                                    </div>

                                    {/* Reference Inspection Photo (click to enlarge) */}
                                    {resolvedImageUrl ? (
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
                                        className="mb-2 block w-full overflow-hidden rounded-md border border-slate-200 dark:border-[#1e3a5f] cursor-zoom-in group"
                                        title={`คลิกเพื่อขยายภาพ ${item.categoryThai}`}
                                      >
                                        <InspectionThumb
                                          src={resolvedImageUrl}
                                          alt={item.categoryThai}
                                          className="aspect-[4/3] w-full transition-transform duration-200 group-hover:scale-[1.03]"
                                        />
                                      </button>
                                    ) : (
                                      <div className="mb-2 overflow-hidden rounded-md border border-slate-200 dark:border-[#1e3a5f]">
                                        <InspectionThumb
                                          src={undefined}
                                          alt={item.categoryThai}
                                          className="aspect-[4/3] w-full"
                                        />
                                      </div>
                                    )}

                                    {/* Per-Item Photo & Section/Swap Controls */}
                                    <div className="mb-2 flex flex-wrap items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={isUpdatingItemPhoto}
                                        onClick={() =>
                                          triggerEditItemPhoto("diesel_tractor", item.id)
                                        }
                                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-50 dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-300 cursor-pointer"
                                      >
                                        <Upload size={10} />{" "}
                                        {resolvedImageUrl ? "เปลี่ยนรูป" : "เพิ่มรูป"}
                                      </button>
                                      {resolvedImageUrl && (
                                        <button
                                          type="button"
                                          disabled={isUpdatingItemPhoto}
                                          onClick={() =>
                                            handleClearTemplateItemPhoto("diesel_tractor", item.id)
                                          }
                                          className="inline-flex items-center gap-1 rounded border border-rose-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900 dark:bg-[#091529] dark:text-rose-400 cursor-pointer"
                                        >
                                          <Trash2 size={10} /> ลบรูป
                                        </button>
                                      )}
                                      <div className="ml-auto flex items-center gap-0.5">
                                        <button
                                          type="button"
                                          disabled={posInSection === 0}
                                          onClick={() => handleMoveDieselItem(item.id, "up")}
                                          title="สลับขึ้นลำดับก่อนหน้า"
                                          className="inline-flex h-5 w-5 items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 disabled:opacity-35 dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-300 cursor-pointer"
                                        >
                                          <ArrowUp size={10} />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={posInSection === sectionEntries.length - 1}
                                          onClick={() => handleMoveDieselItem(item.id, "down")}
                                          title="สลับลงลำดับถัดไป"
                                          className="inline-flex h-5 w-5 items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 disabled:opacity-35 dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-300 cursor-pointer"
                                        >
                                          <ArrowDown size={10} />
                                        </button>
                                      </div>
                                    </div>

                                    {/* Reassign Main Section Selector */}
                                    <div className="mb-2">
                                      <select
                                        value={sec.id}
                                        onChange={(e) =>
                                          handleChangeDieselItemSection(
                                            item.id,
                                            e.target.value as DieselSectionKey
                                          )
                                        }
                                        title="เปลี่ยนกลุ่มหัวข้อหลักของรายการนี้"
                                        className="w-full rounded border border-slate-200 bg-slate-50/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 outline-none dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-200"
                                      >
                                        {dieselSections.map((s) => (
                                          <option key={s.id} value={s.id}>
                                            กลุ่ม: {s.title}
                                          </option>
                                        ))}
                                      </select>
                                    </div>

                                    {/* Criteria Guide */}
                                    <div className="mb-2.5 space-y-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                                      {criteriaList.filter(Boolean).map((line, lineIdx) => (
                                        <div key={lineIdx} className="flex items-start gap-1.5">
                                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                            •
                                          </span>
                                          <span>{line}</span>
                                        </div>
                                      ))}
                                    </div>

                                    {/* Pass / Fail / NA Controls */}
                                    <div className="mt-auto grid grid-cols-3 gap-1">
                                      <button
                                        type="button"
                                        onClick={() => updateItemStatus(formIdx, "Pass")}
                                        className={`rounded-md border px-1.5 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                                          item.status === "Pass"
                                            ? "border-emerald-700 bg-emerald-600 text-white"
                                            : "border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#091529] dark:text-emerald-300"
                                        }`}
                                      >
                                        ✓ ปกติ
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => updateItemStatus(formIdx, "Fail")}
                                        className={`rounded-md border px-1.5 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                                          isFail
                                            ? "border-rose-700 bg-rose-600 text-white"
                                            : "border-rose-300 bg-white text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:bg-[#091529] dark:text-rose-300"
                                        }`}
                                      >
                                        ✗ ชำรุด
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => updateItemStatus(formIdx, "NA")}
                                        className={`rounded-md border px-1.5 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                                          isNa
                                            ? "border-slate-600 bg-slate-600 text-white dark:border-slate-500 dark:bg-slate-600"
                                            : "border-slate-300 bg-white text-slate-600 hover:bg-slate-100 dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-300"
                                        }`}
                                      >
                                        — ไม่เกี่ยว
                                      </button>
                                    </div>

                                    {/* Defect Remark Field */}
                                    <input
                                      type="text"
                                      placeholder={
                                        isFail
                                          ? "ระบุอาการชำรุดที่พบ *"
                                          : "หมายเหตุเพิ่มเติม (ถ้ามี)..."
                                      }
                                      value={item.remark || ""}
                                      onChange={(e) => updateItemRemark(formIdx, e.target.value)}
                                      className={`prestart-form-input mt-2 w-full rounded border px-2 py-1.5 text-[11px] outline-none ${
                                        isFail
                                          ? "border-rose-300 bg-white text-rose-900 placeholder:text-rose-400 dark:border-rose-700 dark:bg-[#1a0f18] dark:text-rose-100"
                                          : "border-slate-200 bg-slate-50/70 text-slate-700 dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-200"
                                      }`}
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : formItems.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-5 py-8 text-center dark:border-[#1e3a5f] dark:bg-[#0d1d35]">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      ยังไม่มีรายการตรวจสอบสำหรับ "{activeModalTabMeta.label}" (0 รายการ)
                    </div>
                    <div className="max-w-md text-[11px] text-slate-500 dark:text-slate-400">
                      หมวดนี้แยกข้อมูลอิสระจากชนิดรถอื่น กดปุ่มด้านล่างเพื่อเพิ่มหัวข้อและรูปภาพเฉพาะของ "{activeModalTabMeta.label}"
                    </div>
                    <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowAddItemForm(true);
                          setAddItemError("");
                        }}
                        className="button primary whitespace-nowrap shrink-0 !px-3 !py-1.5 !text-xs"
                      >
                        <Plus size={13} /> เพิ่มรายการตรวจสอบให้ {activeModalTabMeta.label}
                      </button>
                      {getDefaultChecklistTemplateForCategory(modalCategoryTab).length > 0 && (
                        <button
                          type="button"
                          onClick={handleResetDefaultChecklist}
                          className="button secondary whitespace-nowrap shrink-0 !px-3 !py-1.5 !text-xs"
                        >
                          <RotateCcw size={12} /> โหลดชุดมาตรฐาน ({getDefaultChecklistTemplateForCategory(modalCategoryTab).length} รายการ)
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {formItems.map((item, idx) => {
                      const meta = resolveTemplateMetaForItem(item, activeModalTemplate);
                      const resolvedImageUrl = item.imageUrl || meta?.imageUrl;
                      const isFail = item.status === "Fail";
                      const isNa = item.status === "NA";
                      const criteriaList = meta?.criteriaLines || [item.categoryEnglish];

                      return (
                        <div
                          key={item.id}
                          className={`prestart-item-box flex flex-col rounded-lg border p-3 transition-colors ${
                            isFail
                              ? "border-rose-300 bg-rose-50/60 dark:border-rose-800 dark:bg-rose-950/30"
                              : isNa
                              ? "border-slate-200 bg-slate-100/70 opacity-75 dark:border-[#1e3a5f] dark:bg-[#081223]"
                              : "border-slate-200 bg-white dark:border-[#1e3a5f] dark:bg-[#0d1d35]"
                          }`}
                        >
                          <div className="mb-2 flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="prestart-item-title text-xs font-bold text-slate-900 dark:text-slate-100">
                                {item.categoryThai}
                              </div>
                              {item.isCustom && (
                                <div className="text-[10px] font-medium text-sky-600 dark:text-sky-400">
                                  รายการเฉพาะ {activeModalTabMeta.label}
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => handleRemoveChecklistItem(item.id)}
                              title={`ลบรายการนี้เฉพาะ ${activeModalTabMeta.label}`}
                              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-200 text-slate-400 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:border-[#1e3a5f] cursor-pointer"
                              aria-label={`ลบรายการ ${item.categoryThai}`}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>

                          {/* Reference Inspection Photo (click to enlarge) */}
                          {resolvedImageUrl ? (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewItem({
                                  id: item.id,
                                  categoryThai: item.categoryThai,
                                  categoryEnglish: item.categoryEnglish,
                                  criteriaLines: meta?.criteriaLines || [item.categoryEnglish],
                                  imageUrl: resolvedImageUrl,
                                  isCustom: item.isCustom,
                                })
                              }
                              className="mb-2 block w-full overflow-hidden rounded-md border border-slate-200 dark:border-[#1e3a5f] cursor-zoom-in group"
                              title={`คลิกเพื่อขยายภาพ ${item.categoryThai}`}
                            >
                              <InspectionThumb
                                src={resolvedImageUrl}
                                alt={item.categoryThai}
                                className="aspect-[4/3] w-full transition-transform duration-200 group-hover:scale-[1.03]"
                              />
                            </button>
                          ) : (
                            <div className="mb-2 overflow-hidden rounded-md border border-slate-200 dark:border-[#1e3a5f]">
                              <InspectionThumb
                                src={undefined}
                                alt={item.categoryThai}
                                className="aspect-[4/3] w-full"
                              />
                            </div>
                          )}

                          {/* Per-Item Photo Controls */}
                          <div className="mb-2 flex flex-wrap items-center gap-1">
                            <button
                              type="button"
                              disabled={isUpdatingItemPhoto}
                              onClick={() => triggerEditItemPhoto(modalCategoryTab, item.id)}
                              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-50 dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-300 cursor-pointer"
                            >
                              <Upload size={10} /> {resolvedImageUrl ? "เปลี่ยนรูป" : "เพิ่มรูป"}
                            </button>
                            {resolvedImageUrl && (
                              <button
                                type="button"
                                disabled={isUpdatingItemPhoto}
                                onClick={() => handleClearTemplateItemPhoto(modalCategoryTab, item.id)}
                                className="inline-flex items-center gap-1 rounded border border-rose-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900 dark:bg-[#091529] dark:text-rose-400 cursor-pointer"
                              >
                                <Trash2 size={10} /> ลบรูป
                              </button>
                            )}
                          </div>

                          {/* Criteria Guide */}
                          <div className="mb-2.5 space-y-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                            {criteriaList.filter(Boolean).map((line, lineIdx) => (
                              <div key={lineIdx} className="flex items-start gap-1.5">
                                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                  •
                                </span>
                                <span>{line}</span>
                              </div>
                            ))}
                          </div>

                          {/* Pass / Fail / NA Controls */}
                          <div className="mt-auto grid grid-cols-3 gap-1">
                            <button
                              type="button"
                              onClick={() => updateItemStatus(idx, "Pass")}
                              className={`rounded-md border px-1.5 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                                item.status === "Pass"
                                  ? "border-emerald-700 bg-emerald-600 text-white"
                                  : "border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#091529] dark:text-emerald-300"
                              }`}
                            >
                              ✓ ปกติ
                            </button>
                            <button
                              type="button"
                              onClick={() => updateItemStatus(idx, "Fail")}
                              className={`rounded-md border px-1.5 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                                isFail
                                  ? "border-rose-700 bg-rose-600 text-white"
                                  : "border-rose-300 bg-white text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:bg-[#091529] dark:text-rose-300"
                              }`}
                            >
                              ✗ ชำรุด
                            </button>
                            <button
                              type="button"
                              onClick={() => updateItemStatus(idx, "NA")}
                              className={`rounded-md border px-1.5 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                                isNa
                                  ? "border-slate-600 bg-slate-600 text-white dark:border-slate-500 dark:bg-slate-600"
                                  : "border-slate-300 bg-white text-slate-600 hover:bg-slate-100 dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-300"
                              }`}
                            >
                              — ไม่เกี่ยว
                            </button>
                          </div>

                          {/* Defect Remark Field */}
                          <input
                            type="text"
                            placeholder={
                              isFail
                                ? "ระบุอาการชำรุดที่พบ *"
                                : "หมายเหตุเพิ่มเติม (ถ้ามี)..."
                            }
                            value={item.remark || ""}
                            onChange={(e) => updateItemRemark(idx, e.target.value)}
                            className={`prestart-form-input mt-2 w-full rounded border px-2 py-1.5 text-[11px] outline-none ${
                              isFail
                                ? "border-rose-300 bg-white text-rose-900 placeholder:text-rose-400 dark:border-rose-700 dark:bg-[#1a0f18] dark:text-rose-100"
                                : "border-slate-200 bg-slate-50/70 text-slate-700 dark:border-[#1e3a5f] dark:bg-[#091529] dark:text-slate-200"
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Overall Clearance Banner */}
                {formItems.length > 0 && (
                  <div
                    className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-md border px-3.5 py-2.5 ${
                      overallResult.includes("Passed")
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                        : "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
                    }`}
                  >
                    <div className="text-xs font-bold">
                      สรุปผลการตรวจเช็ค: {overallResult}
                    </div>
                    <div className="text-[11px] opacity-85">
                      {hasAnyFail
                        ? "ตรวจพบจุดชำรุด — ควรงดใช้งานชั่วคราวและแจ้งซ่อมในระบบแจ้งซ่อม"
                        : "รถผ่านเกณฑ์ความปลอดภัยครบทุกจุด พร้อมปฏิบัติงาน"}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5">
                {effectiveMileageError && (
                  <span className="mr-auto flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                    <AlertTriangle size={14} className="shrink-0" />
                    <span>{effectiveMileageError}</span>
                  </span>
                )}
                <button
                  type="button"
                  className="button secondary whitespace-nowrap shrink-0"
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
                  className="button primary whitespace-nowrap shrink-0 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Check size={14} /> บันทึกผลตรวจเช็ครถประจำวัน
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inspection Details Modal ("Safety Checklist Report") */}
      {selectedInspection && (
        <div
          className="prestart-modal-backdrop fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/65 p-4"
          onMouseDown={() => setSelectedInspection(null)}
        >
          <div
            className="prestart-modal-card flex max-h-[90vh] w-full max-w-[780px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-[#1e3a5f] dark:bg-[#0d1d35]"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="prestart-modal-header flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-[#1e3a5f] dark:bg-[#0a1628]">
              <div>
                <div className="prestart-modal-title text-base font-bold text-slate-900 dark:text-slate-100">
                  รายงานตรวจเช็ครถประจำวัน:{" "}
                  <span className="code font-mono">{selectedInspection.id}</span>
                </div>
                <div className="prestart-modal-sub mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  วันที่ตรวจ {selectedInspection.inspectionDate} · ผู้ตรวจสอบ{" "}
                  {selectedInspection.operatorName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInspection(null)}
                className="rounded p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-3.5 overflow-y-auto p-5 text-xs sm:grid-cols-2">
              <div>
                <div className="prestart-modal-label font-semibold text-slate-500">รถที่ตรวจเช็ค:</div>
                <div className="prestart-modal-val mt-0.5 font-bold text-slate-900 dark:text-slate-100">
                  {selectedInspection.vehicleDescription}
                </div>
              </div>
              <div>
                <div className="prestart-modal-label font-semibold text-slate-500">ผลการประเมิน:</div>
                <div
                  className={`mt-0.5 font-bold ${
                    selectedInspection.overallResult.includes("Passed")
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {selectedInspection.overallResult}
                </div>
              </div>

              <div>
                <div className="prestart-modal-label font-semibold text-slate-500">
                  ผู้ตรวจสอบและกะทำงาน:
                </div>
                <div className="prestart-modal-val mt-0.5 font-bold text-slate-900 dark:text-slate-100">
                  {selectedInspection.operatorName} ({selectedInspection.shift})
                </div>
              </div>
              <div>
                <div className="prestart-modal-label font-semibold text-slate-500">
                  เลขไมล์ / ชั่วโมงใช้งาน:
                </div>
                <div className="prestart-modal-val mt-0.5 font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                  {(selectedInspection.mileageKm ?? selectedInspection.operatingHours ?? 0).toLocaleString()}{" "}
                  กม.
                  {selectedInspection.operatingHours
                    ? ` (${selectedInspection.operatingHours.toLocaleString()} HRS)`
                    : ""}
                </div>
              </div>

              <div className="sm:col-span-2">
                <div className="prestart-modal-label mb-2 font-semibold text-slate-500">
                  รายละเอียดผลการตรวจสอบ ({selectedInspection.items.length} รายการ):
                </div>
                <div className="prestart-table-border overflow-hidden rounded-lg border border-slate-200 dark:border-[#1e3a5f]">
                  <table className="w-full border-collapse text-[11px]">
                    <thead>
                      <tr className="prestart-table-header bg-slate-100 dark:bg-[#091529]">
                        <th className="px-3 py-2 text-left">จุดตรวจสอบและภาพประกอบ</th>
                        <th className="px-3 py-2 text-center">ผลตรวจ</th>
                        <th className="px-3 py-2 text-left">หมายเหตุ / อาการชำรุด</th>
                      </tr>
                    </thead>
                    <tbody>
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
                              className="prestart-table-row border-b border-slate-200 last:border-b-0 dark:border-[#1e3a5f]"
                            >
                              <td className="px-3 py-2">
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
                                      className="h-10 w-14 shrink-0 overflow-hidden rounded border border-slate-200 cursor-zoom-in dark:border-[#1e3a5f]"
                                      title={`คลิกเพื่อขยายภาพ ${item.categoryThai}`}
                                    >
                                      <img
                                        src={resolvedImageUrl}
                                        alt={item.categoryThai}
                                        referrerPolicy="no-referrer"
                                        className="h-full w-full object-cover"
                                      />
                                    </button>
                                  )}
                                  <div>
                                    <div className="prestart-item-title font-bold text-[#1e3648] dark:text-slate-100">
                                      {item.categoryThai}
                                    </div>
                                    <div className="prestart-item-sub text-[10px] text-slate-500 dark:text-slate-400">
                                      {item.categoryEnglish}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-3 py-2 text-center whitespace-nowrap">
                                <span
                                  className={`font-bold ${
                                    item.status === "Pass"
                                      ? "text-emerald-600 dark:text-emerald-400"
                                      : item.status === "NA"
                                      ? "text-slate-500 dark:text-slate-400"
                                      : "text-rose-600 dark:text-rose-400"
                                  }`}
                                >
                                  {item.status === "Pass"
                                    ? "✓ ปกติ"
                                    : item.status === "NA"
                                    ? "— ไม่เกี่ยว (N/A)"
                                    : "✗ ชำรุด"}
                                </span>
                              </td>
                              <td className="prestart-item-remark px-3 py-2 text-slate-700 dark:text-slate-300">
                                {item.remark || "-"}
                              </td>
                            </tr>
                          );
                        };

                        if (inspectionCategory === "diesel_tractor") {
                          return dieselSections.map((sec) => {
                            const secRows = selectedInspection.items
                              .map((item, idx) => ({ item, idx }))
                              .filter(
                                ({ item, idx }) =>
                                  resolveDieselItemSection(item, idx, dieselSections) === sec.id
                              );
                            if (secRows.length === 0) return null;
                            return (
                              <React.Fragment key={sec.id}>
                                <tr className="border-b border-slate-200 bg-sky-50/80 dark:border-[#1e3a5f] dark:bg-sky-950/40">
                                  <td
                                    colSpan={3}
                                    className="px-3 py-1.5 text-[11px] font-bold text-[#0b2a5b] dark:text-sky-200"
                                  >
                                    หัวข้อหลักที่ {sec.title} (ลำดับที่ {sec.startOrder}–{sec.endOrder} · {secRows.length} รายการ)
                                  </td>
                                </tr>
                                {secRows.map(({ item, idx }) =>
                                  renderReportRow(item, `${sec.id}-${idx}`)
                                )}
                              </React.Fragment>
                            );
                          });
                        }

                        return selectedInspection.items.map((item, idx) =>
                          renderReportRow(item, idx)
                        );
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="prestart-modal-footer flex justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3 dark:border-[#1e3a5f] dark:bg-[#0a1628]">
              <button
                type="button"
                className="button primary"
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
