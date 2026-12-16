import { useMemo, useState } from 'react';
import {
  Search,
  RefreshCw,
  AlertTriangle,
  Plus,
  Check,
  Ruler,
  Layers,
  Wrench,
  Caravan,
  Building2,
} from 'lucide-react';
import { VEHICLE_SERIAL_DATABASE } from '../data/vehicleDatabase';
import { RV_MANUFACTURER_DIRECTORY, RV_SERIAL_DATABASE } from '../data/rvDatabase';
import {
  BOAT_SERIAL_DATABASE,
  MOTORCYCLE_SERIAL_DATABASE,
} from '../data/motorcycleBoatDatabase';
import type {
  FinishType,
  RvClassType,
  VehicleDatabaseRecord,
  VinLookupResult,
} from '../types/autobody';

interface VehicleDatabaseLookupProps {
  activeVehicle: VinLookupResult;
  detectedDamageArea?: string;
  onSelectVehicle: (result: VinLookupResult) => void;
  onApplyOemPaint: (code: string, name: string, hex: string, finish: FinishType) => void;
}

type CategoryFilter = 'all' | 'auto' | 'rv' | 'motorcycle' | 'boat';
type UnitSystem = 'in' | 'ft' | 'mm';

const RV_CLASS_FILTERS: Array<'All' | RvClassType> = [
  'All',
  'Class A Gas',
  'Class A Diesel',
  'Class B Van',
  'Class C Motorhome',
  'Fifth Wheel',
  'Travel Trailer',
];

export function recordToLookupResult(
  rec: VehicleDatabaseRecord,
  damageFocus = 'Front Bumper Corner & Fender Arch',
  areaSqFt = 5.5
): VinLookupResult {
  const totalHrs = rec.defaultRepairActions.reduce((s, a) => s + a.manHours, 0);
  const isRv = rec.vehicleCategory === 'rv';
  return {
    source: 'database',
    queriedInput: rec.vinExample,
    vinDecoded: rec.vinExample,
    year: rec.year,
    make: rec.make,
    model: rec.model,
    trim: rec.trim,
    vehicleCategory: rec.vehicleCategory ?? 'auto',
    chassisType: rec.chassisType,
    bodyMaterial: rec.bodyMaterial,
    dimensions: rec.dimensions,
    rvSpecs: rec.rvSpecs,
    oemPaintCodes: rec.oemPaintCodes,
    similarModels: rec.similarModels,
    damageAreaFocus:
      isRv && damageFocus === 'Front Bumper Corner & Fender Arch'
        ? 'Sidewall Fiberglass / Front Cap & Seam'
        : damageFocus,
    estimatedRepairAreaSqFt: isRv && areaSqFt < 10 ? 14 : areaSqFt,
    repairActions: rec.defaultRepairActions,
    totalActionManHours: Math.round(totalHrs * 10) / 10,
  };
}

