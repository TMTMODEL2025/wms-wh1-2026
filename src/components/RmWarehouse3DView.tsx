import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  AlertTriangle,
  Building2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Layers,
  MapPin,
  Package,
  Plus,
  RotateCcw,
  Ruler,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { RmStockRecord } from "../services/rmDataService";
import { showToast } from "../utils/swalUtils";

// ============================================================================
// Constants & Types — Building 03 (อาคาร 03) • 3 Gates (FAC03/1, /2, /3)
// ============================================================================
export const RM_STACK_HEIGHT_LIMIT_MM = 1200; // 1.20 m = 1,200 mm
const RM_STACK_WARN_MM = 960; // 80% of 1,200 mm
const DEFAULT_SLOTS_PER_GATE = 12; // 2 rows x 6 stacks per gate (01..12)
const DUNNAGE_HEIGHT_M = 0.12; // Wooden/steel dunnage sleeper height (120 mm)

export interface Rm3DBatchStockRow {
  key: string;
  sapCategory: string;
  compareStatus: "matched" | "unscanned" | "no_sap";
  scannedLocation: string;
  storageLocation: string;
  materialNo: string;
  description: string;
  batch: string;
  certThickness: string;
  width: string;
  length: string;
  grade: string;
  qtyNum: number;
  weightKg: number;
  stackHeight: number; // already in mm
}

export interface Rm3DBundleStockRow {
  key: string;
  compareStatus: "matched" | "unscanned" | "no_sap";
  scannedLocation: string;
  machine: string;
  batch: string;
  batchHu: string;
  inboundQty: number;
  weightKg: number;
  description: string;
  thickness: string;
  width: string;
  length: string;
}

export interface Rm3DStackItem {
  id: string;
  kind: "batch" | "bundle";
  code: string;
  batch: string;
  batchHu?: string;
  grade: string;
  dimensions: string;
  thicknessMm: number;
  qty: number;
  weightKg: number;
  heightMm: number;
  description: string;
}

export interface Rm3DStackSlot {
  code: string; // e.g. "FAC03/3-01"
  gate: 1 | 2 | 3;
  gateCode: "FAC03/1" | "FAC03/2" | "FAC03/3";
  stackNo: number;
  rowIndex: number; // 0 = front row, 1 = back row, 2 = overflow row
  colIndex: number; // 0..5
  x: number;
  z: number;
  totalHeightMm: number;
  totalQty: number;
  totalWeightKg: number;
  isOverLimit: boolean; // totalHeightMm > 1200
  isNearLimit: boolean; // 960 <= totalHeightMm <= 1200
  isCustomSlot?: boolean; // custom empty slot added beyond default 01..12
  items: Rm3DStackItem[];
}

interface RmWarehouse3DViewProps {
  batchStockRows: Rm3DBatchStockRow[];
  bundleStockRows: Rm3DBundleStockRow[];
  rmStock: RmStockRecord[];
  customSlotCodes?: string[];
  isThai: boolean;
  onRelocateToSlot?: (recordId: string, targetLocation: string) => Promise<void>;
  onAddEmptySlots?: (slotCodes: string[]) => Promise<void>;
  onRemoveEmptySlot?: (slotCode: string) => Promise<void>;
}

