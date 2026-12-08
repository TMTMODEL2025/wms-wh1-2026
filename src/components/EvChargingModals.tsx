/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Square, Wrench, X } from "lucide-react";
import {
  EvChargerBayConfig,
  EvChargingSessionRecord,
  EvChargingSessionStatus,
} from "../services/evChargingService";
import {
  EV_TARIFF_META,
  computePostChargingMetrics,
  formatMinutesAsHm,
  formatShortDateTime,
} from "../utils/evChargingCalculations";

const MODAL_OVERLAY =
  "fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-[1px]";
const MODAL_CARD =
  "w-full max-w-lg overflow-hidden rounded-[6px] border border-[#d9e0e5] bg-white shadow-xl dark:border-[#1e3a5f] dark:bg-[#111e38]";
const MODAL_HEADER =
  "flex items-center justify-between gap-2 border-b border-[#d9e0e5] bg-[#f7f9fb] px-4 py-2.5 dark:border-[#1e3a5f] dark:bg-[#0d1b33]";
const MODAL_LABEL =
  "mb-1 block text-[11.5px] font-semibold text-[#32363a] dark:text-slate-200";
const MODAL_INPUT =
  "h-[32px] w-full rounded-[4px] border border-[#b9c9d2] bg-white px-2.5 !text-[12px] !leading-none text-[#1d2d3e] focus:border-[#087eaf] focus:outline-none dark:border-[#1e3a5f] dark:bg-[#0c1930] dark:text-slate-100 dark:focus:border-[#38bdf8]";
const MODAL_SELECT =
  "h-[32px] w-full rounded-[4px] border border-[#b9c9d2] bg-white px-2.5 !text-[12px] !leading-none text-[#1d2d3e] focus:border-[#087eaf] focus:outline-none cursor-pointer dark:border-[#1e3a5f] dark:bg-[#0c1930] dark:text-slate-100 dark:focus:border-[#38bdf8]";
const BTN_PRIMARY =
  "inline-flex h-[32px] items-center justify-center gap-1.5 rounded-[4px] bg-[#087eaf] px-3 !text-[12px] font-semibold !leading-none text-white transition-colors hover:bg-[#076a94] disabled:opacity-50 cursor-pointer whitespace-nowrap";
const BTN_DANGER =
  "inline-flex h-[32px] items-center justify-center gap-1.5 rounded-[4px] bg-[#bb0000] px-3 !text-[12px] font-semibold !leading-none text-white transition-colors hover:bg-[#990000] disabled:opacity-50 cursor-pointer whitespace-nowrap";
const BTN_SECONDARY =
  "inline-flex h-[32px] items-center justify-center gap-1.5 rounded-[4px] border border-[#b9c9d2] bg-white px-3 !text-[12px] font-semibold !leading-none text-[#1d2d3e] transition-colors hover:border-[#087eaf] hover:bg-[#edf7fb] disabled:opacity-50 cursor-pointer whitespace-nowrap dark:border-[#1e3a5f] dark:bg-[#0d1b33] dark:text-slate-200 dark:hover:border-[#38bdf8] dark:hover:bg-[#152b4f]";
const BTN_CLOSE =
  "inline-flex h-[28px] w-[28px] items-center justify-center rounded-[4px] text-[#5b6770] transition-colors hover:bg-[#e5eaee] hover:text-[#1d2d3e] cursor-pointer dark:text-slate-400 dark:hover:bg-[#152b4f] dark:hover:text-slate-100";

interface BayMaintenanceModalProps {
  bay: EvChargerBayConfig;
  isEn: boolean;
  isSaving: boolean;
  onClose: () => void;
  onConfirm: (nextStatus: "available" | "maintenance", maintenanceNote: string) => void;
}

