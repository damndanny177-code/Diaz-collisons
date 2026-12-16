import { useCallback, useEffect, useRef, useState } from 'react';
import { SidebarNav } from './components/SidebarNav';
import { TopBar, type AppTab } from './components/TopBar';
import { OverviewWorkbench } from './components/OverviewWorkbench';
import {
  VehicleDatabaseLookup,
  recordToLookupResult,
} from './components/VehicleDatabaseLookup';
import { DamageScanner } from './components/DamageScanner';
import { RepairTimelineAndMaterials } from './components/RepairTimelineAndMaterials';
import { VirtualPaintBooth } from './components/VirtualPaintBooth';
import { ShopQueueBoard } from './components/ShopQueueBoard';
import { PaymentCenter } from './components/PaymentCenter';
import {
  BOOTH_COLORS,
  DAMAGE_PRESETS,
  WORKBENCH_EXAMPLES,
  type WorkbenchExample,
} from './data/presets';
import { VEHICLE_SERIAL_DATABASE } from './data/vehicleDatabase';
import type { DamageAnalysisResult, FinishType, VinLookupResult } from './types/autobody';

function inferPaintHexFromDescription(colorText: string, explicitHex?: string): string {
  if (explicitHex && /^#[0-9A-Fa-f]{6}$/.test(explicitHex)) return explicitHex;
  const s = colorText.toLowerCase();
  if (/(red|rosso|crimson|cherry|ruby|scarlet)/.test(s)) return '#c81e14';
  if (/(green|lime|verde|emerald)/.test(s)) return '#6fd138';
  if (/(blue|sapphire|cobalt|azure|navy)/.test(s)) return '#14448a';
  if (/(yellow|giallo|gold|amber)/.test(s)) return '#eab308';
  if (/(orange|arancio|tangerine)/.test(s)) return '#d9480f';
  if (/(black|obsidian|onyx|jet|midnight)/.test(s)) return '#17191e';
  if (/(white|pearl|polar|ivory|alabaster)/.test(s)) return '#f1f2ee';
  if (/(gray|grey|charcoal|graphite|selenite|slate)/.test(s)) return '#4b5056';
  return '#a8aeb6';
}

function inferChassisFromScan(typed: DamageAnalysisResult, hint?: string): 'coupe' | 'sedan' | 'suv' {
  if (typed.detectedVehicleChassis) return typed.detectedVehicleChassis;
  const blob = `${typed.detectedVehicleName || ''} ${typed.vehicleSummary || ''} ${hint || ''}`.toLowerCase();
  if (/(suv|truck|pickup|f-150|f150|silverado|ram|tahoe|gle|x5|q7|rav4|cr-v|crv|crossover|van|wrangler|defender|g-class|range rover)/.test(blob)) {
    return 'suv';
  }
  if (/(coupe|911|ferrari|corvette|mustang|camaro|gt-r|amg gt|roadster|convertible|sports car|supercar)/.test(blob)) {
    return 'coupe';
  }
  return 'sedan';
}

function matchOrBuildScannedVehicle(
  typed: DamageAnalysisResult,
  hint: string | undefined,
  fallbackBase: VinLookupResult
): VinLookupResult {
  const searchBlob = `${typed.detectedVehicleName || ''} ${typed.vehicleSummary || ''} ${hint || ''}`.toLowerCase();
  const dbMatch = VEHICLE_SERIAL_DATABASE.find((rec) => {
    const makeHit = searchBlob.includes(rec.make.toLowerCase());
    const modelWord = rec.model.toLowerCase().split(/\s+/)[0];
    return makeHit && (modelWord.length >= 2 ? searchBlob.includes(modelWord) : true);
  });

  if (dbMatch) {
    return recordToLookupResult(dbMatch);
  }

  const chassisType = inferChassisFromScan(typed, hint);
  const rawName = (typed.detectedVehicleName || hint || '').trim();
  const yearMatch = rawName.match(/\b(19\d{2}|20\d{2})\b/);
  const parsedYear = yearMatch ? Number(yearMatch[1]) : fallbackBase.year;
  const cleanLabel = rawName.replace(/\b(19\d{2}|20\d{2})\b/, '').trim();
  const parts = cleanLabel ? cleanLabel.split(/\s+/) : [];

  const dimsByChassis = {
    coupe: { lengthMm: 4544, widthMm: 1924, heightMm: 1185, wheelbaseMm: 2660, frontTrackMm: 1620, rearTrackMm: 1630, wheelDiameterIn: 20, tireOuterDiameterMm: 672, turningDiameterFt: 37.5, groundClearanceMm: 115 },
    sedan: { lengthMm: 4820, widthMm: 1850, heightMm: 1410, wheelbaseMm: 2860, frontTrackMm: 1585, rearTrackMm: 1595, wheelDiameterIn: 18, tireOuterDiameterMm: 668, turningDiameterFt: 37.8, groundClearanceMm: 140 },
    suv: { lengthMm: 4900, widthMm: 1990, heightMm: 1710, wheelbaseMm: 2940, frontTrackMm: 1665, rearTrackMm: 1680, wheelDiameterIn: 20, tireOuterDiameterMm: 768, turningDiameterFt: 39.2, groundClearanceMm: 205 },
  }[chassisType];

  return {
    ...fallbackBase,
    source: 'nhtsa-ai',
    queriedInput: rawName || typed.vehicleSummary,
    year: parsedYear,
    make: parts[0] || 'Uploaded',
    model: parts.slice(1).join(' ') || (chassisType === 'coupe' ? 'Coupe' : chassisType === 'suv' ? 'SUV / Truck' : 'Sedan'),
    trim: 'Uploaded Vehicle Scan',
    chassisType,
    dimensions: dimsByChassis,
    damageAreaFocus: typed.damageZones[0]?.zoneName || fallbackBase.damageAreaFocus,
  };
}

export default function App() {
  const starterExample = WORKBENCH_EXAMPLES[0];

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [activeExampleId, setActiveExampleId] = useState<string | null>(starterExample.id);
  const [activeImageSrc, setActiveImageSrc] = useState<string>(starterExample.imageUrl);
  const [activePresetId, setActivePresetId] = useState<string | null>(DAMAGE_PRESETS[0].id);
  const [analysis, setAnalysis] = useState<DamageAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);

  const [activeVehicle, setActiveVehicle] = useState<VinLookupResult>(() => {
    const base = recordToLookupResult(VEHICLE_SERIAL_DATABASE[0]);
    return {
      ...base,
      year: 2024,
      make: 'Mercedes-AMG',
      model: 'E63 S',
      trim: '4MATIC+ Sedan',
      chassisType: 'sedan',
    };
  });

  const [boothHex, setBoothHex] = useState<string>(starterExample.paintHex);
  const [boothFinish, setBoothFinish] = useState<FinishType>(starterExample.finish);
  const [activePaintName, setActivePaintName] = useState<string>(starterExample.paintName);
  const [externalPaintRequest, setExternalPaintRequest] = useState<{
    code: string;
    name: string;
    hex: string;
    finish: FinishType;
    nonce: number;
  } | null>(null);

  const initialScanStartedRef = useRef(false);

  const analyzeImage = useCallback(
    async (
      imageSourceOrDataUrl: string,
      mimeType: string,
      hint?: string,
      presetId: string | null = null,
      options?: { preserveColor?: boolean }
    ) => {
      setActiveImageSrc(imageSourceOrDataUrl);
      setActivePresetId(presetId);
      if (presetId === null) {
        setActiveExampleId(null);
      }
      setIsAnalyzing(true);
      setScanError(null);

      try {
        let payloadDataUrl = imageSourceOrDataUrl;
        let resolvedMime = mimeType;

        if (!imageSourceOrDataUrl.startsWith('data:')) {
          const imgRes = await fetch(imageSourceOrDataUrl);
          const blob = await imgRes.blob();
          resolvedMime = blob.type || 'image/jpeg';
          payloadDataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              if (typeof reader.result === 'string') resolve(reader.result);
              else reject(new Error('Unable to read vehicle image.'));
            };
            reader.onerror = () => reject(new Error('Failed to encode vehicle image.'));
            reader.readAsDataURL(blob);
          });
        }

        const res = await fetch('/api/analyze-damage', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: payloadDataUrl,
            mimeType: resolvedMime,
            vehicleHint: hint,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Damage scanner request failed.');
        }

        const typed = data as DamageAnalysisResult;
        setAnalysis(typed);
        setSelectedZoneId(typed.damageZones[0]?.id ?? null);

        if (!options?.preserveColor) {
          const matchedHex = inferPaintHexFromDescription(
            `${typed.detectedPaintColor} ${typed.paintBoothRecommendation?.suggestedColorName || ''}`,
            typed.detectedPaintHex
          );
          const matchedFinish = typed.paintBoothRecommendation?.suggestedFinish || 'Gloss Metallic';
          setBoothHex(matchedHex);
          setBoothFinish(matchedFinish);
          setActivePaintName(typed.paintBoothRecommendation?.suggestedColorName || typed.detectedPaintColor);
        }

        setActiveVehicle((prev) => matchOrBuildScannedVehicle(typed, hint, prev));
      } catch (err) {
        setScanError(err instanceof Error ? err.message : 'Unable to scan vehicle damage.');
      } finally {
        setIsAnalyzing(false);
      }
    },
    []
  );

  useEffect(() => {
    if (initialScanStartedRef.current) return;
    initialScanStartedRef.current = true;
    analyzeImage(
      starterExample.imageUrl,
      'image/jpeg',
      starterExample.vehicleHint,
      starterExample.id,
      { preserveColor: true }
    );
  }, [analyzeImage, starterExample]);

  const handleUploadCarPhoto = useCallback(
    (dataUrl: string, mimeType: string, filename?: string) => {
      analyzeImage(dataUrl, mimeType, filename || 'Uploaded customer vehicle', null);
    },
    [analyzeImage]
  );

  const handleSelectExample = (ex: WorkbenchExample) => {
    setActiveExampleId(ex.id);
    setBoothHex(ex.paintHex);
    setBoothFinish(ex.finish);
    setActivePaintName(ex.paintName);
    setExternalPaintRequest({
      code: ex.paintCode,
      name: ex.paintName,
      hex: ex.paintHex,
      finish: ex.finish,
      nonce: Date.now(),
    });
    analyzeImage(ex.imageUrl, 'image/jpeg', ex.vehicleHint, ex.id, {
      preserveColor: true,
    });
  };

  const handlePaintChange = useCallback((hex: string, finish: FinishType) => {
    setBoothHex(hex);
    setBoothFinish(finish);
    const presetHit = BOOTH_COLORS.find((c) => c.hex.toLowerCase() === hex.toLowerCase());
    if (presetHit) {
      setActivePaintName(presetHit.name);
    }
  }, []);

  const handleApplyOemPaint = useCallback(
    (code: string, name: string, hex: string, finish: FinishType) => {
      setExternalPaintRequest({
        code,
        name,
        hex,
        finish,
        nonce: Date.now(),
      });
      setBoothHex(hex);
      setBoothFinish(finish);
      setActivePaintName(name);
      setActiveTab('booth');
    },
    []
  );

  const vehicleLabel = `${activeVehicle.year} ${activeVehicle.make} ${activeVehicle.model}`;

  return (
    <div id="top" className="min-h-screen flex bg-[#F8FAFC] text-slate-900">
      <SidebarNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        activeVehicle={activeVehicle}
        activePaintHex={boothHex}
        activePaintName={activePaintName}
        activeFinishType={boothFinish}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onNewScan={() => setActiveTab('scanner')}
        />

        <main className="flex-1">
          {activeTab === 'dashboard' && (
            <OverviewWorkbench
              activeVehicle={activeVehicle}
              activeImageSrc={activeImageSrc}
              activeExampleId={activeExampleId}
              activePaintHex={boothHex}
              activePaintName={activePaintName}
              activeFinishType={boothFinish}
              analysis={analysis}
              isAnalyzing={isAnalyzing}
              dimensions={activeVehicle.dimensions}
              onSelectExample={handleSelectExample}
              onUploadCarPhoto={handleUploadCarPhoto}
              onNavigate={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'queue' && (
            <ShopQueueBoard activeVehicle={activeVehicle} analysis={analysis} />
          )}

          {activeTab === 'scanner' && (
            <div className="space-y-8 pb-14">
              <DamageScanner
                activeImageSrc={activeImageSrc}
                activePresetId={activePresetId}
                analysis={analysis}
                isAnalyzing={isAnalyzing}
                error={scanError}
                selectedZoneId={selectedZoneId}
                onSelectZone={setSelectedZoneId}
                onAnalyzeImage={analyzeImage}
                onJumpToBooth={() => setActiveTab('booth')}
                onJumpTo3DStudio={() => setActiveTab('dashboard')}
              />
              <RepairTimelineAndMaterials analysis={analysis} isAnalyzing={isAnalyzing} />
            </div>
          )}

          {activeTab === 'database' && (
            <VehicleDatabaseLookup
              activeVehicle={activeVehicle}
              detectedDamageArea={analysis?.damageZones[0]?.zoneName}
              onSelectVehicle={(veh) => {
                setActiveVehicle(veh);
              }}
              onApplyOemPaint={handleApplyOemPaint}
            />
          )}

          {activeTab === 'booth' && (
            <VirtualPaintBooth
              recommendedColorName={analysis?.paintBoothRecommendation.suggestedColorName}
              recommendedFinish={analysis?.paintBoothRecommendation.suggestedFinish}
              damagedPanels={analysis?.damageZones.map((z) => z.zoneName)}
              preferredChassis={activeVehicle.chassisType}
              uploadedImageSrc={activeImageSrc}
              detectedPaintHex={analysis?.detectedPaintHex}
              vehicleBox2d={analysis?.vehicleBox2d}
              vehicleOutline={analysis?.vehicleOutline}
              vehicleLabel={vehicleLabel}
              onUploadCarPhoto={handleUploadCarPhoto}
              externalPaintRequest={externalPaintRequest}
              onPaintChange={handlePaintChange}
            />
          )}

          {activeTab === 'payments' && <PaymentCenter analysis={analysis} />}
        </main>

        <footer className="bg-white border-t border-slate-200 px-6 py-5 no-print">
          <div className="max-w-[1320px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
            <span className="font-semibold text-slate-900">
              Marque Collision &amp; Refinish
            </span>
            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="hover:text-slate-900 transition-colors cursor-pointer"
              >
                Overview
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('scanner')}
                className="hover:text-slate-900 transition-colors cursor-pointer"
              >
                AI Scanner
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('booth')}
                className="hover:text-slate-900 transition-colors cursor-pointer"
              >
                Paint Booth
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('database')}
                className="hover:text-slate-900 transition-colors cursor-pointer"
              >
                VIN Lookup
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('queue')}
                className="hover:text-slate-900 transition-colors cursor-pointer"
              >
                Queue
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('payments')}
                className="hover:text-slate-900 transition-colors cursor-pointer"
              >
                Checkout
              </button>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
