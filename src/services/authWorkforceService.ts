/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  deleteField,
  onSnapshot,
  getDocs,
  writeBatch,
  query,
  limit,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "./firebase";
import firebaseConfig from "../../firebase-applet-config.json";
import {
  Employee,
  EMPLOYEE_GRADES,
  EmployeeGrade,
  Vehicle,
  VehicleAssignment,
  WmsActivityLogRecord,
  WmsSectionId,
  WmsSessionUser,
} from "../types/officer";
import {
  loadStoredEmployees,
  saveStoredEmployees,
  loadStoredVehicles,
  saveStoredVehicles,
  loadStoredAssignments,
  saveStoredAssignments,
  normalizeDepartmentName,
} from "../data/officerData";
import { compareEmployeesByPosition } from "../utils/positionOrder";
import {
  getSectionIdForMenu,
  getSectionMeta,
  resolveEmployeeAllowedSections,
} from "../utils/sectionPermissions";
import { resolveVehicleType } from "../utils/vehicleHelpers";

export const WMS_EMPLOYEES_COLLECTION = "wms_employees";
export const WMS_VEHICLES_COLLECTION = "wms_vehicles";
export const WMS_VEHICLE_ASSIGNMENTS_COLLECTION = "wms_vehicle_assignments";
export const WMS_ACTIVITY_LOGS_COLLECTION = "wms_activity_logs";

const STORAGE_KEY_CURRENT_SESSION = "tmt_wms_current_session_v1";
const STORAGE_KEY_ACTIVITY_LOGS = "tmt_wms_activity_logs_v1";
const MAX_CACHED_LOGS = 250;

function sanitizeDocId(id: string): string {
  const cleaned = String(id || "")
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, "_")
    .slice(0, 128);
  return cleaned || `ID_${Date.now()}`;
}

function stripUndefinedDeep<T>(obj: T): T {
  if (Array.isArray(obj)) {
    return obj
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (obj !== null && typeof obj === "object") {
    const cleaned: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      if (value !== undefined) {
        cleaned[key] = stripUndefinedDeep(value);
      }
    }
    return cleaned as T;
  }
  return obj;
}

export function formatLocalTimestamp(): {
  timestamp: string;
  dateYmd: string;
  timeHm: string;
} {
  const now = new Date();
  const dateYmd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;
  const timeHms = now.toTimeString().slice(0, 8);
  return {
    timestamp: `${dateYmd} ${timeHms}`,
    dateYmd,
    timeHm: timeHms.slice(0, 5),
  };
}

// ============================================================================
// Active Session Accessor (Readable across components and data services)
// ============================================================================
let cachedSessionUser: WmsSessionUser | null = (() => {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_CURRENT_SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WmsSessionUser;
    if (parsed && typeof parsed.employeeId === "string" && parsed.employeeId.trim()) {
      return {
        ...parsed,
        department: normalizeDepartmentName(parsed.department) || parsed.department,
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
})();

export function getActiveWmsSessionUser(): WmsSessionUser | null {
  return cachedSessionUser;
}

export function setActiveWmsSessionUser(user: WmsSessionUser | null): void {
  const normalizedUser = user
    ? {
        ...user,
        department: normalizeDepartmentName(user.department) || user.department,
      }
    : null;
  cachedSessionUser = normalizedUser;
  if (typeof window === "undefined") return;
  try {
    if (normalizedUser) {
      const serialized = JSON.stringify(normalizedUser);
      try {
        window.localStorage.setItem(STORAGE_KEY_CURRENT_SESSION, serialized);
      } catch {
        // Recover from QuotaExceededError (e.g. legacy bloated employee/log cache) and retry
        try {
          window.localStorage.removeItem("tmt_wms_employees_v2");
          window.localStorage.removeItem(STORAGE_KEY_ACTIVITY_LOGS);
          window.localStorage.setItem(STORAGE_KEY_CURRENT_SESSION, serialized);
        } catch {
          // ignore secondary storage errors; in-memory session remains active
        }
      }
    } else {
      window.localStorage.removeItem(STORAGE_KEY_CURRENT_SESSION);
    }
  } catch {
    // ignore storage errors
  }
}

export function getActiveRecorderDisplay(fallback = "WMS System"): {
  employeeId: string;
  employeeName: string;
  department: string;
  label: string;
} {
  if (cachedSessionUser) {
    return {
      employeeId: cachedSessionUser.employeeId,
      employeeName: cachedSessionUser.employeeName,
      department: cachedSessionUser.department,
      label: `${cachedSessionUser.employeeName} (${cachedSessionUser.employeeId})`,
    };
  }
  return {
    employeeId: "SYSTEM",
    employeeName: fallback,
    department: "-",
    label: fallback,
  };
}

// ============================================================================
// Centralized Employee Directory Cloud Sync (wms_employees)
// ============================================================================
let hasSyncedLocalEmployeesToCloud = false;
const migratedLegacyDepartmentCollections = new Set<string>();

/**
 * One-time idempotent migration that rewrites legacy department names
 * (Admin & Incoming -> A&I, Material Handling - Fleet -> MH, Warehouse 1 - Coil Yard -> Coil,
 * Warehouse 1 - RM Staging -> SSRM, Warehouse 1 - Slitting Bay -> Film) in Firestore.
 * Performs zero writes if all documents already use current names.
 */
async function migrateLegacyDepartmentsInCollectionOnce(
  collectionName: string,
  legacyDocs: Array<{ docId: string; department: string }>
): Promise<void> {
  if (legacyDocs.length === 0 || migratedLegacyDepartmentCollections.has(collectionName)) {
    return;
  }
  migratedLegacyDepartmentCollections.add(collectionName);

  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < legacyDocs.length; i += CHUNK_SIZE) {
      const chunk = legacyDocs.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      chunk.forEach(({ docId, department }) => {
        batch.set(doc(db, collectionName, docId), { department }, { merge: true });
      });
      await withTimeout(
        batch.commit(),
        8000,
        `migrateLegacyDepartments(${collectionName})`
      );
    }
  } catch (err) {
    console.warn(`Legacy department migration skipped for ${collectionName}:`, err);
  }
}