export const BayMaintenanceModal: React.FC<BayMaintenanceModalProps> = ({
  bay,
  isEn,
  isSaving,
  onClose,
  onConfirm,
}) => {
  const [nextStatus, setNextStatus] = useState<"available" | "maintenance">(
    bay.bayStatus === "maintenance" ? "available" : "maintenance"
  );
  const [note, setNote] = useState(bay.maintenanceNote || "");

  return (
    <div className={MODAL_OVERLAY} role="dialog" aria-modal="true">
      <div className={MODAL_CARD}>
        <div className={MODAL_HEADER}>
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-[#087eaf] dark:text-[#38bdf8]" />
            <h3 className="text-[13.5px] font-bold text-[#1d2d3e] dark:text-slate-100">
              {isEn ? `Manage Charger Bay ${bay.bayCode}` : `จัดการสถานะตู้ชาร์จ ${bay.bayCode}`}
            </h3>
          </div>
          <button type="button" onClick={onClose} className={BTN_CLOSE} aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <div className="text-[12px] text-[#5b6770] dark:text-slate-300">
            {bay.label} · {bay.powerKw} kW ·{" "}
            {isEn ? "Current:" : "สถานะปัจจุบัน:"}{" "}
            <span
              className={
                bay.bayStatus === "maintenance"
                  ? "font-semibold text-[#bb0000] dark:text-rose-400"
                  : "font-semibold text-[#107e3e] dark:text-emerald-400"
              }
            >
              {bay.bayStatus === "maintenance"
                ? isEn
                  ? "Out of Service / Maintenance"
                  : "ชำรุด / ซ่อมบำรุง"
                : isEn
                ? "Available"
                : "พร้อมใช้งาน"}
            </span>
          </div>

          <div>
            <label className={MODAL_LABEL}>
              {isEn ? "New Bay Status" : "กำหนดสถานะใหม่"}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setNextStatus("available")}
                className={`flex h-[34px] items-center justify-center gap-1.5 rounded-[4px] border !text-[12px] font-semibold !leading-none transition-colors cursor-pointer ${
                  nextStatus === "available"
                    ? "border-[#107e3e] bg-[#107e3e] text-white"
                    : "border-[#b9c9d2] bg-white text-[#1d2d3e] hover:bg-[#f2f5f7] dark:border-[#1e3a5f] dark:bg-[#0c1930] dark:text-slate-200"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {isEn ? "Available" : "พร้อมใช้งาน"}
              </button>
              <button
                type="button"
                onClick={() => setNextStatus("maintenance")}
                className={`flex h-[34px] items-center justify-center gap-1.5 rounded-[4px] border !text-[12px] font-semibold !leading-none transition-colors cursor-pointer ${
                  nextStatus === "maintenance"
                    ? "border-[#bb0000] bg-[#bb0000] text-white"
                    : "border-[#b9c9d2] bg-white text-[#1d2d3e] hover:bg-[#f2f5f7] dark:border-[#1e3a5f] dark:bg-[#0c1930] dark:text-slate-200"
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                {isEn ? "Maintenance" : "ชำรุด / ซ่อมบำรุง"}
              </button>
            </div>
          </div>

          {nextStatus === "maintenance" && (
            <div>
              <label className={MODAL_LABEL}>
                {isEn ? "Maintenance / Defect Note *" : "สาเหตุการปิดซ่อมบำรุง *"}
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={300}
                placeholder={
                  isEn
                    ? "e.g., Connector damaged, breaker tripped..."
                    : "เช่น หัวชาร์จชำรุด, เบรกเกอร์ทริป, รอช่างไฟฟ้าตรวจสอบ..."
                }
                className={MODAL_INPUT}
              />
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#d9e0e5] bg-[#f7f9fb] px-4 py-2.5 dark:border-[#1e3a5f] dark:bg-[#0d1b33]">
          <button type="button" onClick={onClose} className={BTN_SECONDARY} disabled={isSaving}>
            {isEn ? "Cancel" : "ยกเลิก"}
          </button>
          <button
            type="button"
            disabled={isSaving || (nextStatus === "maintenance" && !note.trim())}
            onClick={() => onConfirm(nextStatus, note.trim())}
            className={nextStatus === "maintenance" ? BTN_DANGER : BTN_PRIMARY}
          >
            {isSaving
              ? isEn
                ? "Saving..."
                : "กำลังบันทึก..."
              : isEn
              ? "Save Bay Status"
              : "บันทึกสถานะตู้ชาร์จ"}
          </button>
        </div>
      </div>
    </div>
  );
};

interface ForceStopSessionModalProps {
  session: EvChargingSessionRecord;
  nowMs: number;
  isEn: boolean;
  isSaving: boolean;
  onClose: () => void;
  onConfirm: (note: string) => void;
}

export const ForceStopSessionModal: React.FC<ForceStopSessionModalProps> = ({
  session,
  nowMs,
  isEn,
  isSaving,
  onClose,
  onConfirm,
}) => {
  const [note, setNote] = useState("");
  const preview = useMemo(
    () =>
      computePostChargingMetrics({
        startTimeMs: session.startTimeMs,
        endTimeMs: nowMs,
        startBatteryPct: session.startBatteryPct,
        tariffRatePerKwh: session.tariffRatePerKwh,
        chargerPowerKw: session.chargerPowerKw,
      }),
    [session, nowMs]
  );

  const tariffMeta = EV_TARIFF_META[session.tariffPeriod];

  return (
    <div className={MODAL_OVERLAY} role="dialog" aria-modal="true">
      <div className={MODAL_CARD}>
        <div className={MODAL_HEADER}>
          <div className="flex items-center gap-2">
            <Square className="h-4 w-4 text-[#bb0000] dark:text-rose-400" />
            <h3 className="text-[13.5px] font-bold text-[#1d2d3e] dark:text-slate-100">
              {isEn
                ? `Supervisor Force-Stop (${session.chargerId} · ${session.vehicleId})`
                : `สั่งหยุดชาร์จแทนพนักงาน (${session.chargerId} · ${session.vehicleId})`}
            </h3>
          </div>
          <button type="button" onClick={onClose} className={BTN_CLOSE} aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <div className="text-[12px] text-[#5b6770] dark:text-slate-300">
            {session.driverName} · {isEn ? "Started" : "เริ่มชาร์จ"}{" "}
            <span className="font-mono tabular-nums">{formatShortDateTime(session.startTimeMs)}</span>{" "}
            · {tariffMeta.shortLabel} ({session.tariffRatePerKwh.toFixed(4)} ฿/kWh)
          </div>

          <div className="grid grid-cols-2 divide-x divide-y divide-[#e5eaee] rounded-[4px] border border-[#d9e0e5] bg-[#f7f9fb] dark:divide-[#1e3a5f] dark:border-[#1e3a5f] dark:bg-[#0c1930]">
            <div className="px-3 py-2">
              <div className="text-[11px] font-semibold text-[#5b6770] dark:text-slate-400">
                {isEn ? "Auto Battery %" : "% แบตคำนวณอัตโนมัติ"}
              </div>
              <div className="mt-0.5 font-mono text-[15px] font-bold tabular-nums text-[#1d2d3e] dark:text-slate-100">
                {session.startBatteryPct}% → {preview.endBatteryPct.toFixed(1)}%
              </div>
            </div>
            <div className="px-3 py-2">
              <div className="text-[11px] font-semibold text-[#5b6770] dark:text-slate-400">
                {isEn ? "Charging Time" : "เวลาชาร์จรวม"}
              </div>
              <div className="mt-0.5 font-mono text-[15px] font-bold tabular-nums text-[#1d2d3e] dark:text-slate-100">
                {preview.totalChargingMinutes.toFixed(1)} {isEn ? "min" : "นาที"}
              </div>
              {nowMs >= session.estimatedFullTimeMs && (
                <div className="text-[10.5px] font-semibold text-[#107e3e] dark:text-emerald-400">
                  {isEn
                    ? "Frozen at 100% (calculation stopped)"
                    : "หยุดคำนวณทันทีเมื่อเต็ม 100%"}
                </div>
              )}
            </div>
            <div className="px-3 py-2">
              <div className="text-[11px] font-semibold text-[#5b6770] dark:text-slate-400">
                {isEn ? "Total Energy" : "พลังงานที่ประจุเข้า"}
              </div>
              <div className="mt-0.5 font-mono text-[15px] font-bold tabular-nums text-[#087eaf] dark:text-[#38bdf8]">
                {preview.energyKwh.toFixed(2)} kWh
              </div>
            </div>
            <div className="px-3 py-2">
              <div className="text-[11px] font-semibold text-[#5b6770] dark:text-slate-400">
                {isEn ? "Net Electricity Cost" : "ค่าไฟฟ้าสุทธิ"}
              </div>
              <div className="mt-0.5 font-mono text-[15px] font-bold tabular-nums text-[#107e3e] dark:text-emerald-400">
                ฿{preview.netCostThb.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>

          <div>
            <label className={MODAL_LABEL}>
              {isEn ? "Supervisor Force-Stop Note (Optional)" : "หมายเหตุการสั่งหยุดชาร์จแทน (ไม่บังคับ)"}
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
              placeholder={
                isEn
                  ? "e.g., Operator forgot to press stop after battery reached 100%"
                  : "เช่น พนักงานลืมกดหยุดชาร์จหลังแบตเต็ม 100%"
              }
              className={MODAL_INPUT}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#d9e0e5] bg-[#f7f9fb] px-4 py-2.5 dark:border-[#1e3a5f] dark:bg-[#0d1b33]">
          <button type="button" onClick={onClose} className={BTN_SECONDARY} disabled={isSaving}>
            {isEn ? "Cancel" : "ยกเลิก"}
          </button>
          <button
            type="button"
            onClick={() => onConfirm(note.trim())}
            className={BTN_DANGER}
            disabled={isSaving}
          >
            <Square className="h-3.5 w-3.5" />
            {isSaving
              ? isEn
                ? "Stopping..."
                : "กำลังหยุดชาร์จ..."
              : isEn
              ? "Confirm Force-Stop"
              : "ยืนยันสั่งหยุดชาร์จ"}
          </button>
        </div>
      </div>
    </div>
  );
};

interface EditSessionModalProps {
  session: EvChargingSessionRecord;
  isEn: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSave: (patch: {
    startOdometerKm: number;
    startHourMeter: number;
    startBatteryPct: number;
    endBatteryPct?: number;
    status: EvChargingSessionStatus;
    notes: string;
    overrideReason: string;
  }) => void;
}

export const EditSessionModal: React.FC<EditSessionModalProps> = ({
  session,
  isEn,
  isSaving,
  onClose,
  onSave,
}) => {
  const [startKm, setStartKm] = useState(String(session.startOdometerKm));
  const [startHours, setStartHours] = useState(String(session.startHourMeter));
  const [startPct, setStartPct] = useState(String(session.startBatteryPct));
  const [endPct, setEndPct] = useState(
    session.endBatteryPct !== undefined ? String(session.endBatteryPct) : ""
  );
  const [status, setStatus] = useState<EvChargingSessionStatus>(session.status);
  const [notes, setNotes] = useState(session.notes || "");
  const [overrideReason, setOverrideReason] = useState(session.meterOverrideReason || "");

  const recalculatedPreview = useMemo(() => {
    if (status !== "completed") return null;
    const sPct = Math.max(0, Math.min(99, Number(startPct) || 0));
    const ePct = endPct !== "" ? Math.max(sPct, Math.min(100, Number(endPct) || sPct)) : undefined;
    return computePostChargingMetrics({
      startTimeMs: session.startTimeMs,
      endTimeMs: session.endTimeMs ?? Date.now(),
      startBatteryPct: sPct,
      tariffRatePerKwh: session.tariffRatePerKwh,
      overrideEndBatteryPct: ePct,
      chargerPowerKw: session.chargerPowerKw,
    });
  }, [status, startPct, endPct, session]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const kmNum = Number(startKm);
    const hrNum = Number(startHours);
    const sPctNum = Number(startPct);
    const ePctNum = endPct !== "" ? Number(endPct) : undefined;
    if (!Number.isFinite(kmNum) || kmNum < 0 || !Number.isFinite(hrNum) || hrNum < 0) return;
    if (!Number.isFinite(sPctNum) || sPctNum < 0 || sPctNum > 99) return;
    onSave({
      startOdometerKm: kmNum,
      startHourMeter: hrNum,
      startBatteryPct: sPctNum,
      endBatteryPct: ePctNum !== undefined && Number.isFinite(ePctNum) ? ePctNum : undefined,
      status,
      notes: notes.trim(),
      overrideReason: overrideReason.trim(),
    });
  };

  return (
    <div className={MODAL_OVERLAY} role="dialog" aria-modal="true">
      <form onSubmit={handleSubmit} className={MODAL_CARD}>
        <div className={MODAL_HEADER}>
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-[#087eaf] dark:text-[#38bdf8]" />
            <h3 className="text-[13.5px] font-bold text-[#1d2d3e] dark:text-slate-100">
              {isEn
                ? `Edit Charging Session (${session.sessionCode})`
                : `แก้ไข / ปลดล็อกข้อมูลการชาร์จ (${session.sessionCode})`}
            </h3>
          </div>
          <button type="button" onClick={onClose} className={BTN_CLOSE} aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <div className="text-[12px] text-[#5b6770] dark:text-slate-300">
            {session.chargerId} · {session.vehicleId} · {session.driverName} ·{" "}
            {EV_TARIFF_META[session.tariffPeriod].shortLabel} ({session.tariffRatePerKwh.toFixed(4)} ฿/kWh)
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={MODAL_LABEL}>{isEn ? "Pre-Charge Odometer (KM)" : "เลขไมล์ KM ก่อนชาร์จ"}</label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={startKm}
                onChange={(e) => setStartKm(e.target.value)}
                required
                className={`${MODAL_INPUT} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={MODAL_LABEL}>{isEn ? "Pre-Charge Hour Meter (Hr)" : "ชั่วโมงมิเตอร์ก่อนชาร์จ"}</label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={startHours}
                onChange={(e) => setStartHours(e.target.value)}
                required
                className={`${MODAL_INPUT} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={MODAL_LABEL}>{isEn ? "Start Battery (%)" : "% แบตก่อนชาร์จ"}</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="99"
                value={startPct}
                onChange={(e) => setStartPct(e.target.value)}
                required
                className={`${MODAL_INPUT} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={MODAL_LABEL}>{isEn ? "End Battery (%)" : "% แบตหลังชาร์จ"}</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={endPct}
                onChange={(e) => setEndPct(e.target.value)}
                disabled={status !== "completed"}
                placeholder={status === "completed" ? "0-100" : "—"}
                className={`${MODAL_INPUT} font-mono tabular-nums disabled:opacity-50`}
              />
            </div>
            <div>
              <label className={MODAL_LABEL}>{isEn ? "Status" : "สถานะรอบชาร์จ"}</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as EvChargingSessionStatus)}
                className={MODAL_SELECT}
              >
                <option value="charging">{isEn ? "Charging" : "กำลังชาร์จ"}</option>
                <option value="completed">{isEn ? "Completed" : "เสร็จสิ้น"}</option>
                <option value="cancelled">{isEn ? "Cancelled" : "ยกเลิก"}</option>
              </select>
            </div>
          </div>

          {recalculatedPreview && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-[#d9e0e5] bg-[#f7f9fb] px-3 py-2 text-[11.5px] dark:border-[#1e3a5f] dark:bg-[#0c1930]">
              <span className="text-[#5b6770] dark:text-slate-300">
                {isEn ? "Recalculated Output:" : "คำนวณใหม่ตามสูตร:"}
              </span>
              <span className="font-mono font-bold tabular-nums text-[#1d2d3e] dark:text-slate-100">
                {recalculatedPreview.totalChargingMinutes.toFixed(1)} {isEn ? "min" : "นาที"} ·{" "}
                <span className="text-[#087eaf] dark:text-[#38bdf8]">
                  {recalculatedPreview.energyKwh.toFixed(2)} kWh
                </span>{" "}
                ·{" "}
                <span className="text-[#107e3e] dark:text-emerald-400">
                  ฿{recalculatedPreview.netCostThb.toFixed(2)}
                </span>
              </span>
            </div>
          )}

          <div>
            <label className={MODAL_LABEL}>
              {isEn ? "Supervisor Adjustment / Unlock Reason" : "เหตุผลการแก้ไข / ปลดล็อกโดยหัวหน้างาน"}
            </label>
            <input
              type="text"
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              maxLength={300}
              placeholder={
                isEn
                  ? "e.g., Corrected odometer typo or unlocked skipped reading"
                  : "เช่น แก้ไขเลขไมล์ที่คีย์ผิด หรือปลดล็อกกรณีข้ามการบันทึก"
              }
              className={MODAL_INPUT}
            />
          </div>

          <div>
            <label className={MODAL_LABEL}>{isEn ? "Notes" : "หมายเหตุเพิ่มเติม"}</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={500}
              className={MODAL_INPUT}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#d9e0e5] bg-[#f7f9fb] px-4 py-2.5 dark:border-[#1e3a5f] dark:bg-[#0d1b33]">
          <button type="button" onClick={onClose} className={BTN_SECONDARY} disabled={isSaving}>
            {isEn ? "Cancel" : "ยกเลิก"}
          </button>
          <button type="submit" className={BTN_PRIMARY} disabled={isSaving}>
            {isSaving
              ? isEn
                ? "Saving..."
                : "กำลังบันทึก..."
              : isEn
              ? "Save Changes"
              : "บันทึกการแก้ไข"}
          </button>
        </div>
      </form>
    </div>
  );
};
