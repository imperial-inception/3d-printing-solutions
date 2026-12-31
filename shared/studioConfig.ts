// Single source of truth for 3D Printing Solutions (Devanahalli, North Bengaluru).
// Edit your studio name, phone/WhatsApp, UPI ID, materials, and rates right here!

export interface MaterialOption {
  id: string;
  name: string;
  shortTag: string;
  category: 'Standard' | 'Functional' | 'Engineering' | 'Flexible';
  pricePerGramInr: number;
  densityGPerCm3: number;
  heatResistanceC: number;
  outdoorSafe: boolean;
  description: string;
  bestFor: string;
  spoolCostInrPerKg: number;
}

export interface FilamentColor {
  id: string;
  name: string;
  hex: string;
  finish: 'Matte' | 'Satin' | 'Gloss' | 'CF-Weave';
}

export interface LayerHeightOption {
  id: string;
  label: string;
  mm: number;
  speedFactor: number; // multiplier on print time
  qualityNote: string;
}

export interface InfillOption {
  percent: number;
  label: string;
  weightFactor: number; // effective solid fill ratio (shells + infill)
  strengthNote: string;
}

export interface DeliveryOption {
  id: 'pickup' | 'porter_north_blr' | 'courier_india';
  label: string;
  feeInr: number;
  eta: string;
  note: string;
}

export const STUDIO_CONFIG = {
  brandName: '3D Printing Solutions',
  tagline: 'Pan-India Precision 3D Printing, Instant 3D Builder & AI Idea-to-CAD Studio',
  locationShort: 'Pan-India Shipping • Bengaluru Studio',
  locationDetail:
    'Shipping across all of India (Bluedart / DTDC / Delhivery) • Express Same-Day Pickup & Porter from Devanahalli, North Bengaluru',
  serviceRadiusAreas: [
    'Pan-India Express Air Courier',
    'Bengaluru (Same-Day Porter)',
    'Devanahalli & KIADB Aerospace Park',
    'Mumbai & Pune',
    'Delhi NCR',
    'Hyderabad & Chennai',
    'Kochi, Ahmedabad & Kolkata',
    'Tier-2 & Tier-3 Pin Codes',
  ],
  nearbyColleges: [
    'NCET (Devanahalli)',
    'REVA University',
    'Sir MVIT',
    'Presidency University',
    'NMIT',
    'BMSIT',
    'GITAM Bengaluru',
  ],
  printer: {
    model: 'Bambu Lab P2S',
    type: 'Enclosed High-Speed CoreXY',
    buildVolumeMm: { x: 256, y: 256, z: 256 },
    nozzle: '0.4 mm Hardened Steel (0.2 / 0.6 / 0.8 mm supported)',
    maxHotendC: 300,
    maxBedC: 110,
    colorMode: 'Single-Color Precision + Pause-at-Layer 2-Tone Text/Logos',
    filtration: 'Enclosed chamber + activated carbon filter',
    bescomRateInrPerKwh: 8.5,
    avgPowerWatts: 135,
  },
  contact: {
    // Overridden at runtime by .env STUDIO_WHATSAPP and STUDIO_UPI_ID if set
    defaultWhatsappDigits: '919999999999',
    defaultUpiId: 'yourname@upi',
    hours: 'Mon–Sun, 9:00 AM – 9:00 PM IST',
  },
  pricing: {
    minimumOrderInr: 200,
    freeShippingThresholdInr: 1500,
    machineRateInrPerHour: 45,
    setupHandlingInr: 40,
    layerSwapTwoToneFeeInr: 80,
    batchDiscounts: [
      { minQty: 25, discountPct: 20, label: '20% batch discount (25+ pcs)' },
      { minQty: 10, discountPct: 10, label: '10% batch discount (10+ pcs)' },
      { minQty: 5, discountPct: 5, label: '5% multi-unit discount (5+ pcs)' },
    ],
    cadTiers: {
      simple: { label: 'Simple Bracket / Knob / Stand', minInr: 300, maxInr: 600 },
      medium: { label: 'Custom Enclosure / Mechanical Mount', minInr: 600, maxInr: 1200 },
      complex: { label: 'Multi-Part Assembly / Reverse Engineering', minInr: 1200, maxInr: 2500 },
    },
  },
} as const;