export async function saveWmsEmployeeToCloud(employee: Employee): Promise<void> {
  const docId = sanitizeDocId(employee.employeeId || employee.id);
  const normalizedDepartment = normalizeDepartmentName(employee.department) || employee.department || "-";
  const normalizedEmp: Employee = {
    ...employee,
    department: normalizedDepartment,
  };
  const payload = {
    ...stripUndefinedDeep({
      ...normalizedEmp,
      id: docId,
      employeeId: normalizedEmp.employeeId.trim().toUpperCase(),
      allowedSections: resolveEmployeeAllowedSections(normalizedEmp),
      updatedAt: normalizedEmp.updatedAt || formatLocalTimestamp().timestamp,
    }),
    ...(normalizedEmp.employeeGrade ? {} : { employeeGrade: deleteField() }),
  };

  try {
    await setDoc(doc(db, WMS_EMPLOYEES_COLLECTION, docId), payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${WMS_EMPLOYEES_COLLECTION}/${docId}`);
  }
}

export async function syncEmployeeRosterDiffToCloud(
  prevList: Employee[],
  nextList: Employee[]
): Promise<void> {
  const normalizedNextList = nextList.map((emp) => ({
    ...emp,
    department: normalizeDepartmentName(emp.department) || emp.department || "-",
  }));
  saveStoredEmployees(normalizedNextList);

  const prevMap = new Map<string, Employee>();
  prevList.forEach((e) => prevMap.set(sanitizeDocId(e.employeeId || e.id), e));

  const nextIds = new Set<string>();
  const upserts: Employee[] = [];

  normalizedNextList.forEach((emp) => {
    const key = sanitizeDocId(emp.employeeId || emp.id);
    nextIds.add(key);
    const prev = prevMap.get(key);
    if (!prev || JSON.stringify(prev) !== JSON.stringify(emp)) {
      upserts.push(emp);
    }
  });

  const deletedIds: string[] = [];
  prevMap.forEach((_, key) => {
    if (!nextIds.has(key)) deletedIds.push(key);
  });

  if (upserts.length === 0 && deletedIds.length === 0) return;

  try {
    const batch = writeBatch(db);
    upserts.forEach((emp) => {
      const docId = sanitizeDocId(emp.employeeId || emp.id);
      const payload = {
        ...stripUndefinedDeep({
          ...emp,
          id: docId,
          employeeId: emp.employeeId.trim().toUpperCase(),
          allowedSections: resolveEmployeeAllowedSections(emp),
        }),
        ...(emp.employeeGrade ? {} : { employeeGrade: deleteField() }),
      };
      batch.set(doc(db, WMS_EMPLOYEES_COLLECTION, docId), payload, { merge: true });
    });
    deletedIds.forEach((docId) => {
      batch.delete(doc(db, WMS_EMPLOYEES_COLLECTION, docId));
    });
    await batch.commit();
  } catch (error) {
    // Fallback individual writes so partial errors still surface properly
    for (const emp of upserts) {
      await saveWmsEmployeeToCloud(emp);
    }
    for (const docId of deletedIds) {
      try {
        await deleteDoc(doc(db, WMS_EMPLOYEES_COLLECTION, docId));
      } catch (delErr) {
        handleFirestoreError(delErr, OperationType.DELETE, `${WMS_EMPLOYEES_COLLECTION}/${docId}`);
      }
    }
    if (upserts.length === 0 && deletedIds.length === 0) {
      handleFirestoreError(error, OperationType.WRITE, WMS_EMPLOYEES_COLLECTION);
    }
  }
}

export interface WmsEmployeeSyncStatus {
  isLoading: boolean;
  hasSyncedFromServer: boolean;
  error: string | null;
}

const FIRESTORE_REST_BASE = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents`;

function decodeFirestoreRestValue(val: Record<string, unknown> | undefined): unknown {
  if (!val || typeof val !== "object") return undefined;
  if ("stringValue" in val) return val.stringValue;
  if ("integerValue" in val) return Number(val.integerValue);
  if ("doubleValue" in val) return Number(val.doubleValue);
  if ("booleanValue" in val) return Boolean(val.booleanValue);
  if ("nullValue" in val) return null;
  if ("arrayValue" in val) {
    const arr = (val.arrayValue as { values?: Record<string, unknown>[] })?.values || [];
    return arr.map((item) => decodeFirestoreRestValue(item));
  }
  if ("mapValue" in val) {
    const fields = (val.mapValue as { fields?: Record<string, Record<string, unknown>> })?.fields || {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreRestValue(v);
    }
    return out;
  }
  return undefined;
}

function normalizeEmployeeRecord(raw: Partial<Employee>, fallbackDocId: string): Employee {
  const normalizedId = String(raw.employeeId || fallbackDocId || "")
    .trim()
    .toUpperCase();
  const rawGrade = typeof raw.employeeGrade === "string" ? raw.employeeGrade.trim().toUpperCase() : "";
  const validGrade = (EMPLOYEE_GRADES as readonly string[]).includes(rawGrade)
    ? (rawGrade as EmployeeGrade)
    : undefined;
  const base = {
    ...raw,
    id: String(raw.id || fallbackDocId || normalizedId),
    employeeId: normalizedId,
    employeeName: String(raw.employeeName || "").trim(),
    department: normalizeDepartmentName(raw.department) || "-",
    jobPosition: String(raw.jobPosition || "-"),
    role: (raw.role || "Operator") as Employee["role"],
    employeeGrade: validGrade,
    phoneNumber: String(raw.phoneNumber || ""),
    employmentStatus: (raw.employmentStatus === "Inactive" ? "Inactive" : "Active") as Employee["employmentStatus"],
    createdAt: String(raw.createdAt || ""),
    updatedAt: String(raw.updatedAt || ""),
  };
  return {
    ...base,
    allowedSections: resolveEmployeeAllowedSections(base),
  };
}

function parseFirestoreRestEmployeeDoc(docObj: {
  name?: string;
  fields?: Record<string, Record<string, unknown>>;
}): Employee | null {
  if (!docObj?.fields) return null;
  const docId = String(docObj.name || "").split("/").pop() || "";
  const raw: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(docObj.fields)) {
    raw[key] = decodeFirestoreRestValue(val);
  }
  if (!raw.employeeId && !docId) return null;
  return normalizeEmployeeRecord(raw as Partial<Employee>, docId);
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timeout`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchWmsEmployeeByIdViaRest(docId: string): Promise<Employee | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `${FIRESTORE_REST_BASE}/${WMS_EMPLOYEES_COLLECTION}/${encodeURIComponent(docId)}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (res.status === 404) return null;
    if (!res.ok) return null;
    const json = (await res.json()) as {
      name?: string;
      fields?: Record<string, Record<string, unknown>>;
    };
    return parseFirestoreRestEmployeeDoc(json);
  } catch {
    return null;
  }
}

async function fetchAllWmsEmployeesViaRest(): Promise<Employee[] | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const res = await fetch(`${FIRESTORE_REST_BASE}:runQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: WMS_EMPLOYEES_COLLECTION }],
        },
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      document?: { name?: string; fields?: Record<string, Record<string, unknown>> };
    }>;
    if (!Array.isArray(rows)) return null;
    const list: Employee[] = [];
    for (const row of rows) {
      if (row.document) {
        const emp = parseFirestoreRestEmployeeDoc(row.document);
        if (emp) list.push(emp);
      }
    }
    list.sort(compareEmployeesByPosition);
    return list;
  } catch {
    return null;
  }
}

/**
 * Fast direct single-document lookup by Employee ID (~100ms, 1 read).
 * Works even before the full 110+ employee collection finishes syncing or if WebChannel stalls.
 */
export async function fetchWmsEmployeeByIdFromCloud(
  employeeIdInput: string
): Promise<Employee | null> {
  const normalized = String(employeeIdInput || "").trim().toUpperCase();
  if (!normalized) return null;
  const docId = sanitizeDocId(normalized);

  try {
    const snap = await withTimeout(
      getDoc(doc(db, WMS_EMPLOYEES_COLLECTION, docId)),
      3500,
      "getDoc(wms_employees)"
    );
    if (snap.exists()) {
      return normalizeEmployeeRecord(snap.data() as Partial<Employee>, snap.id);
    }
  } catch {
    // Fall through to plain HTTPS REST lookup
  }

  return await fetchWmsEmployeeByIdViaRest(docId);
}

export function subscribeToWmsEmployees(
  onUpdate: (employees: Employee[]) => void,
  onStatus?: (status: WmsEmployeeSyncStatus) => void
): () => void {
  let isDisposed = false;
  let receivedServerData = false;

  const cached = loadStoredEmployees();
  if (cached.length > 0) {
    onUpdate([...cached].sort(compareEmployeesByPosition));
  }
  onStatus?.({
    isLoading: true,
    hasSyncedFromServer: false,
    error: null,
  });

  // Safety watchdog: if Firestore WebChannel/IndexedDB stalls > 4s, fetch directly via SDK/REST
  const fallbackTimer = setTimeout(() => {
    if (isDisposed || receivedServerData) return;
    void fetchWmsEmployeesOnce()
      .then((list) => {
        if (isDisposed || receivedServerData) return;
        receivedServerData = true;
        if (list.length > 0) {
          onUpdate(list);
        }
        onStatus?.({
          isLoading: false,
          hasSyncedFromServer: true,
          error: null,
        });
      })
      .catch((err) => {
        if (isDisposed || receivedServerData) return;
        onStatus?.({
          isLoading: false,
          hasSyncedFromServer: false,
          error: err instanceof Error ? err.message : "ไม่สามารถเชื่อมต่อฐานข้อมูลพนักงานได้",
        });
      });
  }, 4000);

  const colRef = collection(db, WMS_EMPLOYEES_COLLECTION);
  const unsub = onSnapshot(
    colRef,
    (snapshot) => {
      if (isDisposed) return;

      const legacyDeptUpdates: Array<{ docId: string; department: string }> = [];
      const cloudList: Employee[] = snapshot.docs.map((d) => {
        const raw = d.data() as Partial<Employee>;
        const normalized = normalizeEmployeeRecord(raw, d.id);
        if (
          !snapshot.metadata.fromCache &&
          typeof raw.department === "string" &&
          raw.department.trim() !== "" &&
          raw.department.trim() !== normalized.department &&
          normalized.department !== "-"
        ) {
          legacyDeptUpdates.push({ docId: d.id, department: normalized.department });
        }
        return normalized;
      });

      if (!snapshot.metadata.fromCache && legacyDeptUpdates.length > 0) {
        void migrateLegacyDepartmentsInCollectionOnce(
          WMS_EMPLOYEES_COLLECTION,
          legacyDeptUpdates
        );
      }

      // Do NOT treat an empty IndexedDB cache snapshot as an empty database while waiting for server
      if (cloudList.length === 0 && snapshot.metadata.fromCache) {
        return;
      }

      if (!snapshot.metadata.fromCache || cloudList.length > 0) {
        receivedServerData = true;
        clearTimeout(fallbackTimer);
      }

      if (cloudList.length === 0 && !hasSyncedLocalEmployeesToCloud) {
        hasSyncedLocalEmployeesToCloud = true;
        const localNow = loadStoredEmployees();
        if (localNow.length > 0) {
          void syncEmployeeRosterDiffToCloud([], localNow);
          onUpdate(localNow);
          onStatus?.({
            isLoading: false,
            hasSyncedFromServer: true,
            error: null,
          });
          return;
        }
      }

      hasSyncedLocalEmployeesToCloud = true;
      cloudList.sort(compareEmployeesByPosition);
      saveStoredEmployees(cloudList);
      onUpdate(cloudList);
      onStatus?.({
        isLoading: false,
        hasSyncedFromServer: !snapshot.metadata.fromCache || cloudList.length > 0,
        error: null,
      });
    },
    (error) => {
      if (isDisposed) return;
      clearTimeout(fallbackTimer);
      console.warn("subscribeToWmsEmployees snapshot error, attempting REST fallback:", error);
      void fetchAllWmsEmployeesViaRest().then((restList) => {
        if (isDisposed) return;
        if (restList) {
          receivedServerData = true;
          saveStoredEmployees(restList);
          onUpdate(restList);
          onStatus?.({
            isLoading: false,
            hasSyncedFromServer: true,
            error: null,
          });
          return;
        }
        const msg =
          error instanceof Error ? error.message : "ไม่สามารถโหลดรายชื่อพนักงานจากฐานข้อมูลกลางได้";
        onStatus?.({
          isLoading: false,
          hasSyncedFromServer: false,
          error: msg,
        });
      });
    }
  );

  return () => {
    isDisposed = true;
    clearTimeout(fallbackTimer);
    unsub();
  };
}

export async function fetchWmsEmployeesOnce(): Promise<Employee[]> {
  try {
    const snap = await withTimeout(
      getDocs(collection(db, WMS_EMPLOYEES_COLLECTION)),
      5000,
      "getDocs(wms_employees)"
    );
    const list: Employee[] = snap.docs.map((d) =>
      normalizeEmployeeRecord(d.data() as Partial<Employee>, d.id)
    );
    list.sort(compareEmployeesByPosition);
    if (list.length > 0) {
      saveStoredEmployees(list);
    }
    return list;
  } catch (sdkErr) {
    console.warn("getDocs(wms_employees) failed, trying REST fallback:", sdkErr);
    const restList = await fetchAllWmsEmployeesViaRest();
    if (restList) {
      if (restList.length > 0) {
        saveStoredEmployees(restList);
      }
      return restList;
    }
    const cached = loadStoredEmployees();
    if (cached.length > 0) {
      return cached;
    }
    throw sdkErr;
  }
}

// ============================================================================
// Centralized Vehicle Fleet Cloud Sync (wms_vehicles) - Shared across warehouse
// ============================================================================
let hasSyncedLocalVehiclesToCloud = false;
const wmsVehicleSubscribers = new Set<(vehicles: Vehicle[]) => void>();

function encodeWmsRestValue(val: unknown): Record<string, unknown> {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === "boolean") return { booleanValue: val };
  if (typeof val === "number") {
    if (!Number.isFinite(val)) return { integerValue: "0" };
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === "string") return { stringValue: val };
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.filter((item) => item !== undefined).map((item) => encodeWmsRestValue(item)),
      },
    };
  }
  if (typeof val === "object") {
    const fields: Record<string, Record<string, unknown>> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = encodeWmsRestValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

async function upsertWmsDocViaRest(
  collectionName: string,
  docId: string,
  payload: Record<string, unknown>,
  timeoutMs = 8000
): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const fields: Record<string, Record<string, unknown>> = {};
    for (const [k, v] of Object.entries(payload)) {
      if (v !== undefined) fields[k] = encodeWmsRestValue(v);
    }
    const res = await fetch(
      `${FIRESTORE_REST_BASE}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fields }),
        signal: controller.signal,
      }
    );
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function deleteWmsDocViaRest(
  collectionName: string,
  docId: string,
  timeoutMs = 8000
): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(
      `${FIRESTORE_REST_BASE}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`,
      {
        method: "DELETE",
        signal: controller.signal,
      }
    );
    return res.ok || res.status === 404;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function normalizeVehicleRecord(raw: Partial<Vehicle>, fallbackDocId: string): Vehicle {
  const normalizedVehicleId = String(raw.vehicleId || raw.number || fallbackDocId || "")
    .trim()
    .toUpperCase();
  const resolvedType = resolveVehicleType({
    ...raw,
    vehicleId: normalizedVehicleId,
    vehicleType: raw.vehicleType || "Forklift",
  });
  return {
    ...(raw as Vehicle),
    id: String(raw.id || fallbackDocId || normalizedVehicleId),
    vehicleId: normalizedVehicleId,
    number: String(raw.number || normalizedVehicleId),
    vehicleType: resolvedType,
    type:
      resolvedType === "ElectricTractor"
        ? `หัวลากไฟฟ้า ${raw.capacityTon ? `${raw.capacityTon}T` : ""}`.trim()
        : raw.type || resolvedType,
    description: String(raw.description || ""),
    registrationNumber: raw.registrationNumber || `TMT-${normalizedVehicleId}`,
    activeStatus: raw.activeStatus || "Active",
    operationalStatus: raw.operationalStatus || "Available",
    department: normalizeDepartmentName(raw.department) || "MH",
    status:
      raw.status ||
      (raw.operationalStatus === "Maintenance"
        ? "Maintenance"
        : raw.activeStatus === "Inactive"
        ? "Inactive"
        : "Available"),
    createdAt: String(raw.createdAt || ""),
    updatedAt: String(raw.updatedAt || ""),
  };
}

