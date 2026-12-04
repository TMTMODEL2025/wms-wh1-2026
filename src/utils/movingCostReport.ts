/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Vehicle } from "../types/officer";
import {
  MhFuelStockRecord,
  MhMaintenanceRecord,
  MhPmScheduleRecord,
  MhTireStockRecord,
  MhTransferRecord,
  isRmTransferRecord,
} from "../services/forkliftDataService";
import {
  isClampTruckVehicle,
  isElectricTractorVehicle,
  isForkliftVehicle,
  isStandardTractorVehicle,
  isTrailerVehicle,
} from "./vehicleHelpers";

export type MovingScope = "all" | "fg" | "rm";
export type MovingVehicleGroupId = "tt_sc" | "ttev" | "fl" | "ttl" | "unassigned";

export interface FleetGroupCounts {
  ttCount: number;
  scCount: number;
  ttScTotal: number;
  ttevCount: number;
  flCount: number;
  ttlCount: number;
}

export interface GroupCostBucket {
  groupId: MovingVehicleGroupId;
  repairCost: number;
  pmCost: number;
  repairPmCost: number;
  fuelCost: number;
  tireCost: number;
  totalCost: number;
  sharePct: number;
  costPerTon: number | null;
  isReservedPlaceholder?: boolean;
  /** Recorded costs on reserved TTEV fleet (not included in active Moving totals until EV energy module is added) */
  deferredCostNote?: number;
}

export interface MonthlyMovingCostRow {
  monthIndex: number; // 1..12
  ym: string; // YYYY-MM
  thShort: string;
  thFull: string;
  enShort: string;
  enFull: string;
  tripsCount: number;
  fgTon: number;
  rmTon: number;
  totalTon: number;
  scopedTon: number;
  groups: Record<MovingVehicleGroupId, GroupCostBucket>;
  totalRepairCost: number;
  totalPmCost: number;
  totalRepairPmCost: number;
  totalFuelCost: number;
  totalTireCost: number;
  totalCost: number;
  totalCostPerTon: number | null;
  hasAnyData: boolean;
}

export interface AnnualMovingCostSummary {
  year: number;
  scope: MovingScope;
  fleetCounts: FleetGroupCounts;
  months: MonthlyMovingCostRow[];
  annual: {
    tripsCount: number;
    fgTon: number;
    rmTon: number;
    totalTon: number;
    scopedTon: number;
    groups: Record<MovingVehicleGroupId, GroupCostBucket>;
    totalRepairCost: number;
    totalPmCost: number;
    totalRepairPmCost: number;
    totalFuelCost: number;
    totalTireCost: number;
    totalCost: number;
    totalCostPerTon: number | null;
  };
  availableYears: number[];
}

export const THAI_MONTHS = [
  { index: 1, thShort: "ม.ค.", thFull: "มกราคม", enShort: "Jan", enFull: "January" },
  { index: 2, thShort: "ก.พ.", thFull: "กุมภาพันธ์", enShort: "Feb", enFull: "February" },
  { index: 3, thShort: "มี.ค.", thFull: "มีนาคม", enShort: "Mar", enFull: "March" },
  { index: 4, thShort: "เม.ย.", thFull: "เมษายน", enShort: "Apr", enFull: "April" },
  { index: 5, thShort: "พ.ค.", thFull: "พฤษภาคม", enShort: "May", enFull: "May" },
  { index: 6, thShort: "มิ.ย.", thFull: "มิถุนายน", enShort: "Jun", enFull: "June" },
  { index: 7, thShort: "ก.ค.", thFull: "กรกฎาคม", enShort: "Jul", enFull: "July" },
  { index: 8, thShort: "ส.ค.", thFull: "สิงหาคม", enShort: "Aug", enFull: "August" },
  { index: 9, thShort: "ก.ย.", thFull: "กันยายน", enShort: "Sep", enFull: "September" },
  { index: 10, thShort: "ต.ค.", thFull: "ตุลาคม", enShort: "Oct", enFull: "October" },
  { index: 11, thShort: "พ.ย.", thFull: "พฤศจิกายน", enShort: "Nov", enFull: "November" },
  { index: 12, thShort: "ธ.ค.", thFull: "ธันวาคม", enShort: "Dec", enFull: "December" },
] as const;