export const MATERIALS: MaterialOption[] = [
  {
    id: 'pla',
    name: 'PLA / Matte PLA',
    shortTag: 'Most Popular',
    category: 'Standard',
    pricePerGramInr: 6,
    densityGPerCm3: 1.24,
    heatResistanceC: 55,
    outdoorSafe: false,
    description: 'Crisp detail, clean matte finish, affordable rapid prototypes & indoor items.',
    bestFor: 'Visual prototypes, desk organizers, lithophanes, architectural models, college projects',
    spoolCostInrPerKg: 1100,
  },
  {
    id: 'pla_plus',
    name: 'PLA+ Tough',
    shortTag: 'Extra Tough',
    category: 'Standard',
    pricePerGramInr: 8,
    densityGPerCm3: 1.24,
    heatResistanceC: 60,
    outdoorSafe: false,
    description: 'Higher impact strength than standard PLA with smooth P2S surface finish.',
    bestFor: 'Sturdy enclosures, cosplay props, robust student robotics frames, gifts',
    spoolCostInrPerKg: 1450,
  },
  {
    id: 'petg',
    name: 'PETG',
    shortTag: 'Functional All-Rounder',
    category: 'Functional',
    pricePerGramInr: 9,
    densityGPerCm3: 1.27,
    heatResistanceC: 75,
    outdoorSafe: true,
    description: 'Water-resistant, tougher, slight flex before breaking, great chemical resistance.',
    bestFor: 'Appliance spare parts, brackets, outdoor mounts, kitchen/bathroom fixtures, robot parts',
    spoolCostInrPerKg: 1500,
  },
  {
    id: 'abs',
    name: 'ABS (Enclosed P2S)',
    shortTag: 'Heat & Mechanical',
    category: 'Engineering',
    pricePerGramInr: 11,
    densityGPerCm3: 1.05,
    heatResistanceC: 95,
    outdoorSafe: false,
    description: 'Printed warp-free inside our enclosed Bambu P2S chamber. Strong, light, heat-resistant.',
    bestFor: 'Electronics enclosures, car interior parts, functional jigs, industrial fixtures',
    spoolCostInrPerKg: 1650,
  },
  {
    id: 'asa',
    name: 'ASA (UV & Weatherproof)',
    shortTag: 'Outdoor / Drone',
    category: 'Engineering',
    pricePerGramInr: 14,
    densityGPerCm3: 1.07,
    heatResistanceC: 98,
    outdoorSafe: true,
    description: 'Like ABS with built-in UV & sun resistance—will not yellow or turn brittle outdoors.',
    bestFor: 'Outdoor CCTV/sensor housings, automotive trim, solar/weather stations, UAV covers',
    spoolCostInrPerKg: 2300,
  },
  {
    id: 'tpu',
    name: 'TPU 95A (Flexible)',
    shortTag: 'Rubber-Like',
    category: 'Flexible',
    pricePerGramInr: 14,
    densityGPerCm3: 1.21,
    heatResistanceC: 70,
    outdoorSafe: true,
    description: 'Shock-absorbing, flexible elastomer ideal for impact protection and vibration damping.',
    bestFor: 'FPV drone camera mounts, bumpers, gaskets, cable strain reliefs, protective sleeves',
    spoolCostInrPerKg: 2200,
  },
  {
    id: 'petg_cf',
    name: 'PETG-CF (Carbon Fiber)',
    shortTag: 'Stiff Matte Finish',
    category: 'Engineering',
    pricePerGramInr: 18,
    densityGPerCm3: 1.29,
    heatResistanceC: 80,
    outdoorSafe: true,
    description: 'Carbon-fiber reinforced PETG printed with hardened steel nozzle. Ultra-stiff, hides layer lines.',
    bestFor: 'Aerospace/drone structural mounts, pro hardware housings, stiff robotics links',
    spoolCostInrPerKg: 3200,
  },
  {
    id: 'pa_cf',
    name: 'PA-CF (Nylon Carbon Fiber)',
    shortTag: 'Aerospace Grade',
    category: 'Engineering',
    pricePerGramInr: 28,
    densityGPerCm3: 1.18,
    heatResistanceC: 120,
    outdoorSafe: true,
    description: 'High-strength, high-temp composite nylon for end-use mechanical & aerospace tooling.',
    bestFor: 'Heavy-duty jigs, gears, motor mounts, high-heat brackets, industrial prototypes',
    spoolCostInrPerKg: 6500,
  },
];

export const FILAMENT_COLORS: FilamentColor[] = [
  { id: 'matte_black', name: 'Matte Black', hex: '#1f2328', finish: 'Matte' },
  { id: 'ash_grey', name: 'Industrial Grey', hex: '#6b7280', finish: 'Matte' },
  { id: 'arctic_white', name: 'Arctic White', hex: '#f3f4f6', finish: 'Matte' },
  { id: 'bambu_emerald', name: 'Signal Emerald', hex: '#10b981', finish: 'Satin' },
  { id: 'forge_amber', name: 'Safety Orange', hex: '#f59e0b', finish: 'Satin' },
  { id: 'cobalt_blue', name: 'Cobalt Blue', hex: '#2563eb', finish: 'Satin' },
  { id: 'crimson_red', name: 'Crimson Red', hex: '#dc2626', finish: 'Satin' },
  { id: 'cf_graphite', name: 'Carbon Graphite', hex: '#2d3138', finish: 'CF-Weave' },
];

