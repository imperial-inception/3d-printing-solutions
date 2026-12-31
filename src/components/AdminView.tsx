import { useMemo, useState } from 'react';
import {
  Bell,
  Calculator,
  Check,
  Copy,
  Download,
  ExternalLink,
  Inbox,
  Lock,
  MessageCircle,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  DELIVERY_OPTIONS,
  FILAMENT_COLORS,
  MATERIALS,
  STUDIO_CONFIG,
  type OrderStatus,
  type StudioSubmission,
} from '../../shared/studioConfig';
import {
  deleteAdminSubmission,
  fetchAdminSubmissions,
  patchAdminSubmission,
  testAdminTelegram,
  verifyAdminPin,
} from '../utils/api';
import { buildOwnerQuoteWhatsAppUrl, calculateP2SProfit } from '../utils/pricing';

const STATUS_OPTIONS: Array<{ value: OrderStatus; label: string; badge: string }> = [
  { value: 'new', label: 'New', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  { value: 'quoted', label: 'Quoted', badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  {
    value: 'printing',
    label: 'Printing on P2S',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  {
    value: 'ready',
    label: 'Ready for Pickup/Delivery',
    badge: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  },
  { value: 'completed', label: 'Completed', badge: 'bg-zinc-800 text-zinc-300 border-zinc-700' },
  { value: 'cancelled', label: 'Cancelled', badge: 'bg-red-500/10 text-red-400 border-red-500/30' },
];

export function AdminView() {
  const [pinInput, setPinInput] = useState('');
  const [adminPin, setAdminPin] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const [tab, setTab] = useState<'inbox' | 'calculator'>('inbox');
  const [filter, setFilter] = useState<'all' | 'file_order' | 'idea_brief'>('all');
  const [submissions, setSubmissions] = useState<StudioSubmission[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [upiId, setUpiId] = useState<string>(STUDIO_CONFIG.contact.defaultUpiId);
  const [telegramEnabled, setTelegramEnabled] = useState(false);
  const [aiMode, setAiMode] = useState<'gemini' | 'guided'>('guided');
  const [toast, setToast] = useState<string | null>(null);

  // Editable detail fields
  const [quoteDraft, setQuoteDraft] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Bambu P2S Profit Calculator state
  const [calcMatId, setCalcMatId] = useState('petg');
  const [spoolCost, setSpoolCost] = useState(1500);
  const [gramsUsed, setGramsUsed] = useState(65);
  const [printHours, setPrintHours] = useState(2.2);
  const [bescomRate, setBescomRate] = useState<number>(STUDIO_CONFIG.printer.bescomRateInrPerKwh);
  const [failurePct, setFailurePct] = useState(10);
  const [packagingInr, setPackagingInr] = useState(25);
  const [cadHours, setCadHours] = useState(0.5);
  const [cadHourlyRate, setCadHourlyRate] = useState(600);
  const [markup, setMarkup] = useState(3.2);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadInbox = async (pin: string) => {
    setLoading(true);
    try {
      const items = await fetchAdminSubmissions(pin);
      setSubmissions(items);
      if (items.length > 0 && !selectedId) {
        selectItem(items[0]);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to refresh inbox');
    } finally {
      setLoading(false);
    }
  };

  const selectItem = (item: StudioSubmission) => {
    setSelectedId(item.id);
    setQuoteDraft(
      item.finalQuoteInr !== undefined
        ? String(item.finalQuoteInr)
        : item.kind === 'file_order'
        ? String(item.estimatedTotalInr)
        : ''
    );
    setNotesDraft(item.ownerNotes || '');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    setAuthError(null);
    try {
      const res = await verifyAdminPin(pinInput);
      setAdminPin(pinInput);
      setTelegramEnabled(res.telegramEnabled);
      setAiMode(res.aiMode);
      setUpiId(res.upiId);
      await loadInbox(pinInput);
    } catch {
      setAuthError('Wrong PIN. Default PIN in .env is 1234.');
    } finally {
      setVerifying(false);
    }
  };

  const handleStatusChange = async (id: string, status: OrderStatus) => {
    if (!adminPin) return;
    const updated = await patchAdminSubmission(adminPin, id, { status });
    setSubmissions((prev) => prev.map((s) => (s.id === id ? updated : s)));
    showToast(`Marked ${id} as "${status}"`);
  };

  const handleSaveDetails = async (id: string) => {
    if (!adminPin) return;
    const num = quoteDraft.trim() ? Number(quoteDraft) : null;
    const updated = await patchAdminSubmission(adminPin, id, {
      finalQuoteInr: Number.isFinite(num) ? num : null,
      ownerNotes: notesDraft,
    });
    setSubmissions((prev) => prev.map((s) => (s.id === id ? updated : s)));
    showToast(`Saved quote & notes for ${id}`);
  };

  const handleDelete = async (id: string) => {
    if (!adminPin) return;
    await deleteAdminSubmission(adminPin, id);
    setSubmissions((prev) => prev.filter((s) => s.id !== id));
    if (selectedId === id) setSelectedId(null);
    showToast(`Deleted ${id}`);
  };

  const handleDownloadStl = async (id: string, fileName: string) => {
    if (!adminPin) return;
    const res = await fetch(`/api/admin/download/${encodeURIComponent(id)}`, {
      headers: { 'x-admin-pin': adminPin },
    });
    if (!res.ok) {
      showToast('File download failed');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleTestTelegram = async () => {
    if (!adminPin) return;
    const res = await testAdminTelegram(adminPin);
    if (res.ok) {
      showToast('Test Telegram alert sent to your phone!');
    } else {
      showToast(res.error || 'Set TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID in .env first');
    }
  };

  const copyBriefMarkdown = (item: StudioSubmission) => {
    const md =
      item.kind === 'file_order'
        ? [
            `# 3D Print Order ${item.id}`,
            `- Customer: ${item.customerName} (${item.customerPhone})`,
            `- File: ${item.fileName}`,
            `- Material: ${item.materialId} | Color: ${item.colorId} | Infill: ${item.infillPercent}% | Qty: ${item.quantity}`,
            `- Est. Quote: ₹${item.estimatedTotalInr} | Final Quote: ${item.finalQuoteInr ? `₹${item.finalQuoteInr}` : 'Pending'}`,
            item.notes ? `- Notes: ${item.notes}` : '',
          ]
            .filter(Boolean)
            .join('\n')
        : [
            `# Custom CAD Brief ${item.id} — ${item.brief.title}`,
            `- Customer: ${item.customerName} (${item.customerPhone}) — ${item.customerArea || 'Devanahalli'}`,
            `- Category: ${item.brief.category}`,
            `- Summary: ${item.brief.summary}`,
            `- Dimensions: ${item.brief.dimensionsMm} (${item.brief.fitsP2S ? 'Fits P2S' : 'Split required'})`,
            `- Environment: ${item.brief.environment}`,
            `- Material: ${item.brief.recommendedMaterialId} (${item.brief.colorPreference})${item.brief.twoToneLayerSwap ? ' + 2-Tone Layer Swap' : ''}`,
            `- Quantity: ${item.brief.quantity} | Deadline: ${item.brief.deadline}`,
            `- CAD Est: ${item.brief.estimatedCadFeeRangeInr} | Print Est: ${item.brief.estimatedPrintRangeInr}`,
            `- Notes: ${item.brief.printabilityNotes}`,
          ].join('\n');

    void navigator.clipboard.writeText(md);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const filtered = useMemo(() => {
    if (filter === 'all') return submissions;
    return submissions.filter((s) => s.kind === filter);
  }, [submissions, filter]);

  const selected = useMemo(
    () => submissions.find((s) => s.id === selectedId) || filtered[0] || null,
    [submissions, filtered, selectedId]
  );

  const profit = useMemo(
    () =>
      calculateP2SProfit({
        spoolCostInrPerKg: spoolCost,
        gramsUsed,
        printHours,
        electricityRateInrPerKwh: bescomRate,
        failureBufferPct: failurePct,
        packagingAndMiscInr: packagingInr,
        cadHours,
        cadHourlyRateInr: cadHourlyRate,
        targetMarkupMultiplier: markup,
      }),
    [spoolCost, gramsUsed, printHours, bescomRate, failurePct, packagingInr, cadHours, cadHourlyRate, markup]
  );

  if (!adminPin) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <form
          onSubmit={handleLogin}
          className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-7 text-center shadow-2xl"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-white">Studio Owner Inbox</h1>
          <p className="mt-1 text-xs text-zinc-400">
            Enter your Admin PIN to manage STL orders, AI CAD briefs &amp; your Bambu P2S profit
            calculator. (Default PIN: <code className="text-emerald-300">1234</code>)
          </p>

          <input
            type="password"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="Enter PIN (default 1234)"
            className="mt-5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-center font-mono text-base tracking-widest text-white focus:border-emerald-500 focus:outline-none"
          />

          {authError && <div className="mt-3 text-xs text-red-400">{authError}</div>}

          <button
            type="submit"
            disabled={verifying}
            className="mt-4 w-full rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {verifying ? 'Checking PIN...' : 'Unlock Studio Inbox'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-emerald-500/40 bg-zinc-900 px-4 py-3 text-xs font-medium text-emerald-300 shadow-2xl">
          {toast}
        </div>
      )}

      {/* TOP BAR */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Studio Owner Dashboard</h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
            <span>
              AI Chat:{' '}
              <strong className={aiMode === 'gemini' ? 'text-emerald-400' : 'text-amber-300'}>
                {aiMode === 'gemini' ? 'Gemini Live' : 'Guided Fallback'}
              </strong>
            </span>
            <span>•</span>
            <span>
              Telegram Alerts:{' '}
              <strong className={telegramEnabled ? 'text-emerald-400' : 'text-zinc-300'}>
                {telegramEnabled ? 'Connected' : 'Configure in .env'}
              </strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-zinc-800 bg-zinc-900 p-1">
            <button
              type="button"
              onClick={() => setTab('inbox')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                tab === 'inbox' ? 'bg-emerald-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Inbox className="h-3.5 w-3.5" />
              Orders &amp; Briefs ({submissions.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('calculator')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                tab === 'calculator'
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Calculator className="h-3.5 w-3.5" />
              P2S Profit Calculator
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleTestTelegram()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-emerald-500/40 hover:text-white"
          >
            <Bell className="h-3.5 w-3.5 text-amber-400" />
            Test Telegram
          </button>
          <button
            type="button"
            onClick={() => void loadInbox(adminPin)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* TAB 1: ORDERS & CAD BRIEFS INBOX */}
      {tab === 'inbox' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* LIST COLUMN */}
          <div className="space-y-3 lg:col-span-5">
            <div className="flex gap-1.5">
              {(
                [
                  ['all', 'All'],
                  ['file_order', 'STL Orders'],
                  ['idea_brief', 'AI Idea Briefs'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                    filter === key
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-8 text-center text-sm text-zinc-400">
                No customer orders or CAD briefs yet. Try submitting a sample STL in{' '}
                <strong className="text-white">Upload &amp; Quote</strong> or chatting in{' '}
                <strong className="text-white">AI Idea Studio</strong>!
              </div>
            ) : (
              <div className="space-y-2.5">
                {filtered.map((item) => {
                  const statusMeta =
                    STATUS_OPTIONS.find((s) => s.value === item.status) || STATUS_OPTIONS[0];
                  const active = selected?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectItem(item)}
                      className={`w-full rounded-xl border p-4 text-left transition ${
                        active
                          ? 'border-emerald-500 bg-zinc-900'
                          : 'border-zinc-800 bg-zinc-900/50 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-white">{item.id}</span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusMeta.badge}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>
                      <div className="mt-1.5 truncate text-sm font-semibold text-zinc-100">
                        {item.kind === 'file_order' ? item.fileName : item.brief.title}
                      </div>
                      <div className="mt-1 flex items-center justify-between text-xs text-zinc-400">
                        <span>
                          {item.customerName} • {item.customerPhone}
                        </span>
                        <span className="font-mono text-emerald-300">
                          {item.finalQuoteInr
                            ? `₹${item.finalQuoteInr}`
                            : item.kind === 'file_order'
                            ? `~₹${item.estimatedTotalInr}`
                            : item.brief.estimatedCadFeeRangeInr}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* DETAIL COLUMN */}
          <div className="lg:col-span-7">
            {selected ? (
              <div className="space-y-5 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-emerald-400">
                        {selected.id}
                      </span>
                      <span className="rounded bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300">
                        {selected.kind === 'file_order' ? '3D File Print Order' : 'AI Custom CAD Brief'}
                      </span>
                    </div>
                    <h2 className="mt-1 text-xl font-bold text-white">
                      {selected.kind === 'file_order' ? selected.fileName : selected.brief.title}
                    </h2>
                    <div className="mt-1 text-xs text-zinc-400">
                      {selected.customerName} • {selected.customerPhone}
                      {selected.customerEmail ? ` • ${selected.customerEmail}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={selected.status}
                      onChange={(e) =>
                        void handleStatusChange(selected.id, e.target.value as OrderStatus)
                      }
                      className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-white"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => copyBriefMarkdown(selected)}
                      className="rounded-xl border border-zinc-700 bg-zinc-950 p-2 text-zinc-300 hover:text-white"
                      title="Copy Markdown summary"
                    >
                      {copiedId === selected.id ? (
                        <Check className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(selected.id)}
                      className="rounded-xl border border-zinc-800 bg-zinc-950 p-2 text-zinc-500 hover:border-red-500/40 hover:text-red-400"
                      title="Delete record"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* FILE ORDER DETAILS */}
                {selected.kind === 'file_order' ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                      <div className="rounded-xl bg-zinc-950 p-3">
                        <div className="text-zinc-500">Material</div>
                        <div className="mt-0.5 font-semibold text-white">
                          {MATERIALS.find((m) => m.id === selected.materialId)?.name ||
                            selected.materialId}
                        </div>
                      </div>
                      <div className="rounded-xl bg-zinc-950 p-3">
                        <div className="text-zinc-500">Color &amp; Swap</div>
                        <div className="mt-0.5 font-semibold text-white">
                          {FILAMENT_COLORS.find((c) => c.id === selected.colorId)?.name ||
                            selected.colorId}
                          {selected.twoToneLayerSwap ? ' (2-Tone)' : ''}
                        </div>
                      </div>
                      <div className="rounded-xl bg-zinc-950 p-3">
                        <div className="text-zinc-500">Infill / Layer / Qty</div>
                        <div className="mt-0.5 font-mono text-white">
                          {selected.infillPercent}% • {selected.layerHeightId} • {selected.quantity}{' '}
                          pcs
                        </div>
                      </div>
                      <div className="rounded-xl bg-zinc-950 p-3">
                        <div className="text-zinc-500">Dimensions</div>
                        <div className="mt-0.5 font-mono text-zinc-200">
                          {selected.dimensionsMm
                            ? `${selected.dimensionsMm.x}×${selected.dimensionsMm.y}×${selected.dimensionsMm.z} mm`
                            : 'Inspect in Bambu Studio'}
                        </div>
                      </div>
                      <div className="rounded-xl bg-zinc-950 p-3">
                        <div className="text-zinc-500">Est. Weight / Time</div>
                        <div className="mt-0.5 font-mono text-zinc-200">
                          {selected.estimatedWeightGrams ?? '—'}g / {selected.estimatedHours ?? '—'}h
                        </div>
                      </div>
                      <div className="rounded-xl bg-zinc-950 p-3">
                        <div className="text-zinc-500">Delivery</div>
                        <div className="mt-0.5 text-zinc-200">
                          {DELIVERY_OPTIONS.find((d) => d.id === selected.deliveryId)?.label}
                        </div>
                      </div>
                    </div>

                    {selected.notes && (
                      <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-300">
                        <strong className="text-white">Customer Notes:</strong> {selected.notes}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleDownloadStl(selected.id, selected.fileName)}
                      className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500 hover:text-zinc-950"
                    >
                      <Download className="h-4 w-4" />
                      Download {selected.fileName} for Bambu Studio
                    </button>
                  </div>
                ) : (
                  /* IDEA BRIEF DETAILS */
                  <div className="space-y-4">
                    <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-xs leading-relaxed text-zinc-300">
                      <strong className="text-amber-300">Captured Idea Summary:</strong>{' '}
                      {selected.brief.summary}
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-xl bg-zinc-950 p-3">
                        <div className="text-zinc-500">Dimensions / Fit</div>
                        <div className="mt-0.5 font-mono text-white">
                          {selected.brief.dimensionsMm} ({selected.brief.fitsP2S ? 'Fits P2S' : 'Split'})
                        </div>
                      </div>
                      <div className="rounded-xl bg-zinc-950 p-3">
                        <div className="text-zinc-500">Suggested P2S Material</div>
                        <div className="mt-0.5 font-semibold text-emerald-300">
                          {MATERIALS.find((m) => m.id === selected.brief.recommendedMaterialId)
                            ?.name || selected.brief.recommendedMaterialId}{' '}
                          ({selected.brief.colorPreference})
                        </div>
                      </div>
                      <div className="rounded-xl bg-zinc-950 p-3">
                        <div className="text-zinc-500">Environment</div>
                        <div className="mt-0.5 text-zinc-200">{selected.brief.environment}</div>
                      </div>
                      <div className="rounded-xl bg-zinc-950 p-3">
                        <div className="text-zinc-500">Qty / Deadline / Area</div>
                        <div className="mt-0.5 text-zinc-200">
                          {selected.brief.quantity} pcs • {selected.brief.deadline} •{' '}
                          {selected.customerArea || 'Devanahalli'}
                        </div>
                      </div>
                    </div>

                    {selected.referenceImages.length > 0 && (
                      <div>
                        <div className="mb-2 text-xs font-semibold text-zinc-300">
                          Customer Reference Photos
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {selected.referenceImages.map((img) => (
                            <a key={img} href={img} target="_blank" rel="noreferrer">
                              <img
                                src={img}
                                alt="Customer reference"
                                className="h-24 w-24 rounded-xl border border-zinc-700 object-cover transition hover:border-emerald-400"
                              />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {selected.transcript.length > 0 && (
                      <details className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs">
                        <summary className="cursor-pointer font-semibold text-zinc-300">
                          Full Customer Chat Transcript ({selected.transcript.length} messages)
                        </summary>
                        <div className="mt-3 max-h-52 space-y-2 overflow-y-auto">
                          {selected.transcript.map((m, i) => (
                            <div key={i} className="text-zinc-400">
                              <span className="font-semibold text-zinc-200">
                                {m.role === 'user' ? 'Customer:' : 'Assistant:'}
                              </span>{' '}
                              {m.text}
                            </div>
                          ))}
                        </div>
                      </details>
                    )}
                  </div>
                )}

                {/* OWNER QUOTE + WHATSAPP REPLY */}
                <div className="space-y-3 border-t border-zinc-800 pt-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs text-zinc-400">Confirmed Final Quote (₹)</label>
                      <input
                        type="number"
                        value={quoteDraft}
                        onChange={(e) => setQuoteDraft(e.target.value)}
                        placeholder="e.g. 650"
                        className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-zinc-400">Internal Notes</label>
                      <input
                        type="text"
                        value={notesDraft}
                        onChange={(e) => setNotesDraft(e.target.value)}
                        placeholder="e.g. Sliced 54g PETG, 1h45m on P2S"
                        className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSaveDetails(selected.id)}
                      className="rounded-xl bg-zinc-100 px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-white"
                    >
                      Save Final Quote &amp; Notes
                    </button>
                    <a
                      href={buildOwnerQuoteWhatsAppUrl(
                        {
                          ...selected,
                          finalQuoteInr: quoteDraft ? Number(quoteDraft) : selected.finalQuoteInr,
                        },
                        upiId
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Send Quote + UPI on WhatsApp
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-10 text-center text-sm text-zinc-500">
                Select an order or custom brief on the left to inspect &amp; quote it.
              </div>
            )}
          </div>
        </div>
      ) : (
        /* TAB 2: BAMBU LAB P2S COST & PROFIT CALCULATOR */
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 lg:col-span-7">
            <h2 className="text-lg font-bold text-white">
              Bambu Lab P2S Exact Cost &amp; Profit Calculator (Devanahalli / BESCOM)
            </h2>
            <p className="text-xs text-zinc-400">
              Drop in the exact grams &amp; print time shown by <strong>Bambu Studio</strong> to see
              your real unit cost and profitable customer quote.
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs text-zinc-400">Preset Material</label>
                <select
                  value={calcMatId}
                  onChange={(e) => {
                    setCalcMatId(e.target.value);
                    const found = MATERIALS.find((m) => m.id === e.target.value);
                    if (found) setSpoolCost(found.spoolCostInrPerKg);
                  }}
                  className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                >
                  {MATERIALS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (~₹{m.spoolCostInrPerKg}/kg)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-zinc-400">Spool Cost (₹ / 1 kg)</label>
                <input
                  type="number"
                  value={spoolCost}
                  onChange={(e) => setSpoolCost(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400">Bambu Studio Filament Weight (g)</label>
                <input
                  type="number"
                  value={gramsUsed}
                  onChange={(e) => setGramsUsed(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400">Bambu Studio Print Time (hours)</label>
                <input
                  type="number"
                  step="0.1"
                  value={printHours}
                  onChange={(e) => setPrintHours(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400">BESCOM Electricity (₹ / kWh)</label>
                <input
                  type="number"
                  step="0.5"
                  value={bescomRate}
                  onChange={(e) => setBescomRate(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400">Failure &amp; Purge Buffer (%)</label>
                <input
                  type="number"
                  value={failurePct}
                  onChange={(e) => setFailurePct(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400">Custom CAD Modeling Time (hours)</label>
                <input
                  type="number"
                  step="0.25"
                  value={cadHours}
                  onChange={(e) => setCadHours(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400">CAD Rate (₹ / hour)</label>
                <input
                  type="number"
                  value={cadHourlyRate}
                  onChange={(e) => setCadHourlyRate(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400">Packaging / Box / Glue (₹)</label>
                <input
                  type="number"
                  value={packagingInr}
                  onChange={(e) => setPackagingInr(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400">Print Markup Multiplier (e.g. 3×)</label>
                <input
                  type="number"
                  step="0.2"
                  value={markup}
                  onChange={(e) => setMarkup(Number(e.target.value) || 1)}
                  className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm text-white"
                />
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-emerald-500/30 bg-zinc-900/90 p-6 lg:col-span-5">
            <div className="font-mono text-xs uppercase tracking-wider text-emerald-400">
              Suggested Customer Quote
            </div>
            <div className="text-4xl font-extrabold text-white">
              ₹{profit.suggestedPrice.toLocaleString('en-IN')}
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 font-mono font-semibold text-emerald-300">
                Net Profit: ₹{profit.netProfit.toLocaleString('en-IN')}
              </span>
              <span className="rounded-lg bg-amber-500/15 px-2.5 py-1 font-mono font-semibold text-amber-300">
                Margin: {profit.marginPct}%
              </span>
            </div>

            <div className="space-y-2 border-t border-zinc-800 pt-4 text-xs text-zinc-300">
              <div className="flex justify-between">
                <span className="text-zinc-400">Filament Material</span>
                <span className="font-mono">₹{profit.filamentCost}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">BESCOM Power (~135W avg)</span>
                <span className="font-mono">₹{profit.electricityCost}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">P2S Wear &amp; Nozzle (₹12/hr)</span>
                <span className="font-mono">₹{profit.depreciationCost}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Failure Buffer ({failurePct}%)</span>
                <span className="font-mono">₹{profit.failureBuffer}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Packaging / Misc</span>
                <span className="font-mono">₹{packagingInr}</span>
              </div>
              <div className="flex justify-between border-t border-zinc-800 pt-2 font-semibold text-white">
                <span>Direct Print Cost</span>
                <span className="font-mono">₹{profit.directPrintCost}</span>
              </div>
              <div className="flex justify-between text-amber-300">
                <span>Your CAD Design Fee ({cadHours}h)</span>
                <span className="font-mono">₹{profit.cadCost}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
