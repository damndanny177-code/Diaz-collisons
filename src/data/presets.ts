import type { BoothColorPreset, FinishType } from '../types/autobody';

export interface DamagePreset {
  id: string;
  label: string;
  location: string;
  imageUrl: string;
  vehicleHint: string;
}

export interface WorkbenchExample {
  id: string;
  title: string;
  vehicleName: string;
  chassis: 'coupe' | 'sedan' | 'suv';
  imageUrl: string;
  paintName: string;
  paintCode: string;
  paintHex: string;
  finish: FinishType;
  scopeSummary: string;
  vehicleHint: string;
  estHours: string;
  cycleDays: string;
}

export const EMPTY_WHITE_BOOTH_IMAGE =
  '/src/assets/images/empty_white_spray_booth_1797227807867.jpg';

export const HERO_BOOTH_IMAGE = EMPTY_WHITE_BOOTH_IMAGE;

export const WORKBENCH_EXAMPLES: WorkbenchExample[] = [
  {
    id: 'amg-sedan-refinish',
    title: 'AMG Sedan Booth Refinish',
    vehicleName: '2024 Mercedes-AMG E63 S',
    chassis: 'sedan',
    imageUrl: '/src/assets/images/studio_sedan_front34_1797227096686.jpg',
    paintName: 'Midnight Sapphire',
    paintCode: 'C1M-42',
    paintHex: '#193B6E',
    finish: 'Gloss Metallic',
    scopeSummary: 'Aluminum front fender straighten, 2K epoxy seal & metallic blend across driver door.',
    vehicleHint: '2024 Mercedes-AMG E63 S silver 4-door sport sedan parked in spray booth.',
    estHours: '11.5 hrs',
    cycleDays: '2 Days',
  },
  {
    id: 'rangerover-suv-impact',
    title: 'Range Rover SUV Booth',
    vehicleName: '2024 Land Rover Range Rover Sport',
    chassis: 'suv',
    imageUrl: '/src/assets/images/studio_suv_front34_1797227096804.jpg',
    paintName: 'Emerald Heritage',
    paintCode: 'HAF-88',
    paintHex: '#134A38',
    finish: 'Gloss Metallic',
    scopeSummary: 'Lower bumper cover plastic repair, ADAS sensor calibration & two-stage metallic match.',
    vehicleHint: '2024 Range Rover Sport silver SUV front left bumper corner and wheel arch.',
    estHours: '16.0 hrs',
    cycleDays: '3 Days',
  },
  {
    id: 'bumper-scrape',
    title: 'Front Bumper & Arch Scrape',
    vehicleName: '2023 Touring Sedan',
    chassis: 'sedan',
    imageUrl: '/src/assets/images/damage_sample_bumper_1796365823476.jpg',
    paintName: 'Nardo Architectural Gray',
    paintCode: 'LY7C',
    paintHex: '#6D737B',
    finish: 'Solid Clearcoat',
    scopeSummary: 'Heat-formed fascia straightening, P180 feather sand & flexible urethane clearcoat.',
    vehicleHint: 'Silver-gray modern sedan front left bumper corner and fender wheel arch.',
    estHours: '8.5 hrs',
    cycleDays: '1–2 Days',
  },
  {
    id: 'door-sideswipe',
    title: 'Rear Door Side-Swipe',
    vehicleName: '2023 Utility SUV',
    chassis: 'suv',
    imageUrl: '/src/assets/images/damage_sample_door_1796365824042.jpg',
    paintName: 'Corsa Vermilion',
    paintCode: 'MC-304',
    paintHex: '#C8281E',
    finish: 'Solid Clearcoat',
    scopeSummary: 'Door skin stud pull, 2K Bondo contour block-sand & adjacent quarter panel blend.',
    vehicleHint: 'Dark navy-blue SUV rear passenger door and quarter panel side-swipe.',
    estHours: '13.5 hrs',
    cycleDays: '2–3 Days',
  },
];

export const DAMAGE_PRESETS: DamagePreset[] = [
  {
    id: 'bumper-scrape',
    label: 'Front Bumper & Fender Arch',
    location: 'Left Front Quarter · Silver Sedan',
    imageUrl: '/src/assets/images/damage_sample_bumper_1796365823476.jpg',
    vehicleHint: 'Silver-gray modern sedan front left bumper corner and fender wheel arch.',
  },
  {
    id: 'door-sideswipe',
    label: 'Rear Door Side-Swipe',
    location: 'Left Side Bodyline · Navy SUV',
    imageUrl: '/src/assets/images/damage_sample_door_1796365824042.jpg',
    vehicleHint: 'Dark navy-blue SUV rear passenger door and quarter panel side-swipe.',
  },
  {
    id: 'hood-hail',
    label: 'Hood Hail & Chipped Primer',
    location: 'Front Hood & Fender · Pearl Coupe',
    imageUrl: '/src/assets/images/damage_sample_hood_1796365824682.jpg',
    vehicleHint: 'Pearl-white coupe hood and right fender edge with hail dimples and flaking paint.',
  },
];