export function VehicleDatabaseLookup({
  activeVehicle,
  detectedDamageArea,
  onSelectVehicle,
  onApplyOemPaint,
}: VehicleDatabaseLookupProps) {
  const [records, setRecords] = useState<VehicleDatabaseRecord[]>(() => [
    ...VEHICLE_SERIAL_DATABASE.map((r) => ({ ...r, vehicleCategory: 'auto' as const })),
    ...RV_SERIAL_DATABASE,
    ...MOTORCYCLE_SERIAL_DATABASE,
    ...BOAT_SERIAL_DATABASE,
  ]);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [rvClassFilter, setRvClassFilter] = useState<'All' | RvClassType>('All');
  const [mfrSearch, setMfrSearch] = useState<string>('');
  const [showRvDirectory, setShowRvDirectory] = useState<boolean>(false);

  const [query, setQuery] = useState<string>('');
  const [showSuggestions, setShowSuggestions] = useState<boolean>(false);
  const [damageFocus, setDamageFocus] = useState<string>(
    detectedDamageArea || 'Front Bumper Corner & Fender Arch'
  );
  const [damageAreaSqFt, setDamageAreaSqFt] = useState<number>(5.5);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('in');

  // Quick Add Custom Serial Modal/Panel state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newCategory, setNewCategory] = useState<'auto' | 'rv'>('auto');
  const [newVin, setNewVin] = useState('');
  const [newYear, setNewYear] = useState('2024');
  const [newMake, setNewMake] = useState('');
  const [newModel, setNewModel] = useState('');
  const [newChassis, setNewChassis] = useState<'coupe' | 'sedan' | 'suv'>('sedan');
  const [newRvClass, setNewRvClass] = useState<RvClassType>('Class A Gas');
  const [savedConfirm, setSavedConfirm] = useState(false);

  const fmtDim = (mm: number) => {
    if (unitSystem === 'mm') return `${Math.round(mm)} mm`;
    if (unitSystem === 'ft') {
      const totalIn = mm / 25.4;
      const ft = Math.floor(totalIn / 12);
      const remIn = Math.round(totalIn % 12);
      return `${ft}' ${remIn}" (${(totalIn / 12).toFixed(1)} ft)`;
    }
    return `${(mm / 25.4).toFixed(1)} in`;
  };

  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      const cat = rec.vehicleCategory ?? 'auto';
      if (categoryFilter === 'auto' && cat !== 'auto') return false;
      if (categoryFilter === 'rv' && cat !== 'rv') return false;
      if (categoryFilter === 'motorcycle' && cat !== 'motorcycle') return false;
      if (categoryFilter === 'boat' && cat !== 'boat') return false;
      if (categoryFilter === 'rv' && rvClassFilter !== 'All') {
        return rec.rvSpecs?.rvClass === rvClassFilter;
      }
      return true;
    });
  }, [records, categoryFilter, rvClassFilter]);

  const searchSuggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || q.length < 2) return [];
    const tokens = q.split(/\s+/);
    return records
      .filter((rec) => {
        const text = `${rec.year} ${rec.make} ${rec.model} ${rec.trim} ${rec.vinExample} ${rec.serialPrefix}`.toLowerCase();
        return tokens.every((token) => text.includes(token));
      })
      .slice(0, 8);
  }, [query, records]);

  const filteredManufacturers = useMemo(() => {
    const q = mfrSearch.trim().toLowerCase();
    return RV_MANUFACTURER_DIRECTORY.filter((m) => {
      if (rvClassFilter !== 'All' && !m.classesBuilt.includes(rvClassFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.parentGroup.toLowerCase().includes(q) ||
        m.headquarters.toLowerCase().includes(q) ||
        m.wmiPrefixes.some((p) => p.toLowerCase().includes(q)) ||
        m.sidewallConstruction.toLowerCase().includes(q)
      );
    });
  }, [mfrSearch, rvClassFilter]);

  const handleSelectRecord = (rec: VehicleDatabaseRecord) => {
    const isRv = rec.vehicleCategory === 'rv' || rec.vehicleCategory === 'boat';
    if (isRv && unitSystem === 'in') {
      setUnitSystem('ft');
    }
    setShowSuggestions(false);
    setLookupError(null);
    onSelectVehicle(
      recordToLookupResult(
        rec,
        damageFocus || detectedDamageArea || 'Front Bumper Corner & Fender Arch',
        damageAreaSqFt
      )
    );
  };

  const handleSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim();
    if (!q) return;

    setShowSuggestions(false);
    setLookupError(null);
    const upperQ = q.toUpperCase();
    const tokens = q.toLowerCase().split(/\s+/);

    // 1. Check local Marque Serial Database first (exact VIN, WMI prefix, or multi-keyword make/model match)
    const localMatch = records.find((r) => {
      const text = `${r.year} ${r.make} ${r.model} ${r.trim} ${r.vinExample} ${r.serialPrefix}`.toLowerCase();
      return (
        r.vinExample.toUpperCase() === upperQ ||
        r.serialPrefix.toUpperCase() === upperQ ||
        upperQ.startsWith(r.serialPrefix.toUpperCase()) ||
        (r.boatSpecs && upperQ.startsWith(r.boatSpecs.micCode.toUpperCase())) ||
        tokens.every((t) => text.includes(t))
      );
    });

    if (localMatch && !overrideQuery) {
      handleSelectRecord(localMatch);
      return;
    }

    // 2. Live VIN / Serial Lookup via NHTSA + Chassis & Repair Scope API
    setIsSearching(true);
    try {
      const res = await fetch('/api/lookup-vin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          damageFocus: damageFocus || detectedDamageArea || 'Front Bumper Corner & Fender Arch',
          damageAreaSqFt,
        }),
      });
      const data = (await res.json()) as VinLookupResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Unable to look up vehicle or VIN.');
      }
      onSelectVehicle({
        ...data,
        vehicleCategory: data.vehicleCategory ?? 'auto',
      });
    } catch (err) {
      // Graceful fallback for non-VIN custom descriptions: create a generic shop record on the fly
      const fallbackRecord: VehicleDatabaseRecord = {
        id: `fallback-${Date.now()}`,
        vinExample: `DIAZ-SHOP-${Math.floor(Math.random() * 9000 + 1000)}`,
        serialPrefix: 'DIAZ',
        year: 2024,
        make: q.split(' ')[0] || 'Custom',
        model: q.split(' ').slice(1).join(' ') || q,
        trim: 'General Collision Repair',
        vehicleCategory: 'auto',
        chassisType: 'sedan',
        bodyMaterial: 'High-Strength Steel & Aluminum Panels',
        dimensions: {
          lengthMm: 4750,
          widthMm: 1850,
          heightMm: 1440,
          wheelbaseMm: 2780,
          frontTrackMm: 1580,
          rearTrackMm: 1590,
          wheelDiameterIn: 18,
          tireOuterDiameterMm: 670,
          turningDiameterFt: 38.0,
          groundClearanceMm: 140,
        },
        oemPaintCodes: [
          { code: 'NO-VIN-01', name: 'Standard Factory Gloss White', hex: '#F0F2F5', finish: 'Solid Clearcoat' },
          { code: 'NO-VIN-02', name: 'Universal Metallic Silver', hex: '#A5AAB2', finish: 'Gloss Metallic' },
        ],
        similarModels: [],
        defaultRepairActions: [
          {
            stepNumber: 1,
            action: 'Inspection, R&I Damaged Trim & Masking',
            areaAffected: 'Collision Zone',
            workRequired: 'Inspect underlying structural members, remove exterior trim and protect adjacent panels.',
            manHours: 2.0,
            toolsAndMaterials: 'Hand tools, trim puller set, masking tape',
          },
          {
            stepNumber: 2,
            action: 'Bodywork, Filler Skim & Block Sanding',
            areaAffected: 'Damaged Panel',
            workRequired: 'Apply 2K body filler, block sand through 180-320 grits to restore smooth factory contour.',
            manHours: 3.5,
            toolsAndMaterials: '2K body filler, DA sander, block sanding boards',
          },
          {
            stepNumber: 3,
            action: '2K Primer Surfacer & Basecoat / Clearcoat Refinish',
            areaAffected: 'Panel & Blend Zone',
            workRequired: 'Spray 2K primer surfacer, color match basecoat and apply 2 coats high-gloss clearcoat.',
            manHours: 4.5,
            toolsAndMaterials: '2K primer, matched basecoat, 2K clearcoat',
          },
        ],
      };
      setRecords((prev) => [fallbackRecord, ...prev]);
      onSelectVehicle(recordToLookupResult(fallbackRecord, damageFocus, damageAreaSqFt));
    } finally {
      setIsSearching(false);
    }
  };

  const handleAddRecord = () => {
    const cleanVin = newVin.trim().toUpperCase() || `DIAZ-SHOP-${Math.floor(Math.random() * 9000 + 1000)}`;
    if (!newMake.trim() || !newModel.trim()) return;

    if (newCategory === 'rv') {
      const baseRv =
        RV_SERIAL_DATABASE.find((r) => r.rvSpecs?.rvClass === newRvClass) ?? RV_SERIAL_DATABASE[0];
      const customRv: VehicleDatabaseRecord = {
        ...baseRv,
        id: `custom-rv-${Date.now()}`,
        vinExample: cleanVin,
        serialPrefix: cleanVin.slice(0, 8),
        year: Number(newYear) || 2024,
        make: newMake.trim(),
        model: newModel.trim(),
        trim: `${newRvClass} · Shop Saved`,
        vehicleCategory: 'rv',
        rvSpecs: baseRv.rvSpecs
          ? { ...baseRv.rvSpecs, rvClass: newRvClass }
          : undefined,
      };
      setRecords((prev) => [customRv, ...prev]);
      setCategoryFilter('rv');
      handleSelectRecord(customRv);
    } else {
      const baseTemplate =
        VEHICLE_SERIAL_DATABASE.find((r) => r.chassisType === newChassis) ??
        VEHICLE_SERIAL_DATABASE[0];
      const customRec: VehicleDatabaseRecord = {
        ...baseTemplate,
        id: `custom-${Date.now()}`,
        vinExample: cleanVin,
        serialPrefix: cleanVin.slice(0, 8),
        year: Number(newYear) || 2024,
        make: newMake.trim(),
        model: newModel.trim(),
        trim: 'Shop Saved Record',
        vehicleCategory: 'auto',
        chassisType: newChassis,
      };
      setRecords((prev) => [customRec, ...prev]);
      handleSelectRecord(customRec);
    }

    setNewVin('');
    setNewMake('');
    setNewModel('');
    setShowAddForm(false);
    setSavedConfirm(true);
    setTimeout(() => setSavedConfirm(false), 2000);
  };

  const autoCount = records.filter((r) => (r.vehicleCategory ?? 'auto') === 'auto').length;
  const rvCount = records.filter((r) => r.vehicleCategory === 'rv').length;
  const motoCount = records.filter((r) => r.vehicleCategory === 'motorcycle').length;
  const boatCount = records.filter((r) => r.vehicleCategory === 'boat').length;

  return (
    <section id="vin-database" className="py-12 border-b border-neutral-300/80 bg-white/88">
      <div className="max-w-[1400px] mx-auto px-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-6">
          <div>
            <p className="text-xs font-mono text-blue-900/75 mb-1.5">
              VIN &amp; Serial Catalog · Domestic, Foreign Import, RV, Motorcycle &amp; Marine Database
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-neutral-950">
              Vehicle, Foreign Import &amp; Specialty Database
            </h2>
            <p className="text-sm text-neutral-600 mt-1.5 max-w-3xl">
              Search any 17-digit VIN, foreign import (Mercedes-Benz, BMW, Audi, Porsche, Lexus, Honda, Land Rover), RV, motorcycle/scooter/moped/bike, or boat HIN for exact factory dimensions, OEM paint codes, and repair steps.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 p-1 bg-neutral-100 border border-neutral-200 rounded-md">
              {(
                [
                  { id: 'ft', label: 'Feet' },
                  { id: 'in', label: 'Inches' },
                  { id: 'mm', label: 'mm' },
                ] as const
              ).map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setUnitSystem(u.id)}
                  className={`px-2.5 py-1 text-xs font-mono font-semibold rounded cursor-pointer ${
                    unitSystem === u.id
                      ? 'bg-neutral-950 text-white'
                      : 'text-neutral-600 hover:text-neutral-950'
                  }`}
                >
                  {u.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-neutral-900 bg-neutral-100 hover:bg-neutral-200 border border-neutral-300 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              {savedConfirm ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Saved to Catalog
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  Add Auto / RV Serial
                </>
              )}
            </button>
          </div>
        </div>

        {/* Category Tabs: All | Cars & Foreign Imports | RV | Motorcycles/Scooters | Boats */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-3 border-b border-neutral-200">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: `All Serials (${records.length})` },
                { id: 'auto', label: `Cars & Foreign Imports (${autoCount})` },
                { id: 'rv', label: `RVs (${rvCount})` },
                { id: 'motorcycle', label: `Moto, Scooters & Bikes (${motoCount})` },
                { id: 'boat', label: `Boats / HIN (${boatCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setCategoryFilter(tab.id);
                  if (tab.id === 'rv' || tab.id === 'boat') {
                    setUnitSystem('ft');
                    if (tab.id === 'rv') setShowRvDirectory(true);
                  } else if (tab.id === 'auto' || tab.id === 'motorcycle') {
                    setUnitSystem('in');
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                  categoryFilter === tab.id
                    ? 'bg-neutral-950 text-white border-neutral-950'
                    : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-500'
                }`}
              >
                {tab.id === 'rv' && <Caravan className="w-3.5 h-3.5" />}
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowRvDirectory((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-mono text-blue-900 hover:text-blue-700 cursor-pointer"
          >
            <Building2 className="w-3.5 h-3.5" />
            {showRvDirectory
              ? `Hide RV Manufacturer Directory (${RV_MANUFACTURER_DIRECTORY.length} OEMs)`
              : `Open RV Manufacturer Directory (${RV_MANUFACTURER_DIRECTORY.length} OEMs)`}
          </button>
        </div>

        {/* RV Class Sub-Filter (Visible when RV tab or Directory is active) */}
        {(categoryFilter === 'rv' || showRvDirectory) && (
          <div className="flex flex-wrap items-center gap-1.5 mb-4 text-xs">
            <span className="font-mono text-neutral-500 mr-1">RV Class:</span>
            {RV_CLASS_FILTERS.map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => setRvClassFilter(cls)}
                className={`px-2.5 py-1 rounded border text-[11px] font-medium transition-colors cursor-pointer ${
                  rvClassFilter === cls
                    ? 'bg-[#D9480F] text-white border-[#D9480F]'
                    : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:border-neutral-400'
                }`}
              >
                {cls}
              </button>
            ))}
          </div>
        )}

        {/* Add Custom Serial Drawer */}
        {showAddForm && (
          <div className="mb-6 p-5 bg-[#F4F6F9] border border-neutral-300 rounded-lg">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <p className="text-xs font-mono text-neutral-600">
                Save a customer car or recreational vehicle serial to your Marque Shop Catalog:
              </p>
              <div className="flex items-center gap-1 bg-white border border-neutral-300 rounded p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setNewCategory('auto')}
                  className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                    newCategory === 'auto' ? 'bg-neutral-950 text-white' : 'text-neutral-600'
                  }`}
                >
                  Passenger Auto
                </button>
                <button
                  type="button"
                  onClick={() => setNewCategory('rv')}
                  className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                    newCategory === 'rv' ? 'bg-[#D9480F] text-white' : 'text-neutral-600'
                  }`}
                >
                  RV / Motorhome
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <input
                type="text"
                value={newVin}
                onChange={(e) => setNewVin(e.target.value.toUpperCase())}
                placeholder={
                  newCategory === 'rv'
                    ? 'RV VIN / WMI (e.g. 4UZFCTBG6R...)'
                    : 'VIN / Serial (e.g. 1HGCV1F34LA012345)'
                }
                className="lg:col-span-2 px-3 py-2 text-xs font-mono bg-white border border-neutral-300 rounded-md"
              />
              <input
                type="text"
                value={newYear}
                onChange={(e) => setNewYear(e.target.value)}
                placeholder="Year"
                className="px-3 py-2 text-xs bg-white border border-neutral-300 rounded-md"
              />
              <input
                type="text"
                value={newMake}
                onChange={(e) => setNewMake(e.target.value)}
                placeholder={newCategory === 'rv' ? 'RV Maker (e.g. Tiffin)' : 'Make (e.g. Honda)'}
                className="px-3 py-2 text-xs bg-white border border-neutral-300 rounded-md"
              />
              <input
                type="text"
                value={newModel}
                onChange={(e) => setNewModel(e.target.value)}
                placeholder={newCategory === 'rv' ? 'Model (e.g. Phaeton 40IH)' : 'Model (e.g. Accord)'}
                className="px-3 py-2 text-xs bg-white border border-neutral-300 rounded-md"
              />
              <div className="flex gap-2">
                {newCategory === 'rv' ? (
                  <select
                    value={newRvClass}
                    onChange={(e) => setNewRvClass(e.target.value as RvClassType)}
                    className="flex-1 px-2 py-2 text-xs bg-white border border-neutral-300 rounded-md"
                  >
                    <option value="Class A Gas">Class A Gas</option>
                    <option value="Class A Diesel">Class A Diesel</option>
                    <option value="Class B Van">Class B Van</option>
                    <option value="Class C Motorhome">Class C</option>
                    <option value="Fifth Wheel">Fifth Wheel</option>
                    <option value="Travel Trailer">Travel Trailer</option>
                  </select>
                ) : (
                  <select
                    value={newChassis}
                    onChange={(e) => setNewChassis(e.target.value as 'coupe' | 'sedan' | 'suv')}
                    className="flex-1 px-2 py-2 text-xs bg-white border border-neutral-300 rounded-md"
                  >
                    <option value="sedan">Sedan</option>
                    <option value="coupe">Coupe</option>
                    <option value="suv">SUV</option>
                  </select>
                )}
                <button
                  type="button"
                  onClick={handleAddRecord}
                  className="px-3 py-2 text-xs font-semibold text-white bg-neutral-950 rounded-md hover:bg-neutral-800 cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        )}

        {/* VIN / Serial Search + Damage Area Input Bar */}
        <div className="p-4 bg-[#F4F6F9] border border-neutral-300 rounded-lg mb-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-5 relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSearch();
                  if (e.key === 'Escape') setShowSuggestions(false);
                }}
                placeholder="Enter VIN, Mercedes / BMW / Audi / Lexus / RV / Moto / Boat model..."
                className="w-full pl-10 pr-3 py-2.5 text-sm font-mono bg-white border border-neutral-300 rounded-md focus:outline-none focus:border-neutral-950"
              />

              {/* Autocomplete Predictions & Guesses */}
              {showSuggestions && query.trim().length >= 2 && (
                <div className="absolute left-0 right-0 mt-1 bg-white border border-neutral-300 rounded-md shadow-xl z-50 overflow-hidden text-left">
                  <div className="px-3 py-1.5 text-[10px] font-mono font-semibold uppercase text-neutral-500 bg-neutral-100 border-b border-neutral-200 flex items-center justify-between">
                    <span>
                      {searchSuggestions.length > 0
                        ? `Matching Suggestions (${searchSuggestions.length})`
                        : 'Live Foreign & Domestic Lookup'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSuggestions(false)}
                      className="text-neutral-500 hover:text-neutral-900 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-h-60 overflow-y-auto divide-y divide-neutral-100">
                    {searchSuggestions.map((rec) => (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => {
                          setQuery(`${rec.make} ${rec.model}`);
                          handleSelectRecord(rec);
                        }}
                        className="w-full text-left px-3 py-2 text-xs hover:bg-neutral-100 transition-colors cursor-pointer flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-semibold text-neutral-900">
                            {rec.year} {rec.make} {rec.model}{' '}
                            <span className="font-normal text-neutral-600">({rec.trim})</span>
                          </div>
                          <div className="font-mono text-[10px] text-neutral-500">
                            VIN / Serial: {rec.vinExample}
                          </div>
                        </div>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 bg-neutral-200 text-neutral-700 rounded uppercase shrink-0">
                          {rec.vehicleCategory ?? 'auto'}
                        </span>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleSearch(query)}
                      className="w-full text-left px-3 py-2.5 text-xs bg-amber-50/70 hover:bg-amber-100/70 transition-colors cursor-pointer flex items-center justify-between gap-2 text-neutral-900"
                    >
                      <span>
                        Decode any VIN / foreign model: <strong className="font-mono">{query.trim()}</strong>
                      </span>
                      <span className="text-[10px] font-mono font-semibold text-[#D9480F] uppercase shrink-0">
                        Lookup Now →
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-4">
              <input
                type="text"
                value={damageFocus}
                onChange={(e) => setDamageFocus(e.target.value)}
                placeholder="Damaged area (e.g. Fiberglass Sidewall / Rear Quarter)"
                className="w-full px-3 py-2.5 text-sm bg-white border border-neutral-300 rounded-md focus:outline-none focus:border-neutral-950"
              />
            </div>

            <div className="lg:col-span-1">
              <input
                type="number"
                min={1}
                max={120}
                step={0.5}
                value={damageAreaSqFt}
                onChange={(e) => setDamageAreaSqFt(Math.max(1, Number(e.target.value)))}
                title="Estimated damaged surface area (sq ft)"
                className="w-full px-2.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-neutral-300 rounded-md text-center"
              />
            </div>

            <div className="lg:col-span-2">
              <button
                type="button"
                disabled={isSearching || !query.trim()}
                onClick={() => handleSearch()}
                className="w-full h-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#D9480F] hover:bg-[#C23D0A] rounded-md transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSearching ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Search className="w-3.5 h-3.5" />
                )}
                {isSearching ? 'Decoding...' : 'Lookup VIN / Specs'}
              </button>
            </div>
          </div>

          {/* Built-in Quick-Select Serial Database Buttons */}
          <div className="mt-3 pt-3 border-t border-neutral-200 flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono text-neutral-500 mr-1">Saved Serials:</span>
            {filteredRecords.map((rec) => {
              const isSelected = activeVehicle.vinDecoded === rec.vinExample;
              const isRv = rec.vehicleCategory === 'rv';
              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => handleSelectRecord(rec)}
                  className={`px-2.5 py-1.5 text-xs rounded border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-neutral-950 text-white border-neutral-950'
                      : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-500'
                  }`}
                >
                  <span className="font-mono font-semibold">{rec.serialPrefix}</span>
                  <span className="mx-1.5 opacity-40">·</span>
                  <span>
                    {rec.year} {rec.make} {rec.model}
                  </span>
                  {isRv && (
                    <span
                      className={`ml-1.5 font-mono text-[10px] ${
                        isSelected ? 'text-amber-300' : 'text-[#D9480F]'
                      }`}
                    >
                      RV
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {lookupError && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-md flex items-center gap-3 text-xs text-red-800">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{lookupError}</span>
          </div>
        )}

        {/* Active Vehicle Specification & Repair Breakdown Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Dimensions, Diameter & OEM Paint Codes (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="border border-neutral-200 rounded-lg overflow-hidden bg-[#F4F6F9]">
              <div className="px-5 py-4 bg-[#111315] text-white flex items-baseline justify-between gap-4">
                <div>
                  <p className="text-xs font-mono text-sky-400">
                    {activeVehicle.vehicleCategory === 'rv' ? 'RV ' : ''}VIN / Serial:{' '}
                    {activeVehicle.vinDecoded}
                  </p>
                  <h3 className="font-display text-2xl font-bold mt-0.5">
                    {activeVehicle.year} {activeVehicle.make} {activeVehicle.model}
                  </h3>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    {activeVehicle.trim} · {activeVehicle.bodyMaterial}
                  </p>
                </div>
              </div>

              {/* RV-Specific Body & Chassis Profile (shown when active vehicle is an RV) */}
              {activeVehicle.rvSpecs && (
                <div className="px-5 pt-4 pb-1">
                  <p className="text-xs font-mono text-[#D9480F] mb-2 flex items-center gap-1.5">
                    <Caravan className="w-3.5 h-3.5" />
                    RV Construction &amp; Coach Profile · {activeVehicle.rvSpecs.rvClass}
                  </p>
                  <div className="bg-white border border-neutral-200 rounded-md divide-y divide-neutral-200 text-xs">
                    <div className="px-3 py-2 flex justify-between gap-3">
                      <span className="text-neutral-500">Base Chassis / Axle</span>
                      <span className="font-medium text-neutral-950 text-right">
                        {activeVehicle.rvSpecs.baseChassis}
                      </span>
                    </div>
                    <div className="px-3 py-2 flex justify-between gap-3">
                      <span className="text-neutral-500">Sidewall Skin</span>
                      <span className="font-medium text-neutral-950 text-right">
                        {activeVehicle.rvSpecs.sidewallMaterial}
                      </span>
                    </div>
                    <div className="px-3 py-2 flex justify-between gap-3">
                      <span className="text-neutral-500">Roof Membrane</span>
                      <span className="font-medium text-neutral-950 text-right">
                        {activeVehicle.rvSpecs.roofMembrane}
                      </span>
                    </div>
                    <div className="px-3 py-2 flex justify-between gap-3">
                      <span className="text-neutral-500">Slide-Outs / GVWR</span>
                      <span className="font-mono font-semibold text-neutral-950 tabular-nums text-right">
                        {activeVehicle.rvSpecs.slideOuts} Slides ·{' '}
                        {activeVehicle.rvSpecs.gvwrLbs.toLocaleString()} lbs
                      </span>
                    </div>
                    <div className="px-3 py-2 flex justify-between gap-3">
                      <span className="text-neutral-500">OEM Paint System</span>
                      <span className="font-medium text-neutral-950 text-right">
                        {activeVehicle.rvSpecs.paintSystem}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="p-5">
                <p className="text-xs font-mono text-neutral-500 mb-3 flex items-center gap-1.5">
                  <Ruler className="w-3.5 h-3.5 text-[#D9480F]" />
                  Factory Dimensions &amp; Wheel / View Diameters
                </p>

                <div className="grid grid-cols-2 gap-px bg-neutral-200 border border-neutral-200 rounded-md overflow-hidden text-xs">
                  <div className="bg-white p-3">
                    <span className="text-neutral-500 block">Overall Length</span>
                    <span className="font-mono font-semibold text-neutral-950 tabular-nums text-sm">
                      {fmtDim(activeVehicle.dimensions.lengthMm)}
                    </span>
                  </div>
                  <div className="bg-white p-3">
                    <span className="text-neutral-500 block">Overall Width</span>
                    <span className="font-mono font-semibold text-neutral-950 tabular-nums text-sm">
                      {fmtDim(activeVehicle.dimensions.widthMm)}
                    </span>
                  </div>
                  <div className="bg-white p-3">
                    <span className="text-neutral-500 block">Overall Height</span>
                    <span className="font-mono font-semibold text-neutral-950 tabular-nums text-sm">
                      {fmtDim(activeVehicle.dimensions.heightMm)}
                    </span>
                  </div>
                  <div className="bg-white p-3">
                    <span className="text-neutral-500 block">Wheelbase</span>
                    <span className="font-mono font-semibold text-neutral-950 tabular-nums text-sm">
                      {fmtDim(activeVehicle.dimensions.wheelbaseMm)}
                    </span>
                  </div>
                  <div className="bg-white p-3">
                    <span className="text-neutral-500 block">Wheel Rim Diameter</span>
                    <span className="font-mono font-semibold text-[#D9480F] tabular-nums text-sm">
                      {activeVehicle.dimensions.wheelDiameterIn} in
                    </span>
                  </div>
                  <div className="bg-white p-3">
                    <span className="text-neutral-500 block">Tire Outer Diameter</span>
                    <span className="font-mono font-semibold text-neutral-950 tabular-nums text-sm">
                      {fmtDim(activeVehicle.dimensions.tireOuterDiameterMm)}
                    </span>
                  </div>
                  <div className="bg-white p-3">
                    <span className="text-neutral-500 block">Front / Rear Track</span>
                    <span className="font-mono font-semibold text-neutral-950 tabular-nums text-sm">
                      {fmtDim(activeVehicle.dimensions.frontTrackMm)} /{' '}
                      {fmtDim(activeVehicle.dimensions.rearTrackMm)}
                    </span>
                  </div>
                  <div className="bg-white p-3">
                    <span className="text-neutral-500 block">Turning Circle Diameter</span>
                    <span className="font-mono font-semibold text-neutral-950 tabular-nums text-sm">
                      {activeVehicle.dimensions.turningDiameterFt.toFixed(1)} ft
                    </span>
                  </div>
                </div>
              </div>

              {/* Factory OEM Paint Codes for this Vehicle */}
              <div className="px-5 pb-5">
                <p className="text-xs font-mono text-neutral-500 mb-2">
                  Factory OEM Paint Codes (click to load in Paint Booth &amp; 3D View)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {activeVehicle.oemPaintCodes.map((paint) => (
                    <button
                      key={paint.code}
                      type="button"
                      onClick={() =>
                        onApplyOemPaint(paint.code, paint.name, paint.hex, paint.finish)
                      }
                      className="flex items-center gap-2.5 p-2.5 bg-white border border-neutral-200 hover:border-neutral-900 rounded-md text-left transition-colors cursor-pointer"
                    >
                      <span
                        className="w-6 h-6 rounded border border-black/15 shrink-0"
                        style={{ backgroundColor: paint.hex }}
                      />
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-bold text-neutral-950 truncate">
                          {paint.code}
                        </p>
                        <p className="text-[11px] text-neutral-600 truncate">{paint.name}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Similar Comparable Models + Step-by-Step Repair Action Breakdown (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            {/* Step-by-Step Action Breakdown for Damage Area */}
            <div className="border border-neutral-200 rounded-lg overflow-hidden bg-white">
              <div className="px-5 py-3.5 bg-[#F4F6F9] border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-sm font-semibold text-neutral-950 flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-[#D9480F]" />
                    Actions Required: {activeVehicle.damageAreaFocus}
                  </span>
                </div>
                <div className="font-mono text-xs font-semibold text-neutral-900 tabular-nums">
                  {activeVehicle.estimatedRepairAreaSqFt} sq ft ·{' '}
                  {activeVehicle.totalActionManHours.toFixed(1)} Man-Hours
                </div>
              </div>

              <div className="divide-y divide-neutral-200">
                {activeVehicle.repairActions.map((step) => (
                  <div
                    key={step.stepNumber}
                    className="p-4 hover:bg-neutral-50/70 transition-colors"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-xs font-bold text-[#D9480F]">
                          0{step.stepNumber}
                        </span>
                        <h4 className="text-sm font-semibold text-neutral-950">{step.action}</h4>
                      </div>
                      <span className="font-mono text-xs font-semibold text-neutral-950 tabular-nums">
                        {step.manHours.toFixed(1)} man-hrs
                      </span>
                    </div>
                    <p className="text-xs text-neutral-700 leading-relaxed mb-1.5">
                      {step.workRequired}
                    </p>
                    <p className="text-[11px] font-mono text-neutral-500">
                      Area: {step.areaAffected} · Tools/Supplies: {step.toolsAndMaterials}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Similar Comparable Models */}
            <div className="border border-neutral-200 rounded-lg overflow-hidden bg-white">
              <div className="px-5 py-3.5 bg-[#F4F6F9] border-b border-neutral-200 flex items-center justify-between">
                <span className="text-sm font-semibold text-neutral-950 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-neutral-700" />
                  Similar Chassis &amp; Dimension Models
                </span>
                <span className="text-xs font-mono text-neutral-500">Cross-Reference Serials</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-neutral-200 bg-neutral-50 font-mono text-neutral-500">
                      <th className="py-2.5 px-4 font-medium">Similar Model</th>
                      <th className="py-2.5 px-4 font-medium">Serial Prefix</th>
                      <th className="py-2.5 px-4 font-medium text-right">L × W</th>
                      <th className="py-2.5 px-4 font-medium text-right">Wheel Ø</th>
                      <th className="py-2.5 px-4 font-medium">Fitment &amp; Repair Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {activeVehicle.similarModels.map((sim, i) => (
                      <tr key={i} className="hover:bg-neutral-50">
                        <td className="py-3 px-4 font-semibold text-neutral-950 whitespace-nowrap">
                          {sim.yearRange} {sim.makeModel}
                        </td>
                        <td className="py-3 px-4 font-mono text-blue-900 font-semibold">
                          {sim.serialPrefix}
                        </td>
                        <td className="py-3 px-4 font-mono text-right tabular-nums text-neutral-700 whitespace-nowrap">
                          {fmtDim(sim.lengthMm)} × {fmtDim(sim.widthMm)}
                        </td>
                        <td className="py-3 px-4 font-mono text-right tabular-nums text-neutral-950 whitespace-nowrap">
                          {sim.wheelDiameterIn}&quot;
                        </td>
                        <td className="py-3 px-4 text-neutral-600">{sim.chassisNotes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* Dedicated Recreational Vehicle (RV) Manufacturer Reference Directory */}
        {showRvDirectory && (
          <div className="mt-10 border border-neutral-300 rounded-lg overflow-hidden bg-white">
            <div className="px-5 py-4 bg-[#111315] text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-amber-400 flex items-center gap-1.5">
                  <Caravan className="w-3.5 h-3.5" />
                  North American RV OEM Reference · WMI Serial Prefixes &amp; Body Skins
                </p>
                <h3 className="font-display text-2xl font-bold mt-0.5">
                  Recreational Vehicle Manufacturer Database ({filteredManufacturers.length} OEMs)
                </h3>
              </div>

              <div className="relative w-full md:w-72">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={mfrSearch}
                  onChange={(e) => setMfrSearch(e.target.value)}
                  placeholder="Filter RV maker, WMI, parent, or state..."
                  className="w-full pl-8 pr-3 py-2 text-xs bg-[#1C2026] border border-neutral-700 rounded-md text-white placeholder:text-neutral-500 focus:outline-none focus:border-white"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs min-w-[960px]">
                <thead>
                  <tr className="border-b border-neutral-200 bg-[#F4F6F9] font-mono text-neutral-600">
                    <th className="py-3 px-4 font-semibold">Manufacturer / HQ</th>
                    <th className="py-3 px-4 font-semibold">WMI Serial Prefixes</th>
                    <th className="py-3 px-4 font-semibold">RV Classes Built</th>
                    <th className="py-3 px-4 font-semibold">Sidewall &amp; Roof Skin</th>
                    <th className="py-3 px-4 font-semibold">Paint System &amp; Code Tag</th>
                    <th className="py-3 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {filteredManufacturers.map((mfr) => {
                    const linkedRecord = mfr.flagshipRecordId
                      ? records.find((r) => r.id === mfr.flagshipRecordId)
                      : undefined;
                    return (
                      <tr key={mfr.id} className="hover:bg-neutral-50 align-top">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-neutral-950">{mfr.name}</p>
                          <p className="text-[11px] text-neutral-500 mt-0.5">
                            {mfr.headquarters} · Est. {mfr.foundedYear}
                          </p>
                          <p className="text-[10px] font-mono text-neutral-400 mt-0.5">
                            Group: {mfr.parentGroup}
                          </p>
                        </td>
                        <td className="py-3 px-4 font-mono text-blue-900 font-semibold">
                          {mfr.wmiPrefixes.join(' · ')}
                        </td>
                        <td className="py-3 px-4 text-neutral-700">
                          {mfr.classesBuilt.join(' · ')}
                        </td>
                        <td className="py-3 px-4 text-neutral-700 max-w-[240px]">
                          <p>{mfr.sidewallConstruction}</p>
                          <p className="text-[11px] text-neutral-500 mt-0.5">
                            Roof: {mfr.roofConstruction}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-neutral-700 max-w-[240px]">
                          <p>{mfr.paintSystem}</p>
                          <p className="text-[11px] text-neutral-500 mt-0.5">
                            Tag: {mfr.paintCodeLocation}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {linkedRecord ? (
                            <button
                              type="button"
                              onClick={() => handleSelectRecord(linkedRecord)}
                              className="px-2.5 py-1.5 text-[11px] font-semibold bg-neutral-950 hover:bg-neutral-800 text-white rounded cursor-pointer transition-colors"
                            >
                              Load {linkedRecord.model}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                const q = `2024 ${mfr.name} flagship motorhome`;
                                setQuery(q);
                                handleSearch(q);
                              }}
                              className="px-2.5 py-1.5 text-[11px] font-semibold bg-neutral-100 hover:bg-neutral-200 text-neutral-900 border border-neutral-300 rounded cursor-pointer transition-colors"
                            >
                              Live VIN / Spec Lookup
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredManufacturers.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-neutral-500">
                        No RV manufacturers match that filter. Clear search or switch RV class to All.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