export const MOVING_GROUP_ORDER: MovingVehicleGroupId[] = ["tt_sc", "ttev", "fl", "ttl"];

function extractYmdSafe(primary?: string, fallback?: string): string {
  if (primary && /^\d{4}-\d{2}-\d{2}/.test(primary)) return primary.slice(0, 10);
  if (fallback && /^\d{4}-\d{2}-\d{2}/.test(fallback)) return fallback.slice(0, 10);
  return "";
}

function getTransferWeightKgSafe(record: MhTransferRecord): number {
  if (typeof record.totalWeightKg === "number" && !isNaN(record.totalWeightKg)) {
    return Math.max(0, record.totalWeightKg);
  }
  if (
    typeof record.fullBundles === "number" &&
    typeof record.weightPerBundleKg === "number"
  ) {
    return Math.max(
      0,
      record.fullBundles * record.weightPerBundleKg + (record.remainderWeightKg || 0)
    );
  }
  if (typeof record.weightTon === "number" && !isNaN(record.weightTon)) {
    return Math.max(0, Math.round(record.weightTon * 1000));
  }
  return 0;
}

function getMaintenanceCostSafe(r: MhMaintenanceRecord): number {
  if (typeof r.actualCost === "number" && !isNaN(r.actualCost) && r.actualCost > 0) {
    return r.actualCost;
  }
  if (typeof r.estimatedCost === "number" && !isNaN(r.estimatedCost) && r.estimatedCost > 0) {
    return r.estimatedCost;
  }
  const parts = typeof r.partsCost === "number" && !isNaN(r.partsCost) ? r.partsCost : 0;
  const labor = typeof r.laborCost === "number" && !isNaN(r.laborCost) ? r.laborCost : 0;
  return Math.max(0, parts + labor);
}

function getFuelCostSafe(r: MhFuelStockRecord): number {
  if (typeof r.totalCost === "number" && !isNaN(r.totalCost) && r.totalCost > 0) {
    return r.totalCost;
  }
  if (typeof r.pricePerLiter === "number" && !isNaN(r.pricePerLiter) && r.pricePerLiter > 0) {
    return Math.max(0, (Number(r.qty) || 0) * r.pricePerLiter);
  }
  return 0;
}

function isFuelOutboundSafe(r: MhFuelStockRecord): boolean {
  return (
    String(r.type || "").toLowerCase().includes("outbound") ||
    String(r.type || "").includes("เบิกออก")
  );
}

function getTireOutboundCostSafe(r: MhTireStockRecord): number {
  if (r.transactionType !== "Outbound") return 0;
  const qty = Math.max(0, Number(r.qty) || 0);
  if (typeof r.totalCost === "number" && !isNaN(r.totalCost) && r.totalCost > 0) {
    return r.totalCost;
  }
  return Math.max(0, qty * (Number(r.unitCost) || 0));
}

/**
 * Classifies a registered Vehicle entity into one of the 4 Moving Cost fleet categories.
 */
export function classifyRegisteredVehicle(v: Vehicle): MovingVehicleGroupId {
  if (isElectricTractorVehicle(v)) return "ttev";
  if (isTrailerVehicle(v)) return "ttl";
  if (isForkliftVehicle(v)) return "fl";
  if (isClampTruckVehicle(v) || isStandardTractorVehicle(v)) return "tt_sc";
  return "unassigned";
}

/**
 * Computes active fleet counts across the 4 Moving Cost vehicle groups.
 */
