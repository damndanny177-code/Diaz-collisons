import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Upload,
  ScanLine,
  Eye,
  EyeOff,
  AlertTriangle,
  RefreshCw,
  VideoOff,
  Crosshair,
  ArrowRight,
} from 'lucide-react';
import type { DamageAnalysisResult, DamageZone } from '../types/autobody';
import { DAMAGE_PRESETS, type DamagePreset } from '../data/presets';

interface DamageScannerProps {
  activeImageSrc: string;
  activePresetId: string | null;
  analysis: DamageAnalysisResult | null;
  isAnalyzing: boolean;
  error: string | null;
  selectedZoneId: string | null;
  onSelectZone: (id: string | null) => void;
  onAnalyzeImage: (dataUrl: string, mimeType: string, hint?: string, presetId?: string | null) => void;
  onJumpToBooth: () => void;
  onJumpTo3DStudio?: () => void;
}

type InputMode = 'presets' | 'camera' | 'upload';
type OverlayMode = 'zones' | 'vectors' | 'clean';

export function DamageScanner({
  activeImageSrc,
  activePresetId,
  analysis,
  isAnalyzing,
  error,
  selectedZoneId,
  onSelectZone,
  onAnalyzeImage,
  onJumpToBooth,
  onJumpTo3DStudio,
}: DamageScannerProps) {
  const [inputMode, setInputMode] = useState<InputMode>('presets');
  const [overlayMode, setOverlayMode] = useState<OverlayMode>('zones');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [vehicleHint, setVehicleHint] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Live camera capture is unavailable in this browser. Upload a photo or choose an inspection sample instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      setCameraError('Camera permission was denied or no camera device was found. You can upload a photo directly below.');
      setCameraActive(false);
    }
  };

  const handleModeSwitch = (mode: InputMode) => {
    setInputMode(mode);
    if (mode === 'camera') {
      startCamera();
    } else {
      stopCamera();
    }
  };

  const captureCameraFrame = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    stopCamera();
    setInputMode('upload');
    onAnalyzeImage(dataUrl, 'image/jpeg', vehicleHint || 'Live camera vehicle capture', null);
  };

  const handleFileSelected = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onAnalyzeImage(reader.result, file.type, vehicleHint || file.name, null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePresetClick = async (preset: DamagePreset) => {
    stopCamera();
    try {
      const res = await fetch(preset.imageUrl);
      const blob = await res.blob();
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          onAnalyzeImage(reader.result, blob.type || 'image/jpeg', preset.vehicleHint, preset.id);
        }
      };
      reader.readAsDataURL(blob);
    } catch {
      // Fallback handled by parent if fetch fails
    }
  };

  const selectedZone: DamageZone | undefined =
    analysis?.damageZones.find((z) => z.id === selectedZoneId) ?? analysis?.damageZones[0];

  const getSeverityStyle = (severity: string) => {
    if (severity === 'Severe Structural') {
      return 'text-[#B91C1C] border-[#B91C1C]';
    }
    if (severity === 'Moderate Panel') {
      return 'text-[#D9480F] border-[#D9480F]';
    }
    return 'text-[#B45309] border-[#B45309]';
  };

  return (
    <section id="scanner" className="py-12 border-b border-neutral-200">
      <div className="max-w-[1400px] mx-auto px-6">
        {/* Section Heading & Input Mode Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs font-mono text-neutral-500 mb-1.5">
              01. Optical Collision Inspection
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-neutral-950">
              Camera Damage Scanner &amp; Root-Cause Diagnostics
            </h2>
          </div>

          <div className="flex items-center gap-1 p-1 bg-neutral-200/75 rounded-lg self-start lg:self-auto">
            <button
              type="button"
              onClick={() => handleModeSwitch('presets')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                inputMode === 'presets'
                  ? 'bg-white text-neutral-950 shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Inspection Samples
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('camera')}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                inputMode === 'camera'
                  ? 'bg-white text-neutral-950 shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              Live Camera
            </button>
            <button
              type="button"
              onClick={() => {
                handleModeSwitch('upload');
                fileInputRef.current?.click();
              }}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                inputMode === 'upload'
                  ? 'bg-white text-neutral-950 shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Photo
            </button>
          </div>
        </div>

        {/* Input Controls Strip */}
        {inputMode === 'presets' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            {DAMAGE_PRESETS.map((preset) => {
              const isSelected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handlePresetClick(preset)}
                  disabled={isAnalyzing}
                  className={`group flex items-center gap-3.5 p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-white border-neutral-900'
                      : 'bg-white/70 border-neutral-200 hover:border-neutral-400'
                  }`}
                >
                  <div className="w-20 h-14 rounded overflow-hidden bg-neutral-200 shrink-0">
                    <img
                      src={preset.imageUrl}
                      alt={preset.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-neutral-950 truncate">
                      {preset.label}
                    </p>
                    <p className="text-xs text-neutral-500 truncate mt-0.5">{preset.location}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {inputMode === 'upload' && (
          <div className="mb-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 p-4 bg-white border border-neutral-200 rounded-lg">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileSelected(f);
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 text-xs font-semibold bg-neutral-900 text-white rounded-md hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Choose Vehicle Photo
            </button>
            <input
              type="text"
              value={vehicleHint}
              onChange={(e) => setVehicleHint(e.target.value)}
              placeholder="Optional note (e.g. 2023 Silver Camry rear quarter panel)"
              className="flex-1 px-3 py-2 text-sm bg-neutral-50 border border-neutral-200 rounded-md focus:outline-none focus:border-neutral-900"
            />
          </div>
        )}

        {/* Main 2-Column Inspection Viewport + Visual Cause Diagnosis */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Optical Viewport (7 cols) */}
          <div className="lg:col-span-7 bg-[#111315] rounded-lg border border-neutral-800 overflow-hidden flex flex-col">
            {/* Viewport Toolbar */}
            <div className="px-4 py-3 border-b border-neutral-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-mono text-neutral-300">
                <Crosshair className="w-3.5 h-3.5 text-[#D9480F]" />
                <span>
                  {cameraActive
                    ? 'Live Camera Viewfinder'
                    : analysis
                      ? `${analysis.damageZones.length} Damage Zones Mapped`
                      : 'Inspection Viewport'}
                </span>
              </div>

              {!cameraActive && (
                <div className="flex items-center gap-1 p-0.5 bg-neutral-900 rounded-md border border-neutral-800">
                  <button
                    type="button"
                    onClick={() => setOverlayMode('zones')}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      overlayMode === 'zones'
                        ? 'bg-neutral-700 text-white'
                        : 'text-neutral-400 hover:text-neutral-200'
                    }`}
                  >
                    Damage Zones
                  </button>
                  <button
                    type="button"
                    onClick={() => setOverlayMode('vectors')}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      overlayMode === 'vectors'
                        ? 'bg-neutral-700 text-white'
                        : 'text-neutral-400 hover:text-neutral-200'
                    }`}
                  >
                    Cause &amp; Vector
                  </button>
                  <button
                    type="button"
                    onClick={() => setOverlayMode('clean')}
                    className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      overlayMode === 'clean'
                        ? 'bg-neutral-700 text-white'
                        : 'text-neutral-400 hover:text-neutral-200'
                    }`}
                  >
                    {overlayMode === 'clean' ? (
                      <EyeOff className="w-3 h-3" />
                    ) : (
                      <Eye className="w-3 h-3" />
                    )}
                    Clean
                  </button>
                </div>
              )}
            </div>

            {/* Optical Image / Camera Canvas */}
            <div className="relative aspect-[4/3] w-full bg-[#0B0C0E] flex items-center justify-center overflow-hidden">
              {inputMode === 'camera' ? (
                cameraActive ? (
                  <>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    {/* Framing reticle */}
                    <div className="pointer-events-none absolute inset-6 border border-white/25 rounded">
                      <div className="absolute -top-px -left-px w-5 h-5 border-t-2 border-l-2 border-[#D9480F]" />
                      <div className="absolute -top-px -right-px w-5 h-5 border-t-2 border-r-2 border-[#D9480F]" />
                      <div className="absolute -bottom-px -left-px w-5 h-5 border-b-2 border-l-2 border-[#D9480F]" />
                      <div className="absolute -bottom-px -right-px w-5 h-5 border-b-2 border-r-2 border-[#D9480F]" />
                    </div>
                    <div className="absolute bottom-4 inset-x-0 flex justify-center gap-3 px-4">
                      <button
                        type="button"
                        onClick={captureCameraFrame}
                        className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#D9480F] hover:bg-[#C23D0A] rounded-md shadow-lg transition-colors cursor-pointer"
                      >
                        <ScanLine className="w-4 h-4" />
                        Capture &amp; Scan Damage
                      </button>
                      <button
                        type="button"
                        onClick={stopCamera}
                        className="px-4 py-2.5 text-xs font-medium text-neutral-200 bg-neutral-900/90 border border-neutral-700 rounded-md hover:bg-neutral-800 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="p-8 text-center max-w-md">
                    <VideoOff className="w-10 h-10 text-neutral-500 mx-auto mb-3" />
                    <p className="text-sm font-medium text-neutral-200 mb-2">
                      {cameraError || 'Starting camera viewfinder...'}
                    </p>
                    <div className="flex flex-wrap justify-center gap-2 mt-4">
                      <button
                        type="button"
                        onClick={startCamera}
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#D9480F] rounded-md hover:bg-[#C23D0A] cursor-pointer"
                      >
                        Retry Camera
                      </button>
                      <button
                        type="button"
                        onClick={() => handleModeSwitch('presets')}
                        className="px-4 py-2 text-xs font-medium text-neutral-300 border border-neutral-700 rounded-md hover:bg-neutral-800 cursor-pointer"
                      >
                        Use Sample Photo
                      </button>
                    </div>
                  </div>
                )
              ) : (
                <>
                  <img
                    src={activeImageSrc}
                    alt="Scanned vehicle damage inspection"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />

                  {/* Interactive Visual Damage Cause Overlays */}
                  {!isAnalyzing &&
                    analysis &&
                    overlayMode !== 'clean' &&
                    analysis.damageZones.map((zone, idx) => {
                      const [ymin, xmin, ymax, xmax] = zone.box2d;
                      const top = Math.max(0, Math.min(95, ymin / 10));
                      const left = Math.max(0, Math.min(95, xmin / 10));
                      const height = Math.max(6, Math.min(100 - top, (ymax - ymin) / 10));
                      const width = Math.max(6, Math.min(100 - left, (xmax - xmin) / 10));
                      const isActive = selectedZone?.id === zone.id;

                      return (
                        <button
                          key={zone.id}
                          type="button"
                          onClick={() => onSelectZone(zone.id)}
                          style={{
                            top: `${top}%`,
                            left: `${left}%`,
                            width: `${width}%`,
                            height: `${height}%`,
                          }}
                          className={`absolute text-left transition-all cursor-pointer focus:outline-none ${
                            isActive
                              ? 'border-2 border-[#D9480F] bg-[#D9480F]/15 z-20'
                              : 'border border-amber-400/85 bg-amber-400/10 hover:border-[#D9480F] z-10'
                          }`}
                          aria-label={`Inspect ${zone.zoneName}`}
                        >
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-mono font-semibold text-white ${
                              isActive ? 'bg-[#D9480F]' : 'bg-neutral-900/90'
                            }`}
                          >
                            <span>0{idx + 1}</span>
                            <span className="max-w-[160px] truncate">{zone.zoneName}</span>
                          </span>

                          {overlayMode === 'vectors' && isActive && (
                            <div className="mt-1 mx-1 p-2 bg-neutral-950/90 border border-neutral-700 rounded text-[11px] leading-snug text-neutral-100 max-w-[240px]">
                              <p className="font-semibold text-[#FF7A45] mb-0.5">
                                {zone.damageType}
                              </p>
                              <p className="text-neutral-300">{zone.impactVector}</p>
                            </div>
                          )}
                        </button>
                      );
                    })}

                  {/* Scanning state */}
                  {isAnalyzing && (
                    <div className="absolute inset-0 bg-neutral-950/70 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center z-30">
                      <RefreshCw className="w-8 h-8 text-[#D9480F] animate-spin mb-3" />
                      <p className="text-sm font-semibold text-white">
                        Analyzing panel geometry &amp; damage cause...
                      </p>
                      <p className="text-xs text-neutral-400 mt-1">
                        Mapping impact zones, labor hours, and refinish materials
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Viewport Footer Action Bar */}
            <div className="px-4 py-3 bg-[#15181C] border-t border-neutral-800 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-neutral-400 truncate max-w-md">
                {analysis ? analysis.vehicleSummary : 'Select a sample, upload, or capture with camera'}
              </div>
              {!cameraActive && (
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() =>
                    onAnalyzeImage(
                      activeImageSrc,
                      'image/jpeg',
                      vehicleHint || undefined,
                      activePresetId
                    )
                  }
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
                  Re-Scan Image
                </button>
              )}
            </div>
          </div>

          {/* Right: Visual Cause & Panel Breakdown (5 cols) */}
          <div className="lg:col-span-5 bg-white rounded-lg border border-neutral-200 flex flex-col justify-between p-6">
            <div>
              {error && (
                <div className="mb-5 p-4 bg-red-50 border border-red-200 rounded-md flex items-start gap-3">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div className="text-xs text-red-800 leading-relaxed">{error}</div>
                </div>
              )}

              {analysis ? (
                <>
                  <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-neutral-200">
                    <div>
                      <p className="text-xs font-mono text-neutral-500">Visual Diagnosis</p>
                      <h3 className="font-display text-2xl font-bold text-neutral-950 mt-0.5">
                        {analysis.overallSeverity}
                      </h3>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-mono text-neutral-500">Turnaround</p>
                      <p className="font-mono text-lg font-semibold text-neutral-950 tabular-nums mt-0.5">
                        {analysis.totalLaborHours.toFixed(1)} hrs · {analysis.estimatedShopDays}
                      </p>
                    </div>
                  </div>

                  {/* Zone Selector List */}
                  <div className="mt-4 space-y-2">
                    <p className="text-xs font-medium text-neutral-500">
                      Detected Impact Zones (click marker on photo or list below)
                    </p>
                    <div className="divide-y divide-neutral-200 border border-neutral-200 rounded-md overflow-hidden">
                      {analysis.damageZones.map((zone, idx) => {
                        const isSelected = selectedZone?.id === zone.id;
                        return (
                          <button
                            key={zone.id}
                            type="button"
                            onClick={() => onSelectZone(zone.id)}
                            className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                              isSelected ? 'bg-neutral-950 text-white' : 'bg-white hover:bg-neutral-50 text-neutral-900'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`font-mono text-xs font-semibold ${
                                  isSelected ? 'text-[#FF7A45]' : 'text-neutral-400'
                                }`}
                              >
                                0{idx + 1}
                              </span>
                              <span className="text-sm font-semibold truncate">{zone.zoneName}</span>
                            </div>
                            <span
                              className={`text-xs font-mono tabular-nums shrink-0 ${
                                isSelected ? 'text-neutral-300' : 'text-neutral-500'
                              }`}
                            >
                              {zone.laborHours.toFixed(1)}h
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Selected Zone Cause Detail */}
                  {selectedZone && (
                    <div className="mt-5 pt-5 border-t border-neutral-200 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-neutral-950">
                          {selectedZone.damageType}
                        </span>
                        <span
                          className={`text-xs font-mono font-medium px-2 py-0.5 border rounded ${getSeverityStyle(
                            selectedZone.severity
                          )}`}
                        >
                          {selectedZone.severity}
                        </span>
                      </div>

                      <div>
                        <p className="text-xs font-mono text-neutral-500 mb-1">
                          Probable Cause
                        </p>
                        <p className="text-sm text-neutral-800 leading-relaxed">
                          {selectedZone.causeSummary}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-mono text-neutral-500 mb-1">
                          Impact Mechanics
                        </p>
                        <p className="text-xs text-neutral-600 leading-relaxed">
                          {selectedZone.impactVector}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-mono text-neutral-500 mb-1">
                          Recommended Repair Procedure
                        </p>
                        <p className="text-sm text-neutral-800 leading-relaxed">
                          {selectedZone.repairStrategy}
                        </p>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="py-12 text-center">
                  <ScanLine className="w-8 h-8 text-neutral-400 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-neutral-900">
                    {isAnalyzing ? 'Scanning vehicle damage...' : 'Ready for Optical Inspection'}
                  </p>
                  <p className="text-xs text-neutral-500 mt-1 max-w-xs mx-auto">
                    Select an inspection sample above, upload a damage photo, or open your live camera to map damage causes and materials.
                  </p>
                </div>
              )}
            </div>

            {analysis && (
              <div className="mt-6 pt-4 border-t border-neutral-200 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-neutral-500">
                  Detected finish: <span className="font-medium text-neutral-900">{analysis.detectedPaintColor}</span>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  {onJumpTo3DStudio && (
                    <button
                      type="button"
                      onClick={onJumpTo3DStudio}
                      className="flex items-center gap-1.5 text-xs font-semibold text-neutral-900 hover:text-[#D9480F] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      View Scanned Bay
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onJumpToBooth}
                    className="flex items-center gap-1.5 text-xs font-semibold text-[#D9480F] hover:text-[#B53909] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Preview in Paint Booth
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