export const BOOTH_COLORS: BoothColorPreset[] = [
  {
    id: 'vermilion-red',
    name: 'Corsa Vermilion',
    code: 'MC-304',
    hex: '#C8281E',
    finish: 'Solid Clearcoat',
    metallicFlake: 0.15,
    clearcoatGloss: 0.95,
    description: 'High-chroma motorsport red sealed under dual-stage glamour clearcoat.',
  },
  {
    id: 'nardo-slate',
    name: 'Nardo Architectural Gray',
    code: 'LY7C',
    hex: '#6D737B',
    finish: 'Solid Clearcoat',
    metallicFlake: 0.1,
    clearcoatGloss: 0.9,
    description: 'Flat-pigment limestone gray with deep wet-look urethane clearcoat.',
  },
  {
    id: 'british-racing',
    name: 'Emerald Heritage',
    code: 'HAF-88',
    hex: '#134A38',
    finish: 'Gloss Metallic',
    metallicFlake: 0.65,
    clearcoatGloss: 0.95,
    description: 'Deep forest emerald loaded with fine aluminum metallic flake.',
  },
  {
    id: 'midnight-sapphire',
    name: 'Midnight Sapphire',
    code: 'C1M-42',
    hex: '#193B6E',
    finish: 'Gloss Metallic',
    metallicFlake: 0.72,
    clearcoatGloss: 0.96,
    description: 'Cobalt-deep metallic blue shifting toward royal indigo along body creases.',
  },
  {
    id: 'frozen-bronze',
    name: 'Satin Burnished Copper',
    code: 'BZ-209',
    hex: '#9A4E27',
    finish: 'Satin Matte',
    metallicFlake: 0.55,
    clearcoatGloss: 0.35,
    description: 'Warm bronze metallic base capped with low-sheen 2K matte clear.',
  },
  {
    id: 'obsidian-black',
    name: 'Obsidian Jet',
    code: '040-Jet',
    hex: '#1F2329',
    finish: 'Gloss Metallic',
    metallicFlake: 0.4,
    clearcoatGloss: 1.0,
    description: 'Piano-deep charcoal-black with subtle micro-graphite depth.',
  },
  {
    id: 'pearl-champagne',
    name: 'Titanium Champagne Pearl',
    code: 'PC-114',
    hex: '#B8AD9B',
    finish: 'Tri-Coat Pearl',
    metallicFlake: 0.6,
    clearcoatGloss: 0.92,
    description: 'Three-stage mica pearl over warm silver groundcoat.',
  },
  {
    id: 'signal-amber',
    name: 'Solaris Ochre',
    code: 'SA-710',
    hex: '#D47A17',
    finish: 'Tri-Coat Pearl',
    metallicFlake: 0.5,
    clearcoatGloss: 0.94,
    description: 'Rich amber-gold pearl designed to highlight sculpted fender lines.',
  },
];

export type CarPanelId =
  | 'frontBumper'
  | 'hood'
  | 'frontFender'
  | 'frontDoor'
  | 'rearQuarter'
  | 'roof'
  | 'rearBumper';

export interface PanelRegionZone {
  id: CarPanelId;
  label: string;
  region: [number, number, number, number];
  surroundingBlendIds: CarPanelId[];
}

export interface BoothVehicleTemplate {
  id: 'coupe' | 'suv';
  label: string;
  subtitle: string;
  imageUrl: string;
  bodyPolygon: [number, number][];
  exclusions: [number, number][][];
  wheelEllipses: [number, number, number, number][];
  panelRegions: PanelRegionZone[];
}

