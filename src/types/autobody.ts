export type DamageSeverity = 'Minor Cosmetic' | 'Moderate Panel' | 'Severe Structural';

export interface DamageZone {
  id: string;
  zoneName: string;
  damageType: string;
  causeSummary: string;
  impactVector: string;
  severity: DamageSeverity;
  repairStrategy: string;
  laborHours: number;
  box2d: [number, number, number, number]; // [ymin, xmin, ymax, xmax] normalized 0-1000
}

export interface RepairStage {
  stageNumber: number;
  stageName: string;
  durationHours: number;
  manHours: number;
  dayRange: string;
  description: string;
  technicianRole: string;
}

export interface PaintDryingSpecs {
  primerCureTime: string;
  basecoatFlashTime: string;
  clearcoatFlashBetweenCoats: string;
  clearcoatDustFreeTime: string;
  boothBakeCycle: string;
  ambientAirDryTime: string;
  polishAndReassemblyReady: string;
  fullCureWashSafeDays: string;
}

export type MaterialCategory =
  | 'Body & Filler'
  | 'Abrasives & Masking'
  | 'Coatings & Chemistry'
  | 'Hardware & Clips';

export interface MaterialItem {
  id: string;
  category: MaterialCategory;
  name: string;
  specification: string;
  quantity: number;
  unit: string;
  notes: string;
}

export interface DamageAnalysisResult {
  vehicleSummary: string;
  detectedVehicleName?: string;
  detectedVehicleChassis?: 'coupe' | 'sedan' | 'suv';
  detectedPaintColor: string;
  detectedPaintHex?: string;
  vehicleBox2d?: [number, number, number, number]; // [ymin, xmin, ymax, xmax] 0-1000
  vehicleOutline?: Array<{ x: number; y: number }>; // 0-1000 outer contour points
  overallSeverity: DamageSeverity;
  totalLaborHours: number;
  bodyManHours: number;
  paintManHours: number;
  mechanicalManHours: number;
  estimatedShopDays: string;
  paintDryingSpecs: PaintDryingSpecs;
  damageZones: DamageZone[];
  repairStages: RepairStage[];
  materials: MaterialItem[];
  paintBoothRecommendation: {
    suggestedColorName: string;
    suggestedFinish: FinishType;
    prepNotes: string;
  };
}

export type FinishType = 'Gloss Metallic' | 'Tri-Coat Pearl' | 'Satin Matte' | 'Solid Clearcoat';

export interface PaintFormulaToner {
  tonerName: string;
  percentage: number;
  gramsPerLiter: number;
}

export interface PaintFormulaResult {
  paintCode: string;
  sealerShade: string;
  basecoatProtocol: string;
  clearcoatSpec: string;
  bakeCycle: string;
  basecoatDryMinutes: string;
  clearcoatTackFreeMinutes: string;
  airDryHours: string;
  polishReadyWindow: string;
  washSafeCureDays: string;
  estimatedBoothHours: number;
  estimatedPaintManHours: number;
  tonerMix: PaintFormulaToner[];
  customerFinishSummary: string;
}

export interface BoothColorPreset {
  id: string;
  name: string;
  code: string;
  hex: string;
  finish: FinishType;
  metallicFlake: number; // 0 to 1
  clearcoatGloss: number; // 0 to 1
  description: string;
}

export interface VehicleDimensions {
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  wheelbaseMm: number;
  frontTrackMm: number;
  rearTrackMm: number;
  wheelDiameterIn: number;
  tireOuterDiameterMm: number;
  turningDiameterFt: number;
  groundClearanceMm: number;
}

export interface RepairActionStep {
  stepNumber: number;
  action: string;
  areaAffected: string;
  workRequired: string;
  manHours: number;
  toolsAndMaterials: string;
}

export interface SimilarVehicleRef {
  yearRange: string;
  makeModel: string;
  serialPrefix: string;
  lengthMm: number;
  widthMm: number;
  wheelDiameterIn: number;
  chassisNotes: string;
}

export type RvClassType =
  | 'Class A Gas'
  | 'Class A Diesel'
  | 'Class B Van'
  | 'Class C Motorhome'
  | 'Fifth Wheel'
  | 'Travel Trailer';

