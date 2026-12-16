import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SlidersHorizontal,
  Sparkles,
  RefreshCw,
  AlertTriangle,
  Download,
  Palette,
  Layers,
  Eye,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { UploadedCarBoothCanvas, type BoothCompositeStage } from './UploadedCarBoothCanvas';
import {
  BOOTH_COLORS,
  BOOTH_VEHICLES,
  type BoothVehicleTemplate,
  type CarPanelId,
} from '../data/presets';
import { OEM_PAINT_CODE_LIBRARY } from '../data/vehicleDatabase';
import type {
  BoothColorPreset,
  FinishType,
  PaintFormulaResult,
  ResolvedPaintCode,
} from '../types/autobody';

interface VirtualPaintBoothProps {
  recommendedColorName?: string;
  recommendedFinish?: FinishType;
  damagedPanels?: string[];
  preferredChassis?: 'coupe' | 'sedan' | 'suv';
  uploadedImageSrc?: string;
  detectedPaintHex?: string;
  vehicleBox2d?: [number, number, number, number];
  vehicleOutline?: Array<{ x: number; y: number }>;
  vehicleLabel?: string;
  onUploadCarPhoto?: (dataUrl: string, mimeType: string, filename?: string) => void;
  externalPaintRequest?: {
    code: string;
    name: string;
    hex: string;
    finish: FinishType;
    nonce: number;
  } | null;
  onPaintChange?: (hex: string, finish: FinishType) => void;
}

type LightingTemp = '5600K Daylight' | '3800K Warm' | 'Showroom Twilight';
type BoothStageMode = 'bondo' | 'scuff' | 'primer' | 'basecoat';
type PanelRole = 'repair' | 'blend' | 'untouched';

const ALL_PANEL_IDS: CarPanelId[] = [
  'frontBumper',
  'hood',
  'frontFender',
  'frontDoor',
  'rearQuarter',
  'roof',
  'rearBumper',
];

const PANEL_SHORT_LABELS: Record<CarPanelId, string> = {
  frontBumper: 'Front Bumper',
  hood: 'Hood',
  frontFender: 'Front Fender',
  frontDoor: 'Doors & Rocker',
  rearQuarter: 'Rear Quarter',
  roof: 'Roof & Pillars',
  rearBumper: 'Rear Bumper',
};

const STAGE_OPTIONS: {
  id: BoothStageMode;
  stepNum: string;
  label: string;
  canvasBadge: string;
  summary: string;
}[] = [
  {
    id: 'scuff',
    stepNum: 'Step 1',
    label: 'Incoming Damage',
    canvasBadge: 'Step 1 · Damage & R&I Scuff',
    summary: 'Raw impact abrasion, clearcoat fracture, and masked R&I teardown borders.',
  },
  {
    id: 'bondo',
    stepNum: 'Step 2',
    label: 'Bondo & Blend',
    canvasBadge: 'Step 2 · Bondo Fill & Surrounding Blend',
    summary:
      'Hand-troweled 2K body filler over dented core, 180/320-grit feathered steel edge, and scuffed surrounding blend panels.',
  },
  {
    id: 'primer',
    stepNum: 'Step 3',
    label: '2K Primer & Guide',
    canvasBadge: 'Step 3 · 2K Primer Surfacer & Guide Coat',
    summary:
      'High-build urethane primer sealed over repaired panels with carbon guide coat and feathered blend transition.',
  },
  {
    id: 'basecoat',
    stepNum: 'Step 4',
    label: 'Basecoat & Blend',
    canvasBadge: 'Step 4 · Waterborne Basecoat & Blend',
    summary:
      'Un-cleared base color applied across primary panels and faded outward into scuffed surrounding blend panels.',
  },
];

function mapDamageStringsToPanelIds(zones?: string[]): CarPanelId[] {
  if (!zones || zones.length === 0) {
    return ['frontBumper', 'frontFender'];
  }
  const matched = new Set<CarPanelId>();
  for (const raw of zones) {
    const s = raw.toLowerCase();
    if (s.includes('rear') && (s.includes('bumper') || s.includes('valance') || s.includes('tail'))) {
      matched.add('rearBumper');
    } else if (s.includes('bumper') || s.includes('grille') || s.includes('fascia') || s.includes('lip')) {
      matched.add('frontBumper');
    }
    if (s.includes('hood') || s.includes('bonnet')) {
      matched.add('hood');
    }
    if (s.includes('fender') || s.includes('arch') || s.includes('wheel')) {
      matched.add('frontFender');
    }
    if (s.includes('door') || s.includes('rocker') || s.includes('mirror') || s.includes('sill')) {
      matched.add('frontDoor');
    }
    if (s.includes('quarter') || s.includes('bedside') || s.includes('trunk') || s.includes('decklid')) {
      matched.add('rearQuarter');
    }
    if (s.includes('roof') || s.includes('pillar') || s.includes('rail')) {
      matched.add('roof');
    }
  }
  return matched.size > 0 ? Array.from(matched) : ['frontBumper', 'frontFender'];
}

function deriveSurroundingBlendIds(
  primaryIds: CarPanelId[],
  template: BoothVehicleTemplate
): CarPanelId[] {
  const primarySet = new Set<CarPanelId>(primaryIds);
  const blendSet = new Set<CarPanelId>();
  for (const pId of primaryIds) {
    const region = template.panelRegions.find((r) => r.id === pId);
    if (!region) continue;
    for (const neighbor of region.surroundingBlendIds) {
      if (!primarySet.has(neighbor)) {
        blendSet.add(neighbor);
      }
    }
  }
  return Array.from(blendSet);
}

