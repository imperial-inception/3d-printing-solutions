import {
  DELIVERY_OPTIONS,
  INFILL_OPTIONS,
  LAYER_HEIGHTS,
  MATERIALS,
  STUDIO_CONFIG,
  type DeliveryOption,
  type FileOrderRecord,
  type IdeaBriefRecord,
} from '../../shared/studioConfig';

export interface QuoteEstimateInput {
  volumeCm3: number;
  surfaceAreaCm2?: number;
  materialId: string;
  layerHeightId: string;
  infillPercent: number;
  twoToneLayerSwap: boolean;
  quantity: number;
  deliveryId: DeliveryOption['id'];
}

export interface QuoteEstimateResult {
  weightPerUnitGrams: number;
  hoursPerUnit: number;
  materialCostPerUnitInr: number;
  machineTimePerUnitInr: number;
  unitPriceInr: number;
  subtotalInr: number;
  discountPct: number;
  discountInr: number;
  twoToneFeeInr: number;
  deliveryFeeInr: number;
  totalInr: number;
  appliedMinimumOrder: boolean;
}

export function estimatePrintQuote(input: QuoteEstimateInput): QuoteEstimateResult {
  const material = MATERIALS.find((m) => m.id === input.materialId) || MATERIALS[0];
  const layer = LAYER_HEIGHTS.find((l) => l.id === input.layerHeightId) || LAYER_HEIGHTS[1];
  const infill =
    INFILL_OPTIONS.find((i) => i.percent === input.infillPercent) || INFILL_OPTIONS[1];
  const delivery =
    DELIVERY_OPTIONS.find((d) => d.id === input.deliveryId) || DELIVERY_OPTIONS[0];
  const qty = Math.max(1, Math.round(input.quantity || 1));

  // Combine thin-shell mass (walls + top/bottom) with internal infill volume
  const shellVolCm3 = input.surfaceAreaCm2 ? Math.min(input.volumeCm3, input.surfaceAreaCm2 * 0.14) : input.volumeCm3 * 0.35;
  const interiorVolCm3 = Math.max(0, input.volumeCm3 - shellVolCm3);
  const effectiveVolCm3 = Math.min(
    input.volumeCm3,
    shellVolCm3 + interiorVolCm3 * (infill.percent / 100)
  );
  // Add ~8% support & brim allowance
  const weightPerUnitGrams = Math.max(
    4,
    Number((effectiveVolCm3 * material.densityGPerCm3 * 1.08).toFixed(1))
  );

  // Bambu Lab P2S is a fast CoreXY (~14–18 cm³/hr effective printed volume at 0.20mm)
  const baseHours = Math.max(0.25, (effectiveVolCm3 / 15.5) * layer.speedFactor);
  const hoursPerUnit = Number(baseHours.toFixed(2));

  const materialCostPerUnitInr = Math.round(weightPerUnitGrams * material.pricePerGramInr);
  const machineTimePerUnitInr = Math.round(
    hoursPerUnit * STUDIO_CONFIG.pricing.machineRateInrPerHour
  );
  const unitPriceInr = materialCostPerUnitInr + machineTimePerUnitInr;

  const rawSubtotal = unitPriceInr * qty + STUDIO_CONFIG.pricing.setupHandlingInr;

  const discountRule = STUDIO_CONFIG.pricing.batchDiscounts.find((d) => qty >= d.minQty);
  const discountPct = discountRule ? discountRule.discountPct : 0;
  const discountInr = Math.round((rawSubtotal * discountPct) / 100);

  const twoToneFeeInr = input.twoToneLayerSwap
    ? STUDIO_CONFIG.pricing.layerSwapTwoToneFeeInr
    : 0;

  const printPartTotal = rawSubtotal - discountInr + twoToneFeeInr;
  const appliedMinimumOrder = printPartTotal < STUDIO_CONFIG.pricing.minimumOrderInr;
  const flooredPrintTotal = Math.max(
    STUDIO_CONFIG.pricing.minimumOrderInr,
    printPartTotal
  );

  const freeShippingUnlocked =
    delivery.id === 'courier_india' &&
    flooredPrintTotal >= STUDIO_CONFIG.pricing.freeShippingThresholdInr;
  const deliveryFeeInr = freeShippingUnlocked ? 0 : delivery.feeInr;

  const totalInr = Math.round(flooredPrintTotal + deliveryFeeInr);

  return {
    weightPerUnitGrams,
    hoursPerUnit,
    materialCostPerUnitInr,
    machineTimePerUnitInr,
    unitPriceInr,
    subtotalInr: rawSubtotal,
    discountPct,
    discountInr,
    twoToneFeeInr,
    deliveryFeeInr,
    totalInr,
    appliedMinimumOrder,
  };
}