interface CameraPresetTarget {
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

const GATE_META: Array<{
  gate: 1 | 2 | 3;
  code: "FAC03/1" | "FAC03/2" | "FAC03/3";
  centerX: number;
  accentHex: string;
  labelTh: string;
  labelEn: string;
}> = [
  {
    gate: 1,
    code: "FAC03/1",
    centerX: -19.5,
    accentHex: "#0284c7",
    labelTh: "อาคาร 03 ประตู 1",
    labelEn: "Building 03 Gate 1",
  },
  {
    gate: 2,
    code: "FAC03/2",
    centerX: 0,
    accentHex: "#0d9488",
    labelTh: "อาคาร 03 ประตู 2",
    labelEn: "Building 03 Gate 2",
  },
  {
    gate: 3,
    code: "FAC03/3",
    centerX: 19.5,
    accentHex: "#2563eb",
    labelTh: "อาคาร 03 ประตู 3",
    labelEn: "Building 03 Gate 3",
  },
];

// Reusable module-scope math scratchpads (zero GC inside render / raycast)
const _tmpVec3 = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();

// ============================================================================
// Location Parser for FAC03/1-01, FAC03/2-01, FAC03/3-01
// ============================================================================
export function parseFac03StackLocation(raw: string | undefined | null): {
  gate: 1 | 2 | 3;
  gateCode: "FAC03/1" | "FAC03/2" | "FAC03/3";
  stackNo: number;
  canonical: string;
} | null {
  const clean = String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  if (!clean) return null;

  // Match patterns: FAC03/3-01, FAC03/3-1, FAC03-3-01, FAC03/3_01, FAC03/3.01
  const match = clean.match(/^FAC0?3[\/\-_]?([123])[\-_./]?(\d{1,3})$/);
  if (!match) return null;

  const gateNum = Number(match[1]) as 1 | 2 | 3;
  const stackNo = parseInt(match[2], 10);
  if (!Number.isFinite(stackNo) || stackNo < 1) return null;

  const gateCode = `FAC03/${gateNum}` as "FAC03/1" | "FAC03/2" | "FAC03/3";
  const padded = String(stackNo).padStart(2, "0");
  return {
    gate: gateNum,
    gateCode,
    stackNo,
    canonical: `${gateCode}-${padded}`,
  };
}

function getSlotWorldPosition(
  gate: 1 | 2 | 3,
  stackNo: number,
  maxStackNoInGate: number = DEFAULT_SLOTS_PER_GATE
): {
  x: number;
  z: number;
  rowIndex: number;
  colIndex: number;
} {
  const gateInfo = GATE_META[gate - 1];
  const zeroIdx = stackNo - 1;
  const colsPerRow = 6;
  const rowIndex = Math.floor(zeroIdx / colsPerRow);
  const colIndex = zeroIdx % colsPerRow;

  // 6 columns spanning 16.2m inside the 18m gate zone (2.75m pitch)
  const colPitch = 2.75;
  const x = gateInfo.centerX + (colIndex - (colsPerRow - 1) / 2) * colPitch;

  // Up to 3 rows (01..18): generous walkway spacing inside hall
  // 4 rows (19..24): compact spacing so all 4 rows stay inside Building 03 walls
  const rowZPositions =
    maxStackNoInGate > 18 ? [4.7, -0.2, -5.1, -10.0] : [3.4, -2.8, -8.4];
  const z =
    rowIndex < rowZPositions.length
      ? rowZPositions[rowIndex]
      : rowZPositions[rowZPositions.length - 1] - (rowIndex - (rowZPositions.length - 1)) * 4.8;

  return { x, z, rowIndex, colIndex };
}

// ============================================================================
// Procedural Canvas Textures (100% Zero-404, SRGBColorSpace + Max Anisotropy)
// ============================================================================
function createConcreteFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#cfd6df";
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle industrial troweled concrete grain
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const r = 1 + Math.random() * 2.5;
    const shade = 195 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgba(${shade}, ${shade + 4}, ${shade + 9}, 0.25)`;
    ctx.fillRect(x, y, r, r);
  }

  // Expansion joint grid lines
  ctx.strokeStyle = "rgba(100, 116, 139, 0.26)";
  ctx.lineWidth = 2;
  for (let p = 0; p <= 1024; p += 128) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(1024, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSteelSheetSideTexture(
  baseHex: string,
  lineHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Stacked horizontal steel plate lamination lines
  for (let y = 0; y < 256; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? lineHex : "rgba(255,255,255,0.12)";
    ctx.fillRect(0, y, 256, 2);
  }

  // Subtle vertical brushed-mill sheen
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, "rgba(0,0,0,0.14)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.10)");
  grad.addColorStop(0.7, "rgba(0,0,0,0.06)");
  grad.addColorStop(1, "rgba(0,0,0,0.16)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createHazardStripeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = "#1e293b";
  for (let x = -64; x < 320; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 16, 0);
    ctx.lineTo(x + 48, 64);
    ctx.lineTo(x + 32, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createGateSignTexture(
  gateCode: string,
  subtitle: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, 768, 192);

  // Top color accent strip
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 768, 18);

  // Subtle frame border
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 24, 748, 158);

  // Gate Code
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 68px 'Noto Sans Thai', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(gateCode, 384, 86);

  // Subtitle (อาคาร 03 ประตู X)
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "600 32px 'Noto Sans Thai', sans-serif";
  ctx.fillText(subtitle, 384, 146);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createFloorSlotLabelTexture(
  slotCode: string,
  status: "empty" | "normal" | "warn" | "over",
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;

  const bg =
    status === "over"
      ? "#b91c1c"
      : status === "warn"
      ? "#b45309"
      : status === "normal"
      ? "#075985"
      : "#334155";
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 384, 96);

  ctx.strokeStyle = status === "over" ? "#fecaca" : "rgba(255,255,255,0.35)";
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 376, 88);

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 44px 'Noto Sans Thai', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(slotCode, 192, 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createHeightBadgeSpriteTexture(
  slotCode: string,
  heightMm: number,
  isOver: boolean,
  isWarn: boolean,
  isThai: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 440;
  canvas.height = 148;
  const ctx = canvas.getContext("2d")!;

  const bg = isOver
    ? "rgba(185, 28, 28, 0.96)"
    : isWarn
    ? "rgba(180, 83, 9, 0.95)"
    : "rgba(15, 23, 42, 0.92)";
  const border = isOver ? "#fca5a5" : isWarn ? "#fcd34d" : "#38bdf8";

  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(6, 6, 428, 136, 16);
  ctx.fill();

  ctx.strokeStyle = border;
  ctx.lineWidth = 5;
  ctx.stroke();

  // Top line: Slot code + alert tag
  ctx.fillStyle = isOver ? "#fee2e2" : "#94a3b8";
  ctx.font = "700 28px 'Noto Sans Thai', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const topText = isOver
    ? `${slotCode} • ${isThai ? "เกิน 1,200 มม.!" : "> 1,200 mm!"}`
    : slotCode;
  ctx.fillText(topText, 220, 44);

  // Main millimeter readout
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 48px 'Noto Sans Thai', monospace";
  const mmText = `${heightMm.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  })} ${isThai ? "มม." : "mm"}`;
  ctx.fillText(mmText, 220, 102);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCorrugatedWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#dce3ec";
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = "rgba(148, 163, 184, 0.28)";
    ctx.fillRect(x, 0, 5, 256);
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    ctx.fillRect(x + 5, 0, 4, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// ============================================================================
// Disposal Helper
// ============================================================================
function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh || (obj as THREE.Sprite).isSprite || (obj as THREE.Line).isLine) {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material;
      const disposeMat = (m: THREE.Material) => {
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        if (std.normalMap) std.normalMap.dispose();
        if (std.roughnessMap) std.roughnessMap.dispose();
        m.dispose();
      };
      if (Array.isArray(mat)) {
        mat.forEach(disposeMat);
      } else if (mat) {
        disposeMat(mat);
      }
    }
  });
}

// ============================================================================
// Component: RmWarehouse3DView
// ============================================================================
export const RmWarehouse3DView: React.FC<RmWarehouse3DViewProps> = ({
  batchStockRows,
  bundleStockRows,
  rmStock,
  customSlotCodes = [],
  isThai,
  onRelocateToSlot,
  onAddEmptySlots,
  onRemoveEmptySlot,
}) => {
  const canvasMountRef = useRef<HTMLDivElement>(null);

  const [selectedSlotCode, setSelectedSlotCode] = useState<string | null>(null);
  const [hoveredSlotCode, setHoveredSlotCode] = useState<string | null>(null);
  const [activeGateFocus, setActiveGateFocus] = useState<"ALL" | 1 | 2 | 3 | "TOP">("ALL");
  const [verticalScale, setVerticalScale] = useState<1 | 1.5 | 2>(2);
  const [showLimitPlane, setShowLimitPlane] = useState<boolean>(true);
  const [showBuildingShell, setShowBuildingShell] = useState<boolean>(true);
  const [slotFilter, setSlotFilter] = useState<"ALL" | "OCCUPIED" | "OVER">("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [relocateRecordId, setRelocateRecordId] = useState<string>("");
  const [isRelocating, setIsRelocating] = useState<boolean>(false);

  // Add Empty Stack modal state
  const [isAddSlotOpen, setIsAddSlotOpen] = useState<boolean>(false);
  const [addSlotGate, setAddSlotGate] = useState<1 | 2 | 3>(1);
  const [addSlotStartNo, setAddSlotStartNo] = useState<string>("13");
  const [addSlotCount, setAddSlotCount] = useState<number>(1);
  const [isSavingSlot, setIsSavingSlot] = useState<boolean>(false);
  const [isRemovingSlot, setIsRemovingSlot] = useState<boolean>(false);

  // Refs to bridge React state & Three.js scene without tearing down WebGLRenderer
  const sceneApiRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    renderer: THREE.WebGLRenderer;
    stacksGroup: THREE.Group;
    buildingShellGroup: THREE.Group;
    limitPlaneGroup: THREE.Group;
    selectableMeshes: THREE.Object3D[];
    maxAnisotropy: number;
    requestRender: () => void;
    flyTo: (pos: THREE.Vector3, target: THREE.Vector3) => void;
  } | null>(null);

  const slotsByCodeRef = useRef<Map<string, Rm3DStackSlot>>(new Map());
  const selectedSlotRef = useRef<string | null>(null);
  selectedSlotRef.current = selectedSlotCode;

  // ============================================================================
  // 1. Build Real-Time Building 03 Stack Dataset from Live Batch & Bundle Stock
  // ============================================================================
  const { slots, unmappedCount, stats, nextStackNoByGate } = useMemo(() => {
    const itemsBySlot = new Map<string, Rm3DStackItem[]>();
    const stackNosByGate: Record<1 | 2 | 3, Set<number>> = {
      1: new Set<number>(),
      2: new Set<number>(),
      3: new Set<number>(),
    };
    const customSlotSet = new Set<string>();

    // Always include default slots 01..12 for each gate
    ([1, 2, 3] as const).forEach((gate) => {
      for (let i = 1; i <= DEFAULT_SLOTS_PER_GATE; i++) {
        stackNosByGate[gate].add(i);
      }
    });

    // Include user-created custom empty slots from Firestore
    customSlotCodes.forEach((rawCode) => {
      const parsed = parseFac03StackLocation(rawCode);
      if (!parsed) return;
      stackNosByGate[parsed.gate].add(parsed.stackNo);
      customSlotSet.add(parsed.canonical);
    });

    let nonFac03Items = 0;

    // Aggregate Batch stock rows (already have stackHeight in mm)
    batchStockRows.forEach((row) => {
      if (!row.scannedLocation || row.scannedLocation === "-") return;
      const parsed = parseFac03StackLocation(row.scannedLocation);
      if (!parsed) {
        nonFac03Items += 1;
        return;
      }
      stackNosByGate[parsed.gate].add(parsed.stackNo);
      const list = itemsBySlot.get(parsed.canonical) || [];
      const thicknessMm =
        parseFloat(String(row.certThickness || "0").replace(/,/g, "")) || 0;
      const heightMm =
        Number(row.stackHeight) > 0
          ? Number(row.stackHeight)
          : Number(((Number(row.qtyNum) || 0) * thicknessMm).toFixed(2));
      list.push({
        id: row.key,
        kind: "batch",
        code: row.batch,
        batch: row.batch,
        grade: row.grade || "-",
        dimensions: `${row.certThickness || "-"} × ${row.width || "-"} × ${row.length || "-"}`,
        thicknessMm,
        qty: Number(row.qtyNum) || 0,
        weightKg: Number(row.weightKg) || 0,
        heightMm,
        description: row.description || "-",
      });
      itemsBySlot.set(parsed.canonical, list);
    });

    // Aggregate Bundle stock rows (each bundle row contributes its thickness in mm)
    bundleStockRows.forEach((row) => {
      if (!row.scannedLocation || row.scannedLocation === "-") return;
      const parsed = parseFac03StackLocation(row.scannedLocation);
      if (!parsed) {
        nonFac03Items += 1;
        return;
      }
      stackNosByGate[parsed.gate].add(parsed.stackNo);
      const list = itemsBySlot.get(parsed.canonical) || [];
      const thicknessMm =
        parseFloat(String(row.thickness || "0").replace(/,/g, "")) || 0;
      list.push({
        id: row.key,
        kind: "bundle",
        code: row.batchHu || row.batch,
        batch: row.batch,
        batchHu: row.batchHu,
        grade: "-",
        dimensions: `${row.thickness || "-"} × ${row.width || "-"} × ${row.length || "-"}`,
        thicknessMm,
        qty: Number(row.inboundQty) || 0,
        weightKg: Number(row.weightKg) || 0,
        heightMm: Number(thicknessMm.toFixed(2)),
        description: row.description || "-",
      });
      itemsBySlot.set(parsed.canonical, list);
    });

    const builtSlots: Rm3DStackSlot[] = [];
    let occupiedSlots = 0;
    let overLimitSlots = 0;
    let totalWeightKg = 0;
    let maxHeightMm = 0;
    const nextByGate: Record<1 | 2 | 3, number> = {
      1: DEFAULT_SLOTS_PER_GATE + 1,
      2: DEFAULT_SLOTS_PER_GATE + 1,
      3: DEFAULT_SLOTS_PER_GATE + 1,
    };

    ([1, 2, 3] as const).forEach((gate) => {
      const gateCode = `FAC03/${gate}` as "FAC03/1" | "FAC03/2" | "FAC03/3";
      const sortedStackNos = Array.from(stackNosByGate[gate]).sort((a, b) => a - b);
      const maxNo = sortedStackNos[sortedStackNos.length - 1] || DEFAULT_SLOTS_PER_GATE;

      // Suggest lowest unused stack number starting from 13 (or max + 1)
      let candidate = DEFAULT_SLOTS_PER_GATE + 1;
      while (stackNosByGate[gate].has(candidate)) {
        candidate += 1;
      }
      nextByGate[gate] = candidate;

      sortedStackNos.forEach((stackNo) => {
        const code = `${gateCode}-${String(stackNo).padStart(2, "0")}`;
        const items = itemsBySlot.get(code) || [];
        const totalHeightMm = Number(
          items.reduce((sum, it) => sum + (Number(it.heightMm) || 0), 0).toFixed(2)
        );
        const totalQty = Number(
          items.reduce((sum, it) => sum + (Number(it.qty) || 0), 0).toFixed(2)
        );
        const slotWeightKg = Number(
          items.reduce((sum, it) => sum + (Number(it.weightKg) || 0), 0).toFixed(3)
        );
        const isOverLimit = totalHeightMm > RM_STACK_HEIGHT_LIMIT_MM;
        const isNearLimit = !isOverLimit && totalHeightMm >= RM_STACK_WARN_MM;
        const pos = getSlotWorldPosition(gate, stackNo, maxNo);

        if (items.length > 0) occupiedSlots += 1;
        if (isOverLimit) overLimitSlots += 1;
        totalWeightKg += slotWeightKg;
        if (totalHeightMm > maxHeightMm) maxHeightMm = totalHeightMm;

        builtSlots.push({
          code,
          gate,
          gateCode,
          stackNo,
          rowIndex: pos.rowIndex,
          colIndex: pos.colIndex,
          x: pos.x,
          z: pos.z,
          totalHeightMm,
          totalQty,
          totalWeightKg: slotWeightKg,
          isOverLimit,
          isNearLimit,
          isCustomSlot: customSlotSet.has(code) && stackNo > DEFAULT_SLOTS_PER_GATE,
          items,
        });
      });
    });

    const map = new Map<string, Rm3DStackSlot>();
    builtSlots.forEach((s) => map.set(s.code, s));
    slotsByCodeRef.current = map;

    return {
      slots: builtSlots,
      unmappedCount: nonFac03Items,
      nextStackNoByGate: nextByGate,
      stats: {
        totalSlots: builtSlots.length,
        occupiedSlots,
        overLimitSlots,
        totalWeightKg: Number(totalWeightKg.toFixed(1)),
        maxHeightMm,
      },
    };
  }, [batchStockRows, bundleStockRows, customSlotCodes]);

  const selectedSlot = useMemo(
    () => (selectedSlotCode ? slots.find((s) => s.code === selectedSlotCode) || null : null),
    [slots, selectedSlotCode]
  );

  const hoveredSlot = useMemo(
    () => (hoveredSlotCode ? slots.find((s) => s.code === hoveredSlotCode) || null : null),
    [slots, hoveredSlotCode]
  );

  const activeRelocatableStock = useMemo(
    () =>
      rmStock
        .filter((r) => r.status !== "issued")
        .sort((a, b) => (a.batch || "").localeCompare(b.batch || "")),
    [rmStock]
  );

  // Keyboard shortcut 'H' to toggle Zen/Cinema mode bottom dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === "h" || e.key === "H") {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === "Escape") {
        setSelectedSlotCode(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // ============================================================================
  // 2. Initialize Three.js WebGLRenderer, Lighting, Studio Environment & Hall 03
  // ============================================================================
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    // Detect software WebGL cleanly from GPU renderer string (free probe context!)
    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement("canvas");
        const gl = probeCanvas.getContext("webgl2") || probeCanvas.getContext("webgl");
        if (!gl) return true;
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || "");
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglError("WebGL is not available on this device.");
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initWidth = Math.max(mount.clientWidth, 320);
    const initHeight = Math.max(mount.clientHeight, 320);
    renderer.setSize(initWidth, initHeight);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    mount.innerHTML = "";
    mount.appendChild(renderer.domElement);

    const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

    // Scene & horizon-matched fog
    const scene = new THREE.Scene();
    const bgHex = 0xe8eef5;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 65, 165);

    // Studio metallic environment reflection (RoomEnvironment + PMREMGenerator)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Camera
    const camera = new THREE.PerspectiveCamera(42, initWidth / initHeight, 0.2, 260);
    camera.position.set(0, 26, 38);

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 6;
    controls.maxDistance = 95;
    controls.target.set(0, 0.8, 0.5);
    controls.update();

    // Warm/Cool 3-Point Industrial Lighting Rig (<= 1 shadow caster)
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x64748b, 0.85);
    hemiLight.position.set(0, 35, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.45);
    keyLight.position.set(24, 42, 26);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 5;
    keyLight.shadow.camera.far = 115;
    keyLight.shadow.camera.left = -38;
    keyLight.shadow.camera.right = 38;
    keyLight.shadow.camera.top = 24;
    keyLight.shadow.camera.bottom = -24;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.55);
    rimLight.position.set(-28, 22, -26);
    scene.add(rimLight);

    // =========================================================================
    // Build Static Building 03 Warehouse Architecture (Composite Multi-Part)
    // =========================================================================
    const staticHallGroup = new THREE.Group();
    const buildingShellGroup = new THREE.Group();
    const stacksGroup = new THREE.Group();
    const limitPlaneGroup = new THREE.Group();
    scene.add(staticHallGroup);
    scene.add(buildingShellGroup);
    scene.add(stacksGroup);
    scene.add(limitPlaneGroup);

    const concreteTex = createConcreteFloorTexture(maxAnisotropy);
    const hazardTex = createHazardStripeTexture(maxAnisotropy);
    const corrugatedTex = createCorrugatedWallTexture(maxAnisotropy);

    // Exterior Ground Apron (extended so building never floats in void)
    const outerYardMat = new THREE.MeshStandardMaterial({
      color: 0xbec8d6,
      roughness: 0.92,
      metalness: 0.04,
    });
    const outerYard = new THREE.Mesh(new THREE.PlaneGeometry(240, 220), outerYardMat);
    outerYard.rotation.x = -Math.PI / 2;
    outerYard.position.y = -0.06;
    outerYard.receiveShadow = true;
    staticHallGroup.add(outerYard);

    // Interior Concrete Slab (62m x 26m)
    const floorMat = new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughness: 0.72,
      metalness: 0.08,
    });
    const floorSlab = new THREE.Mesh(new THREE.BoxGeometry(62, 0.14, 26), floorMat);
    floorSlab.position.set(0, -0.07, 0);
    floorSlab.receiveShadow = true;
    staticHallGroup.add(floorSlab);

    // Yellow Safety Aisle Markings (polygonOffset prevents Z-fighting)
    const safetyYellowMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.6,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    // Main horizontal driveway lane border along front gates (z = 7.4 and z = 11.4)
    [7.2, 11.4].forEach((zLine) => {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(58.5, 0.18), safetyYellowMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(0, 0.015, zLine);
      staticHallGroup.add(stripe);
    });

    // Vertical divider lanes separating FAC03/1, FAC03/2, FAC03/3
    [-9.75, 9.75].forEach((xDivider) => {
      const divLine = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 22.8), safetyYellowMat);
      divLine.rotation.x = -Math.PI / 2;
      divLine.position.set(xDivider, 0.016, 0.1);
      staticHallGroup.add(divLine);
    });

    // Subtle colored floor tint pads under each Gate Zone
    GATE_META.forEach((g) => {
      const zoneTintMat = new THREE.MeshStandardMaterial({
        color: g.accentHex,
        transparent: true,
        opacity: 0.06,
        roughness: 0.85,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const zoneFloor = new THREE.Mesh(new THREE.PlaneGeometry(18.2, 18.0), zoneTintMat);
      zoneFloor.rotation.x = -Math.PI / 2;
      zoneFloor.position.set(g.centerX, 0.01, -1.7);
      staticHallGroup.add(zoneFloor);
    });

    // 3 Detailed Industrial Gate Assemblies on Front Wall (z = +12.2): FAC03/1, FAC03/2, FAC03/3
    const steelDarkMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.65,
      roughness: 0.42,
    });
    const shutterMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.55,
      roughness: 0.45,
    });
    const bollardMat = new THREE.MeshStandardMaterial({
      map: hazardTex,
      roughness: 0.5,
      metalness: 0.15,
    });
    const concreteRampMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.85,
      metalness: 0.05,
    });

    GATE_META.forEach((g) => {
      const gateGroup = new THREE.Group();
      gateGroup.position.set(g.centerX, 0, 12.4);

      const portalW = 7.4;
      const portalH = 5.4;

      // Left & Right Steel Portal Jambs
      [-portalW / 2, portalW / 2].forEach((px) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, portalH, 0.48), steelDarkMat);
        post.position.set(px, portalH / 2, 0);
        post.castShadow = !isSoftwareGl;
        post.receiveShadow = true;
        gateGroup.add(post);

        // Safety bollards protecting doorway
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.05, 12), bollardMat);
        bollard.position.set(px + (px < 0 ? -0.45 : 0.45), 0.525, 0.55);
        bollard.castShadow = !isSoftwareGl;
        gateGroup.add(bollard);
      });

      // Top Lintel Beam + Shutter Hood Box
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(portalW + 0.84, 0.55, 0.65), steelDarkMat);
      lintel.position.set(0, portalH + 0.275, 0);
      lintel.castShadow = !isSoftwareGl;
      gateGroup.add(lintel);

      // Partially rolled-up corrugated roller shutter (shows open warehouse gate)
      const shutter = new THREE.Mesh(new THREE.BoxGeometry(portalW - 0.1, 1.05, 0.12), shutterMat);
      shutter.position.set(0, portalH - 0.52, -0.05);
      gateGroup.add(shutter);

      // Overhead Illuminated Gate Signboard (FAC03/1, FAC03/2, FAC03/3)
      const signTex = createGateSignTexture(
        g.code,
        g.labelTh,
        g.accentHex,
        maxAnisotropy
      );
      const signMat = new THREE.MeshStandardMaterial({
        map: signTex,
        roughness: 0.35,
        metalness: 0.12,
      });
      const signBackMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.5,
        metalness: 0.4,
      });
      const signBoard = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 1.65, 0.16),
        [signBackMat, signBackMat, signBackMat, signBackMat, signMat, signMat]
      );
      signBoard.position.set(0, portalH + 1.42, 0.26);
      gateGroup.add(signBoard);

      // Exterior Concrete Loading Apron Slab
      const apron = new THREE.Mesh(new THREE.BoxGeometry(portalW + 2.2, 0.12, 3.6), concreteRampMat);
      apron.position.set(0, -0.04, 2.0);
      apron.receiveShadow = true;
      gateGroup.add(apron);

      // Gate entry floor guide arrows strip
      const entryPad = new THREE.Mesh(new THREE.PlaneGeometry(portalW - 0.4, 2.2), safetyYellowMat);
      entryPad.rotation.x = -Math.PI / 2;
      entryPad.position.set(0, 0.018, -1.6);
      const entryMat = new THREE.MeshStandardMaterial({
        color: g.accentHex,
        transparent: true,
        opacity: 0.22,
        roughness: 0.7,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      entryPad.material = entryMat;
      gateGroup.add(entryPad);

      staticHallGroup.add(gateGroup);
    });

    // Building 03 Shell (Toggleable: Back Wall, Side Walls, Steel Columns, Overhead Bridge Crane)
    const wallCladdingMat = new THREE.MeshStandardMaterial({
      map: corrugatedTex,
      color: 0xe2e8f0,
      roughness: 0.65,
      metalness: 0.25,
    });
    const kneeWallMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.85,
      metalness: 0.05,
    });
    const colSteelMat = new THREE.MeshStandardMaterial({
      color: 0x3b4c63,
      metalness: 0.72,
      roughness: 0.36,
    });
    const craneYellowMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      metalness: 0.35,
      roughness: 0.4,
    });
    const skylightMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.36,
      roughness: 0.2,
      metalness: 0.1,
      depthWrite: false,
    });

    // Back Wall (z = -12.6)
    const backKnee = new THREE.Mesh(new THREE.BoxGeometry(61.2, 1.8, 0.35), kneeWallMat);
    backKnee.position.set(0, 0.9, -12.6);
    backKnee.receiveShadow = true;
    buildingShellGroup.add(backKnee);

    const backUpper = new THREE.Mesh(new THREE.BoxGeometry(61.2, 6.2, 0.22), wallCladdingMat);
    backUpper.position.set(0, 4.9, -12.65);
    backUpper.receiveShadow = true;
    buildingShellGroup.add(backUpper);

    const backSkylight = new THREE.Mesh(new THREE.BoxGeometry(60.4, 1.1, 0.1), skylightMat);
    backSkylight.position.set(0, 8.55, -12.65);
    buildingShellGroup.add(backSkylight);

    // Left & Right Side Walls (x = -30.5, x = +30.5)
    [-30.5, 30.5].forEach((sideX) => {
      const sideKnee = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.8, 25.4), kneeWallMat);
      sideKnee.position.set(sideX, 0.9, 0);
      buildingShellGroup.add(sideKnee);

      const sideUpper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 6.8, 25.4), wallCladdingMat);
      sideUpper.position.set(sideX, 5.2, 0);
      buildingShellGroup.add(sideUpper);
    });

    // Steel H-Columns along X (-30 to +30 every 10m) — open-top (no roof trusses)
    const colXs = [-30, -20, -10, 0, 10, 20, 30];
    colXs.forEach((cx) => {
      [-12.2, 12.2].forEach((cz) => {
        const colGroup = new THREE.Group();
        colGroup.position.set(cx, 0, cz);

        // Base plate
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 0.75), steelDarkMat);
        base.position.y = 0.06;
        colGroup.add(base);

        // Safety yellow bumper collar at column base
        const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.15, 0.56), bollardMat);
        bumper.position.y = 0.68;
        colGroup.add(bumper);

        // Main I-beam column shaft
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.42, 8.8, 0.42), colSteelMat);
        shaft.position.y = 4.4;
        shaft.castShadow = !isSoftwareGl;
        colGroup.add(shaft);

        buildingShellGroup.add(colGroup);
      });
    });

    // Overhead Crane Runway Rails (along X at z = -11.6 and z = +11.6, y = 7.4)
    [-11.6, 11.6].forEach((rz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(60.6, 0.45, 0.32), craneYellowMat);
      rail.position.set(0, 7.4, rz);
      buildingShellGroup.add(rail);
    });

    // Overhead Double-Girder Bridge Crane positioned over Zone 2/3
    const craneGroup = new THREE.Group();
    craneGroup.position.set(6.5, 7.85, 0);
    [-0.65, 0.65].forEach((gx) => {
      const girder = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.72, 23.6), craneYellowMat);
      girder.position.set(gx, 0, 0);
      craneGroup.add(girder);
    });
    const trolley = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.55, 2.2), steelDarkMat);
    trolley.position.set(0, 0.42, 1.8);
    craneGroup.add(trolley);
    const hoistBlock = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 2.8), craneYellowMat);
    hoistBlock.position.set(0, -1.65, 1.8);
    craneGroup.add(hoistBlock);
    [-0.7, 0.7].forEach((czOffset) => {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 6), steelDarkMat);
      cable.position.set(0, -0.65, 1.8 + czOffset);
      craneGroup.add(cable);
    });
    buildingShellGroup.add(craneGroup);

    // =========================================================================
    // On-Demand Render Loop + Software-WebGL FenceSync Pacing + Smooth Fly-To
    // =========================================================================
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let flyTarget: CameraPresetTarget | null = null;
    let lastTime = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== "function") {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;

        const now = performance.now();
        const dt = Math.min((now - lastTime) / 1000, 0.1);
        lastTime = now;

        let keepAnimating = false;
        if (flyTarget) {
          if (isSoftwareGl) {
            camera.position.copy(flyTarget.pos);
            controls.target.copy(flyTarget.target);
            flyTarget = null;
          } else {
            const lambda = 7.5;
            camera.position.x = THREE.MathUtils.damp(camera.position.x, flyTarget.pos.x, lambda, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, flyTarget.pos.y, lambda, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, flyTarget.pos.z, lambda, dt);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, flyTarget.target.x, lambda, dt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, flyTarget.target.y, lambda, dt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, flyTarget.target.z, lambda, dt);

            const posDist = camera.position.distanceTo(flyTarget.pos);
            const tgtDist = controls.target.distanceTo(flyTarget.target);
            if (posDist < 0.08 && tgtDist < 0.08) {
              camera.position.copy(flyTarget.pos);
              controls.target.copy(flyTarget.target);
              flyTarget = null;
            } else {
              keepAnimating = true;
            }
          }
        }

        const dampingMoved = controls.update();
        if (dampingMoved && controls.enableDamping) {
          keepAnimating = true;
        }

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (keepAnimating || renderDirty) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const flyTo = (pos: THREE.Vector3, target: THREE.Vector3) => {
      flyTarget = { pos: pos.clone(), target: target.clone() };
      lastTime = performance.now();
      requestRender();
    };

    // Cancel camera fly-to immediately when user grabs OrbitControls
    const onControlStart = () => {
      flyTarget = null;
    };
    const onControlChange = () => {
      requestRender();
    };
    controls.addEventListener("start", onControlStart);
    controls.addEventListener("change", onControlChange);

    // WebGL Context Loss Recovery
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError("WebGL context lost. Attempting to restore...");
    };
    const onContextRestored = () => {
      setWebglError(null);
      requestRender();
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);
    renderer.domElement.addEventListener("webglcontextrestored", onContextRestored);

    // Pointer Interaction (Throttled hover + Click to Select Stack)
    let lastHoverTs = 0;
    let pointerDownX = 0;
    let pointerDownY = 0;

    const getHitSlotCode = (clientX: number, clientY: number): string | null => {
      const api = sceneApiRef.current;
      if (!api || api.selectableMeshes.length === 0) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      _rayMouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_rayMouse, camera);
      const hits = _raycaster.intersectObjects(api.selectableMeshes, false);
      if (hits.length === 0) return null;
      return (hits[0].object.userData.slotCode as string) || null;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownX;
      const dy = e.clientY - pointerDownY;
      if (Math.hypot(dx, dy) > 6) return; // Ignore orbit drags
      const code = getHitSlotCode(e.clientX, e.clientY);
      if (code) {
        setSelectedSlotCode(code);
        const slot = slotsByCodeRef.current.get(code);
        if (slot) {
          flyTo(
            new THREE.Vector3(slot.x + 5.2, 6.4, slot.z + 8.6),
            new THREE.Vector3(slot.x, 0.9, slot.z)
          );
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTs < 50) return;
      lastHoverTs = now;
      const code = getHitSlotCode(e.clientX, e.clientY);
      renderer.domElement.style.cursor = code ? "pointer" : "grab";
      setHoveredSlotCode((prev) => (prev === code ? prev : code));
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointermove", onPointerMove);

    // ResizeObserver for crisp responsive viewport sizing
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(Math.floor(entry.contentRect.width), 300);
      const h = Math.max(Math.floor(entry.contentRect.height), 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(mount);

    sceneApiRef.current = {
      scene,
      camera,
      controls,
      renderer,
      stacksGroup,
      buildingShellGroup,
      limitPlaneGroup,
      selectableMeshes: [],
      maxAnisotropy,
      requestRender,
      flyTo,
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener("start", onControlStart);
      controls.removeEventListener("change", onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);

      disposeObject3D(staticHallGroup);
      disposeObject3D(buildingShellGroup);
      disposeObject3D(stacksGroup);
      disposeObject3D(limitPlaneGroup);
      envTarget.dispose();
      renderer.dispose();
      sceneApiRef.current = null;
    };
  }, []);

  // ============================================================================
  // 3. Rebuild Dynamic Stack Meshes & 1,200 mm Reference Plane on Data / Toggle
  // ============================================================================
  useEffect(() => {
    const api = sceneApiRef.current;
    if (!api) return;

    const { stacksGroup, buildingShellGroup, limitPlaneGroup, maxAnisotropy, requestRender } = api;

    buildingShellGroup.visible = showBuildingShell;

    // Clear previous stacks & limit plane cleanly
    disposeObject3D(stacksGroup);
    stacksGroup.clear();
    disposeObject3D(limitPlaneGroup);
    limitPlaneGroup.clear();
    api.selectableMeshes = [];

    const q = searchQuery.trim().toUpperCase();

    // Shared procedural textures for steel plates
    const normalSteelSideTex = createSteelSheetSideTexture("#64748b", "#334155", maxAnisotropy);
    const warnSteelSideTex = createSteelSheetSideTexture("#d97706", "#92400e", maxAnisotropy);
    const overSteelSideTex = createSteelSheetSideTexture("#dc2626", "#7f1d1d", maxAnisotropy);

    const normalTopMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.78,
      roughness: 0.34,
    });
    const normalSideMat = new THREE.MeshStandardMaterial({
      map: normalSteelSideTex,
      metalness: 0.72,
      roughness: 0.4,
    });

    const warnTopMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x78350f,
      emissiveIntensity: 0.16,
      metalness: 0.55,
      roughness: 0.38,
    });
    const warnSideMat = new THREE.MeshStandardMaterial({
      map: warnSteelSideTex,
      emissive: 0x78350f,
      emissiveIntensity: 0.14,
      metalness: 0.52,
      roughness: 0.42,
    });

    // Vivid Industrial Danger Red for stacks > 1,200 mm (1.20 m)
    const overTopMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.32,
      metalness: 0.42,
      roughness: 0.36,
    });
    const overSideMat = new THREE.MeshStandardMaterial({
      map: overSteelSideTex,
      emissive: 0x991b1b,
      emissiveIntensity: 0.28,
      metalness: 0.4,
      roughness: 0.38,
    });

    const dunnageMat = new THREE.MeshStandardMaterial({
      color: 0x7c5334,
      roughness: 0.88,
      metalness: 0.04,
    });
    const strapMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.82,
      roughness: 0.28,
    });
    const gaugePoleMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      metalness: 0.6,
      roughness: 0.4,
    });
    const gaugeRedTickMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });

    const limitHeightWorldY = DUNNAGE_HEIGHT_M + (RM_STACK_HEIGHT_LIMIT_MM / 1000) * verticalScale;

    // 1,200 mm Global Limit Reference Plane (clear red threshold ceiling across all 3 gates)
    if (showLimitPlane) {
      const planeMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const limitPlane = new THREE.Mesh(new THREE.PlaneGeometry(57.2, 16.5), planeMat);
      limitPlane.rotation.x = -Math.PI / 2;
      limitPlane.position.set(0, limitHeightWorldY, 0.2);
      limitPlaneGroup.add(limitPlane);

      // Crisp red laser perimeter frame at 1,200 mm
      const edgesGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(57.2, 0.02, 16.5));
      const edgesMat = new THREE.LineBasicMaterial({ color: 0xdc2626 });
      const limitBorder = new THREE.LineSegments(edgesGeo, edgesMat);
      limitBorder.position.set(0, limitHeightWorldY, 0.2);
      limitPlaneGroup.add(limitBorder);
    }

    // Shared geometries
    const padW = 2.35;
    const padD = 4.65;
    const plateW = 1.95;
    const plateD = 3.85;
    const dunnageGeo = new THREE.BoxGeometry(plateW + 0.14, DUNNAGE_HEIGHT_M, 0.18);
    const padGeo = new THREE.PlaneGeometry(padW, padD);
    const labelPlateGeo = new THREE.PlaneGeometry(1.75, 0.44);

    const castShadows = api.renderer.shadowMap.enabled;

    slots.forEach((slot) => {
      const hasStock = slot.items.length > 0 && slot.totalHeightMm > 0;
      const matchesFilter =
        slotFilter === "ALL" ||
        (slotFilter === "OCCUPIED" && hasStock) ||
        (slotFilter === "OVER" && slot.isOverLimit);
      const matchesSearch =
        !q ||
        slot.code.includes(q) ||
        slot.gateCode.includes(q) ||
        slot.items.some(
          (it) =>
            it.batch.toUpperCase().includes(q) ||
            (it.batchHu && it.batchHu.toUpperCase().includes(q)) ||
            it.grade.toUpperCase().includes(q)
        );
      const dimmed = !matchesFilter || !matchesSearch;
      const isSelected = selectedSlotCode === slot.code;

      const slotGroup = new THREE.Group();
      slotGroup.position.set(slot.x, 0, slot.z);

      // 1. Concrete Slot Bay Pad
      const padColor = isSelected
        ? 0x0284c7
        : slot.isOverLimit
        ? 0xdc2626
        : slot.isNearLimit
        ? 0xd97706
        : hasStock
        ? 0x0ea5e9
        : 0x64748b;

      const padMat = new THREE.MeshStandardMaterial({
        color: padColor,
        transparent: true,
        opacity: dimmed ? 0.08 : isSelected ? 0.34 : slot.isOverLimit ? 0.26 : hasStock ? 0.18 : 0.11,
        roughness: 0.8,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const padMesh = new THREE.Mesh(padGeo, padMat);
      padMesh.rotation.x = -Math.PI / 2;
      padMesh.position.y = 0.022;
      slotGroup.add(padMesh);

      // Painted bay outline border
      const padEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(padW, 0.02, padD)),
        new THREE.LineBasicMaterial({
          color: isSelected
            ? 0x0369a1
            : slot.isOverLimit
            ? 0xdc2626
            : slot.isNearLimit
            ? 0xb45309
            : hasStock
            ? 0x0284c7
            : 0x94a3b8,
          transparent: dimmed,
          opacity: dimmed ? 0.25 : 1,
        })
      );
      padEdges.position.y = 0.025;
      slotGroup.add(padEdges);

      // 2. Floor Stencil Slot Code Plate (FAC03/3-01)
      const labelStatus: "empty" | "normal" | "warn" | "over" = slot.isOverLimit
        ? "over"
        : slot.isNearLimit
        ? "warn"
        : hasStock
        ? "normal"
        : "empty";
      const labelTex = createFloorSlotLabelTexture(slot.code, labelStatus, maxAnisotropy);
      const labelMat = new THREE.MeshBasicMaterial({
        map: labelTex,
        transparent: dimmed,
        opacity: dimmed ? 0.28 : 1,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      });
      const labelPlate = new THREE.Mesh(labelPlateGeo, labelMat);
      labelPlate.rotation.x = -Math.PI / 2;
      labelPlate.position.set(0, 0.032, padD / 2 - 0.34);
      slotGroup.add(labelPlate);

      // 3. 3 Timber Dunnage Sleepers sitting flush on floor (y = 0..0.12)
      [-1.4, 0, 1.4].forEach((dz) => {
        const sleeper = new THREE.Mesh(dunnageGeo, dunnageMat);
        sleeper.position.set(0, DUNNAGE_HEIGHT_M / 2, dz - 0.16);
        sleeper.castShadow = castShadows;
        sleeper.receiveShadow = true;
        slotGroup.add(sleeper);
      });

      // 4. Steel Sheet Stack Geometry (Proportional to exact millimeter height)
      let visualStackHeight = 0;
      if (hasStock && !dimmed) {
        visualStackHeight = Math.max(
          0.08,
          (slot.totalHeightMm / 1000) * verticalScale
        );

        const topMat = slot.isOverLimit
          ? overTopMat
          : slot.isNearLimit
          ? warnTopMat
          : normalTopMat;
        const sideMat = slot.isOverLimit
          ? overSideMat
          : slot.isNearLimit
          ? warnSideMat
          : normalSideMat;

        const stackMaterials = [sideMat, sideMat, topMat, topMat, sideMat, sideMat];

        // Render stacked layers (up to 6 distinct sub-packs if multiple batches exist in this slot)
        const visibleTiers = slot.items.slice(0, 6);
        const totalTierMm = visibleTiers.reduce((a, b) => a + Math.max(b.heightMm, 1), 0);
        let cursorY = DUNNAGE_HEIGHT_M;

        visibleTiers.forEach((tier, tIdx) => {
          const frac = Math.max(tier.heightMm, 1) / totalTierMm;
          const tierH = Math.max(0.04, visualStackHeight * frac);
          // Subtle physical stagger between stacked packs for industrial realism
          const wJitter = 1 - tIdx * 0.014;
          const dJitter = 1 - tIdx * 0.01;
          const tierGeo = new THREE.BoxGeometry(plateW * wJitter, tierH, plateD * dJitter);
          const tierMesh = new THREE.Mesh(tierGeo, stackMaterials);
          tierMesh.position.set(0, cursorY + tierH / 2, -0.16);
          tierMesh.castShadow = castShadows;
          tierMesh.receiveShadow = true;
          slotGroup.add(tierMesh);
          cursorY += tierH;
        });

        // Steel Strapping Bands wrapping the pack
        [-1.05, 1.05].forEach((sz) => {
          const strap = new THREE.Mesh(
            new THREE.BoxGeometry(plateW + 0.04, visualStackHeight + 0.025, 0.06),
            strapMat
          );
          strap.position.set(0, DUNNAGE_HEIGHT_M + visualStackHeight / 2, sz - 0.16);
          slotGroup.add(strap);
        });

        // High-visibility outline wireframe if Selected or Over 1,200 mm
        if (slot.isOverLimit || isSelected) {
          const highlightEdges = new THREE.LineSegments(
            new THREE.EdgesGeometry(
              new THREE.BoxGeometry(plateW + 0.06, visualStackHeight + 0.04, plateD + 0.06)
            ),
            new THREE.LineBasicMaterial({
              color: slot.isOverLimit ? 0xfef2f2 : 0x38bdf8,
            })
          );
          highlightEdges.position.set(0, DUNNAGE_HEIGHT_M + visualStackHeight / 2, -0.16);
          slotGroup.add(highlightEdges);
        }

        // Corner Millimeter Height Gauge Rod with 1,200 mm Red Limit Marker
        const rodHeight = Math.max(limitHeightWorldY + 0.35, DUNNAGE_HEIGHT_M + visualStackHeight + 0.25);
        const rod = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.025, rodHeight, 8),
          gaugePoleMat
        );
        rod.position.set(plateW / 2 + 0.12, rodHeight / 2, plateD / 2 - 0.25);
        slotGroup.add(rod);

        // Red 1,200 mm tick collar on the gauge rod
        const tick = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.18), gaugeRedTickMat);
        tick.position.set(plateW / 2 + 0.12, limitHeightWorldY, plateD / 2 - 0.25);
        slotGroup.add(tick);

        // Crisp Floating Millimeter Readout Sprite above the stack
        const badgeTex = createHeightBadgeSpriteTexture(
          slot.code,
          slot.totalHeightMm,
          slot.isOverLimit,
          slot.isNearLimit,
          isThai
        );
        const badgeMat = new THREE.SpriteMaterial({
          map: badgeTex,
          transparent: true,
          depthTest: false,
        });
        const badgeSprite = new THREE.Sprite(badgeMat);
        badgeSprite.scale.set(2.45, 0.82, 1);
        badgeSprite.position.set(0, DUNNAGE_HEIGHT_M + visualStackHeight + 0.68, -0.16);
        badgeSprite.renderOrder = 20;
        slotGroup.add(badgeSprite);
      }

      // 5. Simplified Invisible Raycast Proxy Collision Box (Fast, zero lag)
      const hitHeight = Math.max(0.55, DUNNAGE_HEIGHT_M + visualStackHeight + 0.2);
      const hitProxy = new THREE.Mesh(
        new THREE.BoxGeometry(padW, hitHeight, padD),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitProxy.position.set(0, hitHeight / 2, 0);
      hitProxy.userData.slotCode = slot.code;
      slotGroup.add(hitProxy);
      api.selectableMeshes.push(hitProxy);

      stacksGroup.add(slotGroup);
    });

    requestRender();
  }, [
    slots,
    verticalScale,
    showLimitPlane,
    showBuildingShell,
    slotFilter,
    searchQuery,
    selectedSlotCode,
    isThai,
  ]);

  // ============================================================================
  // 4. Camera Presets & Search Fly-To Actions
  // ============================================================================
  const handleSelectCameraPreset = (preset: "ALL" | 1 | 2 | 3 | "TOP") => {
    setActiveGateFocus(preset);
    const api = sceneApiRef.current;
    if (!api) return;
    if (preset === "ALL") {
      api.flyTo(new THREE.Vector3(0, 26, 38), new THREE.Vector3(0, 0.8, 0.5));
    } else if (preset === "TOP") {
      api.flyTo(new THREE.Vector3(0, 46, 6), new THREE.Vector3(0, 0, 0.5));
    } else {
      const gateInfo = GATE_META[preset - 1];
      api.flyTo(
        new THREE.Vector3(gateInfo.centerX, 14.5, 22.5),
        new THREE.Vector3(gateInfo.centerX, 0.8, 0.6)
      );
    }
  };

  const handleQuickJumpSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toUpperCase();
    if (!q) return;
    const exactSlot =
      slots.find((s) => s.code === q) ||
      slots.find(
        (s) =>
          s.code.includes(q) ||
          s.items.some(
            (it) =>
              it.batch.toUpperCase().includes(q) ||
              (it.batchHu && it.batchHu.toUpperCase().includes(q))
          )
      );
    if (exactSlot && sceneApiRef.current) {
      setSelectedSlotCode(exactSlot.code);
      sceneApiRef.current.flyTo(
        new THREE.Vector3(exactSlot.x + 5.2, 6.4, exactSlot.z + 8.6),
        new THREE.Vector3(exactSlot.x, 0.9, exactSlot.z)
      );
    } else {
      showToast(
        isThai ? `ไม่พบกองหรือ Batch "${q}" ในอาคาร 03` : `No stack or batch matching "${q}"`,
        "warning"
      );
    }
  };

  const handleAssignStockToSelectedSlot = async () => {
    if (!selectedSlot || !relocateRecordId || !onRelocateToSlot) return;
    setIsRelocating(true);
    try {
      await onRelocateToSlot(relocateRecordId, selectedSlot.code);
      setRelocateRecordId("");
    } finally {
      setIsRelocating(false);
    }
  };

  const handleOpenAddSlotModal = () => {
    const defaultGate: 1 | 2 | 3 =
      activeGateFocus === 1 || activeGateFocus === 2 || activeGateFocus === 3
        ? activeGateFocus
        : 1;
    setAddSlotGate(defaultGate);
    setAddSlotStartNo(String(nextStackNoByGate[defaultGate]));
    setAddSlotCount(1);
    setIsAddSlotOpen(true);
  };

  const handleSelectAddSlotGate = (gate: 1 | 2 | 3) => {
    setAddSlotGate(gate);
    setAddSlotStartNo(String(nextStackNoByGate[gate]));
  };

  const pendingNewSlotCodes = useMemo(() => {
    const startNum = parseInt(addSlotStartNo, 10);
    if (!Number.isFinite(startNum) || startNum < 1 || startNum > 99) return [];
    const existingSet = new Set(slots.map((s) => s.code));
    const codes: string[] = [];
    let current = startNum;
    let safety = 0;
    while (codes.length < addSlotCount && current <= 99 && safety < 120) {
      const code = `FAC03/${addSlotGate}-${String(current).padStart(2, "0")}`;
      if (!existingSet.has(code)) {
        codes.push(code);
      }
      current += 1;
      safety += 1;
    }
    return codes;
  }, [addSlotGate, addSlotStartNo, addSlotCount, slots]);

  const handleConfirmAddEmptySlots = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddEmptySlots) return;
    if (pendingNewSlotCodes.length === 0) {
      showToast(
        isThai
          ? "เลขกองที่ระบุมีอยู่แล้วหรือไม่ถูกต้อง (ระบุ 1–99)"
          : "Selected stack number already exists or is invalid (1–99)",
        "warning"
      );
      return;
    }
    setIsSavingSlot(true);
    try {
      await onAddEmptySlots(pendingNewSlotCodes);
      const firstCode = pendingNewSlotCodes[0];
      const parsedFirst = parseFac03StackLocation(firstCode);
      setIsAddSlotOpen(false);
      setSlotFilter("ALL");
      setSelectedSlotCode(firstCode);
      if (parsedFirst && sceneApiRef.current) {
        const lastCode = pendingNewSlotCodes[pendingNewSlotCodes.length - 1];
        const parsedLast = parseFac03StackLocation(lastCode);
        const maxNo = Math.max(
          parsedLast?.stackNo || parsedFirst.stackNo,
          ...slots.filter((s) => s.gate === parsedFirst.gate).map((s) => s.stackNo)
        );
        const targetPos = getSlotWorldPosition(
          parsedFirst.gate,
          parsedFirst.stackNo,
          maxNo
        );
        sceneApiRef.current.flyTo(
          new THREE.Vector3(targetPos.x + 5.2, 7.2, targetPos.z + 9.2),
          new THREE.Vector3(targetPos.x, 0.7, targetPos.z)
        );
      }
    } finally {
      setIsSavingSlot(false);
    }
  };

  const handleRemoveSelectedEmptySlot = async () => {
    if (!selectedSlot || !onRemoveEmptySlot || selectedSlot.items.length > 0) return;
    setIsRemovingSlot(true);
    try {
      const code = selectedSlot.code;
      await onRemoveEmptySlot(code);
      setSelectedSlotCode(null);
    } finally {
      setIsRemovingSlot(false);
    }
  };

  const fioriSegBtn = (active: boolean, danger?: boolean) =>
    active
      ? danger
        ? "h-[26px] px-2 rounded-[3px] text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors bg-[#bb0000] text-white"
        : "h-[26px] px-2 rounded-[3px] text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors bg-[#087eaf] text-white"
      : "h-[26px] px-2 rounded-[3px] text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors text-[#32363a] dark:text-slate-200 hover:bg-[#e8f4fa] dark:hover:bg-[#152b4f] hover:text-[#075985] dark:hover:text-[#38bdf8]";

  return (
    <div className="relative flex-1 min-h-[480px] w-full rounded-[6px] overflow-hidden border border-[#d9e0e5] dark:border-[#1e3a5f] bg-[#e8eef5]">
      {/* Dedicated Isolated WebGL Canvas Mount */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Graceful WebGL Fallback */}
      {webglError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#f5f7f9] dark:bg-[#0f172a] text-[#1d2d3e] dark:text-white p-6 text-center">
          <Building2 size={36} className="text-[#087eaf] dark:text-[#38bdf8] mb-3" />
          <p className="text-[15px] font-bold">{webglError}</p>
        </div>
      )}

      {/* Top-Left Vertical SAP Fiori Object Status Card (Slim column — avoids blocking 3D Layout) */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-col gap-1.5 w-[214px]">
        <div className="pointer-events-auto rounded-[6px] bg-white dark:bg-[#111e38] border border-[#d9e0e5] dark:border-[#1e3a5f] text-[#1d2d3e] dark:text-slate-100 shadow-[0_2px_6px_rgba(15,23,42,0.08)] overflow-hidden">
          {/* Card Header */}
          <div className="px-3 py-2 bg-[#f5f7f9] dark:bg-[#0b1528] border-b border-[#e5eaee] dark:border-[#1e3a5f]">
            <div className="text-[12px] font-bold tracking-tight text-[#1d2d3e] dark:text-white leading-snug">
              {isThai ? "อาคาร 03 (FAC03)" : "Building 03 (FAC03)"}
            </div>
            <div className="text-[11px] text-[#556b82] dark:text-slate-300 leading-tight mt-0.5">
              {isThai ? "Layout 3D เหล็กแผ่น RM" : "RM Sheet 3D Layout"}
            </div>
            <div className="mt-1.5 pt-1.5 border-t border-[#e5eaee] dark:border-[#1e3a5f] text-[10px] font-mono font-semibold text-[#087eaf] dark:text-[#38bdf8] tabular-nums">
              {isThai ? "เกณฑ์สูงสูงสุด 1,200 มม. (1.20 ม.)" : "Max Height 1,200 mm (1.20 m)"}
            </div>
          </div>

          {/* Vertical Metrics List */}
          <div className="px-3 py-2 flex flex-col gap-1.5 text-[11px] text-[#556b82] dark:text-slate-300">
            <div className="flex items-center justify-between gap-2">
              <span>{isThai ? "กองมีสต๊อก" : "Occupied"}</span>
              <strong className="font-mono tabular-nums text-[#1d2d3e] dark:text-white">
                {stats.occupiedSlots}/{stats.totalSlots}
              </strong>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span>{isThai ? "น้ำหนักรวม" : "Weight"}</span>
              <strong className="font-mono tabular-nums text-[#107e3e] dark:text-emerald-400">
                {stats.totalWeightKg.toLocaleString()} KG
              </strong>
            </div>
            <div
              className={`flex items-center justify-between gap-2 ${
                stats.overLimitSlots > 0 ? "text-[#bb0000] dark:text-red-400 font-semibold" : ""
              }`}
            >
              <span>{isThai ? "เกิน 1,200 มม." : "> 1,200 mm"}</span>
              <strong
                className={`font-mono tabular-nums ${
                  stats.overLimitSlots > 0
                    ? "text-[#bb0000] dark:text-red-400"
                    : "text-[#1d2d3e] dark:text-white"
                }`}
              >
                {stats.overLimitSlots} {isThai ? "กอง" : "stacks"}
              </strong>
            </div>
            {unmappedCount > 0 && (
              <div className="flex items-center justify-between gap-2 text-[#b45309] dark:text-amber-300 font-semibold">
                <span>{isThai ? "นอก FAC03" : "Outside FAC03"}</span>
                <strong className="font-mono tabular-nums">
                  {unmappedCount} {isThai ? "รายการ" : "items"}
                </strong>
              </div>
            )}
          </div>

          {/* Vertical SAP Fiori Semantic Legend */}
          <div className="px-3 py-2 border-t border-[#e5eaee] dark:border-[#1e3a5f] flex flex-col gap-1 text-[11px] text-[#556b82] dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="inline-block w-2.5 h-2.5 rounded-[2px] bg-[#64748b] border border-[#475569]/40 shrink-0" />
              <span>{isThai ? "ปกติ (< 960 มม.)" : "Normal (< 960 mm)"}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="inline-block w-2.5 h-2.5 rounded-[2px] bg-[#e9730c] shrink-0" />
              <span>{isThai ? "ใกล้เกณฑ์ (960–1,200 มม.)" : "Near (960–1,200 mm)"}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#bb0000] dark:text-red-400 font-semibold">
              <span className="inline-block w-2.5 h-2.5 rounded-[2px] bg-[#bb0000] shrink-0" />
              <span>{isThai ? "เกิน 1,200 มม. (สีแดง)" : "Over 1,200 mm (Red)"}</span>
            </span>
          </div>
        </div>

        {/* Quiet SAP Fiori Hover Readout */}
        {hoveredSlot && hoveredSlot.code !== selectedSlotCode && (
          <div className="rounded-[4px] bg-white dark:bg-[#111e38] border border-[#b9c9d2] dark:border-[#1e3a5f] px-3 py-1.5 text-[11px] text-[#1d2d3e] dark:text-slate-100 font-mono tabular-nums self-start shadow-sm">
            <span className="font-bold text-[#087eaf] dark:text-[#38bdf8]">
              {hoveredSlot.code}
            </span>
            <span className="mx-1.5 text-[#b9c9d2] dark:text-slate-500">|</span>
            <span
              className={
                hoveredSlot.isOverLimit
                  ? "text-[#bb0000] dark:text-red-400 font-bold"
                  : "text-[#1d2d3e] dark:text-white font-semibold"
              }
            >
              {hoveredSlot.totalHeightMm.toLocaleString(undefined, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 2,
              })}{" "}
              {isThai ? "มม." : "mm"}
            </span>
            <span className="mx-1.5 text-[#b9c9d2] dark:text-slate-500">|</span>
            <span className="text-[#556b82] dark:text-slate-300">
              {hoveredSlot.items.length} {isThai ? "รายการ" : "items"}
            </span>
          </div>
        )}
      </div>

      {/* Selected Stack Inspector Drawer (SAP Fiori Side Panel) */}
      {selectedSlot && (
        <div className="absolute top-3 right-3 z-20 w-[min(360px,calc(100%-24px))] max-h-[calc(100%-108px)] flex flex-col rounded-[6px] bg-white dark:bg-[#111e38] border border-[#d9e0e5] dark:border-[#1e3a5f] shadow-[0_4px_14px_rgba(15,23,42,0.12)] overflow-hidden">
          <div
            className={`px-3.5 py-2.5 flex items-center justify-between gap-2 border-b ${
              selectedSlot.isOverLimit
                ? "bg-[#fef2f2] dark:bg-red-950/60 border-[#fecaca] dark:border-red-900"
                : "bg-[#f5f7f9] dark:bg-[#0b1528] border-[#e5eaee] dark:border-[#1e3a5f]"
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <MapPin
                  size={15}
                  className={
                    selectedSlot.isOverLimit
                      ? "text-[#bb0000] shrink-0"
                      : "text-[#087eaf] dark:text-[#38bdf8] shrink-0"
                  }
                />
                <span className="font-mono text-[15px] font-bold text-[#1d2d3e] dark:text-white truncate">
                  {selectedSlot.code}
                </span>
              </div>
              <p className="text-[11px] text-[#556b82] dark:text-slate-300 m-0 mt-0.5">
                {isThai
                  ? `อาคาร 03 ประตู ${selectedSlot.gate} · กองที่ ${selectedSlot.stackNo}`
                  : `Building 03 Gate ${selectedSlot.gate} · Stack #${selectedSlot.stackNo}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedSlotCode(null)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] border border-[#b9c9d2] dark:border-[#1e3a5f] bg-white dark:bg-[#0d1b33] text-[#075985] dark:text-[#38bdf8] hover:bg-[#edf7fb] hover:border-[#087eaf] cursor-pointer shrink-0 transition-colors"
              aria-label={isThai ? "ปิดรายละเอียดกอง" : "Close stack details"}
            >
              <X size={14} />
            </button>
          </div>

          {/* Millimeter Height Gauge Bar */}
          <div className="px-3.5 py-3 border-b border-[#e5eaee] dark:border-[#1e3a5f] space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#556b82] dark:text-slate-300 flex items-center gap-1">
                <Ruler size={13} className="text-[#087eaf] dark:text-[#38bdf8]" />
                <span>{isThai ? "ความสูงกองปัจจุบัน" : "Current Stack Height"}</span>
              </span>
              <span
                className={`font-mono text-[16px] font-bold tabular-nums ${
                  selectedSlot.isOverLimit
                    ? "text-[#bb0000] dark:text-red-400"
                    : selectedSlot.isNearLimit
                    ? "text-[#b45309] dark:text-amber-400"
                    : "text-[#075985] dark:text-[#38bdf8]"
                }`}
              >
                {selectedSlot.totalHeightMm.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{" "}
                {isThai ? "มม." : "mm"}
              </span>
            </div>

            <div className="h-2.5 w-full rounded-[3px] bg-[#e5eaee] dark:bg-slate-800 overflow-hidden relative">
              <div
                className={`h-full transition-all duration-200 ${
                  selectedSlot.isOverLimit
                    ? "bg-[#bb0000]"
                    : selectedSlot.isNearLimit
                    ? "bg-[#e9730c]"
                    : "bg-[#087eaf]"
                }`}
                style={{
                  width: `${Math.min(
                    100,
                    (selectedSlot.totalHeightMm / RM_STACK_HEIGHT_LIMIT_MM) * 100
                  )}%`,
                }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
              <span className="text-[#556b82] dark:text-slate-400">
                0 {isThai ? "มม." : "mm"}
              </span>
              {selectedSlot.isOverLimit ? (
                <span className="inline-flex items-center gap-1 font-bold text-[#bb0000] dark:text-red-400">
                  <AlertTriangle size={12} />
                  <span>
                    {isThai
                      ? `เกินเกณฑ์ +${(selectedSlot.totalHeightMm - RM_STACK_HEIGHT_LIMIT_MM).toLocaleString(undefined, { maximumFractionDigits: 2 })} มม.`
                      : `Exceeds +${(selectedSlot.totalHeightMm - RM_STACK_HEIGHT_LIMIT_MM).toFixed(1)} mm`}
                  </span>
                </span>
              ) : (
                <span className="text-[#556b82] dark:text-slate-400">
                  {isThai ? "เกณฑ์ 1,200 มม. (1.20 ม.)" : "Limit 1,200 mm (1.20 m)"}
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 text-center font-mono tabular-nums">
              <div className="rounded-[4px] bg-[#f5f7f9] dark:bg-[#0a1529] border border-[#e5eaee] dark:border-[#1e3a5f] py-1.5 px-2">
                <div className="text-[10px] text-[#556b82] dark:text-slate-400 font-sans font-semibold">
                  {isThai ? "รายการ" : "Items"}
                </div>
                <div className="text-[13px] font-bold text-[#1d2d3e] dark:text-white">
                  {selectedSlot.items.length}
                </div>
              </div>
              <div className="rounded-[4px] bg-[#f5f7f9] dark:bg-[#0a1529] border border-[#e5eaee] dark:border-[#1e3a5f] py-1.5 px-2">
                <div className="text-[10px] text-[#556b82] dark:text-slate-400 font-sans font-semibold">
                  {isThai ? "แผ่นรวม" : "Sheets"}
                </div>
                <div className="text-[13px] font-bold text-[#075985] dark:text-[#38bdf8]">
                  {selectedSlot.totalQty.toLocaleString()}
                </div>
              </div>
              <div className="rounded-[4px] bg-[#f5f7f9] dark:bg-[#0a1529] border border-[#e5eaee] dark:border-[#1e3a5f] py-1.5 px-2">
                <div className="text-[10px] text-[#556b82] dark:text-slate-400 font-sans font-semibold">
                  KG
                </div>
                <div className="text-[13px] font-bold text-[#107e3e] dark:text-emerald-400">
                  {selectedSlot.totalWeightKg.toLocaleString(undefined, {
                    maximumFractionDigits: 1,
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Stacked Items List */}
          <div className="flex-1 overflow-y-auto px-3.5 py-2.5 space-y-2">
            {selectedSlot.items.length === 0 ? (
              <div className="py-5 text-center text-[12px] text-[#556b82] dark:text-slate-400">
                <Package size={20} className="mx-auto mb-1.5 opacity-60" />
                <p className="m-0">
                  {isThai
                    ? `กอง ${selectedSlot.code} ว่างอยู่ ยังไม่มีเหล็กแผ่นจัดวาง`
                    : `Slot ${selectedSlot.code} is currently empty`}
                </p>
              </div>
            ) : (
              selectedSlot.items.map((item) => (
                <div
                  key={item.id}
                  className="rounded-[4px] border border-[#e5eaee] dark:border-[#1e3a5f] bg-[#f5f7f9] dark:bg-[#0a1529] px-2.5 py-2 text-[11px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#1d2d3e] dark:text-white truncate">
                      {item.kind === "bundle" ? `HU ${item.code}` : item.code}
                    </span>
                    <span className="font-mono font-bold text-[#b45309] dark:text-amber-300 tabular-nums shrink-0">
                      {item.heightMm.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{" "}
                      {isThai ? "มม." : "mm"}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#556b82] dark:text-slate-300 font-mono tabular-nums">
                    <span>{item.dimensions}</span>
                    <span>·</span>
                    <span>
                      {item.qty.toLocaleString()} {isThai ? "แผ่น" : "pcs"}
                    </span>
                    <span>·</span>
                    <span>{item.weightKg.toLocaleString()} KG</span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Quick Relocate Stock Into This Slot (SAP Fiori Footer Bar) */}
          {onRelocateToSlot && activeRelocatableStock.length > 0 && (
            <div className="px-3.5 py-2.5 border-t border-[#e5eaee] dark:border-[#1e3a5f] bg-[#f5f7f9] dark:bg-[#0b1528] space-y-1.5">
              <div className="text-[11px] font-semibold text-[#32363a] dark:text-slate-300">
                {isThai
                  ? `จัดวาง/ย้ายเหล็กแผ่นลงกอง ${selectedSlot.code}`
                  : `Move stock into ${selectedSlot.code}`}
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  value={relocateRecordId}
                  onChange={(e) => setRelocateRecordId(e.target.value)}
                  className="flex-1 min-w-0 h-[32px] px-2 rounded-[4px] text-[12px] font-mono border border-[#b9c9d2] dark:border-[#1e3a5f] bg-white dark:bg-[#041029] text-[#1d2d3e] dark:text-slate-100 focus:border-[#087eaf] focus:outline-none"
                >
                  <option value="">
                    {isThai ? "-- เลือก Batch / HU --" : "-- Select Batch / HU --"}
                  </option>
                  {activeRelocatableStock.map((rec) => (
                    <option key={rec.id} value={rec.id}>
                      {rec.internalSubMode === "bundle" && rec.batchHu
                        ? `HU ${rec.batchHu}`
                        : rec.batch}{" "}
                      ({rec.location || "-"})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!relocateRecordId || isRelocating}
                  onClick={handleAssignStockToSelectedSlot}
                  className="h-[32px] px-3 rounded-[4px] border border-[#087eaf] bg-[#087eaf] text-white text-[12px] font-semibold hover:bg-[#075985] hover:border-[#075985] disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  {isRelocating
                    ? isThai
                      ? "กำลังย้าย..."
                      : "Moving..."
                    : isThai
                    ? "ย้ายลงกอง"
                    : "Place"}
                </button>
              </div>
            </div>
          )}

          {/* Delete button for user-added custom empty stack (SAP Fiori Negative Ghost) */}
          {onRemoveEmptySlot &&
            selectedSlot.isCustomSlot &&
            selectedSlot.items.length === 0 && (
              <div className="px-3.5 py-2 border-t border-[#e5eaee] dark:border-[#1e3a5f] bg-white dark:bg-[#111e38] flex justify-end">
                <button
                  type="button"
                  disabled={isRemovingSlot}
                  onClick={handleRemoveSelectedEmptySlot}
                  className="inline-flex items-center gap-1.5 h-[30px] px-2.5 rounded-[4px] border border-[#fca5a5] dark:border-[#7f1d1d] bg-white dark:bg-[#0d1b33] text-[#bb0000] dark:text-[#fca5a5] text-[12px] font-semibold hover:bg-[#fee2e2] hover:border-[#ef4444] disabled:opacity-45 cursor-pointer transition-colors"
                >
                  <Trash2 size={12} />
                  <span>
                    {isRemovingSlot
                      ? isThai
                        ? "กำลังลบ..."
                        : "Removing..."
                      : isThai
                      ? "ลบกองเปล่านี้"
                      : "Remove Empty Stack"}
                  </span>
                </button>
              </div>
            )}
        </div>
      )}

      {/* Add Empty Stack Dialog (SAP Fiori Enterprise Dialog — ZERO backdrop-filter) */}
      {isAddSlotOpen && onAddEmptySlots && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-30 w-[min(420px,calc(100%-24px))] rounded-[6px] bg-white dark:bg-[#111e38] border border-[#d9e0e5] dark:border-[#1e3a5f] shadow-[0_8px_24px_rgba(15,23,42,0.18)] overflow-hidden">
          <div className="px-4 py-3 bg-[#f5f7f9] dark:bg-[#0b1528] border-b border-[#e5eaee] dark:border-[#1e3a5f] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Plus size={16} className="text-[#087eaf] dark:text-[#38bdf8]" />
              <span className="text-[14px] font-bold text-[#1d2d3e] dark:text-white">
                {isThai ? "เพิ่มกองเหล็กเปล่า (อาคาร 03)" : "Add Empty Steel Stack (FAC03)"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsAddSlotOpen(false)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] border border-[#b9c9d2] dark:border-[#1e3a5f] bg-white dark:bg-[#0d1b33] text-[#075985] dark:text-[#38bdf8] hover:bg-[#edf7fb] hover:border-[#087eaf] cursor-pointer transition-colors"
              aria-label={isThai ? "ปิดหน้าต่าง" : "Close dialog"}
            >
              <X size={14} />
            </button>
          </div>

          <form onSubmit={handleConfirmAddEmptySlots} className="p-4 space-y-3.5">
            {/* Gate selector */}
            <div className="space-y-1.5">
              <label className="block text-[12px] font-semibold text-[#32363a] dark:text-slate-200">
                {isThai ? "เลือกประตูอาคาร 03" : "Select Building 03 Gate"}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {GATE_META.map((g) => (
                  <button
                    key={g.gate}
                    type="button"
                    onClick={() => handleSelectAddSlotGate(g.gate)}
                    className={`py-2 px-2 rounded-[4px] border text-center transition-colors cursor-pointer ${
                      addSlotGate === g.gate
                        ? "bg-[#087eaf] border-[#087eaf] text-white"
                        : "bg-white dark:bg-[#0d1b33] border-[#b9c9d2] dark:border-[#1e3a5f] text-[#075985] dark:text-[#38bdf8] hover:bg-[#edf7fb] hover:border-[#087eaf]"
                    }`}
                  >
                    <div className="font-mono text-[12px] font-bold">{g.code}</div>
                    <div
                      className={`text-[10px] mt-0.5 ${
                        addSlotGate === g.gate
                          ? "text-sky-100"
                          : "text-[#556b82] dark:text-slate-400"
                      }`}
                    >
                      {isThai ? `ประตู ${g.gate}` : `Gate ${g.gate}`}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Starting stack number & Quantity */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-[12px] font-semibold text-[#32363a] dark:text-slate-200">
                  {isThai ? "ลำดับกองเริ่มต้น" : "Start Stack No."}
                </label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={addSlotStartNo}
                  onChange={(e) => setAddSlotStartNo(e.target.value)}
                  className="w-full h-[34px] px-2.5 rounded-[4px] font-mono text-[13px] font-bold border border-[#b9c9d2] dark:border-[#1e3a5f] bg-white dark:bg-[#041029] text-[#1d2d3e] dark:text-white focus:outline-none focus:border-[#087eaf]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[12px] font-semibold text-[#32363a] dark:text-slate-200">
                  {isThai ? "จำนวนกองที่เพิ่ม" : "Slots to Add"}
                </label>
                <div className="grid grid-cols-4 gap-1">
                  {[1, 2, 3, 6].map((qty) => (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => setAddSlotCount(qty)}
                      className={`h-[34px] rounded-[4px] font-mono text-[12px] font-bold border cursor-pointer transition-colors ${
                        addSlotCount === qty
                          ? "bg-[#087eaf] border-[#087eaf] text-white"
                          : "bg-white dark:bg-[#0d1b33] border-[#b9c9d2] dark:border-[#1e3a5f] text-[#075985] dark:text-[#38bdf8] hover:bg-[#edf7fb] hover:border-[#087eaf]"
                      }`}
                    >
                      +{qty}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Live Preview of Created Empty Stack Codes */}
            <div className="rounded-[4px] bg-[#f5f7f9] dark:bg-[#0a1529] border border-[#e5eaee] dark:border-[#1e3a5f] p-2.5 space-y-1.5">
              <div className="text-[11px] font-semibold text-[#556b82] dark:text-slate-400">
                {isThai ? "รหัสกองเปล่าที่จะถูกสร้าง:" : "Empty stacks to create:"}
              </div>
              {pendingNewSlotCodes.length === 0 ? (
                <div className="text-[11px] text-[#b45309] dark:text-amber-400 font-medium">
                  {isThai
                    ? "ไม่พบเลขกองใหม่ที่สามารถสร้างได้"
                    : "No new stack numbers available"}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {pendingNewSlotCodes.map((code) => (
                    <span
                      key={code}
                      className="inline-flex items-center px-2 py-0.5 rounded-[4px] bg-[#edf7fb] dark:bg-[#0d2744] border border-[#b9c9d2] dark:border-[#1e4976] font-mono text-[11px] font-bold text-[#075985] dark:text-[#38bdf8]"
                    >
                      {code}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e5eaee] dark:border-[#1e3a5f]">
              <button
                type="button"
                onClick={() => setIsAddSlotOpen(false)}
                className="h-[34px] px-3.5 rounded-[4px] border border-[#b9c9d2] dark:border-[#1e3a5f] bg-white dark:bg-[#0d1b33] text-[12px] font-semibold text-[#075985] dark:text-[#38bdf8] hover:bg-[#edf7fb] hover:border-[#087eaf] cursor-pointer transition-colors"
              >
                {isThai ? "ยกเลิก" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={isSavingSlot || pendingNewSlotCodes.length === 0}
                className="inline-flex items-center gap-1.5 h-[34px] px-4 rounded-[4px] border border-[#087eaf] bg-[#087eaf] text-white text-[12px] font-semibold hover:bg-[#075985] hover:border-[#075985] disabled:opacity-45 cursor-pointer transition-colors"
              >
                <Plus size={14} />
                <span>
                  {isSavingSlot
                    ? isThai
                      ? "กำลังบันทึก..."
                      : "Saving..."
                    : isThai
                    ? `ยืนยันเพิ่ม ${pendingNewSlotCodes.length} กอง`
                    : `Add ${pendingNewSlotCodes.length} Stack(s)`}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Single-Row Collapsible SAP Fiori 3D Control Toolbar (ZERO backdrop-filter over WebGL) */}
      <div
        className="absolute left-1/2 bottom-3 z-20 w-[calc(100%-24px)] max-w-[1440px] transition-transform duration-200"
        style={{
          transform: dockCollapsed
            ? "translate(-50%, calc(100% - 26px))"
            : "translate(-50%, 0)",
        }}
      >
        {/* SAP Fiori Collapse / Expand Handle */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="inline-flex items-center gap-1.5 h-[26px] px-3 rounded-t-[6px] bg-white dark:bg-[#111e38] border border-b-0 border-[#d9e0e5] dark:border-[#1e3a5f] text-[11px] font-semibold text-[#075985] dark:text-[#38bdf8] hover:bg-[#edf7fb] dark:hover:bg-[#152b4f] cursor-pointer whitespace-nowrap transition-colors shadow-[0_-1px_4px_rgba(15,23,42,0.06)]"
          >
            {dockCollapsed ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            <span>
              {dockCollapsed
                ? isThai
                  ? "แสดงแถบควบคุม (H)"
                  : "Show Controls (H)"
                : isThai
                ? "ซ่อนแถบควบคุม (H)"
                : "Hide Controls (H)"}
            </span>
          </button>
        </div>

        {/* Single-Row SAP Fiori Toolbar Body */}
        <div className="rounded-[6px] bg-white dark:bg-[#111e38] border border-[#d9e0e5] dark:border-[#1e3a5f] px-2.5 py-2 text-[#1d2d3e] dark:text-slate-100 shadow-[0_2px_10px_rgba(15,23,42,0.10)]">
          <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto">
            {/* 1. Gate Camera Presets (SAP Fiori Segmented Control) */}
            <div className="inline-flex items-center gap-0.5 rounded-[4px] border border-[#b9c9d2] dark:border-[#1e3a5f] bg-[#f5f7f9] dark:bg-[#0b1528] p-0.5 shrink-0">
              {(
                [
                  { id: "ALL", label: isThai ? "ภาพรวม" : "Overview" },
                  { id: 1, label: "FAC03/1" },
                  { id: 2, label: "FAC03/2" },
                  { id: 3, label: "FAC03/3" },
                  { id: "TOP", label: isThai ? "มุมบน" : "Top" },
                ] as const
              ).map((btn) => (
                <button
                  key={String(btn.id)}
                  type="button"
                  onClick={() => handleSelectCameraPreset(btn.id)}
                  className={fioriSegBtn(activeGateFocus === btn.id)}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            {/* 2. Add Empty Stack Action (SAP Fiori Positive Button) */}
            {onAddEmptySlots && (
              <>
                <span
                  aria-hidden="true"
                  className="w-[1px] h-5 bg-[#d9e0e5] dark:bg-[#1e3a5f] shrink-0"
                />
                <button
                  type="button"
                  onClick={handleOpenAddSlotModal}
                  className="h-[30px] px-2.5 rounded-[4px] border border-[#107e3e] bg-[#107e3e] text-white hover:bg-[#0d6933] hover:border-[#0d6933] text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  title={isThai ? "เพิ่มกองเหล็กเปล่าในอาคาร 03" : "Add empty steel stack slot"}
                >
                  <Plus size={13} />
                  <span>{isThai ? "เพิ่มกองเปล่า" : "Add Stack"}</span>
                </button>
              </>
            )}

            <span
              aria-hidden="true"
              className="w-[1px] h-5 bg-[#d9e0e5] dark:bg-[#1e3a5f] shrink-0"
            />

            {/* 3. Height Scale (SAP Fiori Segmented Control) */}
            <div className="inline-flex items-center gap-0.5 rounded-[4px] border border-[#b9c9d2] dark:border-[#1e3a5f] bg-[#f5f7f9] dark:bg-[#0b1528] p-0.5 shrink-0">
              <span className="px-1.5 text-[11px] font-semibold text-[#556b82] dark:text-slate-300 whitespace-nowrap">
                {isThai ? "มิติสูง" : "Scale"}
              </span>
              {([1, 1.5, 2] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setVerticalScale(sc)}
                  className={`${fioriSegBtn(verticalScale === sc)} font-mono`}
                >
                  {sc}×
                </button>
              ))}
            </div>

            <span
              aria-hidden="true"
              className="w-[1px] h-5 bg-[#d9e0e5] dark:bg-[#1e3a5f] shrink-0"
            />

            {/* 4. Stack Filter (SAP Fiori Segmented Control) */}
            <div className="inline-flex items-center gap-0.5 rounded-[4px] border border-[#b9c9d2] dark:border-[#1e3a5f] bg-[#f5f7f9] dark:bg-[#0b1528] p-0.5 shrink-0">
              {(
                [
                  { id: "ALL", label: isThai ? "ทุกกอง" : "All" },
                  { id: "OCCUPIED", label: isThai ? "มีสต๊อก" : "Occupied" },
                  { id: "OVER", label: isThai ? "เกิน 1,200 มม." : "> 1,200 mm" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSlotFilter(f.id)}
                  className={fioriSegBtn(slotFilter === f.id, f.id === "OVER")}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <span
              aria-hidden="true"
              className="w-[1px] h-5 bg-[#d9e0e5] dark:bg-[#1e3a5f] shrink-0"
            />

            {/* 5. Display Toggles (SAP Fiori Toggle Buttons) */}
            <button
              type="button"
              onClick={() => setShowLimitPlane((v) => !v)}
              className={`h-[30px] px-2.5 rounded-[4px] border text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                showLimitPlane
                  ? "border-[#bb0000] bg-[#bb0000] text-white hover:bg-[#991b1b]"
                  : "border-[#b9c9d2] dark:border-[#1e3a5f] bg-white dark:bg-[#0d1b33] text-[#075985] dark:text-[#38bdf8] hover:bg-[#edf7fb] hover:border-[#087eaf]"
              }`}
              title={isThai ? "เปิด/ปิดระนาบเกณฑ์ความสูง 1,200 มม." : "Toggle 1,200 mm limit plane"}
            >
              <Layers size={13} />
              <span>{isThai ? "เกณฑ์ 1,200 มม." : "1,200 mm"}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowBuildingShell((v) => !v)}
              className={`h-[30px] px-2.5 rounded-[4px] border text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                showBuildingShell
                  ? "border-[#087eaf] bg-[#edf7fb] dark:bg-[#152b4f] text-[#075985] dark:text-[#38bdf8]"
                  : "border-[#b9c9d2] dark:border-[#1e3a5f] bg-white dark:bg-[#0d1b33] text-[#556b82] dark:text-slate-300 hover:bg-[#edf7fb] hover:border-[#087eaf]"
              }`}
              title={isThai ? "แสดง/ซ่อนผนังและโครงสร้างอาคาร 03" : "Toggle Building 03 walls & structure"}
            >
              {showBuildingShell ? <Eye size={13} /> : <EyeOff size={13} />}
              <span>{isThai ? "โครงอาคาร" : "Shell"}</span>
            </button>

            <span
              aria-hidden="true"
              className="w-[1px] h-5 bg-[#d9e0e5] dark:bg-[#1e3a5f] shrink-0"
            />

            {/* 6. Quick Jump Search & Reset (SAP Fiori Input + Icon Button) */}
            <form
              onSubmit={handleQuickJumpSearch}
              className="flex items-center gap-1.5 ml-auto shrink-0"
            >
              <div className="relative">
                <Search
                  size={12}
                  className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[#556b82] dark:text-slate-400"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isThai ? "ค้นหา FAC03/3-01 / Batch" : "Find FAC03/3-01 / Batch"}
                  className="h-[30px] w-[155px] pl-7 pr-2 rounded-[4px] bg-white dark:bg-[#041029] border border-[#b9c9d2] dark:border-[#1e3a5f] text-[11px] font-mono text-[#1d2d3e] dark:text-slate-100 placeholder-[#7a8b9e] focus:outline-none focus:border-[#087eaf] dark:focus:border-[#38bdf8] transition-colors"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSlotFilter("ALL");
                  setSelectedSlotCode(null);
                  handleSelectCameraPreset("ALL");
                }}
                className="h-[30px] w-[30px] inline-flex items-center justify-center rounded-[4px] border border-[#b9c9d2] dark:border-[#1e3a5f] bg-white dark:bg-[#0d1b33] text-[#075985] dark:text-[#38bdf8] hover:bg-[#edf7fb] hover:border-[#087eaf] cursor-pointer shrink-0 transition-colors"
                title={isThai ? "รีเซ็ตมุมกล้อง" : "Reset camera"}
              >
                <RotateCcw size={13} />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
