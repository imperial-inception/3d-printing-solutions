import { MATERIALS, type CadBrief } from './studioConfig.js';

export function createEmptyBrief(): CadBrief {
  return {
    title: 'Custom 3D Printed Part',
    category: 'Custom Idea',
    summary: '',
    useCase: '',
    dimensionsMm: 'Not specified yet',
    fitsP2S: true,
    environment: 'Not specified yet',
    recommendedMaterialId: 'petg',
    recommendedMaterialReason: 'Strong all-rounder for functional custom parts',
    colorPreference: 'Matte Black',
    twoToneLayerSwap: false,
    quantity: 1,
    deadline: 'Flexible (2–3 days)',
    budgetHint: 'Standard quote',
    cadComplexity: 'medium',
    estimatedCadFeeRangeInr: '₹400 – ₹1,000',
    estimatedPrintRangeInr: '₹200 – ₹600',
    printabilityNotes: 'Will be sliced on Bambu Lab P2S (256 × 256 × 256 mm enclosed).',
    missingQuestions: [
      'What is the part for?',
      'Approximate size (L × W × H)',
      'Indoor, outdoor, or heat exposed?',
    ],
    completionPercent: 10,
    readyToSubmit: false,
  };
}

// Shared Smart Guided CAD Intake Engine — runs on Express backend when GEMINI_API_KEY
// is absent, AND directly in the browser on static ₹0 hosting (GitHub Pages)!
export function runGuidedIntakeTurn(
  userMessage: string,
  currentBrief: CadBrief,
  hasImage: boolean,
  turnCount: number
): { reply: string; brief: CadBrief } {
  const text = userMessage.trim();
  const lower = text.toLowerCase();
  const brief: CadBrief = {
    ...currentBrief,
    missingQuestions: [...currentBrief.missingQuestions],
  };

  if (!brief.summary || brief.summary.length < 15) {
    brief.summary = text;
  } else if (!brief.summary.toLowerCase().includes(lower.slice(0, 20))) {
    brief.summary = `${brief.summary} | ${text}`.slice(0, 420);
  }

  if (/(broken|knob|clip|handle|hinge|spare|replace|washing|fridge|mixer|appliance)/i.test(lower)) {
    brief.category = 'Spare Part Replacement';
    if (brief.title === 'Custom 3D Printed Part') {
      brief.title = 'Replacement Appliance / Mechanical Part';
    }
    brief.recommendedMaterialId = 'petg';
    brief.recommendedMaterialReason =
      'PETG offers high toughness & moisture resistance for everyday mechanical stress.';
    brief.cadComplexity = 'simple';
    brief.estimatedCadFeeRangeInr = '₹300 – ₹600';
  } else if (
    /(drone|uav|fpv|quad|gopro|camera mount|bumper|gasket|flexible|rubber|tpu)/i.test(lower)
  ) {
    brief.category = 'Drone / Robotics / Flexible';
    if (brief.title === 'Custom 3D Printed Part') brief.title = 'Custom Drone / Robotics Mount';
    if (/(flexible|bumper|tpu|rubber|gopro|damp|shock|sleeve)/i.test(lower)) {
      brief.recommendedMaterialId = 'tpu';
      brief.recommendedMaterialReason =
        'TPU 95A absorbs vibration and survives hard impacts without cracking.';
    } else if (/(arm|frame|carbon|stiff|aerospace|structural)/i.test(lower)) {
      brief.recommendedMaterialId = 'petg_cf';
      brief.recommendedMaterialReason =
        'PETG-CF (Carbon Fiber) on our hardened P2S nozzle gives crisp stiffness and low weight.';
    } else {
      brief.recommendedMaterialId = 'asa';
      brief.recommendedMaterialReason =
        'ASA is lightweight, heat-tolerant, and UV-resistant for outdoor flights.';
    }
    brief.cadComplexity = 'medium';
    brief.estimatedCadFeeRangeInr = '₹500 – ₹1,100';
  } else if (
    /(enclosure|case|box|esp32|arduino|raspberry|pcb|sensor|iot|electronics|router|ups)/i.test(
      lower
    )
  ) {
    brief.category = 'Electronics Enclosure / Mount';
    if (brief.title === 'Custom 3D Printed Part') brief.title = 'Custom Electronics Enclosure';
    brief.recommendedMaterialId = 'abs';
    brief.recommendedMaterialReason =
      'ABS printed in our enclosed P2S handles warm electronics cleanly with crisp screw bosses.';
    brief.cadComplexity = 'medium';
    brief.estimatedCadFeeRangeInr = '₹600 – ₹1,200';
  } else if (/(lithophane|photo lamp|night lamp|lamp|gift|decor|planter|vase|frame)/i.test(lower)) {
    brief.category = 'Custom Gift / Decor';
    if (brief.title === 'Custom 3D Printed Part') brief.title = 'Custom Lithophane / Decor Piece';
    brief.recommendedMaterialId = 'pla';
    brief.recommendedMaterialReason =
      'Arctic White / Matte PLA produces ultra-clean layer detail for lamps and decor.';
    if (/lithophane/i.test(lower)) brief.colorPreference = 'Arctic White';
    brief.cadComplexity = 'simple';
    brief.estimatedCadFeeRangeInr = '₹300 – ₹500';
  } else if (/(qr|upi|nameplate|sign|logo|keychain|stand|cafe|shop|desk)/i.test(lower)) {
    brief.category = 'Signage / Desk / Business';
    if (brief.title === 'Custom 3D Printed Part') brief.title = 'Custom 2-Tone Stand / Nameplate';
    brief.recommendedMaterialId = 'pla_plus';
    brief.recommendedMaterialReason =
      'PLA+ Tough looks sharp on counters and supports crisp 2-tone pause-at-layer raised text.';
    brief.twoToneLayerSwap = true;
    brief.cadComplexity = 'simple';
    brief.estimatedCadFeeRangeInr = '₹300 – ₹600';
  } else if (/(college|project|capstone|robot|gear|chassis|vtu|hackathon)/i.test(lower)) {
    brief.category = 'Engineering / College Project';
    if (brief.title === 'Custom 3D Printed Part') brief.title = 'Engineering Project Component';
    brief.recommendedMaterialId = 'petg';
    brief.recommendedMaterialReason =
      'PETG is durable for robotics demos and mechanical assemblies.';
    brief.cadComplexity = 'medium';
    brief.estimatedCadFeeRangeInr = '₹400 – ₹900';
  } else if (brief.title === 'Custom 3D Printed Part' && text.length > 4) {
    brief.title = text.split(/[.!?\n]/)[0].slice(0, 48).trim();
  }

  if (/(outdoor|sun|rain|balcony|terrace|cctv|garden|weather|uv)/i.test(lower)) {
    brief.environment = 'Outdoor / Sunlight & Weather';
    brief.recommendedMaterialId = 'asa';
    brief.recommendedMaterialReason =
      'ASA resists UV sunlight and rain outdoors without warping or yellowing.';
  } else if (/(car|dashboard|hot|heat|engine|kitchen|kettle|high temp)/i.test(lower)) {
    brief.environment = 'High Heat / Car Interior';
    brief.recommendedMaterialId = /(engine|100|110|120|industrial)/i.test(lower) ? 'pa_cf' : 'abs';
    brief.recommendedMaterialReason =
      brief.recommendedMaterialId === 'pa_cf'
        ? 'PA-CF (Nylon Carbon Fiber) withstands up to 120°C and heavy mechanical load.'
        : 'ABS handles car cabin / warm electronics heat up to ~95°C warp-free on the P2S.';
  } else if (/(indoor|desk|room|table|home|office|wall|shelf)/i.test(lower)) {
    brief.environment = 'Indoor / Room Temperature';
  }

  const dimTriple = text.match(
    /(\d+(?:\.\d+)?)\s*(?:mm|cm|inch|in)?\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(?:mm|cm|inch|in)?(?:\s*[x×*]\s*(\d+(?:\.\d+)?))?\s*(mm|cm|inch|in)?/i
  );
  const dimSingle = text.match(/(\d+(?:\.\d+)?)\s*(mm|cm|inch|inches)\b/i);
  if (dimTriple) {
    const unit = (
      dimTriple[4] || (lower.includes('cm') ? 'cm' : lower.includes('inch') ? 'in' : 'mm')
    ).toLowerCase();
    const mult = unit === 'cm' ? 10 : unit.startsWith('in') ? 25.4 : 1;
    const x = Math.round(Number(dimTriple[1]) * mult);
    const y = Math.round(Number(dimTriple[2]) * mult);
    const z = dimTriple[3] ? Math.round(Number(dimTriple[3]) * mult) : undefined;
    brief.dimensionsMm = z ? `${x} × ${y} × ${z} mm` : `${x} × ${y} mm (depth TBD)`;
    const maxAxis = Math.max(x, y, z || 0);
    brief.fitsP2S = maxAxis <= 256;
    brief.printabilityNotes = brief.fitsP2S
      ? 'Fits comfortably in a single print on Bambu Lab P2S (256 × 256 × 256 mm).'
      : `Max dimension (${maxAxis} mm) exceeds 256 mm P2S bed — our designer will design clean interlocking/bolt-together joints.`;
    if (maxAxis > 160) {
      brief.estimatedPrintRangeInr = '₹550 – ₹1,400';
    } else if (maxAxis > 90) {
      brief.estimatedPrintRangeInr = '₹300 – ₹750';
    } else {
      brief.estimatedPrintRangeInr = '₹200 – ₹450';
    }
  } else if (dimSingle) {
    const unit = dimSingle[2].toLowerCase();
    const mult = unit === 'cm' ? 10 : unit.startsWith('in') ? 25.4 : 1;
    const valMm = Math.round(Number(dimSingle[1]) * mult);
    brief.dimensionsMm = `~${valMm} mm (${dimSingle[0]})`;
    brief.fitsP2S = valMm <= 256;
  }

  const qtyMatch = text.match(
    /(?:qty|quantity|need|want|make|print)?\s*(\d{1,3})\s*(?:pcs|pieces|units|nos|copies|sets)\b/i
  );
  if (qtyMatch) {
    brief.quantity = Math.max(1, parseInt(qtyMatch[1], 10));
  }

  const colorMap: Array<[RegExp, string]> = [
    [/\bblack\b/i, 'Matte Black'],
    [/\bwhite\b/i, 'Arctic White'],
    [/\bgrey\b|\bgray\b/i, 'Industrial Grey'],
    [/\bgreen\b|\bemerald\b/i, 'Signal Emerald'],
    [/\borange\b|\bamber\b/i, 'Safety Orange'],
    [/\bblue\b/i, 'Cobalt Blue'],
    [/\bred\b/i, 'Crimson Red'],
    [/\bcarbon\b/i, 'Carbon Graphite'],
  ];
  for (const [regex, label] of colorMap) {
    if (regex.test(lower)) {
      brief.colorPreference = label;
      break;
    }
  }
  if (/(two.?tone|2.?tone|two color|2 color|raised text|logo)/i.test(lower)) {
    brief.twoToneLayerSwap = true;
  }

  if (/(urgent|today|tomorrow|asap|express)/i.test(lower)) {
    brief.deadline = 'Urgent (24 hrs — priority printing & express dispatch)';
  } else if (/(week|weekend|days)/i.test(lower)) {
    const match = text.match(/(?:within|in|by)\s+[\w\s]{2,18}/i);
    if (match) brief.deadline = match[0].trim();
  }
  const budgetMatch = text.match(/(?:₹|rs\.?|inr|budget(?:\s*is|\s*around)?)\s*(\d{2,5})/i);
  if (budgetMatch) {
    brief.budgetHint = `~₹${budgetMatch[1]}`;
  }

  if (!brief.useCase && text.length > 6) {
    brief.useCase = text.slice(0, 140);
  }

  if (hasImage) {
    brief.printabilityNotes =
      'Reference photo attached — our designer will measure geometry & tolerances from your image. ' +
      brief.printabilityNotes;
  }

  const missing: string[] = [];
  if (brief.dimensionsMm === 'Not specified yet') {
    missing.push('Approximate dimensions (L × W × H in mm or cm)');
  }
  if (brief.environment === 'Not specified yet') {
    missing.push('Usage environment (indoor, outdoor/sun, car/heat, or heavy load)');
  }
  if (
    turnCount < 2 &&
    brief.quantity === 1 &&
    !qtyMatch &&
    !/(color|black|white|grey|blue|red|green|orange)/i.test(lower)
  ) {
    missing.push('Preferred color & quantity');
  }

  brief.missingQuestions = missing;
  let score = 30;
  if (brief.summary.length >= 15) score += 15;
  if (brief.dimensionsMm !== 'Not specified yet') score += 25;
  if (brief.environment !== 'Not specified yet') score += 15;
  if (hasImage) score += 15;
  if (turnCount >= 2) score += 10;
  brief.completionPercent = Math.min(100, score);
  brief.readyToSubmit = brief.completionPercent >= 70 || (hasImage && brief.summary.length >= 12);

  const matName = MATERIALS.find((m) => m.id === brief.recommendedMaterialId)?.name || 'PETG';
  let reply = '';

  if (hasImage) {
    reply += `Got your reference photo! I've attached it directly to your CAD brief. `;
  }

  if (missing.length === 0 || brief.readyToSubmit) {
    reply +=
      `Awesome — your CAD brief for **${brief.title}** is ready! Based on what you shared, I recommend **${matName}** (${brief.colorPreference})${
        brief.twoToneLayerSwap ? ' with a crisp 2-tone layer swap' : ''
      }. Estimated CAD fee is **${brief.estimatedCadFeeRangeInr}** + print **${brief.estimatedPrintRangeInr}**.\n\n` +
      `You can click **"Send Brief to Designer"** on the right now (or add any extra tolerances/screw sizes here first).`;
  } else {
    reply += `Great idea! For **${brief.title}**, **${matName}** on our Bambu Lab P2S looks like a strong match. To lock in an accurate CAD & print quote, could you share:\n`;
    reply += missing
      .slice(0, 2)
      .map((q, i) => `${i + 1}. ${q}`)
      .join('\n');
    reply += `\n\n*(Tip: You can also attach a quick phone photo or rough paper sketch next to a ruler or ₹10 coin!)*`;
  }

  return { reply, brief };
}
