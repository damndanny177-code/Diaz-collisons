import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Clock,
  Crosshair,
  Eye,
  EyeOff,
  FlipHorizontal,
  Paintbrush,
  RotateCcw,
  SlidersHorizontal,
  Upload,
  Wrench,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { UploadedCarBoothCanvas } from './UploadedCarBoothCanvas';
import { WORKBENCH_EXAMPLES, type WorkbenchExample } from '../data/presets';
import type {
  DamageAnalysisResult,
  FinishType,
  VehicleDimensions,
  VinLookupResult,
} from '../types/autobody';

interface OverviewWorkbenchProps {
  activeVehicle: VinLookupResult;
  activeImageSrc: string;
  activeExampleId: string | null;
  activePaintHex: string;
  activePaintName: string;
  activeFinishType: FinishType;
  analysis: DamageAnalysisResult | null;
  isAnalyzing: boolean;
  dimensions?: VehicleDimensions;
  onSelectExample: (example: WorkbenchExample) => void;
  onUploadCarPhoto: (dataUrl: string, mimeType: string, filename?: string) => void;
  onNavigate: (tab: 'scanner' | 'booth' | 'database' | 'queue' | 'payments') => void;
}

export function OverviewWorkbench({
  activeVehicle,
  activeImageSrc,
  activeExampleId,
  activePaintHex,
  activePaintName,
  activeFinishType,
  analysis,
  isAnalyzing,
  dimensions,
  onSelectExample,
  onUploadCarPhoto,
  onNavigate,
}: OverviewWorkbenchProps) {
  const [stageView, setStageView] = useState<'booth' | 'original'>('booth');
  const [tintEnabled, setTintEnabled] = useState<boolean>(true);
  const [maskMode, setMaskMode] = useState<'cutout' | 'full'>('cutout');
  const [mirrorX, setMirrorX] = useState<boolean>(false);
  const [carScale, setCarScale] = useState<number>(1.0);
  const [floorOffsetY, setFloorOffsetY] = useState<number>(0);
  const [splitPct, setSplitPct] = useState<number>(100);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [showBoxes, setShowBoxes] = useState<boolean>(true);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  const zones = analysis?.damageZones ?? [];
  const activeZone = useMemo(
    () => zones.find((z) => z.id === selectedZoneId) ?? zones[0],
    [zones, selectedZoneId]
  );

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setStageView('booth');
        setMaskMode('cutout');
        setCarScale(1.0);
        setFloorOffsetY(0);
        onUploadCarPhoto(reader.result, file.type, file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    dragRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    setPan({
      x: Math.max(-220, Math.min(220, dragRef.current.px + dx)),
      y: Math.max(-150, Math.min(150, dragRef.current.py + dy)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const bodyHours = analysis?.bodyManHours ?? 6.0;
  const paintHours = analysis?.paintManHours ?? 5.5;
  const mechHours = analysis?.mechanicalManHours ?? 3.0;
  const totalHours = analysis?.totalLaborHours ?? 14.5;

  return (
    <div className="max-w-[1320px] mx-auto px-6 py-8 space-y-8">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = '';
        }}
      />

      {/* Row 1: 4-Metric Shop Snapshot Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Active Vehicle</p>
          <p className="mt-1 text-base font-bold text-slate-900 truncate">
            {activeVehicle.year} {activeVehicle.make} {activeVehicle.model}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono truncate">
            {activeVehicle.chassisType.toUpperCase()} · {activeVehicle.vinDecoded || activeVehicle.trim}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Detected Damage</p>
          <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
            {isAnalyzing
              ? 'Scanning photo...'
              : `${zones.length} Panel Zone${zones.length === 1 ? '' : 's'}`}
          </p>
          <p className="mt-1 text-xs text-amber-700 font-medium">
            {analysis?.overallSeverity ?? 'Moderate Panel'} · Optical Scan
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Estimated Labor</p>
          <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
            {totalHours.toFixed(1)} Man-Hours
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Cycle: {analysis?.estimatedShopDays ?? '2–3 Business Days'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Target Refinish Coat</p>
          <div className="mt-1 flex items-center gap-2">
            <span
              className="w-4 h-4 rounded border border-slate-300 shrink-0"
              style={{ backgroundColor: activePaintHex }}
            />
            <p className="text-base font-bold text-slate-900 truncate">{activePaintName}</p>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {activeFinishType} · {dimensions ? `${Math.round(dimensions.lengthMm / 25.4)}" L` : 'OEM Spec'}
          </p>
        </div>
      </section>

      {/* Row 2: Main Interactive Uploaded-Vehicle White Spray Booth Stage (8 cols) + Scope Panel (4 cols) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left 8 Cols: Any Uploaded Vehicle Placed Inside White Chamfered Spray Booth */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingFile(true);
          }}
          onDragLeave={() => setIsDraggingFile(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingFile(false);
            const f = e.dataTransfer.files?.[0];
            if (f) handleFile(f);
          }}
          className={`lg:col-span-8 bg-white border rounded-xl overflow-hidden flex flex-col transition-colors ${
            isDraggingFile ? 'border-blue-700 ring-2 ring-blue-700/20' : 'border-slate-200'
          }`}
        >
          {/* Toolbar */}
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setStageView('booth');
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  stageView === 'booth'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                In White Spray Booth
              </button>
              <button
                type="button"
                onClick={() => {
                  setStageView('original');
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  stageView === 'original'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Original Photo &amp; Boxes
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {stageView === 'booth' ? (
                <button
                  type="button"
                  onClick={() => setTintEnabled((v) => !v)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                    tintEnabled
                      ? 'bg-blue-50 border-blue-200 text-blue-800'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {tintEnabled ? 'New Paint Preview On' : 'Keep Original Paint'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowBoxes((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                    showBoxes
                      ? 'bg-blue-50 border-blue-200 text-blue-800'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {showBoxes ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  {showBoxes ? 'Damage Boxes On' : 'Clean Photo'}
                </button>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Your Car
              </button>
            </div>
          </div>

          {/* Viewport */}
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className={`relative aspect-[16/9] w-full bg-slate-950 overflow-hidden select-none ${
              zoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''
            }`}
          >
            {stageView === 'booth' ? (
              <div
                className="relative w-full h-full transition-transform duration-150 ease-out"
                style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
              >
                <UploadedCarBoothCanvas
                  carImageSrc={activeImageSrc}
                  paintHex={activePaintHex}
                  finishType={activeFinishType}
                  detectedPaintHex={analysis?.detectedPaintHex}
                  vehicleBox2d={analysis?.vehicleBox2d}
                  vehicleOutline={analysis?.vehicleOutline}
                  stageMode="clearcoat"
                  splitPercent={splitPct}
                  carScale={carScale}
                  floorOffsetY={floorOffsetY}
                  mirrorX={mirrorX}
                  maskMode={maskMode}
                  tintStrength={tintEnabled ? 1.0 : 0.0}
                />
              </div>
            ) : (
              <div
                className="relative w-full h-full flex items-center justify-center transition-transform duration-150 ease-out"
                style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
              >
                <img
                  src={activeImageSrc}
                  alt={activeVehicle.model}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain bg-slate-950"
                />

                {showBoxes &&
                  zones.map((zone, idx) => {
                    const [ymin, xmin, ymax, xmax] = zone.box2d;
                    const top = Math.max(2, Math.min(92, ymin / 10));
                    const left = Math.max(2, Math.min(92, xmin / 10));
                    const width = Math.max(6, Math.min(96 - left, (xmax - xmin) / 10));
                    const height = Math.max(6, Math.min(96 - top, (ymax - ymin) / 10));
                    const isSel = activeZone?.id === zone.id;

                    return (
                      <button
                        key={zone.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedZoneId(zone.id);
                        }}
                        style={{
                          top: `${top}%`,
                          left: `${left}%`,
                          width: `${width}%`,
                          height: `${height}%`,
                        }}
                        className={`absolute rounded border-2 text-left transition-all cursor-pointer ${
                          isSel
                            ? 'border-amber-400 bg-amber-500/20 z-20'
                            : 'border-sky-400/80 bg-sky-500/10 hover:border-amber-400 z-10'
                        }`}
                      >
                        <span
                          className={`inline-block px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded-br ${
                            isSel ? 'bg-amber-500 text-slate-950' : 'bg-slate-950/90 text-white'
                          }`}
                        >
                          #{idx + 1} {zone.zoneName}
                        </span>
                      </button>
                    );
                  })}
              </div>
            )}

            {isDraggingFile && (
              <div className="absolute inset-0 bg-blue-950/80 flex flex-col items-center justify-center text-white z-30">
                <Upload className="w-8 h-8 mb-2" />
                <p className="text-sm font-semibold">Drop your car photo to place it in the spray booth</p>
              </div>
            )}

            {isAnalyzing && (
              <div className="absolute top-3 left-3 px-3 py-1.5 rounded-md bg-slate-950/85 border border-slate-700 text-xs font-mono text-white z-20">
                Detecting vehicle silhouette &amp; damage zones...
              </div>
            )}
          </div>

          {/* Bottom Controls Strip for Positioning Your Uploaded Car in the Booth */}
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 mt-auto">
            {stageView === 'booth' ? (
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-0.5 bg-white border border-slate-200 rounded-md">
                  <button
                    type="button"
                    onClick={() => setMaskMode('cutout')}
                    className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                      maskMode === 'cutout'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Auto Cutout
                  </button>
                  <button
                    type="button"
                    onClick={() => setMaskMode('full')}
                    className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                      maskMode === 'full'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Full Photo Frame
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setMirrorX((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border cursor-pointer ${
                    mirrorX
                      ? 'bg-blue-50 border-blue-200 text-blue-800'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <FlipHorizontal className="w-3.5 h-3.5" />
                  Flip Car
                </button>

                <div className="flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 rounded-md">
                  <span className="text-[11px] font-mono text-slate-600">Size</span>
                  <input
                    type="range"
                    min={65}
                    max={125}
                    value={Math.round(carScale * 100)}
                    onChange={(e) => setCarScale(Number(e.target.value) / 100)}
                    aria-label="Adjust car size inside spray booth"
                    className="w-16 accent-blue-700 cursor-pointer"
                  />
                </div>

                {tintEnabled && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 rounded-md">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
                    <span className="text-[11px] font-mono text-slate-600">Split</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={splitPct}
                      onChange={(e) => setSplitPct(Number(e.target.value))}
                      aria-label="Split compare repainted color vs original uploaded color"
                      className="w-16 accent-blue-700 cursor-pointer"
                    />
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                {zones.map((z, idx) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => {
                      setSelectedZoneId(z.id);
                      setShowBoxes(true);
                    }}
                    className={`px-2.5 py-1 text-xs font-mono rounded-md border transition-colors cursor-pointer ${
                      activeZone?.id === z.id
                        ? 'bg-amber-600 border-amber-600 text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    #{idx + 1} {z.zoneName}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1.5 ml-auto">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.3).toFixed(1))))}
                aria-label="Zoom in"
                className="p-1.5 bg-white border border-slate-200 rounded-md text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setZoom((z) => {
                    const next = Math.max(1, Number((z - 0.3).toFixed(1)));
                    if (next === 1) setPan({ x: 0, y: 0 });
                    return next;
                  })
                }
                aria-label="Zoom out"
                className="p-1.5 bg-white border border-slate-200 rounded-md text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                  setSplitPct(100);
                  setCarScale(1.0);
                  setFloorOffsetY(0);
                  setMirrorX(false);
                }}
                aria-label="Reset view"
                className="p-1.5 bg-white border border-slate-200 rounded-md text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Right 4 Cols: Live Estimate & Repair Scope Panel */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-5">
          <div className="space-y-5">
            <div>
              <p className="text-xs font-medium text-slate-500">Inspection Scope</p>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                {activeVehicle.year} {activeVehicle.make} {activeVehicle.model}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed mt-1.5">
                {analysis?.vehicleSummary || 'Upload any car photo to place it directly in the booth and generate a damage estimate.'}
              </p>
            </div>

            {/* Labor Man-Hours Split Bar */}
            <div className="pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-medium text-slate-700">Labor Allocation</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {totalHours.toFixed(1)} hrs total
                </span>
              </div>
              <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden flex">
                <div
                  className="bg-blue-700 h-full"
                  style={{ width: `${(bodyHours / Math.max(1, totalHours)) * 100}%` }}
                />
                <div
                  className="bg-amber-500 h-full"
                  style={{ width: `${(paintHours / Math.max(1, totalHours)) * 100}%` }}
                />
                <div
                  className="bg-emerald-600 h-full"
                  style={{ width: `${(mechHours / Math.max(1, totalHours)) * 100}%` }}
                />
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-2 text-xs tabular-nums">
                <div>
                  <span className="text-slate-500 block">Body</span>
                  <span className="font-mono font-semibold text-slate-900">{bodyHours.toFixed(1)}h</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Refinish</span>
                  <span className="font-mono font-semibold text-slate-900">{paintHours.toFixed(1)}h</span>
                </div>
                <div>
                  <span className="text-slate-500 block">R&amp;I / Mech</span>
                  <span className="font-mono font-semibold text-slate-900">{mechHours.toFixed(1)}h</span>
                </div>
              </div>
            </div>

            {/* Active Zone Detail */}
            {activeZone && (
              <div className="pt-4 border-t border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <Crosshair className="w-3.5 h-3.5 text-amber-600" />
                    {activeZone.zoneName}
                  </span>
                  <span className="text-xs font-mono text-slate-600 tabular-nums">
                    {activeZone.laborHours.toFixed(1)} hrs
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{activeZone.causeSummary}</p>
                <p className="text-xs text-blue-800 leading-relaxed font-medium">
                  {activeZone.repairStrategy}
                </p>
              </div>
            )}

            {/* Booth Bake Specs */}
            <div className="pt-4 border-t border-slate-200 grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-500 block">Booth Bake</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {analysis?.paintDryingSpecs.boothBakeCycle || '45 min @ 140°F'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Full Wash Cure</span>
                <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                  {analysis?.paintDryingSpecs.fullCureWashSafeDays || '7 Days'}
                </span>
              </div>
            </div>
          </div>

          {/* Direct Actions */}
          <div className="pt-4 border-t border-slate-200 space-y-2">
            <button
              type="button"
              onClick={() => onNavigate('booth')}
              className="w-full inline-flex items-center justify-between px-4 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Paintbrush className="w-4 h-4" />
                Open Paint Booth &amp; Mix Formula
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onNavigate('scanner')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                Damage BOM
              </button>
              <button
                type="button"
                onClick={() => onNavigate('queue')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5" />
                Shop Bays
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Row 3: Sample Vehicles (Zero Huracan) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Switch Sample Vehicle or Upload Your Own
            </h3>
            <p className="text-sm text-slate-500">
              Both the Overview Booth and Virtual Paint Booth automatically sync to whichever vehicle you upload or pick below.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('database')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap"
          >
            <Wrench className="w-3.5 h-3.5" />
            Browse All Cars, Motos, RVs &amp; Boats
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {WORKBENCH_EXAMPLES.map((ex) => {
            const isCurrent = activeExampleId === ex.id;
            return (
              <button
                key={ex.id}
                type="button"
                onClick={() => onSelectExample(ex)}
                className={`group text-left bg-white rounded-xl overflow-hidden border transition-all cursor-pointer flex flex-col ${
                  isCurrent
                    ? 'border-blue-700 ring-2 ring-blue-700/15'
                    : 'border-slate-200 hover:border-slate-400'
                }`}
              >
                <div className="aspect-[16/10] w-full bg-slate-950 overflow-hidden">
                  <img
                    src={ex.imageUrl}
                    alt={ex.vehicleName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-xs text-slate-500 font-mono">
                      {ex.chassis.toUpperCase()} · {ex.estHours}
                    </p>
                    <p className="text-sm font-bold text-slate-900 mt-1 group-hover:text-blue-700">
                      {ex.vehicleName}
                    </p>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                      {ex.scopeSummary}
                    </p>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                      <span
                        className="w-3 h-3 rounded-sm border border-slate-300"
                        style={{ backgroundColor: ex.paintHex }}
                      />
                      {ex.paintName}
                    </span>
                    <span className="font-mono text-slate-500">{ex.cycleDays}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