export interface RvSpecificSpecs {
  rvClass: RvClassType;
  parentGroup: string;
  baseChassis: string;
  sidewallMaterial: string;
  roofMembrane: string;
  slideOuts: number;
  gvwrLbs: number;
  paintSystem: string;
}

export interface RvManufacturerProfile {
  id: string;
  name: string;
  parentGroup: string;
  headquarters: string;
  foundedYear: number;
  wmiPrefixes: string[];
  classesBuilt: RvClassType[];
  sidewallConstruction: string;
  roofConstruction: string;
  paintSystem: string;
  paintCodeLocation: string;
  flagshipRecordId?: string;
}

export type VehicleCategory = 'auto' | 'rv' | 'motorcycle' | 'boat';

export type MotorcycleStyleType =
  | 'Cruiser / Touring'
  | 'Sportbike'
  | 'Naked / Street'
  | 'Adventure / Dual-Sport'
  | 'Scooter / Moped';

export interface MotorcycleSpecificSpecs {
  bikeStyle: MotorcycleStyleType;
  displacementCc: number;
  frameMaterial: string;
  fairingMaterial: string;
  tankMaterial: string;
  seatHeightIn: number;
  wetWeightLbs: number;
  paintSystem: string;
}

export interface MotorcycleManufacturerProfile {
  id: string;
  name: string;
  country: string;
  wmiPrefixes: string[];
  stylesBuilt: MotorcycleStyleType[];
  bodyworkMaterial: string;
  paintSystem: string;
  vinLocation: string;
  flagshipRecordId?: string;
}

export type BoatHullType =
  | 'Cruiser / Express'
  | 'Center Console'
  | 'Wake / Towboat'
  | 'Bowrider / Jet'
  | 'Dual Console';

export interface BoatSpecificSpecs {
  hullType: BoatHullType;
  micCode: string; // 3-letter USCG Manufacturer Identification Code
  hullMaterial: string;
  gelcoatSpec: string;
  draftIn: number;
  deadriseDeg: number;
  dryWeightLbs: number;
  propulsion: string;
}

export interface BoatManufacturerProfile {
  id: string;
  name: string;
  headquarters: string;
  micPrefixes: string[];
  hullTypes: BoatHullType[];
  hullConstruction: string;
  finishSystem: string;
  hinLocation: string;
  flagshipRecordId?: string;
}

export interface VehicleDatabaseRecord {
  id: string;
  vinExample: string;
  serialPrefix: string;
  year: number;
  make: string;
  model: string;
  trim: string;
  vehicleCategory?: VehicleCategory;
  chassisType: 'coupe' | 'sedan' | 'suv';
  bodyMaterial: string;
  dimensions: VehicleDimensions;
  rvSpecs?: RvSpecificSpecs;
  motoSpecs?: MotorcycleSpecificSpecs;
  boatSpecs?: BoatSpecificSpecs;
  oemPaintCodes: Array<{
    code: string;
    name: string;
    hex: string;
    finish: FinishType;
  }>;
  similarModels: SimilarVehicleRef[];
  defaultRepairActions: RepairActionStep[];
}

export interface VinLookupResult {
  source: 'database' | 'nhtsa-ai';
  queriedInput: string;
  vinDecoded: string;
  year: number;
  make: string;
  model: string;
  trim: string;
  vehicleCategory?: VehicleCategory;
  chassisType: 'coupe' | 'sedan' | 'suv';
  bodyMaterial: string;
  dimensions: VehicleDimensions;
  rvSpecs?: RvSpecificSpecs;
  motoSpecs?: MotorcycleSpecificSpecs;
  boatSpecs?: BoatSpecificSpecs;
  oemPaintCodes: Array<{
    code: string;
    name: string;
    hex: string;
    finish: FinishType;
  }>;
  similarModels: SimilarVehicleRef[];
  damageAreaFocus: string;
  estimatedRepairAreaSqFt: number;
  repairActions: RepairActionStep[];
  totalActionManHours: number;
}

export interface ResolvedPaintCode {
  code: string;
  manufacturer: string;
  name: string;
  hex: string;
  finish: FinishType;
  metallicFlake: number;
  clearcoatGloss: number;
  sealerShade: string;
  notes: string;
}