function parseFirestoreRestVehicleDoc(docObj: {
  name?: string;
  fields?: Record<string, Record<string, unknown>>;
}): Vehicle | null {
  if (!docObj?.fields) return null;
  const docId = String(docObj.name || "").split("/").pop() || "";
  const raw: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(docObj.fields)) {
    raw[key] = decodeFirestoreRestValue(val);
  }
  if (!raw.vehicleId && !raw.number && !docId) return null;
  return normalizeVehicleRecord(raw as Partial<Vehicle>, docId);
}

async function fetchAllWmsVehiclesViaRest(): Promise<Vehicle[] | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const res = await fetch(`${FIRESTORE_REST_BASE}:runQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: WMS_VEHICLES_COLLECTION }],
        },
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      document?: { name?: string; fields?: Record<string, Record<string, unknown>> };
    }>;
    if (!Array.isArray(rows)) return null;
    const list: Vehicle[] = [];
    for (const row of rows) {
      if (row.document) {
        const veh = parseFirestoreRestVehicleDoc(row.document);
        if (veh) list.push(veh);
      }
    }
    list.sort((a, b) => a.vehicleId.localeCompare(b.vehicleId, undefined, { numeric: true }));
    return list;
  } catch {
    return null;
  }
}

function broadcastWmsVehicles(list: Vehicle[]): void {
  saveStoredVehicles(list);
  wmsVehicleSubscribers.forEach((cb) => {
    try {
      cb(list);
    } catch {
      // ignore subscriber callback error
    }
  });
}

export async function fetchWmsVehiclesOnce(forceRefresh = false): Promise<Vehicle[]> {
  try {
    const snap = await withTimeout(
      getDocs(collection(db, WMS_VEHICLES_COLLECTION)),
      4500,
      "getDocs(wms_vehicles)"
    );
    const list: Vehicle[] = snap.docs.map((d) =>
      normalizeVehicleRecord(d.data() as Partial<Vehicle>, d.id)
    );
    if (snap.metadata.fromCache || (list.length === 0 && forceRefresh)) {
      const restList = await fetchAllWmsVehiclesViaRest();
      if (restList && restList.length > 0) {
        broadcastWmsVehicles(restList);
        return restList;
      }
    }
    list.sort((a, b) => a.vehicleId.localeCompare(b.vehicleId, undefined, { numeric: true }));
    if (list.length > 0) {
      broadcastWmsVehicles(list);
    }
    return list;
  } catch {
    const restList = await fetchAllWmsVehiclesViaRest();
    if (restList) {
      if (restList.length > 0) {
        broadcastWmsVehicles(restList);
      }
      return restList;
    }
    return loadStoredVehicles().map((raw) => normalizeVehicleRecord(raw, raw.id));
  }
}

export async function saveWmsVehicleToCloud(vehicle: Vehicle): Promise<void> {
  const normalizedVehicleId = String(vehicle.vehicleId || vehicle.number || vehicle.id || "")
    .trim()
    .toUpperCase();
  const docId = sanitizeDocId(normalizedVehicleId);
  const resolvedType = resolveVehicleType({ ...vehicle, vehicleId: normalizedVehicleId });
  const payload = stripUndefinedDeep({
    ...vehicle,
    id: vehicle.id || docId,
    vehicleId: normalizedVehicleId,
    number: normalizedVehicleId,
    vehicleType: resolvedType,
    department: normalizeDepartmentName(vehicle.department) || "MH",
    updatedAt: vehicle.updatedAt || formatLocalTimestamp().timestamp,
  });

  try {
    await withTimeout(
      setDoc(doc(db, WMS_VEHICLES_COLLECTION, docId), payload, { merge: true }),
      5000,
      `setDoc(wms_vehicles/${docId})`
    );
  } catch (error) {
    const restOk = await upsertWmsDocViaRest(
      WMS_VEHICLES_COLLECTION,
      docId,
      payload as unknown as Record<string, unknown>
    );
    if (!restOk) {
      handleFirestoreError(error, OperationType.WRITE, `${WMS_VEHICLES_COLLECTION}/${docId}`);
    }
  }
}

export async function deleteWmsVehicleFromCloud(vehicle: Vehicle): Promise<void> {
  const normalizedVehicleId = String(vehicle.vehicleId || vehicle.number || vehicle.id || "")
    .trim()
    .toUpperCase();
  const candidateDocIds = new Set<string>();
  if (normalizedVehicleId) {
    candidateDocIds.add(sanitizeDocId(normalizedVehicleId));
  }
  const rawId = String(vehicle.id || "").trim();
  if (rawId && /^[a-zA-Z0-9_\-]+$/.test(rawId) && rawId.length <= 128) {
    candidateDocIds.add(rawId);
  }
  if (rawId) {
    candidateDocIds.add(sanitizeDocId(rawId));
  }

  for (const docId of candidateDocIds) {
    try {
      await withTimeout(
        deleteDoc(doc(db, WMS_VEHICLES_COLLECTION, docId)),
        5000,
        `deleteDoc(wms_vehicles/${docId})`
      );
    } catch (error) {
      const restOk = await deleteWmsDocViaRest(WMS_VEHICLES_COLLECTION, docId);
      if (!restOk) {
        handleFirestoreError(error, OperationType.DELETE, `${WMS_VEHICLES_COLLECTION}/${docId}`);
      }
    }
  }
}

export async function syncVehicleFleetDiffToCloud(
  prevList: Vehicle[],
  nextList: Vehicle[]
): Promise<void> {
  saveStoredVehicles(nextList);

  const prevMap = new Map<string, Vehicle>();
  prevList.forEach((v) => {
    const key = sanitizeDocId(v.vehicleId || v.number || v.id);
    prevMap.set(key, v);
  });

  const nextIds = new Set<string>();
  const upserts: Vehicle[] = [];

  nextList.forEach((v) => {
    const key = sanitizeDocId(v.vehicleId || v.number || v.id);
    nextIds.add(key);
    const prev = prevMap.get(key);
    if (!prev || JSON.stringify(prev) !== JSON.stringify(v)) {
      upserts.push(v);
    }
  });

  const deletedIds: string[] = [];
  prevMap.forEach((_, key) => {
    if (!nextIds.has(key)) deletedIds.push(key);
  });

  if (upserts.length === 0 && deletedIds.length === 0) return;

  try {
    const batch = writeBatch(db);
    upserts.forEach((v) => {
      const normalizedVehicleId = String(v.vehicleId || v.number || v.id || "")
        .trim()
        .toUpperCase();
      const docId = sanitizeDocId(normalizedVehicleId);
      const resolvedType = resolveVehicleType({ ...v, vehicleId: normalizedVehicleId });
      const payload = stripUndefinedDeep({
        ...v,
        id: v.id || docId,
        vehicleId: normalizedVehicleId,
        number: normalizedVehicleId,
        vehicleType: resolvedType,
        updatedAt: v.updatedAt || formatLocalTimestamp().timestamp,
      });
      batch.set(doc(db, WMS_VEHICLES_COLLECTION, docId), payload, { merge: true });
    });
    deletedIds.forEach((docId) => {
      batch.delete(doc(db, WMS_VEHICLES_COLLECTION, docId));
    });
    await withTimeout(batch.commit(), 5000, "batch.commit(wms_vehicles)");
  } catch (error) {
    for (const v of upserts) {
      await saveWmsVehicleToCloud(v);
    }
    for (const docId of deletedIds) {
      try {
        await withTimeout(
          deleteDoc(doc(db, WMS_VEHICLES_COLLECTION, docId)),
          5000,
          `deleteDoc(wms_vehicles/${docId})`
        );
      } catch (delErr) {
        const restOk = await deleteWmsDocViaRest(WMS_VEHICLES_COLLECTION, docId);
        if (!restOk) {
          handleFirestoreError(delErr, OperationType.DELETE, `${WMS_VEHICLES_COLLECTION}/${docId}`);
        }
      }
    }
    if (upserts.length === 0 && deletedIds.length === 0) {
      handleFirestoreError(error, OperationType.WRITE, WMS_VEHICLES_COLLECTION);
    }
  }
}

export function subscribeToWmsVehicles(
  onUpdate: (vehicles: Vehicle[]) => void
): () => void {
  let isDisposed = false;
  let receivedServerData = false;

  const localCb = (list: Vehicle[]) => {
    if (!isDisposed) onUpdate(list);
  };
  wmsVehicleSubscribers.add(localCb);

  const cached = loadStoredVehicles().map((raw) => normalizeVehicleRecord(raw, raw.id));
  if (cached.length > 0) {
    onUpdate(cached);
  }

  // Safety watchdog: if Firestore WebChannel stalls > 3.5s, hydrate directly via HTTPS REST
  const fallbackTimer = setTimeout(() => {
    if (isDisposed || receivedServerData) return;
    void fetchAllWmsVehiclesViaRest().then((restList) => {
      if (isDisposed || receivedServerData || !restList) return;
      receivedServerData = true;
      hasSyncedLocalVehiclesToCloud = true;
      if (restList.length > 0) {
        saveStoredVehicles(restList);
        onUpdate(restList);
      }
    });
  }, 3500);

  const colRef = collection(db, WMS_VEHICLES_COLLECTION);
  const unsub = onSnapshot(
    colRef,
    (snapshot) => {
      if (isDisposed) return;

      const legacyVehicleDeptUpdates: Array<{ docId: string; department: string }> = [];
      const cloudList: Vehicle[] = snapshot.docs.map((d) => {
        const raw = d.data() as Partial<Vehicle>;
        const normalized = normalizeVehicleRecord(raw, d.id);
        if (
          !snapshot.metadata.fromCache &&
          typeof raw.department === "string" &&
          raw.department.trim() !== "" &&
          raw.department.trim() !== normalized.department
        ) {
          legacyVehicleDeptUpdates.push({ docId: d.id, department: normalized.department });
        }
        return normalized;
      });

      if (!snapshot.metadata.fromCache && legacyVehicleDeptUpdates.length > 0) {
        void migrateLegacyDepartmentsInCollectionOnce(
          WMS_VEHICLES_COLLECTION,
          legacyVehicleDeptUpdates
        );
      }

      // Do NOT overwrite vehicles with an empty IndexedDB cache snapshot while waiting for server
      if (cloudList.length === 0 && snapshot.metadata.fromCache) {
        return;
      }

      if (!snapshot.metadata.fromCache || cloudList.length > 0) {
        receivedServerData = true;
        clearTimeout(fallbackTimer);
      }

      if (cloudList.length === 0 && !hasSyncedLocalVehiclesToCloud) {
        hasSyncedLocalVehiclesToCloud = true;
        const localNow = loadStoredVehicles();
        if (localNow.length > 0) {
          void syncVehicleFleetDiffToCloud([], localNow);
          onUpdate(localNow);
          return;
        }
      }

      hasSyncedLocalVehiclesToCloud = true;
      cloudList.sort((a, b) =>
        a.vehicleId.localeCompare(b.vehicleId, undefined, { numeric: true })
      );
      saveStoredVehicles(cloudList);
      onUpdate(cloudList);
    },
    (error) => {
      if (isDisposed) return;
      clearTimeout(fallbackTimer);
      void fetchAllWmsVehiclesViaRest().then((restList) => {
        if (isDisposed) return;
        if (restList && restList.length > 0) {
          receivedServerData = true;
          hasSyncedLocalVehiclesToCloud = true;
          saveStoredVehicles(restList);
          onUpdate(restList);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, WMS_VEHICLES_COLLECTION);
      });
    }
  );

  return () => {
    isDisposed = true;
    clearTimeout(fallbackTimer);
    wmsVehicleSubscribers.delete(localCb);
    unsub();
  };
}

// ============================================================================
// Centralized Vehicle Assignments Cloud Sync (wms_vehicle_assignments)
// ============================================================================
let hasSyncedLocalAssignmentsToCloud = false;

export async function syncVehicleAssignmentsDiffToCloud(
  prevList: VehicleAssignment[],
  nextList: VehicleAssignment[]
): Promise<void> {
  saveStoredAssignments(nextList);

  const prevMap = new Map<string, VehicleAssignment>();
  prevList.forEach((a) => prevMap.set(sanitizeDocId(a.id), a));

  const nextIds = new Set<string>();
  const upserts: VehicleAssignment[] = [];

  nextList.forEach((a) => {
    const key = sanitizeDocId(a.id);
    nextIds.add(key);
    const prev = prevMap.get(key);
    if (!prev || JSON.stringify(prev) !== JSON.stringify(a)) {
      upserts.push(a);
    }
  });

  const deletedIds: string[] = [];
  prevMap.forEach((_, key) => {
    if (!nextIds.has(key)) deletedIds.push(key);
  });

  if (upserts.length === 0 && deletedIds.length === 0) return;

  try {
    const batch = writeBatch(db);
    upserts.forEach((a) => {
      const docId = sanitizeDocId(a.id);
      const payload = stripUndefinedDeep({
        ...a,
        id: docId,
        department: normalizeDepartmentName(a.department) || a.department,
      });
      batch.set(doc(db, WMS_VEHICLE_ASSIGNMENTS_COLLECTION, docId), payload, { merge: true });
    });
    deletedIds.forEach((docId) => {
      batch.delete(doc(db, WMS_VEHICLE_ASSIGNMENTS_COLLECTION, docId));
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, WMS_VEHICLE_ASSIGNMENTS_COLLECTION);
  }
}

export function subscribeToWmsVehicleAssignments(
  onUpdate: (assignments: VehicleAssignment[]) => void
): () => void {
  const cached = loadStoredAssignments();
  if (cached.length > 0) {
    onUpdate(cached);
  }

  const colRef = collection(db, WMS_VEHICLE_ASSIGNMENTS_COLLECTION);
  const unsub = onSnapshot(
    colRef,
    (snapshot) => {
      const legacyAssignmentDeptUpdates: Array<{ docId: string; department: string }> = [];
      const cloudList: VehicleAssignment[] = snapshot.docs.map((d) => {
        const raw = d.data() as VehicleAssignment;
        const normalizedDept = normalizeDepartmentName(raw.department) || raw.department;
        if (
          !snapshot.metadata.fromCache &&
          typeof raw.department === "string" &&
          raw.department.trim() !== "" &&
          raw.department.trim() !== normalizedDept
        ) {
          legacyAssignmentDeptUpdates.push({ docId: d.id, department: normalizedDept });
        }
        return {
          ...raw,
          id: raw.id || d.id,
          department: normalizedDept,
        };
      });

      if (!snapshot.metadata.fromCache && legacyAssignmentDeptUpdates.length > 0) {
        void migrateLegacyDepartmentsInCollectionOnce(
          WMS_VEHICLE_ASSIGNMENTS_COLLECTION,
          legacyAssignmentDeptUpdates
        );
      }

      if (cloudList.length === 0 && !hasSyncedLocalAssignmentsToCloud) {
        hasSyncedLocalAssignmentsToCloud = true;
        const localNow = loadStoredAssignments();
        if (localNow.length > 0) {
          void syncVehicleAssignmentsDiffToCloud([], localNow);
          onUpdate(localNow);
          return;
        }
      }

      hasSyncedLocalAssignmentsToCloud = true;
      cloudList.sort((a, b) => (b.workingDate || "").localeCompare(a.workingDate || ""));
      saveStoredAssignments(cloudList);
      onUpdate(cloudList);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, WMS_VEHICLE_ASSIGNMENTS_COLLECTION);
    }
  );

  return unsub;
}

// ============================================================================
// Cross-Module Activity Audit Logs (wms_activity_logs)
// ============================================================================
export function loadCachedWmsActivityLogs(): WmsActivityLogRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_ACTIVITY_LOGS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // ignore storage errors
  }
  return [];
}

function saveCachedWmsActivityLogs(logs: WmsActivityLogRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY_ACTIVITY_LOGS,
      JSON.stringify(logs.slice(0, MAX_CACHED_LOGS))
    );
  } catch {
    // ignore storage errors
  }
}

const localLogSubscribers = new Set<(logs: WmsActivityLogRecord[]) => void>();

export function notifyLocalActivityLogSubscribers(logs: WmsActivityLogRecord[]): void {
  localLogSubscribers.forEach((cb) => {
    try {
      cb(logs);
    } catch {
      // ignore
    }
  });
}

export interface LogActivityInput {
  module: string;
  reference: string;
  activity: string;
  status?: string;
  sectionId?: WmsSectionId;
  menuId?: string;
  userOverride?: Pick<WmsSessionUser, "employeeId" | "employeeName" | "department" | "role">;
}

export async function appendWmsActivityLog(
  input: LogActivityInput
): Promise<WmsActivityLogRecord> {
  const { timestamp, dateYmd, timeHm } = formatLocalTimestamp();
  const activeUser = input.userOverride || cachedSessionUser;

  const resolvedSectionId: WmsSectionId =
    input.sectionId ||
    (input.menuId ? getSectionIdForMenu(input.menuId) : inferSectionFromModule(input.module));
  const sectionMeta = getSectionMeta(resolvedSectionId);

  const uniqueRand = Math.random().toString(36).slice(2, 7).toUpperCase();
  const docId = sanitizeDocId(`ACT-${Date.now()}-${uniqueRand}`);

  const record: WmsActivityLogRecord = {
    id: docId,
    timestamp,
    dateYmd,
    timeHm,
    employeeId: activeUser?.employeeId || "SYSTEM",
    employeeName: activeUser?.employeeName || "WMS Operator",
    department: activeUser?.department || "-",
    role: activeUser?.role || "Operator",
    sectionId: resolvedSectionId,
    sectionLabel: sectionMeta.shortLabelTh,
    module: String(input.module || "WMS").slice(0, 128),
    reference: String(input.reference || "-").slice(0, 128),
    activity: String(input.activity || "").slice(0, 500),
    status: String(input.status || "Completed").slice(0, 64),
    updatedAt: timestamp,
  };

  const cached = loadCachedWmsActivityLogs();
  const nextCache = [record, ...cached].slice(0, MAX_CACHED_LOGS);
  saveCachedWmsActivityLogs(nextCache);
  notifyLocalActivityLogSubscribers(nextCache);

  try {
    await setDoc(doc(db, WMS_ACTIVITY_LOGS_COLLECTION, docId), stripUndefinedDeep(record));
  } catch (error) {
    // Activity log writes must never crash or block login / operational workflows
    console.warn("appendWmsActivityLog cloud write skipped:", error);
  }

  return record;
}

function inferSectionFromModule(moduleName: string): WmsSectionId {
  const m = (moduleName || "").toLowerCase();
  if (m.includes("coil") || m.includes("เหล็กม้วน")) return "coil_ops";
  if (m.includes("slit") || m.includes("สลิต") || m.includes("recheck") || m.includes("equipment")) {
    return "slit_ops";
  }
  if (m.includes("rm") || m.includes("sheet") || m.includes("เหล็กแผ่น")) return "rm_ops";
  if (
    m.includes("admin") ||
    m.includes("บริหาร") ||
    m.includes("workforce") ||
    m.includes("auth") ||
    m.includes("login")
  ) {
    return "admin_hr";
  }
  if (
    m.includes("transport") ||
    m.includes("vehicle") ||
    m.includes("fuel") ||
    m.includes("fix") ||
    m.includes("pre-start") ||
    m.includes("employee") ||
    m.includes("fleet") ||
    m.includes("duty")
  ) {
    return "fleet_ops";
  }
  return "overview";
}

export function subscribeToWmsActivityLogs(
  onUpdate: (logs: WmsActivityLogRecord[]) => void
): () => void {
  const initialCached = loadCachedWmsActivityLogs();
  if (initialCached.length > 0) {
    onUpdate(initialCached);
  }

  const localSub = (logs: WmsActivityLogRecord[]) => {
    onUpdate(logs);
  };
  localLogSubscribers.add(localSub);

  const q = query(collection(db, WMS_ACTIVITY_LOGS_COLLECTION), limit(MAX_CACHED_LOGS));
  const unsubFirestore = onSnapshot(
    q,
    (snapshot) => {
      const cloudLogs: WmsActivityLogRecord[] = snapshot.docs.map((d) => ({
        ...(d.data() as WmsActivityLogRecord),
        id: d.id,
      }));
      cloudLogs.sort((a, b) => (b.timestamp || "").localeCompare(a.timestamp || ""));
      if (cloudLogs.length > 0) {
        saveCachedWmsActivityLogs(cloudLogs);
        onUpdate(cloudLogs);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, WMS_ACTIVITY_LOGS_COLLECTION);
    }
  );

  return () => {
    localLogSubscribers.delete(localSub);
    unsubFirestore();
  };
}