export function computeFleetGroupCounts(vehicles: Vehicle[]): FleetGroupCounts {
  const active = vehicles.filter((v) => v.activeStatus !== "Inactive");
  let ttCount = 0;
  let scCount = 0;
  let ttevCount = 0;
  let flCount = 0;
  let ttlCount = 0;

  active.forEach((v) => {
    if (isElectricTractorVehicle(v)) {
      ttevCount++;
    } else if (isTrailerVehicle(v)) {
      ttlCount++;
    } else if (isForkliftVehicle(v)) {
      flCount++;
    } else if (isClampTruckVehicle(v)) {
      scCount++;
    } else if (isStandardTractorVehicle(v)) {
      ttCount++;
    }
  });

  return {
    ttCount,
    scCount,
    ttScTotal: ttCount + scCount,
    ttevCount,
    flCount,
    ttlCount,
  };
}

/**
 * Builds a fast lookup map from normalized vehicle identifiers to their Moving group.
 */
export function buildVehicleGroupLookup(vehicles: Vehicle[]): Map<string, MovingVehicleGroupId> {
  const map = new Map<string, MovingVehicleGroupId>();
  vehicles.forEach((v) => {
    const group = classifyRegisteredVehicle(v);
    if (group === "unassigned") return;
    const keys = [v.vehicleId, v.number, v.id, v.registrationNumber];
    keys.forEach((k) => {
      const norm = String(k || "").trim().toUpperCase();
      if (norm) map.set(norm, group);
    });
  });
  return map;
}

/**
 * Resolves any vehicle reference string (e.g., "TT-01", "FL-02 (โฟล์คลิฟท์)", "SC-01", "หแ-01",
 * "TTL-14", "TTEV-19") into its Moving Cost group using fleet registry lookup + prefix fallback.
 */