export function cleanPhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildOwnerQuoteWhatsAppUrl(
  submission: FileOrderRecord | IdeaBriefRecord,
  upiId: string
): string {
  const phone = cleanPhoneForWhatsApp(submission.customerPhone);
  const price =
    submission.finalQuoteInr ??
    (submission.kind === 'file_order' ? submission.estimatedTotalInr : undefined);

  const lines =
    submission.kind === 'file_order'
      ? [
          `Hi ${submission.customerName}, greetings from *${STUDIO_CONFIG.brandName}*!`,
          `We reviewed your 3D print order *${submission.id}* (\`${submission.fileName}\`).`,
          price ? `✅ *Confirmed Total Quote:* ₹${price}` : '',
          `⏱️ *Turnaround:* Ready on our Bambu Lab P2S in 24–48 hrs.`,
          upiId && upiId !== 'yourname@upi'
            ? `💳 To start printing, please send 50% advance via UPI to *${upiId}* and reply with a screenshot.`
            : `💳 Reply "CONFIRM" and I'll share our UPI QR to start printing right away!`,
        ]
      : [
          `Hi ${submission.customerName}, greetings from *${STUDIO_CONFIG.brandName}*!`,
          `We reviewed your custom idea brief *${submission.id}* (*${submission.brief.title}*).`,
          price
            ? `✅ *Estimated CAD + Bambu P2S Print Total:* ₹${price}`
            : `✅ *Estimated Range:* CAD ${submission.brief.estimatedCadFeeRangeInr} + Print ${submission.brief.estimatedPrintRangeInr}`,
          `Next step: I will model the 3D CAD and send you a screenshot for approval before printing.`,
          upiId && upiId !== 'yourname@upi'
            ? `💳 UPI ID: *${upiId}* (50% advance starts CAD modeling).`
            : `Reply here to lock in any final measurements and we'll get started!`,
        ];

  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.filter(Boolean).join('\n'))}`;
}

export interface ProfitCalcInput {
  spoolCostInrPerKg: number;
  gramsUsed: number;
  printHours: number;
  electricityRateInrPerKwh: number;
  failureBufferPct: number;
  packagingAndMiscInr: number;
  cadHours: number;
  cadHourlyRateInr: number;
  targetMarkupMultiplier: number;
}

export function calculateP2SProfit(input: ProfitCalcInput) {
  const filamentCost = (input.spoolCostInrPerKg / 1000) * input.gramsUsed;
  const kwhUsed = (STUDIO_CONFIG.printer.avgPowerWatts / 1000) * input.printHours;
  const electricityCost = kwhUsed * input.electricityRateInrPerKwh;
  // ~₹12/hr printer wear & nozzle/plate depreciation for Bambu P2S
  const depreciationCost = input.printHours * 12;
  const basePrintCost = filamentCost + electricityCost + depreciationCost;
  const failureBuffer = basePrintCost * (input.failureBufferPct / 100);
  const directPrintCost = basePrintCost + failureBuffer + input.packagingAndMiscInr;
  const cadCost = input.cadHours * input.cadHourlyRateInr;
  const totalCost = directPrintCost + cadCost;

  const suggestedPrice = Math.max(
    STUDIO_CONFIG.pricing.minimumOrderInr,
    Math.round(directPrintCost * input.targetMarkupMultiplier + cadCost)
  );
  const netProfit = Math.round(suggestedPrice - directPrintCost);
  const marginPct = suggestedPrice > 0 ? Math.round((netProfit / suggestedPrice) * 100) : 0;

  return {
    filamentCost: Math.round(filamentCost),
    electricityCost: Math.round(electricityCost * 10) / 10,
    depreciationCost: Math.round(depreciationCost),
    failureBuffer: Math.round(failureBuffer),
    directPrintCost: Math.round(directPrintCost),
    cadCost: Math.round(cadCost),
    totalCost: Math.round(totalCost),
    suggestedPrice,
    netProfit,
    marginPct,
  };
}