function getPanelActionForStep(role: PanelRole, stepIndex: 1 | 2 | 3 | 4 | 5): string {
  if (role === 'repair') {
    switch (stepIndex) {
      case 1:
        return 'R&I trim/lamps, stud-pull & hammer-dolly steel';
      case 2:
        return '2K Bondo skim + 180/320 block sand to contour';
      case 3:
        return '3 coats 2K urethane primer + carbon guide coat';
      case 4:
        return 'Full waterborne basecoat coverage (2–3 coats)';
      case 5:
        return '2 coats glamour clearcoat + 60°C booth bake';
    }
  }
  if (role === 'blend') {
    switch (stepIndex) {
      case 1:
        return 'R&I adjacent moldings & handles for clean edge';
      case 2:
        return '800-grit wet scuff & gray pad clearcoat dulling';
      case 3:
        return 'Feathered primer-edge seal + tack-wipe blend zone';
      case 4:
        return 'Wet-bed drop-coat color fade (50% blend taper)';
      case 5:
        return 'Edge-to-edge full panel 2K clearcoat & bake';
    }
  }
  switch (stepIndex) {
    case 1:
      return 'Inspect & mask perimeter seams';
    case 2:
      return 'Protected with 3M masking paper & plastic';
    case 3:
      return 'Full poly-sheeting overspray barrier';
    case 4:
      return 'Clean factory finish preserved (masked)';
    case 5:
      return 'Unmask & final color-match inspection';
  }
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [200, 40, 30];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function pointInPolygon(x: number, y: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInEllipse(
  x: number,
  y: number,
  [cx, cy, rx, ry]: [number, number, number, number]
): boolean {
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  return dx * dx + dy * dy <= 1.0;
}

export function VirtualPaintBooth({
  recommendedColorName,
  recommendedFinish,
  damagedPanels,
  preferredChassis,
  uploadedImageSrc,
  detectedPaintHex,
  vehicleBox2d,
  vehicleOutline,
  vehicleLabel,
  onUploadCarPhoto,
  externalPaintRequest,
  onPaintChange,
}: VirtualPaintBoothProps) {
  const [sourceMode, setSourceMode] = useState<'uploaded' | 'template'>(
    uploadedImageSrc ? 'uploaded' : 'template'
  );
  const [selectedVehicle, setSelectedVehicle] = useState<BoothVehicleTemplate>(BOOTH_VEHICLES[0]);
  const [selectedPreset, setSelectedPreset] = useState<BoothColorPreset>(BOOTH_COLORS[0]);
  const [activeCodeLabel, setActiveCodeLabel] = useState<string>(BOOTH_COLORS[0].code);
  const [activeColorName, setActiveColorName] = useState<string>(BOOTH_COLORS[0].name);
  const [customHex, setCustomHex] = useState<string>(BOOTH_COLORS[0].hex);
  const [finishType, setFinishType] = useState<FinishType>(BOOTH_COLORS[0].finish);
  const [metallicFlake, setMetallicFlake] = useState<number>(BOOTH_COLORS[0].metallicFlake);
  const [clearcoatGloss, setClearcoatGloss] = useState<number>(BOOTH_COLORS[0].clearcoatGloss);
  const [lighting, setLighting] = useState<LightingTemp>('5600K Daylight');
  const [stageMode, setStageMode] = useState<BoothStageMode>('bondo');
  const [revealPercent, setRevealPercent] = useState<number>(68);
  const [showZoneOverlay, setShowZoneOverlay] = useState<boolean>(true);
  const uploadedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const boothUploadRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (uploadedImageSrc) {
      setSourceMode('uploaded');
    }
  }, [uploadedImageSrc]);

  // Whole-car panel repair & surrounding blend map
  const [panelRoles, setPanelRoles] = useState<Record<CarPanelId, PanelRole>>(() => {
    const initPrimary = mapDamageStringsToPanelIds(damagedPanels);
    const initBlend = deriveSurroundingBlendIds(initPrimary, BOOTH_VEHICLES[0]);
    const map = {} as Record<CarPanelId, PanelRole>;
    for (const id of ALL_PANEL_IDS) {
      if (initPrimary.includes(id)) map[id] = 'repair';
      else if (initBlend.includes(id)) map[id] = 'blend';
      else map[id] = 'untouched';
    }
    return map;
  });

  // Paint Code Entry state
  const [paintCodeInput, setPaintCodeInput] = useState<string>('');
  const [paintMakeInput, setPaintMakeInput] = useState<string>('');
  const [resolvedCodeInfo, setResolvedCodeInfo] = useState<ResolvedPaintCode | null>(null);
  const [isResolvingCode, setIsResolvingCode] = useState<boolean>(false);
  const [codeError, setCodeError] = useState<string | null>(null);

  const [formula, setFormula] = useState<PaintFormulaResult | null>(null);
  const [isLoadingFormula, setIsLoadingFormula] = useState(false);
  const [formulaError, setFormulaError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseImgRef = useRef<HTMLImageElement | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);

  // Sync chassis template when user picks a vehicle in VIN database
  useEffect(() => {
    if (!preferredChassis) return;
    const target = preferredChassis === 'suv' ? BOOTH_VEHICLES[1] : BOOTH_VEHICLES[0];
    setSelectedVehicle(target);
  }, [preferredChassis]);

  // Sync primary + surrounding blend panels automatically whenever a new damage scan finishes
  const syncFromScan = useCallback(
    (vehicleTemplate: BoothVehicleTemplate = selectedVehicle) => {
      const primaries = mapDamageStringsToPanelIds(damagedPanels);
      const blends = deriveSurroundingBlendIds(primaries, vehicleTemplate);
      const next = {} as Record<CarPanelId, PanelRole>;
      for (const id of ALL_PANEL_IDS) {
        if (primaries.includes(id)) next[id] = 'repair';
        else if (blends.includes(id)) next[id] = 'blend';
        else next[id] = 'untouched';
      }
      setPanelRoles(next);
    },
    [damagedPanels, selectedVehicle]
  );

  useEffect(() => {
    syncFromScan(selectedVehicle);
  }, [damagedPanels, syncFromScan, selectedVehicle]);

  const handleCyclePanelRole = (id: CarPanelId) => {
    setPanelRoles((prev) => {
      const current = prev[id];
      const nextRole: PanelRole =
        current === 'untouched' ? 'repair' : current === 'repair' ? 'blend' : 'untouched';
      const updated = { ...prev, [id]: nextRole };
      // If user sets a panel to repair, auto-upgrade untouched immediate neighbors to surrounding blend
      if (nextRole === 'repair') {
        const region = selectedVehicle.panelRegions.find((r) => r.id === id);
        if (region) {
          for (const neighbor of region.surroundingBlendIds) {
            if (updated[neighbor] === 'untouched') {
              updated[neighbor] = 'blend';
            }
          }
        }
      }
      return updated;
    });
  };

  const handleSelectFullRespray = () => {
    const next = {} as Record<CarPanelId, PanelRole>;
    for (const id of ALL_PANEL_IDS) {
      next[id] = 'repair';
    }
    setPanelRoles(next);
  };

  const repairPanelIds = useMemo(
    () => ALL_PANEL_IDS.filter((id) => panelRoles[id] === 'repair'),
    [panelRoles]
  );
  const blendPanelIds = useMemo(
    () => ALL_PANEL_IDS.filter((id) => panelRoles[id] === 'blend'),
    [panelRoles]
  );

  // Sync external OEM paint selection from VIN database
  useEffect(() => {
    if (!externalPaintRequest) return;
    setActiveCodeLabel(externalPaintRequest.code);
    setActiveColorName(externalPaintRequest.name);
    setCustomHex(externalPaintRequest.hex);
    setFinishType(externalPaintRequest.finish);
    setMetallicFlake(
      externalPaintRequest.finish === 'Gloss Metallic'
        ? 0.72
        : externalPaintRequest.finish === 'Tri-Coat Pearl'
          ? 0.52
          : 0.12
    );
    setClearcoatGloss(externalPaintRequest.finish === 'Satin Matte' ? 0.32 : 0.96);
    onPaintChange?.(externalPaintRequest.hex, externalPaintRequest.finish);
  }, [externalPaintRequest, onPaintChange]);

  const handleSelectColorPreset = (preset: BoothColorPreset) => {
    setSelectedPreset(preset);
    setActiveCodeLabel(preset.code);
    setActiveColorName(preset.name);
    setCustomHex(preset.hex);
    setFinishType(preset.finish);
    setMetallicFlake(preset.metallicFlake);
    setClearcoatGloss(preset.clearcoatGloss);
    setResolvedCodeInfo(null);
    onPaintChange?.(preset.hex, preset.finish);
  };

  useEffect(() => {
    onPaintChange?.(customHex, finishType);
  }, [customHex, finishType, onPaintChange]);

  // Resolve entered OEM Paint Code
  const handleLookupPaintCode = async (overrideCode?: string) => {
    const rawCode = (overrideCode ?? paintCodeInput).trim();
    if (!rawCode) return;

    setCodeError(null);
    const normalized = rawCode.toUpperCase();
    const localHit = OEM_PAINT_CODE_LIBRARY.find(
      (item) => item.code.toUpperCase() === normalized
    );

    if (localHit) {
      setResolvedCodeInfo(localHit);
      setActiveCodeLabel(localHit.code);
      setActiveColorName(localHit.name);
      setCustomHex(localHit.hex);
      setFinishType(localHit.finish);
      setMetallicFlake(localHit.metallicFlake);
      setClearcoatGloss(localHit.clearcoatGloss);
      onPaintChange?.(localHit.hex, localHit.finish);
      return;
    }

    setIsResolvingCode(true);
    try {
      const res = await fetch('/api/resolve-paint-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: rawCode,
          manufacturer: paintMakeInput.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Could not resolve paint code.');
      }
      const resolved = json as ResolvedPaintCode;
      setResolvedCodeInfo(resolved);
      setActiveCodeLabel(resolved.code);
      setActiveColorName(resolved.name);
      setCustomHex(resolved.hex);
      setFinishType(resolved.finish);
      setMetallicFlake(resolved.metallicFlake);
      setClearcoatGloss(resolved.clearcoatGloss);
      onPaintChange?.(resolved.hex, resolved.finish);
    } catch (err) {
      setCodeError(err instanceof Error ? err.message : 'Unable to resolve OEM paint code.');
    } finally {
      setIsResolvingCode(false);
    }
  };

  useEffect(() => {
    setImageLoaded(false);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      baseImgRef.current = img;
      setImageLoaded(true);
    };
    img.src = selectedVehicle.imageUrl;
  }, [selectedVehicle]);

  // High-Definition Dual-Layer Clearcoat + Whole-Car Bondo/Blend Canvas Shader
  const renderBoothCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const img = baseImgRef.current;
    if (!canvas || !img || !imageLoaded) return;

    const w = 1280;
    const h = 720;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(img, 0, 0, w, h);
    const frame = ctx.getImageData(0, 0, w, h);
    const data = frame.data;

    const [targetR, targetG, targetB] = hexToRgb(customHex);
    const splitX = Math.round((revealPercent / 100) * w);

    const lightTint: [number, number, number] =
      lighting === '3800K Warm'
        ? [1.06, 0.98, 0.88]
        : lighting === 'Showroom Twilight'
          ? [0.78, 0.85, 1.06]
          : [1.0, 1.0, 1.0];

    const specColor: [number, number, number] =
      lighting === '3800K Warm'
        ? [255, 242, 218]
        : lighting === 'Showroom Twilight'
          ? [222, 236, 255]
          : [255, 255, 255];

    const isMatte = finishType === 'Satin Matte';
    const isPearl = finishType === 'Tri-Coat Pearl';

    const repairRegions = selectedVehicle.panelRegions
      .filter((r) => panelRoles[r.id] === 'repair')
      .map((r) => r.region);
    const blendRegions = selectedVehicle.panelRegions
      .filter((r) => panelRoles[r.id] === 'blend')
      .map((r) => r.region);

    for (let py = 0; py < h; py++) {
      const ny = py / h;
      for (let px = 0; px < w; px++) {
        const nx = px / w;
        const idx = (py * w + px) * 4;

        const r0 = data[idx];
        const g0 = data[idx + 1];
        const b0 = data[idx + 2];

        const inBody = pointInPolygon(nx, ny, selectedVehicle.bodyPolygon);
        if (!inBody) {
          const envScale = lighting === 'Showroom Twilight' ? 0.88 : 1.0;
          data[idx] = Math.min(255, Math.round(r0 * lightTint[0] * envScale));
          data[idx + 1] = Math.min(255, Math.round(g0 * lightTint[1] * envScale));
          data[idx + 2] = Math.min(255, Math.round(b0 * lightTint[2] * envScale));
          continue;
        }

        let excluded = false;
        for (let k = 0; k < selectedVehicle.wheelEllipses.length; k++) {
          if (pointInEllipse(nx, ny, selectedVehicle.wheelEllipses[k])) {
            excluded = true;
            break;
          }
        }
        if (!excluded) {
          for (let k = 0; k < selectedVehicle.exclusions.length; k++) {
            if (pointInPolygon(nx, ny, selectedVehicle.exclusions[k])) {
              excluded = true;
              break;
            }
          }
        }

        if (excluded) {
          data[idx] = Math.min(255, Math.round(r0 * lightTint[0]));
          data[idx + 1] = Math.min(255, Math.round(g0 * lightTint[1]));
          data[idx + 2] = Math.min(255, Math.round(b0 * lightTint[2]));
          continue;
        }

        const luma = 0.299 * r0 + 0.587 * g0 + 0.114 * b0;
        const maxC = Math.max(r0, g0, b0);
        const minC = Math.min(r0, g0, b0);
        const chroma = maxC - minC;

        if (luma < 78 || chroma > 55) {
          continue;
        }

        const normShade = Math.max(0.06, Math.min(1.0, (luma - 68) / 172));
        const sculptedShade = Math.pow(normShade, 1.15);

        // STAGE SIDE (Left of slider)
        if (px < splitX) {
          // Minimum normalized distance to any active Repair or Blend panel
          let minRepairDist = 99;
          for (let k = 0; k < repairRegions.length; k++) {
            const [cx, cy, rx, ry] = repairRegions[k];
            const dx = (nx - cx) / rx;
            const dy = (ny - cy) / ry;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < minRepairDist) minRepairDist = d;
          }

          let minBlendDist = 99;
          for (let k = 0; k < blendRegions.length; k++) {
            const [cx, cy, rx, ry] = blendRegions[k];
            const dx = (nx - cx) / rx;
            const dy = (ny - cy) / ry;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < minBlendDist) minBlendDist = d;
          }

          // Hand-troweled organic contour noise
          const organicNoise =
            Math.sin(nx * 46 + ny * 31) * 0.08 + Math.cos(nx * 27 - ny * 53) * 0.05;
          const repairDist = minRepairDist + organicNoise;
          const blendDist = minBlendDist + organicNoise * 0.65;

          if (stageMode === 'bondo') {
            if (repairDist < 0.68) {
              // Warm tan/salmon 2K Bondo body filler with subtle spreader ridges
              const ridge = Math.sin((nx * 1.3 + ny * 0.85) * 195) * 5;
              const shade = 0.34 + 0.66 * sculptedShade;
              data[idx] = Math.max(0, Math.min(255, Math.round((216 * shade + ridge) * lightTint[0])));
              data[idx + 1] = Math.max(0, Math.min(255, Math.round((176 * shade + ridge * 0.8) * lightTint[1])));
              data[idx + 2] = Math.max(0, Math.min(255, Math.round((134 * shade + ridge * 0.6) * lightTint[2])));
            } else if (repairDist < 0.96) {
              // Feathered 180/320-grit sanded bare metal & OEM primer transition halo
              const gritGrain = ((px * 2654435761 + py * 1597334677) & 63) > 48 ? -8 : 4;
              const metalShade = 0.38 + 0.62 * sculptedShade;
              data[idx] = Math.max(0, Math.min(255, Math.round((170 * metalShade + gritGrain) * lightTint[0])));
              data[idx + 1] = Math.max(0, Math.min(255, Math.round((175 * metalShade + gritGrain) * lightTint[1])));
              data[idx + 2] = Math.max(0, Math.min(255, Math.round((184 * metalShade + gritGrain) * lightTint[2])));
            } else if (repairDist < 1.24 || blendDist < 1.06) {
              // Surrounding Blend Area: 800-grit scuffed clearcoat haze around repaired area
              const scuffHaze = ((px * 1103515245 + py * 12345) & 31) > 22 ? -6 : 2;
              const dullShade = Math.max(52, Math.min(188, luma * 0.68 + 38 + scuffHaze));
              // Cool steel-blue tint hint so surrounding blend apron reads distinctly from factory gloss
              data[idx] = Math.max(0, Math.min(255, Math.round(dullShade * 0.92 * lightTint[0])));
              data[idx + 1] = Math.max(0, Math.min(255, Math.round(dullShade * 0.97 * lightTint[1])));
              data[idx + 2] = Math.max(0, Math.min(255, Math.round(dullShade * 1.04 * lightTint[2])));
            } else {
              // Factory untouched OEM body panel (clean studio reference)
              data[idx] = Math.min(255, Math.round(r0 * lightTint[0]));
              data[idx + 1] = Math.min(255, Math.round(g0 * lightTint[1]));
              data[idx + 2] = Math.min(255, Math.round(b0 * lightTint[2]));
            }
          } else if (stageMode === 'scuff') {
            if (repairDist < 0.92) {
              const scratchLine =
                Math.abs(Math.sin(py * 0.42 + px * 0.045)) > 0.91 ? 44 : 0;
              const baseVal = Math.max(22, Math.min(220, luma * 0.68 + 18 - scratchLine));
              data[idx] = Math.round(baseVal * lightTint[0]);
              data[idx + 1] = Math.round((baseVal - 2) * lightTint[1]);
              data[idx + 2] = Math.round((baseVal - 3) * lightTint[2]);
            } else if (blendDist < 1.05) {
              const dulled = Math.max(40, Math.min(205, luma * 0.78 + 20));
              data[idx] = Math.round(dulled * lightTint[0]);
              data[idx + 1] = Math.round(dulled * lightTint[1]);
              data[idx + 2] = Math.round(dulled * lightTint[2]);
            } else {
              data[idx] = Math.min(255, Math.round(r0 * lightTint[0]));
              data[idx + 1] = Math.min(255, Math.round(g0 * lightTint[1]));
              data[idx + 2] = Math.min(255, Math.round(b0 * lightTint[2]));
            }
          } else if (stageMode === 'primer') {
            if (repairDist < 1.06) {
              // 2K High-Build Urethane Primer & Carbon Dry Guide Coat
              const guideSpeckle =
                ((px * 374761393 + py * 668265263) & 127) > 94 ? -12 : 0;
              const primerVal = Math.max(25, Math.min(215, luma * 0.56 + 38 + guideSpeckle));
              data[idx] = Math.round(primerVal * lightTint[0]);
              data[idx + 1] = Math.round((primerVal + 2) * lightTint[1]);
              data[idx + 2] = Math.round((primerVal + 5) * lightTint[2]);
            } else if (blendDist < 1.06) {
              // Feathered primer sealer + dulled blend edge
              const blendPrimer = Math.max(36, Math.min(205, luma * 0.72 + 28));
              data[idx] = Math.round(blendPrimer * 0.96 * lightTint[0]);
              data[idx + 1] = Math.round(blendPrimer * 0.98 * lightTint[1]);
              data[idx + 2] = Math.round(blendPrimer * 1.02 * lightTint[2]);
            } else {
              // Masked untouched factory panel
              data[idx] = Math.min(255, Math.round(r0 * 0.95 * lightTint[0]));
              data[idx + 1] = Math.min(255, Math.round(g0 * 0.95 * lightTint[1]));
              data[idx + 2] = Math.min(255, Math.round(b0 * 0.95 * lightTint[2]));
            }
          } else {
            // 'basecoat': Matte un-cleared waterborne color on primary + faded blend across surrounding panels
            let colorMix = 0;
            if (repairDist < 1.05) {
              colorMix = 1.0;
            } else if (blendDist < 1.1) {
              colorMix = Math.max(0.2, Math.min(0.85, 1.15 - blendDist * 0.85));
            }

            if (colorMix > 0) {
              const matteFactor = 0.82;
              const baseR = targetR * sculptedShade * matteFactor;
              const baseG = targetG * sculptedShade * matteFactor;
              const baseB = targetB * sculptedShade * matteFactor;
              const origR = r0 * 0.85;
              const origG = g0 * 0.85;
              const origB = b0 * 0.85;
              data[idx] = Math.min(255, Math.round((baseR * colorMix + origR * (1 - colorMix)) * lightTint[0]));
              data[idx + 1] = Math.min(255, Math.round((baseG * colorMix + origG * (1 - colorMix)) * lightTint[1]));
              data[idx + 2] = Math.min(255, Math.round((baseB * colorMix + origB * (1 - colorMix)) * lightTint[2]));
            } else {
              data[idx] = Math.min(255, Math.round(r0 * lightTint[0]));
              data[idx + 1] = Math.min(255, Math.round(g0 * lightTint[1]));
              data[idx + 2] = Math.min(255, Math.round(b0 * lightTint[2]));
            }
          }
          continue;
        }

        // AFTER SIDE: Dual-Layer Basecoat + Specular Clearcoat Pipeline
        const reflectionStrength = smoothstep(200, 248, luma) * (isMatte ? 0.22 : clearcoatGloss);

        const hash = ((px * 73856093) ^ (py * 19349663) ^ (px * py * 83492791)) & 255;
        const flakeIntensity =
          metallicFlake > 0.06 && hash > 195
            ? ((hash - 195) / 60) * metallicFlake * 36 * sculptedShade
            : 0;

        const pearlShiftR = isPearl ? smoothstep(160, 235, luma) * 18 : 0;
        const pearlShiftB = isPearl ? smoothstep(170, 242, luma) * 24 : 0;

        let pR = targetR * sculptedShade + flakeIntensity + pearlShiftR;
        let pG = targetG * sculptedShade + flakeIntensity;
        let pB = targetB * sculptedShade + flakeIntensity + pearlShiftB;

        const fresnel = isMatte ? 0 : clearcoatGloss * 0.14 * smoothstep(140, 210, luma);
        pR = pR * (1 - fresnel) + specColor[0] * fresnel;
        pG = pG * (1 - fresnel) + specColor[1] * fresnel;
        pB = pB * (1 - fresnel) + specColor[2] * fresnel;

        const outR = (pR * (1 - reflectionStrength) + specColor[0] * reflectionStrength) * lightTint[0];
        const outG = (pG * (1 - reflectionStrength) + specColor[1] * reflectionStrength) * lightTint[1];
        const outB = (pB * (1 - reflectionStrength) + specColor[2] * reflectionStrength) * lightTint[2];

        data[idx] = Math.max(0, Math.min(255, Math.round(outR)));
        data[idx + 1] = Math.max(0, Math.min(255, Math.round(outG)));
        data[idx + 2] = Math.max(0, Math.min(255, Math.round(outB)));
      }
    }

    ctx.putImageData(frame, 0, 0);

    // Crisp vertical Before/After divider line when in split view
    if (revealPercent > 2 && revealPercent < 98) {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(splitX, 0);
      ctx.lineTo(splitX, h);
      ctx.stroke();
    }
  }, [
    clearcoatGloss,
    customHex,
    finishType,
    imageLoaded,
    lighting,
    metallicFlake,
    panelRoles,
    revealPercent,
    selectedVehicle,
    stageMode,
  ]);

  useEffect(() => {
    renderBoothCanvas();
  }, [renderBoothCanvas]);

  const handleSaveProofPng = () => {
    const srcCanvas =
      sourceMode === 'uploaded' && uploadedCanvasRef.current
        ? uploadedCanvasRef.current
        : canvasRef.current;
    if (!srcCanvas) return;

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = srcCanvas.width;
    exportCanvas.height = srcCanvas.height + 72;
    const eCtx = exportCanvas.getContext('2d');
    if (!eCtx) return;

    eCtx.drawImage(srcCanvas, 0, 0);
    eCtx.fillStyle = '#111315';
    eCtx.fillRect(0, srcCanvas.height, exportCanvas.width, 72);

    eCtx.fillStyle = customHex;
    eCtx.fillRect(28, srcCanvas.height + 18, 36, 36);
    eCtx.strokeStyle = 'rgba(255,255,255,0.35)';
    eCtx.strokeRect(28, srcCanvas.height + 18, 36, 36);

    eCtx.fillStyle = '#FFFFFF';
    eCtx.font = 'bold 20px sans-serif';
    eCtx.fillText(
      `Marque Collision & Refinish · ${activeColorName} (${activeCodeLabel})`,
      80,
      srcCanvas.height + 36
    );
    eCtx.fillStyle = '#9CA3AF';
    eCtx.font = '14px monospace';
    eCtx.fillText(
      `System: ${finishType} · Chassis: ${selectedVehicle.label} · Repair: ${repairPanelIds.length} panels · Blend: ${blendPanelIds.length} panels`,
      80,
      srcCanvas.height + 56
    );

    const url = exportCanvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `diaz-booth-proof-${activeCodeLabel.toLowerCase().replace(/[^a-z0-9]/g, '')}.png`;
    a.click();
  };

  const fetchPaintFormula = async () => {
    setIsLoadingFormula(true);
    setFormulaError(null);
    try {
      const panelSummary = [
        ...repairPanelIds.map((id) => `${PANEL_SHORT_LABELS[id]} (Primary Bondo/Paint)`),
        ...blendPanelIds.map((id) => `${PANEL_SHORT_LABELS[id]} (Surrounding Blend)`),
      ];
      const res = await fetch('/api/paint-formula', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          colorName: `${activeColorName} (${activeCodeLabel})`,
          hex: customHex,
          finishType,
          vehicleStyle: selectedVehicle.label,
          damagedPanels: panelSummary.length > 0 ? panelSummary : damagedPanels,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to calculate paint formula.');
      }
      setFormula(json);
    } catch (err) {
      setFormulaError(err instanceof Error ? err.message : 'Unable to compute paint formula.');
    } finally {
      setIsLoadingFormula(false);
    }
  };

  const activeStageMeta = STAGE_OPTIONS.find((s) => s.id === stageMode) ?? STAGE_OPTIONS[1];

  return (
    <section id="booth" className="py-14 shop-tool-dark text-white border-b border-neutral-800">
      <div className="max-w-[1400px] mx-auto px-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-6">
          <div>
            <p className="text-xs font-mono text-neutral-400 mb-1.5">
              04. High-Definition Downdraft Spray Chamber
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Virtual Paint Booth, Bondo Layout &amp; Whole-Car Process
            </h2>
            <p className="text-sm text-neutral-400 mt-1.5 max-w-3xl">
              Inspect Bondo body filler feathering and surrounding blend areas across any damaged panels on the entire car, switch repair stages live, or enter any OEM paint code to preview cured clearcoat delivery.
            </p>
          </div>

          {/* Vehicle Source Switcher + Upload + Save Proof */}
          <div className="flex flex-wrap items-center gap-3 self-start lg:self-auto">
            {onUploadCarPhoto && (
              <>
                <input
                  ref={boothUploadRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file || !file.type.startsWith('image/')) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setSourceMode('uploaded');
                        onUploadCarPhoto(reader.result, file.type, file.name);
                      }
                    };
                    reader.readAsDataURL(file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => boothUploadRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload Car
                </button>
              </>
            )}

            <div className="flex items-center gap-1 p-1 bg-[#1A1D21] border border-neutral-800 rounded-lg">
              {uploadedImageSrc && (
                <button
                  type="button"
                  onClick={() => setSourceMode('uploaded')}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    sourceMode === 'uploaded'
                      ? 'bg-white text-neutral-950'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {vehicleLabel ? `Active: ${vehicleLabel}` : 'Uploaded Car'}
                </button>
              )}
              {BOOTH_VEHICLES.map((veh) => (
                <button
                  key={veh.id}
                  type="button"
                  onClick={() => {
                    setSourceMode('template');
                    setSelectedVehicle(veh);
                  }}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    sourceMode === 'template' && selectedVehicle.id === veh.id
                      ? 'bg-white text-neutral-950'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {veh.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleSaveProofPng}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-white bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Save Customer Proof PNG
            </button>
          </div>
        </div>

        {/* OEM Paint Code Entry Bar */}
        <div className="mb-6 p-4 bg-[#171A1E] border border-neutral-800 rounded-lg">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
            <div className="lg:col-span-4 relative">
              <Palette className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={paintCodeInput}
                onChange={(e) => setPaintCodeInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleLookupPaintCode();
                }}
                placeholder="Enter OEM Paint Code (e.g. 1F7, LY7C, NH-731P, LM3A)"
                className="w-full pl-9 pr-3 py-2.5 text-xs font-mono bg-[#0E1013] border border-neutral-700 rounded-md text-white placeholder:text-neutral-500 focus:outline-none focus:border-white"
              />
            </div>

            <div className="lg:col-span-3">
              <input
                type="text"
                value={paintMakeInput}
                onChange={(e) => setPaintMakeInput(e.target.value)}
                placeholder="Optional Make (e.g. Toyota, BMW, Porsche)"
                className="w-full px-3 py-2.5 text-xs bg-[#0E1013] border border-neutral-700 rounded-md text-white placeholder:text-neutral-500 focus:outline-none focus:border-white"
              />
            </div>

            <div className="lg:col-span-2">
              <button
                type="button"
                disabled={isResolvingCode || !paintCodeInput.trim()}
                onClick={() => handleLookupPaintCode()}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#D9480F] hover:bg-[#C23D0A] rounded-md transition-colors cursor-pointer disabled:opacity-50"
              >
                {isResolvingCode && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                {isResolvingCode ? 'Matching...' : 'Apply Paint Code'}
              </button>
            </div>

            <div className="lg:col-span-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-mono text-neutral-500 mr-1">Quick Codes:</span>
              {['1F7', 'LY7C', 'LM3A', 'M2Y', 'PR01'].map((qc) => (
                <button
                  key={qc}
                  type="button"
                  onClick={() => {
                    setPaintCodeInput(qc);
                    handleLookupPaintCode(qc);
                  }}
                  className="px-2 py-1 text-[11px] font-mono bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 rounded text-neutral-300 cursor-pointer"
                >
                  {qc}
                </button>
              ))}
            </div>
          </div>

          {codeError && <p className="mt-2.5 text-xs text-red-400">{codeError}</p>}

          {resolvedCodeInfo && (
            <div className="mt-3 pt-3 border-t border-neutral-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-4 h-4 rounded-sm border border-white/25"
                  style={{ backgroundColor: resolvedCodeInfo.hex }}
                />
                <span className="font-mono font-semibold text-white">
                  {resolvedCodeInfo.code}
                </span>
                <span className="text-neutral-300">
                  {resolvedCodeInfo.manufacturer} · {resolvedCodeInfo.name}
                </span>
                <span className="text-neutral-500">·</span>
                <span className="font-mono text-[#FF7A45]">{resolvedCodeInfo.sealerShade}</span>
              </div>
              <span className="text-neutral-400">{resolvedCodeInfo.notes}</span>
            </div>
          )}
        </div>

        {/* Main 2-Column Booth Canvas + Color/Finish Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: High-Def Booth Viewport (8 cols) */}
          <div className="lg:col-span-8 bg-[#0A0B0D] border border-neutral-800 rounded-lg overflow-hidden flex flex-col">
            {/* Stage & Lighting Toolbar */}
            <div className="px-4 py-3 border-b border-neutral-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-0.5 bg-neutral-900 border border-neutral-800 rounded-md">
                {STAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setStageMode(opt.id);
                      if (revealPercent < 15) setRevealPercent(72);
                    }}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      stageMode === opt.id
                        ? 'bg-[#D9480F] text-white'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {opt.stepNum}: {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-0.5 bg-neutral-900 border border-neutral-800 rounded-md">
                  {(['5600K Daylight', '3800K Warm', 'Showroom Twilight'] as LightingTemp[]).map(
                    (mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setLighting(mode)}
                        className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                          lighting === mode
                            ? 'bg-neutral-700 text-white'
                            : 'text-neutral-400 hover:text-neutral-200'
                        }`}
                      >
                        {mode}
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>

            {/* View Split Controls + Zone Overlay Toggle */}
            <div className="px-4 py-2 bg-[#121417] border-b border-neutral-800/80 flex flex-wrap items-center justify-between gap-3 text-[11px]">
              <div className="flex items-center gap-2 font-mono text-neutral-300">
                <span
                  className="w-3 h-3 rounded-sm border border-white/25 shrink-0"
                  style={{ backgroundColor: customHex }}
                />
                <span className="font-semibold text-white">
                  {activeColorName} · {activeCodeLabel}
                </span>
                <span className="text-neutral-600">·</span>
                <span className="text-neutral-400">{finishType}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRevealPercent(100)}
                  className={`px-2 py-1 rounded border font-mono cursor-pointer transition-colors ${
                    revealPercent >= 98
                      ? 'border-amber-500/70 bg-amber-950/50 text-amber-200'
                      : 'border-neutral-800 bg-neutral-900 text-neutral-400 hover:text-white'
                  }`}
                >
                  Full Stage Car
                </button>
                <button
                  type="button"
                  onClick={() => setRevealPercent(68)}
                  className={`px-2 py-1 rounded border font-mono cursor-pointer transition-colors ${
                    revealPercent > 2 && revealPercent < 98
                      ? 'border-white/50 bg-neutral-800 text-white'
                      : 'border-neutral-800 bg-neutral-900 text-neutral-400 hover:text-white'
                  }`}
                >
                  Split Compare
                </button>
                <button
                  type="button"
                  onClick={() => setRevealPercent(0)}
                  className={`px-2 py-1 rounded border font-mono cursor-pointer transition-colors ${
                    revealPercent <= 2
                      ? 'border-emerald-500/70 bg-emerald-950/50 text-emerald-200'
                      : 'border-neutral-800 bg-neutral-900 text-neutral-400 hover:text-white'
                  }`}
                >
                  Full Clearcoat
                </button>
                <button
                  type="button"
                  onClick={() => setShowZoneOverlay((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded border font-mono cursor-pointer transition-colors ${
                    showZoneOverlay
                      ? 'border-sky-500/60 bg-sky-950/40 text-sky-200'
                      : 'border-neutral-800 bg-neutral-900 text-neutral-400 hover:text-white'
                  }`}
                >
                  <Eye className="w-3 h-3" />
                  Zone Pins
                </button>
              </div>
            </div>

            {/* Interactive Photo Studio Canvas + Slider + Live Panel Pins Overlay */}
            <div className="relative aspect-[16/9] w-full bg-[#181A1E] select-none overflow-hidden">
              {sourceMode === 'uploaded' && uploadedImageSrc ? (
                <UploadedCarBoothCanvas
                  carImageSrc={uploadedImageSrc}
                  paintHex={customHex}
                  finishType={finishType}
                  detectedPaintHex={detectedPaintHex}
                  vehicleBox2d={vehicleBox2d}
                  vehicleOutline={vehicleOutline}
                  stageMode={(revealPercent <= 5 ? 'clearcoat' : stageMode) as BoothCompositeStage}
                  splitPercent={revealPercent <= 5 ? 100 : revealPercent}
                  metallicFlake={metallicFlake}
                  clearcoatGloss={clearcoatGloss}
                  onCanvasReady={(c) => {
                    uploadedCanvasRef.current = c;
                  }}
                />
              ) : (
                <>
                  <canvas ref={canvasRef} className="w-full h-full object-cover block" />

                  {!imageLoaded && (
                    <div className="absolute inset-0 flex items-center justify-center text-xs font-mono text-neutral-400">
                      Loading downdraft booth studio render...
                    </div>
                  )}
                </>
              )}

              {/* Live Panel Callout Pins for Repair vs Surrounding Blend */}
              {sourceMode === 'template' &&
                showZoneOverlay &&
                imageLoaded &&
                selectedVehicle.panelRegions.map((pr) => {
                  const role = panelRoles[pr.id];
                  if (role === 'untouched') return null;
                  const [cx, cy] = pr.region;
                  const xPct = cx * 100;
                  if (xPct > revealPercent - 2) return null;
                  return (
                    <div
                      key={pr.id}
                      style={{ left: `${xPct}%`, top: `${cy * 100}%` }}
                      className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-10 flex flex-col items-center"
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full border border-white shadow ${
                          role === 'repair' ? 'bg-[#D9480F]' : 'bg-sky-400'
                        }`}
                      />
                      <span
                        className={`mt-1 px-1.5 py-0.5 text-[10px] font-mono whitespace-nowrap rounded border bg-neutral-950/90 ${
                          role === 'repair'
                            ? 'border-amber-500/60 text-amber-200'
                            : 'border-sky-400/60 text-sky-200'
                        }`}
                      >
                        {PANEL_SHORT_LABELS[pr.id]} ·{' '}
                        {role === 'repair'
                          ? stageMode === 'bondo'
                            ? 'BONDO'
                            : 'REPAIR'
                          : 'BLEND'}
                      </span>
                    </div>
                  );
                })}

              {revealPercent > 10 && (
                <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 bg-neutral-950/85 border border-neutral-700 rounded text-[11px] font-mono text-neutral-200">
                  {activeStageMeta.canvasBadge}
                </div>
              )}
              {revealPercent < 90 && (
                <div className="pointer-events-none absolute top-3 right-3 px-2.5 py-1 bg-neutral-950/85 border border-neutral-700 rounded text-[11px] font-mono text-white">
                  Step 5 · Cured Clearcoat Delivery
                </div>
              )}

              <input
                type="range"
                min={0}
                max={100}
                value={revealPercent}
                onChange={(e) => setRevealPercent(Number(e.target.value))}
                aria-label="Slide between active bodywork prep stage and final cured clearcoat finish"
                className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-20"
              />

              {revealPercent > 2 && revealPercent < 98 && (
                <div
                  style={{ left: `${revealPercent}%` }}
                  className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 flex items-center justify-center w-9 h-9 rounded-full bg-white text-neutral-950 shadow-lg border border-neutral-300"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                </div>
              )}
            </div>

            {/* Detailed HVLP Spray Gun & Downdraft Booth Application Specs */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-px bg-neutral-800 border-t border-neutral-800 text-[11px] font-mono">
              <div className="bg-[#14171c] px-3 py-2.5">
                <span className="text-neutral-500 block text-[10px]">HVLP Fluid Tip</span>
                <span className="text-white font-semibold tabular-nums">1.3mm Base · 1.4mm Clear</span>
              </div>
              <div className="bg-[#14171c] px-3 py-2.5">
                <span className="text-neutral-500 block text-[10px]">Gun Pressure</span>
                <span className="text-white font-semibold tabular-nums">29 PSI In · 10 PSI Cap</span>
              </div>
              <div className="bg-[#14171c] px-3 py-2.5">
                <span className="text-neutral-500 block text-[10px]">Downdraft Airflow</span>
                <span className="text-white font-semibold tabular-nums">100 FPM · 42% RH</span>
              </div>
              <div className="bg-[#14171c] px-3 py-2.5">
                <span className="text-neutral-500 block text-[10px]">Booth Bake Cycle</span>
                <span className="text-amber-300 font-semibold tabular-nums">140°F (60°C) · 30 min</span>
              </div>
              <div className="bg-[#14171c] px-3 py-2.5 col-span-2 sm:col-span-1">
                <span className="text-neutral-500 block text-[10px]">Target Film Build</span>
                <span className="text-emerald-300 font-semibold tabular-nums">
                  {finishType === 'Tri-Coat Pearl' ? '5.2–6.4 mils DFT' : '4.2–5.4 mils DFT'}
                </span>
              </div>
            </div>

            {/* Shader Stage Legend Footer */}
            <div className="px-4 py-3 bg-[#15181C] border-t border-neutral-800 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-300">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                  <span className="w-3 h-3 rounded-sm bg-[#D8B086] border border-white/20" />
                  Bondo Filler Core
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                  <span className="w-3 h-3 rounded-sm bg-[#AEB4BD] border border-white/20" />
                  Feathered Edge
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                  <span className="w-3 h-3 rounded-sm bg-[#78889A] border border-white/20" />
                  Surrounding Blend Zone
                </span>
              </div>
              <span className="font-mono text-neutral-400 text-[11px]">
                {recommendedColorName
                  ? `Scan match: ${recommendedColorName} (${recommendedFinish})`
                  : 'Equip: SATAjet · Anest Iwata · DeVilbiss · 3M PPS'}
              </span>
            </div>
          </div>

          {/* Right: Swatches, Finish & Formula Specs (4 cols) */}
          <div className="lg:col-span-4 bg-[#171A1E] border border-neutral-800 rounded-lg p-5 flex flex-col justify-between">
            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <p className="text-xs font-mono text-neutral-400">Studio Swatches</p>
                  <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
                    <span>Custom Hex</span>
                    <input
                      type="color"
                      value={customHex}
                      onChange={(e) => {
                        setCustomHex(e.target.value);
                        setActiveCodeLabel(e.target.value.toUpperCase());
                        setActiveColorName('Custom Color Mix');
                      }}
                      className="w-6 h-6 rounded bg-transparent border border-neutral-600 cursor-pointer"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {BOOTH_COLORS.map((preset) => {
                    const active =
                      customHex.toLowerCase() === preset.hex.toLowerCase() &&
                      activeCodeLabel === preset.code;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectColorPreset(preset)}
                        title={`${preset.name} (${preset.code})`}
                        className={`group p-1.5 rounded-md border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-white bg-neutral-800'
                            : 'border-neutral-800 hover:border-neutral-600 bg-neutral-900/60'
                        }`}
                      >
                        <div
                          className="w-full h-7 rounded-sm mb-1 border border-white/10"
                          style={{ backgroundColor: preset.hex }}
                        />
                        <p className="text-[10px] font-medium text-neutral-200 truncate">
                          {preset.name.split(' ')[0]}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-mono text-neutral-400 mb-2">
                  Clearcoat &amp; Finish System
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      'Solid Clearcoat',
                      'Gloss Metallic',
                      'Tri-Coat Pearl',
                      'Satin Matte',
                    ] as FinishType[]
                  ).map((ft) => (
                    <button
                      key={ft}
                      type="button"
                      onClick={() => {
                        setFinishType(ft);
                        if (ft === 'Satin Matte') setClearcoatGloss(0.32);
                        else setClearcoatGloss(0.96);
                      }}
                      className={`px-3 py-2 text-xs font-medium rounded border text-left transition-colors cursor-pointer ${
                        finishType === ft
                          ? 'bg-white text-neutral-950 border-white'
                          : 'bg-neutral-900 text-neutral-300 border-neutral-800 hover:border-neutral-600'
                      }`}
                    >
                      {ft}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-1">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-neutral-400">Metallic Flake Density</span>
                    <span className="font-mono tabular-nums text-neutral-200">
                      {Math.round(metallicFlake * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(metallicFlake * 100)}
                    onChange={(e) => setMetallicFlake(Number(e.target.value) / 100)}
                    className="w-full accent-[#D9480F] cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-neutral-400">Clearcoat Gloss Reflection</span>
                    <span className="font-mono tabular-nums text-neutral-200">
                      {Math.round(clearcoatGloss * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={100}
                    value={Math.round(clearcoatGloss * 100)}
                    onChange={(e) => setClearcoatGloss(Number(e.target.value) / 100)}
                    className="w-full accent-[#D9480F] cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="pt-5 mt-5 border-t border-neutral-800">
              <button
                type="button"
                disabled={isLoadingFormula}
                onClick={fetchPaintFormula}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#D9480F] hover:bg-[#C23D0A] rounded-md transition-colors cursor-pointer disabled:opacity-50"
              >
                {isLoadingFormula ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                {isLoadingFormula
                  ? 'Computing Mix & Cure Spec...'
                  : 'Calculate Paint Mix & Clearcoat Dry Times'}
              </button>
            </div>
          </div>
        </div>

        {/* Whole-Car Layout: Interactive Panel Selector + All-Steps Refinish Matrix */}
        <div className="mt-8 bg-[#171A1E] border border-neutral-800 rounded-lg overflow-hidden">
          <div className="px-6 py-4 bg-[#13161A] border-b border-neutral-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono text-neutral-400">
                <Layers className="w-3.5 h-3.5 text-[#D9480F]" />
                <span>Whole-Car Panel Layout &amp; All-Steps Refinish Schedule</span>
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-white mt-0.5">
                Full-Vehicle Scope: Bondo Repair ({repairPanelIds.length}) · Surrounding Blend (
                {blendPanelIds.length}) · Factory Untouched (
                {ALL_PANEL_IDS.length - repairPanelIds.length - blendPanelIds.length})
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => syncFromScan(selectedVehicle)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-200 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 rounded cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Sync Scanned Area
              </button>
              <button
                type="button"
                onClick={handleSelectFullRespray}
                className="px-3 py-1.5 text-xs font-medium text-neutral-200 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 rounded cursor-pointer"
              >
                Mark Whole Car Respray
              </button>
            </div>
          </div>

          <div className="p-6 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Left: Interactive Whole-Car Top-Down Schematic + Panel Toggles (4 cols) */}
            <div className="xl:col-span-4 space-y-4">
              <div className="p-4 bg-[#0E1013] border border-neutral-800 rounded-lg">
                <div className="flex items-center justify-between text-[11px] font-mono text-neutral-400 mb-3">
                  <span>Click Any Panel to Cycle Scope</span>
                  <span>Top-Down View</span>
                </div>

                {/* Top-Down Interactive Vehicle Schematic SVG */}
                <svg
                  viewBox="0 0 360 170"
                  className="w-full h-auto block select-none"
                  role="img"
                  aria-label="Whole car panel selector map"
                >
                  {/* Blueprint subtle grid */}
                  <rect width="360" height="170" rx="6" fill="#0B0D10" />
                  {/* Tires */}
                  <rect x="64" y="14" width="48" height="12" rx="4" fill="#272A30" />
                  <rect x="64" y="144" width="48" height="12" rx="4" fill="#272A30" />
                  <rect x="246" y="14" width="48" height="12" rx="4" fill="#272A30" />
                  <rect x="246" y="144" width="48" height="12" rx="4" fill="#272A30" />

                  {/* Front Bumper (Left) */}
                  <path
                    d="M 18 44 Q 8 85 18 126 L 46 130 L 46 40 Z"
                    onClick={() => handleCyclePanelRole('frontBumper')}
                    className="cursor-pointer transition-opacity hover:opacity-90"
                    fill={
                      panelRoles.frontBumper === 'repair'
                        ? '#D9480F'
                        : panelRoles.frontBumper === 'blend'
                          ? '#0284C7'
                          : '#272A30'
                    }
                    stroke="#6B7280"
                    strokeWidth="1.2"
                  />

                  {/* Hood */}
                  <path
                    d="M 48 40 L 118 36 L 118 134 L 48 130 Z"
                    onClick={() => handleCyclePanelRole('hood')}
                    className="cursor-pointer transition-opacity hover:opacity-90"
                    fill={
                      panelRoles.hood === 'repair'
                        ? '#D9480F'
                        : panelRoles.hood === 'blend'
                          ? '#0284C7'
                          : '#272A30'
                    }
                    stroke="#6B7280"
                    strokeWidth="1.2"
                  />

                  {/* Front Fenders (Top & Bottom edges flanking hood) */}
                  <path
                    d="M 48 26 L 120 24 L 118 36 L 48 40 Z M 48 130 L 118 134 L 120 146 L 48 144 Z"
                    onClick={() => handleCyclePanelRole('frontFender')}
                    className="cursor-pointer transition-opacity hover:opacity-90"
                    fill={
                      panelRoles.frontFender === 'repair'
                        ? '#D9480F'
                        : panelRoles.frontFender === 'blend'
                          ? '#0284C7'
                          : '#272A30'
                    }
                    stroke="#6B7280"
                    strokeWidth="1.2"
                  />

                  {/* Side Doors & Rocker (Top & Bottom side spans) */}
                  <path
                    d="M 120 24 L 240 24 L 236 42 L 122 42 Z M 122 128 L 236 128 L 240 146 L 120 146 Z"
                    onClick={() => handleCyclePanelRole('frontDoor')}
                    className="cursor-pointer transition-opacity hover:opacity-90"
                    fill={
                      panelRoles.frontDoor === 'repair'
                        ? '#D9480F'
                        : panelRoles.frontDoor === 'blend'
                          ? '#0284C7'
                          : '#272A30'
                    }
                    stroke="#6B7280"
                    strokeWidth="1.2"
                  />

                  {/* Windshield */}
                  <polygon
                    points="120,42 152,46 152,124 120,128"
                    fill="#14181F"
                    stroke="#4B5563"
                    strokeWidth="1"
                  />

                  {/* Roof & Pillars */}
                  <rect
                    x="154"
                    y="46"
                    width="90"
                    height="78"
                    rx="4"
                    onClick={() => handleCyclePanelRole('roof')}
                    className="cursor-pointer transition-opacity hover:opacity-90"
                    fill={
                      panelRoles.roof === 'repair'
                        ? '#D9480F'
                        : panelRoles.roof === 'blend'
                          ? '#0284C7'
                          : '#272A30'
                    }
                    stroke="#6B7280"
                    strokeWidth="1.2"
                  />

                  {/* Rear Glass */}
                  <polygon
                    points="246,46 276,42 276,128 246,124"
                    fill="#14181F"
                    stroke="#4B5563"
                    strokeWidth="1"
                  />

                  {/* Rear Quarters & Decklid */}
                  <path
                    d="M 240 24 L 314 32 L 314 138 L 240 146 L 236 128 L 278 126 L 278 44 L 236 42 Z"
                    onClick={() => handleCyclePanelRole('rearQuarter')}
                    className="cursor-pointer transition-opacity hover:opacity-90"
                    fill={
                      panelRoles.rearQuarter === 'repair'
                        ? '#D9480F'
                        : panelRoles.rearQuarter === 'blend'
                          ? '#0284C7'
                          : '#272A30'
                    }
                    stroke="#6B7280"
                    strokeWidth="1.2"
                  />

                  {/* Rear Bumper */}
                  <path
                    d="M 316 34 L 342 44 Q 350 85 342 126 L 316 136 Z"
                    onClick={() => handleCyclePanelRole('rearBumper')}
                    className="cursor-pointer transition-opacity hover:opacity-90"
                    fill={
                      panelRoles.rearBumper === 'repair'
                        ? '#D9480F'
                        : panelRoles.rearBumper === 'blend'
                          ? '#0284C7'
                          : '#272A30'
                    }
                    stroke="#6B7280"
                    strokeWidth="1.2"
                  />

                  <text x="20" y="88" fill="#F3F4F6" fontSize="9" fontFamily="monospace">
                    FRT
                  </text>
                  <text x="68" y="88" fill="#F3F4F6" fontSize="9" fontFamily="monospace">
                    HOOD
                  </text>
                  <text x="182" y="88" fill="#F3F4F6" fontSize="9" fontFamily="monospace">
                    ROOF
                  </text>
                  <text x="320" y="88" fill="#F3F4F6" fontSize="9" fontFamily="monospace">
                    RR
                  </text>
                </svg>

                {/* Color Legend */}
                <div className="mt-3 pt-3 border-t border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="inline-flex items-center gap-1.5 text-amber-200">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#D9480F]" />
                    Bondo &amp; Straighten
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-sky-300">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#0284C7]" />
                    Surrounding Blend
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-neutral-400">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#272A30] border border-neutral-600" />
                    OEM Untouched
                  </span>
                </div>
              </div>

              {/* Panel Toggle Buttons */}
              <div className="grid grid-cols-1 gap-1.5">
                {ALL_PANEL_IDS.map((id) => {
                  const role = panelRoles[id];
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleCyclePanelRole(id)}
                      className="flex items-center justify-between px-3 py-2 rounded border border-neutral-800 bg-[#111315] hover:border-neutral-600 text-xs transition-colors cursor-pointer"
                    >
                      <span className="font-medium text-neutral-200">
                        {PANEL_SHORT_LABELS[id]}
                      </span>
                      <span
                        className={`font-mono text-[11px] ${
                          role === 'repair'
                            ? 'text-[#FF7A45] font-semibold'
                            : role === 'blend'
                              ? 'text-sky-400 font-semibold'
                              : 'text-neutral-500'
                        }`}
                      >
                        {role === 'repair'
                          ? 'Primary Bondo + Paint'
                          : role === 'blend'
                            ? 'Surrounding Blend'
                            : 'Masked / Untouched'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Whole-Car All-Steps Matrix (8 cols) */}
            <div className="xl:col-span-8 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-400">
                <span>
                  Click any step header below to preview that stage across the whole car on the spray booth viewport above.
                </span>
                <span className="font-mono text-neutral-300">
                  Active View: {activeStageMeta.stepNum} ({activeStageMeta.label})
                </span>
              </div>

              <div className="border border-neutral-800 rounded-lg overflow-x-auto bg-[#0E1013]">
                <table className="w-full text-left border-collapse text-xs min-w-[780px]">
                  <thead>
                    <tr className="bg-[#14171B] border-b border-neutral-800 text-neutral-300 font-mono">
                      <th className="py-3 px-3 font-semibold w-[140px]">Car Panel</th>
                      <th
                        onClick={() => {
                          setStageMode('scuff');
                          setRevealPercent(85);
                        }}
                        className={`py-3 px-3 font-semibold cursor-pointer transition-colors ${
                          stageMode === 'scuff' && revealPercent > 5 ? 'bg-amber-950/50 text-amber-200' : 'hover:text-white'
                        }`}
                      >
                        1. R&amp;I &amp; Straighten
                      </th>
                      <th
                        onClick={() => {
                          setStageMode('bondo');
                          setRevealPercent(85);
                        }}
                        className={`py-3 px-3 font-semibold cursor-pointer transition-colors ${
                          stageMode === 'bondo' && revealPercent > 5 ? 'bg-amber-950/50 text-amber-200' : 'hover:text-white'
                        }`}
                      >
                        2. Bondo &amp; Blend Prep
                      </th>
                      <th
                        onClick={() => {
                          setStageMode('primer');
                          setRevealPercent(85);
                        }}
                        className={`py-3 px-3 font-semibold cursor-pointer transition-colors ${
                          stageMode === 'primer' && revealPercent > 5 ? 'bg-amber-950/50 text-amber-200' : 'hover:text-white'
                        }`}
                      >
                        3. 2K Primer &amp; Guide
                      </th>
                      <th
                        onClick={() => {
                          setStageMode('basecoat');
                          setRevealPercent(85);
                        }}
                        className={`py-3 px-3 font-semibold cursor-pointer transition-colors ${
                          stageMode === 'basecoat' && revealPercent > 5
                            ? 'bg-amber-950/50 text-amber-200'
                            : 'hover:text-white'
                        }`}
                      >
                        4. Basecoat &amp; Blend
                      </th>
                      <th
                        onClick={() => {
                          setRevealPercent(0);
                        }}
                        className={`py-3 px-3 font-semibold cursor-pointer transition-colors ${
                          revealPercent <= 5 ? 'bg-emerald-950/50 text-emerald-200' : 'hover:text-white'
                        }`}
                      >
                        5. Clearcoat &amp; 60°C Bake
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-800/80">
                    {ALL_PANEL_IDS.map((id) => {
                      const role = panelRoles[id];
                      const rowBg =
                        role === 'repair'
                          ? 'bg-amber-950/15'
                          : role === 'blend'
                            ? 'bg-sky-950/15'
                            : '';
                      return (
                        <tr key={id} className={rowBg}>
                          <td className="py-2.5 px-3 align-top border-r border-neutral-800/60">
                            <button
                              type="button"
                              onClick={() => handleCyclePanelRole(id)}
                              className="text-left cursor-pointer group"
                            >
                              <p className="font-semibold text-neutral-100 group-hover:underline">
                                {PANEL_SHORT_LABELS[id]}
                              </p>
                              <p
                                className={`font-mono text-[10px] mt-0.5 ${
                                  role === 'repair'
                                    ? 'text-[#FF7A45]'
                                    : role === 'blend'
                                      ? 'text-sky-400'
                                      : 'text-neutral-500'
                                }`}
                              >
                                {role === 'repair'
                                  ? 'BONDO / REPAIR'
                                  : role === 'blend'
                                    ? 'SURROUND BLEND'
                                    : 'UNTOUCHED'}
                              </p>
                            </button>
                          </td>
                          {([1, 2, 3, 4, 5] as const).map((stepIdx) => (
                            <td
                              key={stepIdx}
                              className={`py-2.5 px-3 align-top leading-snug ${
                                role === 'untouched' ? 'text-neutral-500' : 'text-neutral-200'
                              }`}
                            >
                              {getPanelActionForStep(role, stepIdx)}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <p className="text-xs text-neutral-400 leading-relaxed">
                {activeStageMeta.summary} Surrounding blend panels prevent color-edge lines by fading new basecoat halfway across adjacent panels and re-clearing the entire neighboring panel edge-to-edge.
              </p>
            </div>
          </div>
        </div>

        {/* Formula & Drying Output Sheet */}
        {formulaError && (
          <div className="mt-6 p-4 bg-red-950/50 border border-red-800 rounded-lg flex items-center gap-3 text-xs text-red-200">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{formulaError}</span>
          </div>
        )}

        {formula && (
          <div className="mt-6 bg-[#171A1E] border border-neutral-800 rounded-lg p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-4 pb-3 border-b border-neutral-800">
                <div>
                  <p className="text-xs font-mono text-neutral-400">Mixing Bank Formula</p>
                  <h3 className="font-display text-2xl font-bold text-white mt-0.5">
                    {formula.paintCode} · {formula.sealerShade}
                  </h3>
                </div>
                <div className="font-mono text-xs text-neutral-300 tabular-nums">
                  {formula.estimatedPaintManHours.toFixed(1)} Paint Man-Hrs ·{' '}
                  {formula.estimatedBoothHours.toFixed(1)}h Booth Cycle
                </div>
              </div>

              <p className="text-sm text-neutral-300 leading-relaxed">
                {formula.customerFinishSummary}
              </p>

              <div className="border border-neutral-800 rounded-md overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-neutral-900 text-neutral-400 font-mono border-b border-neutral-800">
                      <th className="py-2.5 px-3 font-medium">Waterborne Toner</th>
                      <th className="py-2.5 px-3 font-medium text-right">Share (%)</th>
                      <th className="py-2.5 px-3 font-medium text-right">Grams / Liter</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-800">
                    {formula.tonerMix.map((t, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 text-neutral-200 font-medium">{t.tonerName}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-neutral-300">
                          {t.percentage.toFixed(1)}%
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-neutral-100">
                          {t.gramsPerLiter.toFixed(1)} g
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-5 border border-neutral-800 rounded-md bg-[#111315] divide-y divide-neutral-800">
              <div className="px-4 py-3 bg-neutral-900/70">
                <p className="text-xs font-mono text-neutral-300 font-semibold">
                  Paint &amp; Clearcoat Dry Schedule
                </p>
              </div>
              <div className="px-4 py-3 flex justify-between gap-4 text-xs">
                <span className="text-neutral-400">Basecoat Protocol</span>
                <span className="font-mono text-neutral-100 text-right">
                  {formula.basecoatProtocol}
                </span>
              </div>
              <div className="px-4 py-3 flex justify-between gap-4 text-xs">
                <span className="text-neutral-400">Basecoat Dry Time</span>
                <span className="font-mono text-neutral-100 text-right tabular-nums">
                  {formula.basecoatDryMinutes}
                </span>
              </div>
              <div className="px-4 py-3 flex justify-between gap-4 text-xs">
                <span className="text-neutral-400">Clearcoat Specification</span>
                <span className="font-mono text-neutral-100 text-right">
                  {formula.clearcoatSpec}
                </span>
              </div>
              <div className="px-4 py-3 flex justify-between gap-4 text-xs">
                <span className="text-neutral-400">Clearcoat Tack-Free</span>
                <span className="font-mono text-[#FF7A45] text-right tabular-nums font-semibold">
                  {formula.clearcoatTackFreeMinutes}
                </span>
              </div>
              <div className="px-4 py-3 flex justify-between gap-4 text-xs">
                <span className="text-neutral-400">Forced Booth Bake</span>
                <span className="font-mono text-neutral-100 text-right tabular-nums">
                  {formula.bakeCycle}
                </span>
              </div>
              <div className="px-4 py-3 flex justify-between gap-4 text-xs">
                <span className="text-neutral-400">Ambient Air-Dry (No Bake)</span>
                <span className="font-mono text-neutral-100 text-right tabular-nums">
                  {formula.airDryHours}
                </span>
              </div>
              <div className="px-4 py-3 flex justify-between gap-4 text-xs">
                <span className="text-neutral-400">Polish &amp; Reassembly</span>
                <span className="font-mono text-neutral-100 text-right tabular-nums">
                  {formula.polishReadyWindow}
                </span>
              </div>
              <div className="px-4 py-3 flex justify-between gap-4 text-xs">
                <span className="text-neutral-300 font-medium">Wash-Safe Full Cure</span>
                <span className="font-mono text-emerald-400 text-right tabular-nums font-semibold">
                  {formula.washSafeCureDays}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