export function resolveVehicleGroupFromRef(
  rawRef: string | undefined | null,
  lookup: Map<string, MovingVehicleGroupId>
): MovingVehicleGroupId {
  const cleaned = String(rawRef || "").trim();
  if (!cleaned) return "unassigned";

  const upper = cleaned.toUpperCase();
  const direct = lookup.get(upper);
  if (direct) return direct;

  // Try first whitespace/parenthesis/colon separated token (e.g. "TT-05 (รถหัวลาก)")
  const firstToken = upper.split(/[\s(/:,]+/)[0];
  if (firstToken) {
    const tokenMatch = lookup.get(firstToken);
    if (tokenMatch) return tokenMatch;
  }

  // Important order: check TTEV and TTL before TT so neither is mistaken for TT-
  if (
    /(^|[^A-Z])TTEV[\s-]?\d*/.test(upper) ||
    upper.includes("หัวลากไฟฟ้า") ||
    upper.includes("ELECTRIC TRACTOR")
  ) {
    return "ttev";
  }

  if (
    /(^|[^A-Z])TTL[\s-]?\d*/.test(upper) ||
    upper.includes("หางลาก") ||
    upper.includes("TRAILER")
  ) {
    return "ttl";
  }

  if (
    /(^|[^A-Z])FL[\s-]?\d*/.test(upper) ||
    upper.includes("โฟล์คลิฟท์") ||
    upper.includes("FORKLIFT")
  ) {
    return "fl";
  }

  if (
    /(^|[^A-Z])SC[\s-]?\d*/.test(upper) ||
    upper.includes("หแ-") ||
    upper.startsWith("หแ") ||
    upper.includes("รถคีบ") ||
    upper.includes("CLAMP") ||
    upper.includes("XINYUAN")
  ) {
    return "tt_sc";
  }

  if (
    /(^|[^A-Z])TT[\s-]?\d*/.test(upper) ||
    upper.includes("หัวลาก") ||
    upper.includes("TRACTOR") ||
    upper.includes("TUGGER")
  ) {
    return "tt_sc";
  }

  return "unassigned";
}

function createEmptyRawBuckets(): Record<
  MovingVehicleGroupId,
  { repairCost: number; pmCost: number; fuelCost: number; tireCost: number }
> {
  return {
    tt_sc: { repairCost: 0, pmCost: 0, fuelCost: 0, tireCost: 0 },
    ttev: { repairCost: 0, pmCost: 0, fuelCost: 0, tireCost: 0 },
    fl: { repairCost: 0, pmCost: 0, fuelCost: 0, tireCost: 0 },
    ttl: { repairCost: 0, pmCost: 0, fuelCost: 0, tireCost: 0 },
    unassigned: { repairCost: 0, pmCost: 0, fuelCost: 0, tireCost: 0 },
  };
}

function finalizeBuckets(
  raw: Record<
    MovingVehicleGroupId,
    { repairCost: number; pmCost: number; fuelCost: number; tireCost: number }
  >,
  scopedTon: number
): {
  groups: Record<MovingVehicleGroupId, GroupCostBucket>;
  totalRepairCost: number;
  totalPmCost: number;
  totalRepairPmCost: number;
  totalFuelCost: number;
  totalTireCost: number;
  totalCost: number;
  totalCostPerTon: number | null;
} {
  // Active Moving groups exclude TTEV (reserved until EV electricity module is added)
  const activeGroupIds: MovingVehicleGroupId[] = ["tt_sc", "fl", "ttl", "unassigned"];

  let totalRepairCost = 0;
  let totalPmCost = 0;
  let totalFuelCost = 0;
  let totalTireCost = 0;

  activeGroupIds.forEach((gid) => {
    totalRepairCost += raw[gid].repairCost;
    totalPmCost += raw[gid].pmCost;
    totalFuelCost += raw[gid].fuelCost;
    totalTireCost += raw[gid].tireCost;
  });

  const totalRepairPmCost = totalRepairCost + totalPmCost;
  const totalCost = totalRepairPmCost + totalFuelCost + totalTireCost;
  const totalCostPerTon = scopedTon > 0 ? totalCost / scopedTon : null;

  const groups = {} as Record<MovingVehicleGroupId, GroupCostBucket>;

  (["tt_sc", "ttev", "fl", "ttl", "unassigned"] as MovingVehicleGroupId[]).forEach((gid) => {
    const r = raw[gid];
    const repairPmCost = r.repairCost + r.pmCost;
    const rawTotal = repairPmCost + r.fuelCost + r.tireCost;

    if (gid === "ttev") {
      groups[gid] = {
        groupId: "ttev",
        repairCost: 0,
        pmCost: 0,
        repairPmCost: 0,
        fuelCost: 0,
        tireCost: 0,
        totalCost: 0,
        sharePct: 0,
        costPerTon: null,
        isReservedPlaceholder: true,
        deferredCostNote: rawTotal > 0 ? rawTotal : 0,
      };
      return;
    }

    groups[gid] = {
      groupId: gid,
      repairCost: r.repairCost,
      pmCost: r.pmCost,
      repairPmCost,
      fuelCost: r.fuelCost,
      tireCost: r.tireCost,
      totalCost: rawTotal,
      sharePct: totalCost > 0 ? (rawTotal / totalCost) * 100 : 0,
      costPerTon: scopedTon > 0 ? rawTotal / scopedTon : null,
    };
  });

  return {
    groups,
    totalRepairCost,
    totalPmCost,
    totalRepairPmCost,
    totalFuelCost,
    totalTireCost,
    totalCost,
    totalCostPerTon,
  };
}

/**
 * Computes the complete 12-month Moving Cost (Baht/Ton) summary for a given calendar year.
 */
export function computeAnnualMovingCostSummary(params: {
  year: number;
  scope: MovingScope;
  vehicles: Vehicle[];
  transfers: MhTransferRecord[];
  maintenanceRecords: MhMaintenanceRecord[];
  pmSchedules: MhPmScheduleRecord[];
  fuelRecords: MhFuelStockRecord[];
  tireRecords: MhTireStockRecord[];
}): AnnualMovingCostSummary {
  const {
    year,
    scope,
    vehicles,
    transfers,
    maintenanceRecords,
    pmSchedules,
    fuelRecords,
    tireRecords,
  } = params;

  const yearPrefix = `${year}-`;
  const fleetCounts = computeFleetGroupCounts(vehicles);
  const lookup = buildVehicleGroupLookup(vehicles);

  // Collect all years present across datasets so the year dropdown always has relevant options
  const yearsSet = new Set<number>([new Date().getFullYear(), year]);
  const registerYear = (ymd: string) => {
    if (ymd.length >= 4) {
      const y = Number(ymd.slice(0, 4));
      if (y >= 2020 && y <= 2100) yearsSet.add(y);
    }
  };

  // Per-month accumulators (index 0..11 => Jan..Dec)
  const monthAcc = THAI_MONTHS.map((m) => ({
    month: m,
    tripsCount: 0,
    fgWeightKg: 0,
    rmWeightKg: 0,
    rawBuckets: createEmptyRawBuckets(),
  }));

  const getMonthSlot = (ymd: string) => {
    registerYear(ymd);
    if (!ymd.startsWith(yearPrefix)) return null;
    const mNum = Number(ymd.slice(5, 7));
    if (mNum < 1 || mNum > 12) return null;
    return monthAcc[mNum - 1];
  };

  // 1. Transfers (Weight in Tons, excluding Cancelled)
  transfers.forEach((r) => {
    if (r.status === "Cancelled") return;
    const ymd = extractYmdSafe(r.workingDate, r.createdAt);
    const slot = getMonthSlot(ymd);
    if (!slot) return;

    const kg = getTransferWeightKgSafe(r);
    const isRm = isRmTransferRecord(r);
    if (isRm) {
      slot.rmWeightKg += kg;
    } else {
      slot.fgWeightKg += kg;
    }

    if (
      scope === "all" ||
      (scope === "fg" && !isRm) ||
      (scope === "rm" && isRm)
    ) {
      slot.tripsCount++;
    }
  });

  // 2. Maintenance Work Orders
  maintenanceRecords.forEach((r) => {
    const ymd = extractYmdSafe(r.workingDate, r.createdAt);
    const slot = getMonthSlot(ymd);
    if (!slot) return;
    const cost = getMaintenanceCostSafe(r);
    if (cost <= 0) return;
    const gid = resolveVehicleGroupFromRef(r.vehicleNumber || r.vehicleId, lookup);
    slot.rawBuckets[gid].repairCost += cost;
  });

  // 3. Preventive Maintenance (PM) Completed History
  pmSchedules.forEach((p) => {
    const gid = resolveVehicleGroupFromRef(p.vehicleNumber || p.vehicleId, lookup);
    (p.history || []).forEach((h) => {
      const ymd = extractYmdSafe(h.completedDate, h.recordedAt);
      const slot = getMonthSlot(ymd);
      if (!slot) return;
      const cost = typeof h.cost === "number" && !isNaN(h.cost) && h.cost > 0 ? h.cost : 0;
      if (cost <= 0) return;
      slot.rawBuckets[gid].pmCost += cost;
    });
  });

  // 4. Fuel Outbound Cost
  fuelRecords.forEach((r) => {
    if (!isFuelOutboundSafe(r)) return;
    const ymd = extractYmdSafe(r.workingDate, r.timestamp);
    const slot = getMonthSlot(ymd);
    if (!slot) return;
    const cost = getFuelCostSafe(r);
    if (cost <= 0) return;
    const gid = resolveVehicleGroupFromRef(r.referenceSource, lookup);
    slot.rawBuckets[gid].fuelCost += cost;
  });

  // 5. Tire Outbound Cost
  tireRecords.forEach((r) => {
    if (r.transactionType !== "Outbound") return;
    const ymd = extractYmdSafe(r.date, r.updatedAt);
    const slot = getMonthSlot(ymd);
    if (!slot) return;
    const cost = getTireOutboundCostSafe(r);
    if (cost <= 0) return;
    const gid = resolveVehicleGroupFromRef(r.vehicleNumber || r.vehicleId, lookup);
    slot.rawBuckets[gid].tireCost += cost;
  });

  // Build finalized 12 monthly rows & annual rollup
  const annualRaw = createEmptyRawBuckets();
  let annualTrips = 0;
  let annualFgTon = 0;
  let annualRmTon = 0;

  const months: MonthlyMovingCostRow[] = monthAcc.map((slot) => {
    const fgTon = slot.fgWeightKg / 1000;
    const rmTon = slot.rmWeightKg / 1000;
    const totalTon = fgTon + rmTon;
    const scopedTon = scope === "all" ? totalTon : scope === "fg" ? fgTon : rmTon;

    annualTrips += slot.tripsCount;
    annualFgTon += fgTon;
    annualRmTon += rmTon;

    (["tt_sc", "ttev", "fl", "ttl", "unassigned"] as MovingVehicleGroupId[]).forEach((gid) => {
      annualRaw[gid].repairCost += slot.rawBuckets[gid].repairCost;
      annualRaw[gid].pmCost += slot.rawBuckets[gid].pmCost;
      annualRaw[gid].fuelCost += slot.rawBuckets[gid].fuelCost;
      annualRaw[gid].tireCost += slot.rawBuckets[gid].tireCost;
    });

    const fin = finalizeBuckets(slot.rawBuckets, scopedTon);
    const ym = `${year}-${String(slot.month.index).padStart(2, "0")}`;

    return {
      monthIndex: slot.month.index,
      ym,
      thShort: slot.month.thShort,
      thFull: slot.month.thFull,
      enShort: slot.month.enShort,
      enFull: slot.month.enFull,
      tripsCount: slot.tripsCount,
      fgTon,
      rmTon,
      totalTon,
      scopedTon,
      groups: fin.groups,
      totalRepairCost: fin.totalRepairCost,
      totalPmCost: fin.totalPmCost,
      totalRepairPmCost: fin.totalRepairPmCost,
      totalFuelCost: fin.totalFuelCost,
      totalTireCost: fin.totalTireCost,
      totalCost: fin.totalCost,
      totalCostPerTon: fin.totalCostPerTon,
      hasAnyData: scopedTon > 0 || fin.totalCost > 0,
    };
  });

  const annualTotalTon = annualFgTon + annualRmTon;
  const annualScopedTon =
    scope === "all" ? annualTotalTon : scope === "fg" ? annualFgTon : annualRmTon;
  const annualFin = finalizeBuckets(annualRaw, annualScopedTon);

  return {
    year,
    scope,
    fleetCounts,
    months,
    annual: {
      tripsCount: annualTrips,
      fgTon: annualFgTon,
      rmTon: annualRmTon,
      totalTon: annualTotalTon,
      scopedTon: annualScopedTon,
      groups: annualFin.groups,
      totalRepairCost: annualFin.totalRepairCost,
      totalPmCost: annualFin.totalPmCost,
      totalRepairPmCost: annualFin.totalRepairPmCost,
      totalFuelCost: annualFin.totalFuelCost,
      totalTireCost: annualFin.totalTireCost,
      totalCost: annualFin.totalCost,
      totalCostPerTon: annualFin.totalCostPerTon,
    },
    availableYears: Array.from(yearsSet).sort((a, b) => b - a),
  };
}

/**
 * Computes Moving Cost per Ton for an arbitrary date-filtered period (used on Executive Overview).
 */
export function computePeriodMovingCostSummary(params: {
  vehicles: Vehicle[];
  filteredTransfers: MhTransferRecord[];
  filteredMaintenance: MhMaintenanceRecord[];
  pmSchedules: MhPmScheduleRecord[];
  filteredFuel: MhFuelStockRecord[];
  filteredTires: MhTireStockRecord[];
  startDate: string;
  endDate: string;
  isAllDates: boolean;
}) {
  const {
    vehicles,
    filteredTransfers,
    filteredMaintenance,
    pmSchedules,
    filteredFuel,
    filteredTires,
    startDate,
    endDate,
    isAllDates,
  } = params;

  const lookup = buildVehicleGroupLookup(vehicles);
  const raw = createEmptyRawBuckets();

  let totalWeightKg = 0;
  filteredTransfers.forEach((r) => {
    if (r.status === "Cancelled") return;
    totalWeightKg += getTransferWeightKgSafe(r);
  });

  filteredMaintenance.forEach((r) => {
    const cost = getMaintenanceCostSafe(r);
    if (cost <= 0) return;
    const gid = resolveVehicleGroupFromRef(r.vehicleNumber || r.vehicleId, lookup);
    raw[gid].repairCost += cost;
  });

  pmSchedules.forEach((p) => {
    const gid = resolveVehicleGroupFromRef(p.vehicleNumber || p.vehicleId, lookup);
    (p.history || []).forEach((h) => {
      const ymd = extractYmdSafe(h.completedDate, h.recordedAt);
      if (!isAllDates) {
        if (!ymd) return;
        if (startDate && ymd < startDate) return;
        if (endDate && ymd > endDate) return;
      }
      const cost = typeof h.cost === "number" && !isNaN(h.cost) && h.cost > 0 ? h.cost : 0;
      if (cost <= 0) return;
      raw[gid].pmCost += cost;
    });
  });

  filteredFuel.forEach((r) => {
    if (!isFuelOutboundSafe(r)) return;
    const cost = getFuelCostSafe(r);
    if (cost <= 0) return;
    const gid = resolveVehicleGroupFromRef(r.referenceSource, lookup);
    raw[gid].fuelCost += cost;
  });

  filteredTires.forEach((r) => {
    if (r.transactionType !== "Outbound") return;
    const cost = getTireOutboundCostSafe(r);
    if (cost <= 0) return;
    const gid = resolveVehicleGroupFromRef(r.vehicleNumber || r.vehicleId, lookup);
    raw[gid].tireCost += cost;
  });

  const totalTon = totalWeightKg / 1000;
  return {
    totalTon,
    ...finalizeBuckets(raw, totalTon),
  };
}

/**
 * Returns formatted display title & subtitle for each of the 4 Moving fleet groups.
 */
export function getMovingGroupDisplayMeta(
  groupId: MovingVehicleGroupId,
  counts: FleetGroupCounts,
  isEn: boolean
): { name: string; codeTag: string; countLabel: string } {
  switch (groupId) {
    case "tt_sc": {
      const ttNum = counts.ttCount || 13;
      const scNum = counts.scCount || 1;
      return {
        name: isEn ? `Tractor TT- (${ttNum}) + Clamp SC- (${scNum})` : `รถหัวลาก TT- (${ttNum}) + รถคีบ SC- (${scNum})`,
        codeTag: "TT- + SC-",
        countLabel: isEn ? `${ttNum + scNum} units` : `${ttNum + scNum} คัน`,
      };
    }
    case "ttev": {
      const evNum = counts.ttevCount || 9;
      return {
        name: isEn ? `Electric Tractor TTEV- (${evNum})` : `หัวลากไฟฟ้า TTEV- (${evNum})`,
        codeTag: "TTEV-",
        countLabel: isEn ? `${evNum} units` : `${evNum} คัน`,
      };
    }
    case "fl": {
      const flNum = counts.flCount || 7;
      return {
        name: isEn ? `Forklift FL- (${flNum})` : `รถโฟล์คลิฟท์ FL- (${flNum})`,
        codeTag: "FL-",
        countLabel: isEn ? `${flNum} units` : `${flNum} คัน`,
      };
    }
    case "ttl": {
      const ttlNum = counts.ttlCount || 61;
      return {
        name: isEn ? `Trailer TTL- (${ttlNum})` : `หางลาก TTL- (${ttlNum})`,
        codeTag: "TTL-",
        countLabel: isEn ? `${ttlNum} units` : `${ttlNum} คัน`,
      };
    }
    default:
      return {
        name: isEn ? "Unassigned / General Vehicle Cost" : "รายการไม่ระบุรหัสรถ / อื่นๆ",
        codeTag: "OTHER",
        countLabel: "-",
      };
  }
}
