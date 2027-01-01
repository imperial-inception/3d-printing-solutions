import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileCode2,
  Loader2,
  MessageCircle,
  Upload,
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
  initialFile?: File | null;
  onConsumeInitialFile?: () => void;
  initialMaterialId?: string | null;
  onConsumeInitialMaterial?: () => void;
  prefilledTransfer?: BuilderOrderTransfer | null;
  onConsumeTransfer?: () => void;
}

const PRIMARY_MATERIAL_CHOICES = [
  { id: 'pla', title: 'Everyday', hint: 'Smooth · ₹6/g' },
  { id: 'petg', title: 'Strong', hint: 'Tough · ₹9/g' },
  { id: 'asa', title: 'Outdoor', hint: 'UV & Heat · ₹14/g' },
  { id: 'tpu', title: 'Flexible', hint: 'Bendable · ₹14/g' },
];

export function QuoteView({
  onSwitchToChat,
  onSwitchToBuilder,
  initialFile,
  onConsumeInitialFile,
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

  // Progressive disclosure toggles
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showExtraDetails, setShowExtraDetails] = useState(false);

  // Print options
  const [scalePct, setScalePct] = useState(100);
  const [inchConverted, setInchConverted] = useState(false);
  const [materialId, setMaterialId] = useState('petg');
  const [colorId, setColorId] = useState('matte_black');
  const [layerHeightId, setLayerHeightId] = useState('standard');
  const [infillPercent, setInfillPercent] = useState(25);
  const [twoToneLayerSwap, setTwoToneLayerSwap] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [deliveryId, setDeliveryId] = useState<DeliveryOption['id']>('courier_india');

  // Minimal Customer Info
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [notes, setNotes] = useState('');

  // Submit state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    order: FileOrderRecord;
    whatsappUrl: string;
  } | null>(null);

  const activeColor = FILAMENT_COLORS.find((c) => c.id === colorId) || FILAMENT_COLORS[0];
  const secondaryContrastColor =
    colorId === 'arctic_white' ? FILAMENT_COLORS[0] : FILAMENT_COLORS[2];
  const activeMaterial = MATERIALS.find((m) => m.id === materialId) || MATERIALS[0];

  const effectiveScale = (scalePct / 100) * (inchConverted ? 25.4 : 1);

  const handleFileSelected = async (incoming: File) => {
    setParseError(null);
    setConfirmation(null);
    setScalePct(100);
    setInchConverted(false);

    const ext = incoming.name.split('.').pop()?.toLowerCase() || '';
    if (!['stl', 'step', 'stp', '3mf', 'obj'].includes(ext)) {
      setParseError('Please upload an STL, STEP, 3MF, or OBJ file.');
      return;
    }

    setFile(incoming);

    if (ext === 'stl') {
      try {
        const buf = await incoming.arrayBuffer();
        const metrics = parseStlArrayBuffer(buf);
        if (metrics.triangleCount === 0) {
          setParseError('Could not preview this STL, but you can still submit it for a quote.');
          setStlMetrics(null);
        } else {
          setStlMetrics(metrics);
        }
      } catch {
        setParseError('Preview unavailable — you can still submit this file for a manual quote.');
        setStlMetrics(null);
      }
    } else {
      setStlMetrics(null);
    }
  };

  useEffect(() => {
    if (initialFile) {
      void handleFileSelected(initialFile);
      onConsumeInitialFile?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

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
      setMaterialId('petg');
    } else {
      setTwoToneLayerSwap(false);
      setMaterialId('petg');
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

  const fits = scaledDims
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setSubmitError('Please upload a 3D file first.');
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      setSubmitError('Please enter your name and WhatsApp number.');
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
      fd.append('fitsP2S', String(fits));
      if (scaledDims && stlMetrics) {
        fd.append('dimensionsMm', JSON.stringify(scaledDims));
        fd.append(
          'volumeCm3',
          String(Number((stlMetrics.volumeCm3 * effectiveScale ** 3).toFixed(2)))
        );
      }

      const result = await submitFileOrder(fd);
      setConfirmation(result);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmation) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 sm:px-6">
        <div className="rounded-3xl border border-neutral-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-2xl font-bold text-neutral-900">Order Received</h2>
          <p className="mt-1 text-sm font-medium text-neutral-500">
            Reference ID: <span className="text-neutral-900">{confirmation.order.id}</span>
          </p>
          <p className="mt-3 text-sm leading-relaxed text-neutral-500">
            Tap below to confirm your order on WhatsApp and get exact dispatch timing.
          </p>

          <div className="mt-6 flex items-center justify-between rounded-2xl bg-neutral-50 px-5 py-4 text-sm">
            <span className="text-neutral-500">{confirmation.order.fileName}</span>
            <span className="font-bold text-neutral-900">
              ₹{confirmation.order.estimatedTotalInr}
            </span>
          </div>

          <div className="mt-6 flex flex-col gap-2.5">
            <a
              href={confirmation.whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-neutral-900 px-5 py-3 text-sm font-medium text-white transition hover:bg-neutral-700"
            >
              <MessageCircle className="h-4 w-4" />
              Confirm on WhatsApp
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={() => {
                setConfirmation(null);
                setFile(null);
                setStlMetrics(null);
              }}
              className="rounded-full px-5 py-2.5 text-sm font-medium text-neutral-500 hover:text-neutral-900"
            >
              Upload another file
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 sm:text-3xl">Get an Instant Quote</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Upload your 3D file to preview it and see your price immediately.
          </p>
        </div>

        <div className="flex gap-4 text-xs font-medium text-neutral-500">
          <button
            type="button"
            onClick={onSwitchToBuilder}
            className="underline underline-offset-4 hover:text-neutral-900"
          >
            Use 3D Builder
          </button>
          <button
            type="button"
            onClick={onSwitchToChat}
            className="underline underline-offset-4 hover:text-neutral-900"
          >
            No file? Pitch an idea
          </button>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* LEFT: CLEAN 3D STAGE OR DROP ZONE */}
        <div className="space-y-4 lg:col-span-7">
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

          {!file ? (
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
              className={`flex h-[420px] cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed bg-white p-8 text-center transition ${
                isDragging
                  ? 'border-neutral-900 bg-neutral-50'
                  : 'border-neutral-300 hover:border-neutral-900'
              }`}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-900">
                <Upload className="h-5 w-5" />
              </div>
              <div className="mt-4 text-base font-semibold text-neutral-900">
                Drop your 3D file here, or click to browse
              </div>
              <div className="mt-1 text-xs text-neutral-400">
                STL, STEP, 3MF or OBJ · Up to 50 MB
              </div>

              <div
                className="mt-8 flex flex-wrap items-center justify-center gap-2 text-xs text-neutral-500"
                onClick={(e) => e.stopPropagation()}
              >
                <span>Or try a sample:</span>
                <button
                  type="button"
                  onClick={() => void loadSample('enclosure')}
                  className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 font-medium text-neutral-700 hover:border-neutral-400"
                >
                  Electronics Box
                </button>
                <button
                  type="button"
                  onClick={() => void loadSample('bracket')}
                  className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 font-medium text-neutral-700 hover:border-neutral-400"
                >
                  Wall Bracket
                </button>
                <button
                  type="button"
                  onClick={() => void loadSample('qr_stand')}
                  className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 font-medium text-neutral-700 hover:border-neutral-400"
                >
                  QR Stand
                </button>
              </div>
            </div>
          ) : stlMetrics ? (
            <div className="space-y-3">
              <StlViewport
                metrics={stlMetrics}
                color={activeColor}
                secondaryColor={twoToneLayerSwap ? secondaryContrastColor : undefined}
                scaleFactor={effectiveScale}
                fileName={file.name}
              />
              <div className="flex items-center justify-between px-1 text-xs text-neutral-500">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="font-medium text-neutral-700 underline underline-offset-4 hover:text-neutral-900"
                >
                  Replace file
                </button>
                <span>Drag to rotate · Scroll to zoom</span>
              </div>
            </div>
          ) : (
            <div className="flex h-[360px] flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-white p-8 text-center">
              <FileCode2 className="h-10 w-10 text-neutral-400" />
              <div className="mt-3 text-sm font-semibold text-neutral-900">{file.name}</div>
              <p className="mt-1.5 max-w-sm text-xs text-neutral-500">
                File uploaded. 3D browser preview works on STL files—we&apos;ll inspect this file
                and confirm your exact price on WhatsApp.
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 text-xs font-medium text-neutral-700 underline underline-offset-4"
              >
                Choose a different file
              </button>
            </div>
          )}

          {parseError && (
            <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}

          {looksLikeInches && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <span>This model looks very small. Was it saved in inches?</span>
              <button
                type="button"
                onClick={() => setInchConverted(true)}
                className="rounded-full bg-neutral-900 px-3 py-1 font-medium text-white hover:bg-neutral-700"
              >
                Convert Inches → mm
              </button>
            </div>
          )}
        </div>

        {/* RIGHT: CLEAN, CALM ORDER PANEL */}
        <form onSubmit={handleSubmit} className="lg:col-span-5">
          <div className="space-y-6 rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm">
            {/* Price Header */}
            <div className="flex items-baseline justify-between border-b border-neutral-100 pb-5">
              <div>
                <div className="text-xs font-medium text-neutral-400">Estimated Total</div>
                <div className="mt-0.5 text-3xl font-extrabold tracking-tight text-neutral-900">
                  ₹{quote.totalInr.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="text-right text-xs text-neutral-400">
                <div>{activeMaterial.name.split(' ')[0]}</div>
                <div>{quote.deliveryFeeInr === 0 ? 'Free delivery' : `+ ₹${quote.deliveryFeeInr} delivery`}</div>
              </div>
            </div>

            {/* 1. Simple Material Picker */}
            <div>
              <label className="text-xs font-semibold text-neutral-700">Material</label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {PRIMARY_MATERIAL_CHOICES.map((m) => {
                  const selected = materialId === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMaterialId(m.id)}
                      className={`rounded-2xl border px-3.5 py-2.5 text-left transition ${
                        selected
                          ? 'border-neutral-900 bg-neutral-900 text-white'
                          : 'border-neutral-200 bg-white text-neutral-800 hover:border-neutral-400'
                      }`}
                    >
                      <div className="text-xs font-semibold">{m.title}</div>
                      <div
                        className={`mt-0.5 text-[11px] ${
                          selected ? 'text-neutral-300' : 'text-neutral-400'
                        }`}
                      >
                        {m.hint}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Clean Color Dots */}
            <div>
              <div className="flex items-center justify-between text-xs">
                <label className="font-semibold text-neutral-700">Color</label>
                <span className="text-neutral-400">{activeColor.name}</span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2.5">
                {FILAMENT_COLORS.map((col) => {
                  const selected = col.id === colorId;
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => setColorId(col.id)}
                      title={col.name}
                      className={`h-7 w-7 rounded-full border transition ${
                        selected
                          ? 'scale-110 ring-2 ring-neutral-900 ring-offset-2'
                          : 'border-neutral-300 hover:scale-105'
                      }`}
                      style={{ backgroundColor: col.hex }}
                    />
                  );
                })}
              </div>
            </div>

            {/* 3. Quantity & Delivery */}
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-neutral-700">Qty</label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                  className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm font-medium text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
                />
              </div>
              <div className="col-span-2">
                <label className="text-xs font-semibold text-neutral-700">Delivery</label>
                <select
                  value={deliveryId}
                  onChange={(e) => setDeliveryId(e.target.value as DeliveryOption['id'])}
                  className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
                >
                  {DELIVERY_OPTIONS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.id === 'courier_india'
                        ? 'Pan-India Courier (Free ≥ ₹1,500)'
                        : d.id === 'porter_north_blr'
                        ? 'Bengaluru Express (₹110)'
                        : 'Pickup — Devanahalli (Free)'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Collapsible Advanced Options (Progressive Disclosure!) */}
            <div className="border-t border-neutral-100 pt-3">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-medium text-neutral-500 hover:text-neutral-900"
              >
                <span>Advanced options (specialty plastics, strength, scale, 2-tone)</span>
                {showAdvanced ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>

              {showAdvanced && (
                <div className="mt-4 space-y-3.5 rounded-2xl bg-neutral-50 p-4 text-xs">
                  <div>
                    <label className="font-medium text-neutral-600">All Materials</label>
                    <select
                      value={materialId}
                      onChange={(e) => setMaterialId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-900"
                    >
                      {MATERIALS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} — ₹{m.pricePerGramInr}/g
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="font-medium text-neutral-600">Finish Quality</label>
                      <select
                        value={layerHeightId}
                        onChange={(e) => setLayerHeightId(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-2.5 py-2 text-xs text-neutral-900"
                      >
                        {LAYER_HEIGHTS.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.id === 'fine'
                              ? 'Fine Detail'
                              : l.id === 'standard'
                              ? 'Standard'
                              : 'Fast Draft'}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-medium text-neutral-600">Strength</label>
                      <select
                        value={infillPercent}
                        onChange={(e) => setInfillPercent(Number(e.target.value))}
                        className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-2.5 py-2 text-xs text-neutral-900"
                      >
                        {INFILL_OPTIONS.map((i) => (
                          <option key={i.percent} value={i.percent}>
                            {i.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {stlMetrics && (
                    <div>
                      <div className="flex justify-between font-medium text-neutral-600">
                        <span>Scale size</span>
                        <span>{scalePct}%</span>
                      </div>
                      <input
                        type="range"
                        min={50}
                        max={200}
                        step={5}
                        value={scalePct}
                        onChange={(e) => setScalePct(Number(e.target.value))}
                        className="mt-1 w-full accent-neutral-900"
                      />
                    </div>
                  )}

                  <label className="flex cursor-pointer items-center gap-2 text-neutral-700">
                    <input
                      type="checkbox"
                      checked={twoToneLayerSwap}
                      onChange={(e) => setTwoToneLayerSwap(e.target.checked)}
                      className="accent-neutral-900"
                    />
                    <span>
                      2-Tone raised text/logo (+₹{STUDIO_CONFIG.pricing.layerSwapTwoToneFeeInr})
                    </span>
                  </label>
                </div>
              )}
            </div>

            {/* 4. Minimal Contact Inputs */}
            <div className="space-y-2.5 border-t border-neutral-100 pt-5">
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  placeholder="Your Name *"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-900 placeholder-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none"
                />
                <input
                  type="tel"
                  required
                  placeholder="WhatsApp No. *"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-900 placeholder-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none"
                />
              </div>

              {deliveryId !== 'pickup' && (
                <input
                  type="text"
                  placeholder="Delivery City & Pin Code"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-900 placeholder-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none"
                />
              )}

              <button
                type="button"
                onClick={() => setShowExtraDetails((v) => !v)}
                className="text-xs text-neutral-400 hover:text-neutral-700"
              >
                {showExtraDetails ? 'Hide notes' : '+ Add email or special notes'}
              </button>

              {showExtraDetails && (
                <div className="space-y-2.5 pt-1">
                  <input
                    type="email"
                    placeholder="Email (optional)"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm text-neutral-900 placeholder-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none"
                  />
                  <textarea
                    rows={2}
                    placeholder="Any special instructions..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm text-neutral-900 placeholder-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none"
                  />
                </div>
              )}
            </div>

            {submitError && (
              <div className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-neutral-900 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending Order...
                </>
              ) : (
                <>Request Print · ₹{quote.totalInr.toLocaleString('en-IN')}</>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
