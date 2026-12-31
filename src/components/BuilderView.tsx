import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Box,
  Cpu,
  Download,
  Sliders,
  Sparkles,
  Type,
  Wrench,
} from 'lucide-react';
import { FILAMENT_COLORS, MATERIALS } from '../../shared/studioConfig';
import {
  buildBracketStl,
  buildEnclosureStl,
  buildNameplateStl,
} from '../utils/parametricStl';
import { estimatePrintQuote } from '../utils/pricing';
import { parseStlArrayBuffer } from '../utils/stlParser';
import { StlViewport } from './StlViewport';

export interface BuilderOrderTransfer {
  file: File;
  materialId: string;
  colorId: string;
  twoToneLayerSwap: boolean;
  notes: string;
}

interface BuilderViewProps {
  onSendToQuote: (transfer: BuilderOrderTransfer) => void;
}

type PresetKind = 'nameplate' | 'enclosure' | 'bracket';

export function BuilderView({ onSendToQuote }: BuilderViewProps) {
  const [preset, setPreset] = useState<PresetKind>('nameplate');

  // Nameplate controls
  const [line1, setLine1] = useState('AERO LABS');
  const [line2, setLine2] = useState('BENGALURU');
  const [npWidth, setNpWidth] = useState(145);
  const [npHeight, setNpHeight] = useState(48);
  const [npBase, setNpBase] = useState(3.2);
  const [npRelief, setNpRelief] = useState(1.8);
  const [npBorder, setNpBorder] = useState(true);
  const [npStand, setNpStand] = useState(true);

  // Enclosure controls
  const [encL, setEncL] = useState(95);
  const [encW, setEncW] = useState(65);
  const [encH, setEncH] = useState(34);
  const [encWall, setEncWall] = useState(2.8);
  const [encFlanges, setEncFlanges] = useState(true);
  const [encStandoffs, setEncStandoffs] = useState(true);
  const [encVents, setEncVents] = useState(true);

  // Bracket controls
  const [brA, setBrA] = useState(95);
  const [brB, setBrB] = useState(80);
  const [brW, setBrW] = useState(48);
  const [brT, setBrT] = useState(6.5);
  const [brGussets, setBrGussets] = useState(true);

  // Shared colors & material
  const [baseColorId, setBaseColorId] = useState('matte_black');
  const [topColorId, setTopColorId] = useState('arctic_white');
  const [materialId, setMaterialId] = useState('pla_plus');

  const baseColor = FILAMENT_COLORS.find((c) => c.id === baseColorId) || FILAMENT_COLORS[0];
  const topColor = FILAMENT_COLORS.find((c) => c.id === topColorId) || FILAMENT_COLORS[2];

  const built = useMemo(() => {
    if (preset === 'nameplate') {
      const res = buildNameplateStl({
        line1,
        line2,
        widthMm: npWidth,
        heightMm: npHeight,
        baseThicknessMm: npBase,
        textReliefMm: npRelief,
        withBorder: npBorder,
        withDeskStand: npStand,
      });
      return {
        file: res.file,
        metrics: parseStlArrayBuffer(res.buffer),
        swapZMm: res.swapZMm,
        isTwoTone: true,
        recommendedMat: 'pla_plus',
        summaryNote: `Custom 2-Tone Nameplate: "${line1}"${line2 ? ` / "${line2}"` : ''} — Base: ${baseColor.name}, Raised Text: ${topColor.name}.`,
      };
    }

    if (preset === 'enclosure') {
      const res = buildEnclosureStl({
        innerLengthMm: encL,
        innerWidthMm: encW,
        innerHeightMm: encH,
        wallMm: encWall,
        withFlanges: encFlanges,
        withStandoffs: encStandoffs,
        withVentSlots: encVents,
      });
      return {
        file: res.file,
        metrics: parseStlArrayBuffer(res.buffer),
        swapZMm: undefined,
        isTwoTone: false,
        recommendedMat: 'abs',
        summaryNote: `Custom Parametric Enclosure (Inner ${encL}×${encW}×${encH} mm, ${encWall} mm wall${encFlanges ? ', side flanges' : ''}${encStandoffs ? ', PCB standoffs' : ''}${encVents ? ', vent slots' : ''}).`,
      };
    }

    const res = buildBracketStl({
      armAMm: brA,
      armBMm: brB,
      widthMm: brW,
      thicknessMm: brT,
      withGussets: brGussets,
    });
    return {
      file: res.file,
      metrics: parseStlArrayBuffer(res.buffer),
      swapZMm: undefined,
      isTwoTone: false,
      recommendedMat: 'petg_cf',
      summaryNote: `Custom Structural L-Bracket (${brA}×${brB} mm arms, ${brW} mm wide, ${brT} mm thick${brGussets ? ', dual reinforcement ribs' : ''}).`,
    };
  }, [
    preset,
    line1,
    line2,
    npWidth,
    npHeight,
    npBase,
    npRelief,
    npBorder,
    npStand,
    encL,
    encW,
    encH,
    encWall,
    encFlanges,
    encStandoffs,
    encVents,
    brA,
    brB,
    brW,
    brT,
    brGussets,
    baseColor.name,
    topColor.name,
  ]);

  const quote = useMemo(
    () =>
      estimatePrintQuote({
        volumeCm3: built.metrics.volumeCm3,
        surfaceAreaCm2: built.metrics.surfaceAreaCm2,
        materialId,
        layerHeightId: 'standard',
        infillPercent: preset === 'bracket' ? 50 : 25,
        twoToneLayerSwap: built.isTwoTone,
        quantity: 1,
        deliveryId: 'courier_india',
      }),
    [built, materialId, preset]
  );

  const handleDownloadStl = () => {
    const url = URL.createObjectURL(built.file);
    const a = document.createElement('a');
    a.href = url;
    a.download = built.file.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 font-mono text-[11px] text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            UNIQUE ZERO-CAD GENERATOR • LIVE 3D STL IN BROWSER
          </div>
          <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
            Instant 3D Parametric Builder
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Customize dimensions or text with sliders, preview it live on our Bambu Lab P2S build
            plate, and send the generated <code>.STL</code> straight to print—anywhere in India.
          </p>
        </div>

        {/* Preset Switcher */}
        <div className="flex flex-wrap gap-2 rounded-xl border border-zinc-800 bg-zinc-900 p-1.5">
          {(
            [
              { id: 'nameplate', label: '2-Tone Nameplate', icon: Type, mat: 'pla_plus' },
              { id: 'enclosure', label: 'PCB Enclosure', icon: Cpu, mat: 'abs' },
              { id: 'bracket', label: 'Wall L-Bracket', icon: Wrench, mat: 'petg_cf' },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = preset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setPreset(item.id);
                  setMaterialId(item.mat);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* LEFT: PARAMETRIC SLIDERS */}
        <div className="space-y-5 lg:col-span-5">
          <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Sliders className="h-4 w-4 text-emerald-400" />
              <span>Customize Geometry</span>
            </div>

            {preset === 'nameplate' && (
              <div className="space-y-3.5">
                <div>
                  <label className="text-xs text-zinc-400">Main Text (Line 1)</label>
                  <input
                    type="text"
                    maxLength={18}
                    value={line1}
                    onChange={(e) => setLine1(e.target.value)}
                    placeholder="e.g. DR. SHARMA / VILLA 42"
                    className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm uppercase text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs text-zinc-400">Subtitle (Line 2 — optional)</label>
                  <input
                    type="text"
                    maxLength={22}
                    value={line2}
                    onChange={(e) => setLine2(e.target.value)}
                    placeholder="e.g. BENGALURU / TECH STUDIO"
                    className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm uppercase text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>Width</span>
                      <span className="font-mono text-white">{npWidth} mm</span>
                    </div>
                    <input
                      type="range"
                      min={70}
                      max={240}
                      value={npWidth}
                      onChange={(e) => setNpWidth(Number(e.target.value))}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>Height</span>
                      <span className="font-mono text-white">{npHeight} mm</span>
                    </div>
                    <input
                      type="range"
                      min={30}
                      max={120}
                      value={npHeight}
                      onChange={(e) => setNpHeight(Number(e.target.value))}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>Base Thick</span>
                      <span className="font-mono text-white">{npBase} mm</span>
                    </div>
                    <input
                      type="range"
                      min={2.4}
                      max={7}
                      step={0.4}
                      value={npBase}
                      onChange={(e) => setNpBase(Number(e.target.value))}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>Text Relief</span>
                      <span className="font-mono text-white">{npRelief} mm</span>
                    </div>
                    <input
                      type="range"
                      min={1.2}
                      max={4}
                      step={0.2}
                      value={npRelief}
                      onChange={(e) => setNpRelief(Number(e.target.value))}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-4 pt-1 text-xs text-zinc-300">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={npBorder}
                      onChange={(e) => setNpBorder(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    Raised Border Frame
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={npStand}
                      onChange={(e) => setNpStand(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    Desk Stand Base
                  </label>
                </div>
              </div>
            )}

            {preset === 'enclosure' && (
              <div className="space-y-3 text-xs">
                {(
                  [
                    ['Inner Length (X)', encL, setEncL, 40, 210],
                    ['Inner Width (Y)', encW, setEncW, 30, 190],
                    ['Inner Height (Z)', encH, setEncH, 18, 120],
                    ['Wall Thickness', encWall, setEncWall, 2, 4.4],
                  ] as const
                ).map(([label, val, setter, min, max]) => (
                  <label key={label} className="block space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>{label}</span>
                      <span className="font-mono text-white">{val} mm</span>
                    </div>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={label.includes('Wall') ? 0.4 : 1}
                      value={val}
                      onChange={(e) => setter(Number(e.target.value))}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                ))}
                <div className="flex flex-wrap gap-4 pt-1 text-zinc-300">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={encFlanges}
                      onChange={(e) => setEncFlanges(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    Mounting Flanges
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={encStandoffs}
                      onChange={(e) => setEncStandoffs(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    PCB Standoffs
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={encVents}
                      onChange={(e) => setEncVents(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    Cooling Vents
                  </label>
                </div>
              </div>
            )}

            {preset === 'bracket' && (
              <div className="space-y-3 text-xs">
                {(
                  [
                    ['Horizontal Arm (A)', brA, setBrA, 35, 190],
                    ['Vertical Arm (B)', brB, setBrB, 35, 190],
                    ['Bracket Width', brW, setBrW, 20, 140],
                    ['Plate Thickness', brT, setBrT, 4, 12],
                  ] as const
                ).map(([label, val, setter, min, max]) => (
                  <label key={label} className="block space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>{label}</span>
                      <span className="font-mono text-white">{val} mm</span>
                    </div>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={label.includes('Thick') ? 0.5 : 1}
                      value={val}
                      onChange={(e) => setter(Number(e.target.value))}
                      className="w-full accent-emerald-500"
                    />
                  </label>
                ))}
                <label className="flex cursor-pointer items-center gap-2 pt-1 text-zinc-300">
                  <input
                    type="checkbox"
                    checked={brGussets}
                    onChange={(e) => setBrGussets(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  Dual Reinforcement Gusset Ribs (Heavy Load)
                </label>
              </div>
            )}

            {/* Filament & Color Pickers */}
            <div className="space-y-3 border-t border-zinc-800 pt-4">
              <div>
                <label className="text-xs text-zinc-400">Material</label>
                <select
                  value={materialId}
                  onChange={(e) => setMaterialId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                >
                  {MATERIALS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (₹{m.pricePerGramInr}/g)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs text-zinc-400">
                  {built.isTwoTone ? `Base Color (${baseColor.name})` : `Color (${baseColor.name})`}
                </label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {FILAMENT_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setBaseColorId(c.id)}
                      title={c.name}
                      className={`h-7 w-7 rounded-lg border-2 transition ${
                        c.id === baseColorId ? 'scale-110 border-emerald-400' : 'border-zinc-700'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>

              {built.isTwoTone && (
                <div>
                  <label className="text-xs text-amber-300">
                    Raised 2-Tone Layer-Swap Color ({topColor.name})
                  </label>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {FILAMENT_COLORS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setTopColorId(c.id)}
                        title={c.name}
                        className={`h-7 w-7 rounded-lg border-2 transition ${
                          c.id === topColorId ? 'scale-110 border-amber-400' : 'border-zinc-700'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* LIVE PRICE + SEND TO ORDER */}
          <div className="rounded-2xl border border-emerald-500/30 bg-zinc-900/90 p-5">
            <div className="flex items-baseline justify-between">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-wider text-emerald-400">
                  Instant Print Estimate (Incl. Pan-India Courier)
                </div>
                <div className="mt-0.5 text-3xl font-extrabold text-white">
                  ₹{quote.totalInr.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="text-right font-mono text-xs text-zinc-400">
                <div>~{quote.weightPerUnitGrams} g</div>
                <div>~{quote.hoursPerUnit} hrs</div>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() =>
                  onSendToQuote({
                    file: built.file,
                    materialId,
                    colorId: baseColorId,
                    twoToneLayerSwap: built.isTwoTone,
                    notes: built.summaryNote,
                  })
                }
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400"
              >
                Order This Custom Print
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleDownloadStl}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 hover:text-white"
              >
                <Download className="h-4 w-4" />
                Free .STL
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT: LIVE THREE.JS PREVIEW */}
        <div className="space-y-3 lg:col-span-7">
          <StlViewport
            metrics={built.metrics}
            color={baseColor}
            secondaryColor={built.isTwoTone ? topColor : undefined}
            swapHeightMm={built.swapZMm}
            fileName={built.file.name}
          />
          <div className="flex items-start gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5 text-xs text-zinc-400">
            <Box className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              <strong className="text-zinc-200">Pro tip:</strong> Drag the{' '}
              <strong className="text-emerald-300">Layer Preview</strong> slider below the 3D model
              to simulate how the Bambu Lab P2S prints your design layer-by-layer
              {built.isTwoTone ? ' — including the exact 2-tone filament swap height!' : '.'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
