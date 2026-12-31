import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Box,
  CheckCircle2,
  ExternalLink,
  FileCode2,
  Loader2,
  Maximize2,
  MessageCircle,
  Sparkles,
  Truck,
  UploadCloud,
  Wand2,
} from 'lucide-react';
import {
  DELIVERY_OPTIONS,
  FILAMENT_COLORS,
  INFILL_OPTIONS,
  LAYER_HEIGHTS,
  MATERIALS,
  STUDIO_CONFIG,
  type DeliveryOption,
  type FileOrderRecord,
} from '../../shared/studioConfig';
import { submitFileOrder } from '../utils/api';
import { estimatePrintQuote } from '../utils/pricing';
import {
  generateSampleStlFile,
  parseStlArrayBuffer,
  type ParsedStlMetrics,
  type SampleModelKey,
} from '../utils/stlParser';
import type { BuilderOrderTransfer } from './BuilderView';
import { StlViewport } from './StlViewport';

interface QuoteViewProps {
  onSwitchToChat: () => void;
  onSwitchToBuilder: () => void;
  initialMaterialId?: string | null;
  onConsumeInitialMaterial?: () => void;
  prefilledTransfer?: BuilderOrderTransfer | null;
  onConsumeTransfer?: () => void;
}

export function QuoteView({
  onSwitchToChat,
  onSwitchToBuilder,
  initialMaterialId,
  onConsumeInitialMaterial,
  prefilledTransfer,
  onConsumeTransfer,
}: QuoteViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [stlMetrics, setStlMetrics] = useState<ParsedStlMetrics | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  // Interactive scale factor (1 = 100%) + inch-to-mm auto-fix!
  const [scalePct, setScalePct] = useState(100);
  const [inchConverted, setInchConverted] = useState(false);

  // Print configuration state
  const [materialId, setMaterialId] = useState('petg');
  const [colorId, setColorId] = useState('matte_black');
  const [layerHeightId, setLayerHeightId] = useState('standard');
  const [infillPercent, setInfillPercent] = useState(25);
  const [twoToneLayerSwap, setTwoToneLayerSwap] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [deliveryId, setDeliveryId] = useState<DeliveryOption['id']>('courier_india');

  // Customer info
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerOrg, setCustomerOrg] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');

  // Submit state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    order: FileOrderRecord;
    whatsappUrl: string;
  } | null>(null);

  const activeColor =
    FILAMENT_COLORS.find((c) => c.id === colorId) || FILAMENT_COLORS[0];
  const secondaryContrastColor =
    colorId === 'arctic_white' ? FILAMENT_COLORS[0] : FILAMENT_COLORS[2];
  const activeMaterial =
    MATERIALS.find((m) => m.id === materialId) || MATERIALS[0];

  const effectiveScale = (scalePct / 100) * (inchConverted ? 25.4 : 1);

  const handleFileSelected = async (incoming: File) => {
    setParseError(null);
    setConfirmation(null);
    setScalePct(100);
    setInchConverted(false);

    const ext = incoming.name.split('.').pop()?.toLowerCase() || '';
    if (!['stl', 'step', 'stp', '3mf', 'obj'].includes(ext)) {
      setParseError('Please upload a .STL, .STEP, .STP, .3MF, or .OBJ file.');
      return;
    }

    setFile(incoming);

    if (ext === 'stl') {
      try {
        const buf = await incoming.arrayBuffer();
        const metrics = parseStlArrayBuffer(buf);
        if (metrics.triangleCount === 0) {
          setParseError('Could not read triangles from this STL file.');
          setStlMetrics(null);
        } else {
          setStlMetrics(metrics);
        }
      } catch {
        setParseError(
          'Failed to parse STL geometry in browser — you can still submit it for manual slicing.'
        );
        setStlMetrics(null);
      }
    } else {
      setStlMetrics(null);
    }
  };

  useEffect(() => {
    if (initialMaterialId) {
      setMaterialId(initialMaterialId);
      onConsumeInitialMaterial?.();
    }
  }, [initialMaterialId, onConsumeInitialMaterial]);

  useEffect(() => {
    if (prefilledTransfer) {
      setMaterialId(prefilledTransfer.materialId);
      setColorId(prefilledTransfer.colorId);
      setTwoToneLayerSwap(prefilledTransfer.twoToneLayerSwap);
      setNotes(prefilledTransfer.notes);
      void handleFileSelected(prefilledTransfer.file);
      onConsumeTransfer?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefilledTransfer]);

  const loadSample = async (key: SampleModelKey) => {
    const sampleFile = generateSampleStlFile(key);
    if (key === 'qr_stand') {
      setTwoToneLayerSwap(true);
      setMaterialId('pla_plus');
    } else if (key === 'bracket') {
      setTwoToneLayerSwap(false);
      setMaterialId('petg_cf');
    } else {
      setTwoToneLayerSwap(false);
      setMaterialId('abs');
    }
    await handleFileSelected(sampleFile);
  };

  const scaledDims = useMemo(() => {
    if (!stlMetrics) return null;
    return {
      x: Number((stlMetrics.dimensionsMm.x * effectiveScale).toFixed(1)),
      y: Number((stlMetrics.dimensionsMm.y * effectiveScale).toFixed(1)),
      z: Number((stlMetrics.dimensionsMm.z * effectiveScale).toFixed(1)),
    };
  }, [stlMetrics, effectiveScale]);

  const looksLikeInches = useMemo(() => {
    if (!stlMetrics || inchConverted) return false;
    const maxAxis = Math.max(
      stlMetrics.dimensionsMm.x,
      stlMetrics.dimensionsMm.y,
      stlMetrics.dimensionsMm.z
    );
    return maxAxis > 0.2 && maxAxis < 16;
  }, [stlMetrics, inchConverted]);

  const fitsP2S = scaledDims
    ? scaledDims.x <= 256 && scaledDims.y <= 256 && scaledDims.z <= 256
    : true;

  const quote = useMemo(() => {
    const baseVol =
      stlMetrics?.volumeCm3 ??
      (file ? Math.max(18, Math.min(180, file.size / 14000)) : 28);
    const scaledVol = baseVol * effectiveScale ** 3;
    const scaledArea = stlMetrics ? stlMetrics.surfaceAreaCm2 * effectiveScale ** 2 : undefined;
    return estimatePrintQuote({
      volumeCm3: scaledVol,
      surfaceAreaCm2: scaledArea,
      materialId,
      layerHeightId,
      infillPercent,
      twoToneLayerSwap,
      quantity,
      deliveryId,
    });
  }, [
    stlMetrics,
    file,
    effectiveScale,
    materialId,
    layerHeightId,
    infillPercent,
    twoToneLayerSwap,
    quantity,
    deliveryId,
  ]);

  const printOnlyTotal = quote.totalInr - quote.deliveryFeeInr;
  const remainingForFreeShipping = Math.max(
    0,
    STUDIO_CONFIG.pricing.freeShippingThresholdInr - printOnlyTotal
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setSubmitError('Please upload a 3D file (or load a sample model) first.');
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      setSubmitError('Please enter your name and WhatsApp/phone number.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('customerName', customerName.trim());
      fd.append('customerPhone', customerPhone.trim());
      if (customerEmail.trim()) fd.append('customerEmail', customerEmail.trim());
      if (customerOrg.trim()) fd.append('customerOrg', customerOrg.trim());
      if (deliveryAddress.trim()) fd.append('deliveryAddress', deliveryAddress.trim());
      const scaleNote =
        effectiveScale !== 1
          ? `[Scale: ${Math.round(effectiveScale * 100)}%${inchConverted ? ' (Inches→mm)' : ''}] `
          : '';
      if (scaleNote || notes.trim()) fd.append('notes', `${scaleNote}${notes.trim()}`);
      fd.append('materialId', materialId);
      fd.append('colorId', colorId);
      fd.append('layerHeightId', layerHeightId);
      fd.append('infillPercent', String(infillPercent));
      fd.append('twoToneLayerSwap', String(twoToneLayerSwap));
      fd.append('quantity', String(quantity));
      fd.append('deliveryId', deliveryId);
      fd.append('estimatedTotalInr', String(quote.totalInr));
      fd.append('estimatedWeightGrams', String(quote.weightPerUnitGrams));
      fd.append('estimatedHours', String(quote.hoursPerUnit));
      fd.append('fitsP2S', String(fitsP2S));
      if (scaledDims && stlMetrics) {
        fd.append('dimensionsMm', JSON.stringify(scaledDims));
        fd.append('volumeCm3', String(Number((stlMetrics.volumeCm3 * effectiveScale ** 3).toFixed(2))));
      }

      const result = await submitFileOrder(fd);
      setConfirmation(result);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to submit print order');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmation) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-emerald-500/40 bg-zinc-900/90 p-8 text-center shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-2xl font-bold text-white">3D Print Order Received!</h2>
          <p className="mt-1 font-mono text-sm text-emerald-300">
            Reference ID: {confirmation.order.id}
          </p>
          <p className="mt-3 text-sm text-zinc-300">
            Your file <code className="text-white">{confirmation.order.fileName}</code> is queued
            for slicing on our Bambu Lab P2S. Save your Reference ID above to track progress anytime
            using <strong>Track Order</strong> in the header!
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-left text-xs">
            <div>
              <div className="text-zinc-500">Material</div>
              <div className="font-semibold text-white">{activeMaterial.name}</div>
            </div>
            <div>
              <div className="text-zinc-500">Estimated Total</div>
              <div className="font-mono text-sm font-bold text-emerald-300">
                ₹{confirmation.order.estimatedTotalInr}
              </div>
            </div>
            <div>
              <div className="text-zinc-500">Quantity / Infill</div>
              <div className="text-zinc-200">
                {confirmation.order.quantity} pcs • {confirmation.order.infillPercent}%
              </div>
            </div>
            <div>
              <div className="text-zinc-500">Alert Status</div>
              <div className="text-zinc-200">
                {confirmation.order.telegramSent
                  ? 'Studio Telegram Notified ✅'
                  : 'Ready for WhatsApp Handoff ✅'}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <a
              href={confirmation.whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
            >
              <MessageCircle className="h-4 w-4" />
              Send Summary on WhatsApp
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={() => {
                setConfirmation(null);
                setFile(null);
                setStlMetrics(null);
              }}
              className="rounded-xl border border-zinc-700 px-5 py-3 text-sm font-medium text-zinc-300 hover:bg-zinc-800 hover:text-white"
            >
              Upload Another File
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">
            Upload 3D File &amp; Instant Quote
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Drop an <code>.STL</code> to inspect layers, scale live &amp; get an instant ₹ quote—ships
            tracked anywhere in India.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onSwitchToBuilder}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
          >
            <Wand2 className="h-3.5 w-3.5" />
            Create Custom 3D Part
          </button>
          <button
            type="button"
            onClick={onSwitchToChat}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20"
          >
            <Sparkles className="h-3.5 w-3.5" />
            No File? Pitch Idea to AI
          </button>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* LEFT COLUMN: UPLOAD + 3D VIEWER */}
        <div className="space-y-4 lg:col-span-7">
          {/* Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) void handleFileSelected(dropped);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition ${
              isDragging
                ? 'border-emerald-400 bg-emerald-500/10'
                : 'border-zinc-700 bg-zinc-900/50 hover:border-emerald-500/50 hover:bg-zinc-900'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".stl,.step,.stp,.3mf,.obj"
              className="hidden"
              onChange={(e) => {
                const chosen = e.target.files?.[0];
                if (chosen) void handleFileSelected(chosen);
              }}
            />
            <UploadCloud className="mx-auto h-9 w-9 text-emerald-400" />
            <div className="mt-2 text-sm font-semibold text-white">
              {file ? `Loaded: ${file.name}` : 'Drag & drop your 3D file here, or click to browse'}
            </div>
            <div className="mt-1 text-xs text-zinc-400">
              Supports <code>.STL</code> (live 3D layer preview + scaling), <code>.STEP</code>,{' '}
              <code>.3MF</code>, <code>.OBJ</code> • Max 50 MB
            </div>
          </div>

          {/* 1-Click Sample STL Test Buttons */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-zinc-500">Try a live sample STL:</span>
            <button
              type="button"
              onClick={() => void loadSample('enclosure')}
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-zinc-300 transition hover:border-emerald-500/40 hover:text-white"
            >
              ESP32 Enclosure
            </button>
            <button
              type="button"
              onClick={() => void loadSample('bracket')}
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-zinc-300 transition hover:border-emerald-500/40 hover:text-white"
            >
              Drone L-Bracket
            </button>
            <button
              type="button"
              onClick={() => void loadSample('qr_stand')}
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-zinc-300 transition hover:border-emerald-500/40 hover:text-white"
            >
              2-Tone UPI QR Stand
            </button>
          </div>

          {parseError && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}

          {/* Smart Inch-to-mm Auto Detector */}
          {looksLikeInches && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
              <span>
                ⚠️ This STL looks tiny ({stlMetrics?.dimensionsMm.x}×{stlMetrics?.dimensionsMm.y}×
                {stlMetrics?.dimensionsMm.z} mm). Was it exported in <strong>inches</strong>?
              </span>
              <button
                type="button"
                onClick={() => setInchConverted(true)}
                className="rounded-lg bg-amber-400 px-3 py-1 font-bold text-zinc-950 hover:bg-amber-300"
              >
                Fix: Convert Inches → mm (×25.4)
              </button>
            </div>
          )}

          {/* 3D Viewport + Live Scale Slider */}
          {stlMetrics && file ? (
            <div className="space-y-3">
              <StlViewport
                metrics={stlMetrics}
                color={activeColor}
                secondaryColor={twoToneLayerSwap ? secondaryContrastColor : undefined}
                scaleFactor={effectiveScale}
                fileName={file.name}
              />

              {/* Live Part Scale Control */}
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-2.5 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-zinc-300">
                  <Maximize2 className="h-3.5 w-3.5 text-emerald-400" />
                  Scale Part:
                </span>
                <input
                  type="range"
                  min={50}
                  max={200}
                  step={5}
                  value={scalePct}
                  onChange={(e) => setScalePct(Number(e.target.value))}
                  className="flex-1 accent-emerald-500"
                />
                <span className="font-mono font-semibold text-white">{scalePct}%</span>
                {scalePct !== 100 && (
                  <button
                    type="button"
                    onClick={() => setScalePct(100)}
                    className="rounded bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300 hover:text-white"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          ) : file ? (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-8 text-center">
              <FileCode2 className="mx-auto h-10 w-10 text-emerald-400" />
              <div className="mt-3 font-mono text-sm font-semibold text-white">{file.name}</div>
              <div className="mt-1 text-xs text-zinc-400">
                {(file.size / 1024).toFixed(1)} KB • Ready for native Bambu Studio slicing
              </div>
              <p className="mx-auto mt-3 max-w-md text-xs text-zinc-400">
                Browser 3D preview runs on <code>.STL</code> files. Your{' '}
                <code>.{file.name.split('.').pop()?.toUpperCase()}</code> file is fully supported—we
                slice it directly in Bambu Studio and confirm the exact gram weight before printing.
              </p>
            </div>
          ) : (
            <div className="flex h-[320px] flex-col items-center justify-center rounded-2xl border border-zinc-800/80 bg-zinc-950/70 bg-cad-grid p-8 text-center">
              <Box className="h-12 w-12 text-zinc-700" />
              <div className="mt-3 text-sm font-medium text-zinc-400">
                Interactive Bambu Lab P2S Build Plate (256 × 256 × 256 mm)
              </div>
              <p className="mt-1 max-w-sm text-xs text-zinc-500">
                Upload an <code>.STL</code> file or click one of the sample models above to inspect
                layers, scale live, preview 2-tone swaps, and get an instant ₹ quote.
              </p>
            </div>
          )}

          {/* Material Selector Grid */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">1. Choose Bambu P2S Filament</h2>
              <span className="font-mono text-xs text-emerald-300">
                Selected: {activeMaterial.name} (₹{activeMaterial.pricePerGramInr}/g)
              </span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {MATERIALS.map((mat) => {
                const selected = mat.id === materialId;
                return (
                  <button
                    key={mat.id}
                    type="button"
                    onClick={() => setMaterialId(mat.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      selected
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{mat.name}</span>
                      <span className="font-mono text-xs font-semibold text-amber-300">
                        ₹{mat.pricePerGramInr}/g
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-zinc-400">{mat.description}</div>
                    <div className="mt-2 flex items-center gap-2 font-mono text-[10px] text-zinc-500">
                      <span>Max {mat.heatResistanceC}°C</span>
                      <span>•</span>
                      <span>{mat.outdoorSafe ? 'Outdoor/UV OK' : 'Indoor'}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: CONFIGURATOR + LIVE QUOTE + CHECKOUT */}
        <form onSubmit={handleSubmit} className="space-y-4 lg:col-span-5">
          {/* Print Settings Card */}
          <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
            <h2 className="text-sm font-bold text-white">2. Print Settings &amp; Delivery</h2>

            {/* Color Swatches */}
            <div>
              <label className="text-xs font-medium text-zinc-400">
                Single-Color Filament ({activeColor.name})
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                {FILAMENT_COLORS.map((col) => {
                  const selected = col.id === colorId;
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => setColorId(col.id)}
                      title={`${col.name} (${col.finish})`}
                      className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                        selected
                          ? 'border-emerald-400 bg-emerald-500/15 text-white'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-white/25"
                        style={{ backgroundColor: col.hex }}
                      />
                      <span className="hidden sm:inline">{col.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pause-at-Layer 2-Tone Toggle */}
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
              <input
                type="checkbox"
                checked={twoToneLayerSwap}
                onChange={(e) => setTwoToneLayerSwap(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-emerald-500"
              />
              <div className="text-xs">
                <div className="font-semibold text-white">
                  Add Pause-at-Layer 2-Tone Color Swap (+₹
                  {STUDIO_CONFIG.pricing.layerSwapTwoToneFeeInr})
                </div>
                <div className="text-zinc-400">
                  Ideal for raised text, UPI QR codes, logos, and nameplates on our P2S.
                </div>
              </div>
            </label>

            {/* Layer Height & Infill */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-zinc-400">Layer Resolution</label>
                <select
                  value={layerHeightId}
                  onChange={(e) => setLayerHeightId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                >
                  {LAYER_HEIGHTS.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-zinc-400">Infill Strength</label>
                <select
                  value={infillPercent}
                  onChange={(e) => setInfillPercent(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                >
                  {INFILL_OPTIONS.map((i) => (
                    <option key={i.percent} value={i.percent}>
                      {i.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quantity + Delivery */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-medium text-zinc-400">
                  Quantity {quote.discountPct > 0 && `(${quote.discountPct}% off!)`}
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                  className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-zinc-400">Shipping / Pickup</label>
                <select
                  value={deliveryId}
                  onChange={(e) => setDeliveryId(e.target.value as DeliveryOption['id'])}
                  className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                >
                  {DELIVERY_OPTIONS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label} ({d.feeInr === 0 ? 'Free' : `₹${d.feeInr}`})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Free Pan-India Shipping Banner */}
            {deliveryId === 'courier_india' && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-[11px] text-emerald-300">
                <Truck className="h-4 w-4 shrink-0" />
                {remainingForFreeShipping === 0 ? (
                  <span>
                    <strong>FREE Pan-India Air Shipping unlocked!</strong> (Orders ≥ ₹1,500)
                  </span>
                ) : (
                  <span>
                    Pan-India tracked courier ₹120 —{' '}
                    <strong>add ₹{remainingForFreeShipping}</strong> (or increase qty) for FREE
                    shipping!
                  </span>
                )}
              </div>
            )}
          </div>

          {/* LIVE QUOTE SUMMARY */}
          <div className="rounded-2xl border border-emerald-500/30 bg-zinc-900/90 p-5">
            <div className="flex items-baseline justify-between">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-wider text-emerald-400">
                  {stlMetrics ? 'Instant P2S Estimate' : 'Ballpark Estimate'}
                </div>
                <div className="mt-0.5 text-3xl font-extrabold text-white">
                  ₹{quote.totalInr.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="text-right font-mono text-xs text-zinc-400">
                <div>~{quote.weightPerUnitGrams} g / pc</div>
                <div>~{quote.hoursPerUnit} hrs / pc</div>
              </div>
            </div>

            <div className="mt-4 space-y-1.5 border-t border-zinc-800 pt-3 text-xs text-zinc-400">
              <div className="flex justify-between">
                <span>
                  Print ({quantity} × ₹{quote.unitPriceInr}) + Setup ₹
                  {STUDIO_CONFIG.pricing.setupHandlingInr}
                </span>
                <span className="font-mono text-zinc-200">₹{quote.subtotalInr}</span>
              </div>
              {quote.discountInr > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Batch Discount ({quote.discountPct}%)</span>
                  <span className="font-mono">-₹{quote.discountInr}</span>
                </div>
              )}
              {quote.twoToneFeeInr > 0 && (
                <div className="flex justify-between">
                  <span>Pause-at-Layer 2-Tone Swap</span>
                  <span className="font-mono text-zinc-200">+₹{quote.twoToneFeeInr}</span>
                </div>
              )}
              {quote.appliedMinimumOrder && (
                <div className="flex justify-between text-amber-300">
                  <span>Minimum order floor applied</span>
                  <span className="font-mono">₹{STUDIO_CONFIG.pricing.minimumOrderInr}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>{DELIVERY_OPTIONS.find((d) => d.id === deliveryId)?.label}</span>
                <span className="font-mono text-emerald-300">
                  {quote.deliveryFeeInr === 0 ? 'FREE' : `₹${quote.deliveryFeeInr}`}
                </span>
              </div>
            </div>
          </div>

          {/* CUSTOMER DETAILS */}
          <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
            <h2 className="text-sm font-bold text-white">3. Shipping &amp; Contact Details</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Your Name *"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
              <input
                type="tel"
                required
                placeholder="WhatsApp / Phone *"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="email"
                placeholder="Email (optional)"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
              <input
                type="text"
                placeholder="Company / College (optional)"
                value={customerOrg}
                onChange={(e) => setCustomerOrg(e.target.value)}
                className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            {deliveryId !== 'pickup' && (
              <input
                type="text"
                placeholder="Full Delivery Address, City & Pin Code (Anywhere in India)"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            )}
            <textarea
              rows={2}
              placeholder="Any tolerances, print orientation, heat-set inserts, or deadline notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
            />

            {submitError && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-bold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Uploading File &amp; Sending Order...
                </>
              ) : (
                <>Submit Order &amp; Confirm on WhatsApp</>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
