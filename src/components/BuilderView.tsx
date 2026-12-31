import { useMemo, useState } from 'react';
import { ArrowRight, Download } from 'lucide-react';
import { FILAMENT_COLORS } from '../../shared/studioConfig';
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
  const [line1, setLine1] = useState('STUDIO 01');
  const [line2, setLine2] = useState('CUSTOM SIGN');
  const [npWidth, setNpWidth] = useState(145);
  const [npHeight, setNpHeight] = useState(48);
  const [npBorder, setNpBorder] = useState(true);
  const [npStand, setNpStand] = useState(true);

  // Enclosure controls
  const [encL, setEncL] = useState(95);
  const [encW, setEncW] = useState(65);
  const [encH, setEncH] = useState(34);
  const [encFlanges, setEncFlanges] = useState(true);
  const [encStandoffs, setEncStandoffs] = useState(true);
  const [encVents, setEncVents] = useState(true);

  // Bracket controls
  const [brA, setBrA] = useState(95);
  const [brB, setBrB] = useState(80);
  const [brW, setBrW] = useState(48);
  const [brT, setBrT] = useState(6.5);
  const [brGussets, setBrGussets] = useState(true);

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
        baseThicknessMm: 3.2,
        textReliefMm: 1.8,
        withBorder: npBorder,
        withDeskStand: npStand,
      });
      return {
        file: res.file,
        metrics: parseStlArrayBuffer(res.buffer),
        swapZMm: res.swapZMm,
        isTwoTone: true,
        summaryNote: `Custom 2-Tone Sign: "${line1}"${line2 ? ` / "${line2}"` : ''} (Base: ${baseColor.name}, Raised Text: ${topColor.name}).`,
      };
    }

    if (preset === 'enclosure') {
      const res = buildEnclosureStl({
        innerLengthMm: encL,
        innerWidthMm: encW,
        innerHeightMm: encH,
        wallMm: 2.8,
        withFlanges: encFlanges,
        withStandoffs: encStandoffs,
        withVentSlots: encVents,
      });
      return {
        file: res.file,
        metrics: parseStlArrayBuffer(res.buffer),
        swapZMm: undefined,
        isTwoTone: false,
        summaryNote: `Custom Box Enclosure (${encL}×${encW}×${encH} mm inner).`,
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
      summaryNote: `Custom Wall Bracket (${brA}×${brB} mm arms, ${brW} mm wide).`,
    };
  }, [
    preset,
    line1,
    line2,
    npWidth,
    npHeight,
    npBorder,
    npStand,
    encL,
    encW,
    encH,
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
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 sm:text-3xl">3D Customizer</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Design a custom sign, box, or bracket live—no 3D software required.
          </p>
        </div>

        {/* Minimal Segmented Tabs */}
        <div className="inline-flex rounded-full border border-neutral-200 bg-white p-1 shadow-xs">
          {(
            [
              { id: 'nameplate', label: 'Nameplate', mat: 'pla_plus' },
              { id: 'enclosure', label: 'Project Box', mat: 'petg' },
              { id: 'bracket', label: 'Wall Bracket', mat: 'petg' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setPreset(item.id);
                setMaterialId(item.mat);
              }}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition sm:text-sm ${
                preset === item.id
                  ? 'bg-neutral-900 text-white'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* LEFT: LIVE 3D PREVIEW */}
        <div className="lg:col-span-7">
          <StlViewport
            metrics={built.metrics}
            color={baseColor}
            secondaryColor={built.isTwoTone ? topColor : undefined}
            swapHeightMm={built.swapZMm}
            fileName={built.file.name}
          />
        </div>

        {/* RIGHT: CLEAN CONTROLS CARD */}
        <div className="lg:col-span-5">
          <div className="space-y-6 rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm">
            {preset === 'nameplate' && (
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-neutral-700">Main Text</label>
                  <input
                    type="text"
                    maxLength={18}
                    value={line1}
                    onChange={(e) => setLine1(e.target.value)}
                    placeholder="Your Name or Flat No."
                    className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm font-medium uppercase text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-neutral-700">
                    Second Line (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={22}
                    value={line2}
                    onChange={(e) => setLine2(e.target.value)}
                    placeholder="Subtitle or title"
                    className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm uppercase text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs">
                  <label className="space-y-1.5">
                    <div className="flex justify-between text-neutral-500">
                      <span>Width</span>
                      <span className="font-medium text-neutral-900">{npWidth} mm</span>
                    </div>
                    <input
                      type="range"
                      min={70}
                      max={240}
                      value={npWidth}
                      onChange={(e) => setNpWidth(Number(e.target.value))}
                      className="w-full accent-neutral-900"
                    />
                  </label>
                  <label className="space-y-1.5">
                    <div className="flex justify-between text-neutral-500">
                      <span>Height</span>
                      <span className="font-medium text-neutral-900">{npHeight} mm</span>
                    </div>
                    <input
                      type="range"
                      min={30}
                      max={120}
                      value={npHeight}
                      onChange={(e) => setNpHeight(Number(e.target.value))}
                      className="w-full accent-neutral-900"
                    />
                  </label>
                </div>

                <div className="flex gap-5 pt-1 text-xs text-neutral-600">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={npBorder}
                      onChange={(e) => setNpBorder(e.target.checked)}
                      className="accent-neutral-900"
                    />
                    Border frame
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={npStand}
                      onChange={(e) => setNpStand(e.target.checked)}
                      className="accent-neutral-900"
                    />
                    Desk stand
                  </label>
                </div>
              </div>
            )}

            {preset === 'enclosure' && (
              <div className="space-y-4 text-xs">
                {(
                  [
                    ['Inner Length', encL, setEncL, 40, 210],
                    ['Inner Width', encW, setEncW, 30, 190],
                    ['Inner Height', encH, setEncH, 18, 120],
                  ] as const
                ).map(([label, val, setter, min, max]) => (
                  <label key={label} className="block space-y-1.5">
                    <div className="flex justify-between text-neutral-500">
                      <span>{label}</span>
                      <span className="font-medium text-neutral-900">{val} mm</span>
                    </div>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      value={val}
                      onChange={(e) => setter(Number(e.target.value))}
                      className="w-full accent-neutral-900"
                    />
                  </label>
                ))}
                <div className="flex flex-wrap gap-4 pt-1 text-neutral-600">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={encFlanges}
                      onChange={(e) => setEncFlanges(e.target.checked)}
                      className="accent-neutral-900"
                    />
                    Screw tabs
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={encStandoffs}
                      onChange={(e) => setEncStandoffs(e.target.checked)}
                      className="accent-neutral-900"
                    />
                    Board mounts
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={encVents}
                      onChange={(e) => setEncVents(e.target.checked)}
                      className="accent-neutral-900"
                    />
                    Air vents
                  </label>
                </div>
              </div>
            )}

            {preset === 'bracket' && (
              <div className="space-y-4 text-xs">
                {(
                  [
                    ['Bottom Length', brA, setBrA, 35, 190],
                    ['Wall Height', brB, setBrB, 35, 190],
                    ['Width', brW, setBrW, 20, 140],
                    ['Thickness', brT, setBrT, 4, 12],
                  ] as const
                ).map(([label, val, setter, min, max]) => (
                  <label key={label} className="block space-y-1.5">
                    <div className="flex justify-between text-neutral-500">
                      <span>{label}</span>
                      <span className="font-medium text-neutral-900">{val} mm</span>
                    </div>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={label === 'Thickness' ? 0.5 : 1}
                      value={val}
                      onChange={(e) => setter(Number(e.target.value))}
                      className="w-full accent-neutral-900"
                    />
                  </label>
                ))}
                <label className="flex cursor-pointer items-center gap-2 pt-1 text-neutral-600">
                  <input
                    type="checkbox"
                    checked={brGussets}
                    onChange={(e) => setBrGussets(e.target.checked)}
                    className="accent-neutral-900"
                  />
                  Reinforced support ribs
                </label>
              </div>
            )}

            {/* Color Swatches */}
            <div className="space-y-3 border-t border-neutral-100 pt-5">
              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-neutral-700">
                    {built.isTwoTone ? 'Base Color' : 'Color'}
                  </span>
                  <span className="text-neutral-400">{baseColor.name}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {FILAMENT_COLORS.slice(0, 7).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setBaseColorId(c.id)}
                      title={c.name}
                      className={`h-7 w-7 rounded-full border transition ${
                        c.id === baseColorId
                          ? 'scale-110 ring-2 ring-neutral-900 ring-offset-2'
                          : 'border-neutral-300'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>

              {built.isTwoTone && (
                <div>
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-neutral-700">Text Color</span>
                    <span className="text-neutral-400">{topColor.name}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {FILAMENT_COLORS.slice(0, 7).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setTopColorId(c.id)}
                        title={c.name}
                        className={`h-7 w-7 rounded-full border transition ${
                          c.id === topColorId
                            ? 'scale-110 ring-2 ring-neutral-900 ring-offset-2'
                            : 'border-neutral-300'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Price + Order CTA */}
            <div className="border-t border-neutral-100 pt-5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-neutral-400">Estimated Price (incl. shipping)</span>
                <span className="text-2xl font-extrabold text-neutral-900">
                  ₹{quote.totalInr.toLocaleString('en-IN')}
                </span>
              </div>

              <div className="mt-4 flex gap-2">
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
                  className="flex flex-1 items-center justify-center gap-2 rounded-full bg-neutral-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-neutral-700"
                >
                  Order This Design
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleDownloadStl}
                  title="Download free .STL file"
                  className="inline-flex items-center justify-center rounded-full border border-neutral-200 px-3.5 text-neutral-600 transition hover:border-neutral-400 hover:text-neutral-900"
                >
                  <Download className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