export const LAYER_HEIGHTS: LayerHeightOption[] = [
  {
    id: 'fine',
    label: '0.12 mm — Fine Detail',
    mm: 0.12,
    speedFactor: 1.45,
    qualityNote: 'Smoothest curves & small text (slower print)',
  },
  {
    id: 'standard',
    label: '0.20 mm — Standard P2S',
    mm: 0.2,
    speedFactor: 1.0,
    qualityNote: 'Best balance of speed, strength & clean finish',
  },
  {
    id: 'draft',
    label: '0.28 mm — Fast Structural',
    mm: 0.28,
    speedFactor: 0.78,
    qualityNote: 'Fastest turnaround for large functional fixtures',
  },
];

export const INFILL_OPTIONS: InfillOption[] = [
  { percent: 15, label: '15% — Light / Display', weightFactor: 0.34, strengthNote: 'Decor, visual prototypes, light covers' },
  { percent: 25, label: '25% — Standard Functional', weightFactor: 0.44, strengthNote: 'Enclosures, organizers, mounts' },
  { percent: 50, label: '50% — Heavy Duty', weightFactor: 0.64, strengthNote: 'Mechanical brackets, drone parts, jigs' },
  { percent: 100, label: '100% — Solid', weightFactor: 0.98, strengthNote: 'Maximum strength / load-bearing parts' },
];

export const DELIVERY_OPTIONS: DeliveryOption[] = [
  {
    id: 'courier_india',
    label: 'Pan-India Tracked Air Courier (Free ≥ ₹1,500)',
    feeInr: 120,
    eta: '2–4 business days across India',
    note: 'Bluedart / DTDC / Delhivery to any Indian pin code',
  },
  {
    id: 'porter_north_blr',
    label: 'Same-Day Porter / Rapido (Bengaluru)',
    feeInr: 110,
    eta: '2–4 hrs once printed',
    note: 'Express doorstep delivery across Bengaluru',
  },
  {
    id: 'pickup',
    label: 'Self Pickup — Devanahalli Studio (Free)',
    feeInr: 0,
    eta: 'Same-day / Next-day',
    note: 'Zero delivery fee — pick up near Devanahalli / KIA Road',
  },
];

export type OrderStatus = 'new' | 'quoted' | 'printing' | 'ready' | 'completed' | 'cancelled';

export interface FileOrderRecord {
  id: string;
  kind: 'file_order';
  createdAt: string;
  status: OrderStatus;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerOrg?: string;
  fileName: string;
  storedFileName: string;
  fileSizeBytes: number;
  dimensionsMm?: { x: number; y: number; z: number };
  volumeCm3?: number;
  fitsP2S: boolean;
  materialId: string;
  colorId: string;
  layerHeightId: string;
  infillPercent: number;
  twoToneLayerSwap: boolean;
  quantity: number;
  deliveryId: DeliveryOption['id'];
  deliveryAddress?: string;
  notes?: string;
  estimatedWeightGrams?: number;
  estimatedHours?: number;
  estimatedTotalInr: number;
  finalQuoteInr?: number;
  ownerNotes?: string;
  telegramSent?: boolean;
}

export interface CadBrief {
  title: string;
  category: string;
  summary: string;
  useCase: string;
  dimensionsMm: string;
  fitsP2S: boolean;
  environment: string;
  recommendedMaterialId: string;
  recommendedMaterialReason: string;
  colorPreference: string;
  twoToneLayerSwap: boolean;
  quantity: number;
  deadline: string;
  budgetHint: string;
  cadComplexity: 'simple' | 'medium' | 'complex';
  estimatedCadFeeRangeInr: string;
  estimatedPrintRangeInr: string;
  printabilityNotes: string;
  missingQuestions: string[];
  completionPercent: number;
  readyToSubmit: boolean;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  imageUrl?: string;
  timestamp: string;
}

export interface IdeaBriefRecord {
  id: string;
  kind: 'idea_brief';
  createdAt: string;
  status: OrderStatus;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerArea?: string;
  deliveryId: DeliveryOption['id'];
  brief: CadBrief;
  referenceImages: string[]; // relative URLs under /uploads/...
  transcript: ChatTurn[];
  finalQuoteInr?: number;
  ownerNotes?: string;
  telegramSent?: boolean;
}

export type StudioSubmission = FileOrderRecord | IdeaBriefRecord;