export const BOOTH_VEHICLES: BoothVehicleTemplate[] = [
  {
    id: 'coupe',
    label: 'Sport Coupe',
    subtitle: '2-Door Performance Chassis',
    imageUrl: '/src/assets/images/booth_coupe_studio_1796365825170.jpg',
    bodyPolygon: [
      [0.152, 0.55],
      [0.16, 0.48],
      [0.22, 0.42],
      [0.305, 0.30],
      [0.375, 0.285],
      [0.445, 0.295],
      [0.57, 0.415],
      [0.74, 0.435],
      [0.83, 0.485],
      [0.86, 0.56],
      [0.86, 0.675],
      [0.83, 0.725],
      [0.64, 0.73],
      [0.48, 0.725],
      [0.24, 0.68],
      [0.155, 0.64],
    ],
    exclusions: [
      [
        [0.23, 0.405],
        [0.32, 0.31],
        [0.425, 0.305],
        [0.41, 0.435],
        [0.23, 0.405],
      ],
      [
        [0.435, 0.305],
        [0.575, 0.425],
        [0.445, 0.43],
      ],
      [
        [0.59, 0.50],
        [0.735, 0.495],
        [0.73, 0.56],
        [0.605, 0.565],
      ],
      [
        [0.75, 0.505],
        [0.848, 0.505],
        [0.848, 0.585],
        [0.752, 0.585],
      ],
    ],
    wheelEllipses: [
      [0.552, 0.68, 0.088, 0.16],
      [0.202, 0.615, 0.055, 0.12],
    ],
    panelRegions: [
      {
        id: 'frontBumper',
        label: 'Front Bumper Fascia',
        region: [0.76, 0.61, 0.095, 0.11],
        surroundingBlendIds: ['frontFender', 'hood'],
      },
      {
        id: 'hood',
        label: 'Hood Panel',
        region: [0.69, 0.46, 0.12, 0.055],
        surroundingBlendIds: ['frontFender', 'frontBumper'],
      },
      {
        id: 'frontFender',
        label: 'Front Fender & Arch',
        region: [0.56, 0.52, 0.09, 0.095],
        surroundingBlendIds: ['frontBumper', 'hood', 'frontDoor'],
      },
      {
        id: 'frontDoor',
        label: 'Side Door & Rocker',
        region: [0.38, 0.55, 0.11, 0.115],
        surroundingBlendIds: ['frontFender', 'rearQuarter'],
      },
      {
        id: 'rearQuarter',
        label: 'Rear Quarter Panel',
        region: [0.22, 0.49, 0.065, 0.09],
        surroundingBlendIds: ['frontDoor', 'rearBumper', 'roof'],
      },
      {
        id: 'roof',
        label: 'Roof & A/C-Pillar Rail',
        region: [0.34, 0.305, 0.11, 0.032],
        surroundingBlendIds: ['rearQuarter'],
      },
      {
        id: 'rearBumper',
        label: 'Rear Bumper Corner',
        region: [0.165, 0.57, 0.038, 0.08],
        surroundingBlendIds: ['rearQuarter'],
      },
    ],
  },
  {
    id: 'suv',
    label: 'Performance SUV',
    subtitle: '5-Door Utility Chassis',
    imageUrl: '/src/assets/images/booth_suv_studio_1796365825515.jpg',
    bodyPolygon: [
      [0.152, 0.56],
      [0.16, 0.47],
      [0.33, 0.405],
      [0.42, 0.335],
      [0.55, 0.28],
      [0.70, 0.28],
      [0.81, 0.36],
      [0.855, 0.53],
      [0.85, 0.67],
      [0.74, 0.725],
      [0.54, 0.735],
      [0.36, 0.725],
      [0.16, 0.68],
    ],
    exclusions: [
      [
        [0.36, 0.405],
        [0.475, 0.295],
        [0.58, 0.295],
        [0.54, 0.42],
      ],
      [
        [0.56, 0.42],
        [0.595, 0.295],
        [0.76, 0.305],
        [0.805, 0.415],
      ],
      [
        [0.28, 0.455],
        [0.405, 0.44],
        [0.405, 0.495],
        [0.285, 0.505],
      ],
      [
        [0.16, 0.52],
        [0.355, 0.525],
        [0.355, 0.63],
        [0.165, 0.625],
      ],
    ],
    wheelEllipses: [
      [0.465, 0.685, 0.088, 0.165],
      [0.798, 0.655, 0.062, 0.135],
    ],
    panelRegions: [
      {
        id: 'frontBumper',
        label: 'Front Bumper Fascia',
        region: [0.24, 0.59, 0.095, 0.105],
        surroundingBlendIds: ['frontFender', 'hood'],
      },
      {
        id: 'hood',
        label: 'Hood Panel',
        region: [0.30, 0.43, 0.115, 0.055],
        surroundingBlendIds: ['frontFender', 'frontBumper'],
      },
      {
        id: 'frontFender',
        label: 'Front Fender & Arch',
        region: [0.46, 0.52, 0.085, 0.09],
        surroundingBlendIds: ['frontBumper', 'hood', 'frontDoor'],
      },
      {
        id: 'frontDoor',
        label: 'Front & Rear Doors',
        region: [0.64, 0.53, 0.11, 0.125],
        surroundingBlendIds: ['frontFender', 'rearQuarter'],
      },
      {
        id: 'rearQuarter',
        label: 'Rear Quarter Panel',
        region: [0.78, 0.49, 0.065, 0.095],
        surroundingBlendIds: ['frontDoor', 'rearBumper', 'roof'],
      },
      {
        id: 'roof',
        label: 'Roof & Cant Rail',
        region: [0.60, 0.295, 0.125, 0.03],
        surroundingBlendIds: ['rearQuarter'],
      },
      {
        id: 'rearBumper',
        label: 'Rear Bumper Corner',
        region: [0.835, 0.58, 0.032, 0.08],
        surroundingBlendIds: ['rearQuarter'],
      },
    ],
  },
];
