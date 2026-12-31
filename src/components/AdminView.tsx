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
  { value: 'new', label: 'New', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
  { value: 'quoted', label: 'Quoted', badge: 'bg-sky-50 text-sky-800 border-sky-200' },
  { value: 'printing', label: 'Printing', badge: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  { value: 'ready', label: 'Ready / Shipped', badge: 'bg-violet-50 text-violet-800 border-violet-200' },
  { value: 'completed', label: 'Completed', badge: 'bg-neutral-100 text-neutral-700 border-neutral-200' },
  { value: 'cancelled', label: 'Cancelled', badge: 'bg-red-50 text-red-700 border-red-200' },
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

  const [quoteDraft, setQuoteDraft] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Private Owner Cost & Profit Calculator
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
      if (items.length > 0 && !selectedId) selectItem(items[0]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Refresh failed');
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
      setAuthError('Incorrect PIN (default is 1234).');
    } finally {
      setVerifying(false);
    }
  };

  const handleStatusChange = async (id: string, status: OrderStatus) => {
    if (!adminPin) return;
    const updated = await patchAdminSubmission(adminPin, id, { status });
    setSubmissions((prev) => prev.map((s) => (s.id === id ? updated : s)));
    showToast(`Updated ${id} → ${status}`);
  };

  const handleSaveDetails = async (id: string) => {
    if (!adminPin) return;
    const num = quoteDraft.trim() ? Number(quoteDraft) : null;
    const updated = await patchAdminSubmission(adminPin, id, {
      finalQuoteInr: Number.isFinite(num) ? num : null,
      ownerNotes: notesDraft,
    });
    setSubmissions((prev) => prev.map((s) => (s.id === id ? updated : s)));
    showToast(`Saved quote for ${id}`);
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
      showToast('Download requires the Node backend');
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
    showToast(res.ok ? 'Test Telegram alert sent!' : res.error || 'Telegram not configured');
  };

  const copySummary = (item: StudioSubmission) => {
    const md =
      item.kind === 'file_order'
        ? `${item.id} | ${item.customerName} (${item.customerPhone}) | ${item.fileName} | ${item.materialId} | Qty ${item.quantity} | ₹${item.finalQuoteInr ?? item.estimatedTotalInr}`
        : `${item.id} | ${item.customerName} (${item.customerPhone}) | ${item.brief.title} | ${item.brief.dimensionsMm} | ${item.brief.summary}`;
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
      <div className="mx-auto max-w-sm px-4 py-20">
        <form
          onSubmit={handleLogin}
          className="rounded-3xl border border-neutral-200 bg-white p-8 text-center shadow-sm"
        >
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-900">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-neutral-900">Studio Owner Login</h1>
          <p className="mt-1 text-xs text-neutral-500">
            Manage incoming orders, CAD briefs &amp; profit math.
          </p>

          <input
            type="password"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="Enter PIN (default 1234)"
            className="mt-5 w-full rounded-full border border-neutral-200 bg-neutral-50 px-4 py-3 text-center text-sm tracking-widest text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
          />

          {authError && <div className="mt-3 text-xs text-red-600">{authError}</div>}

          <button
            type="submit"
            disabled={verifying}
            className="mt-4 w-full rounded-full bg-neutral-900 px-5 py-3 text-sm font-semibold text-white hover:bg-neutral-700 disabled:opacity-50"
          >
            {verifying ? 'Checking...' : 'Unlock'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-full bg-neutral-900 px-5 py-3 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Studio Admin</h1>
          <p className="mt-1 text-xs text-neutral-500">
            AI: {aiMode === 'gemini' ? 'Gemini Live' : 'Guided'} · Telegram:{' '}
            {telegramEnabled ? 'Connected' : 'Configure in .env'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-neutral-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setTab('inbox')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium ${
                tab === 'inbox' ? 'bg-neutral-900 text-white' : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              <Inbox className="h-3.5 w-3.5" />
              Orders ({submissions.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('calculator')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium ${
                tab === 'calculator'
                  ? 'bg-neutral-900 text-white'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              <Calculator className="h-3.5 w-3.5" />
              Profit Calculator
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleTestTelegram()}
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium text-neutral-700 hover:border-neutral-400"
          >
            <Bell className="h-3.5 w-3.5" />
            Test Telegram
          </button>
          <button
            type="button"
            onClick={() => void loadInbox(adminPin)}
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium text-neutral-700 hover:border-neutral-400"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {tab === 'inbox' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <div className="flex gap-1.5">
              {(
                [
                  ['all', 'All'],
                  ['file_order', '3D Files'],
                  ['idea_brief', 'Ideas'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    filter === key
                      ? 'bg-neutral-900 text-white'
                      : 'border border-neutral-200 bg-white text-neutral-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-3xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-400">
                No orders yet.
              </div>
            ) : (
              <div className="space-y-2">
                {filtered.map((item) => {
                  const statusMeta =
                    STATUS_OPTIONS.find((s) => s.value === item.status) || STATUS_OPTIONS[0];
                  const active = selected?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectItem(item)}
                      className={`w-full rounded-2xl border p-4 text-left transition ${
                        active
                          ? 'border-neutral-900 bg-white shadow-sm'
                          : 'border-neutral-200 bg-white/70 hover:border-neutral-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-neutral-900">{item.id}</span>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusMeta.badge}`}>
                          {statusMeta.label}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-sm font-semibold text-neutral-900">
                        {item.kind === 'file_order' ? item.fileName : item.brief.title}
                      </div>
                      <div className="mt-1 flex items-center justify-between text-xs text-neutral-500">
                        <span>{item.customerName}</span>
                        <span className="font-semibold text-neutral-900">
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

          <div className="lg:col-span-7">
            {selected ? (
              <div className="space-y-5 rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-100 pb-4">
                  <div>
                    <div className="text-xs font-medium text-neutral-400">{selected.id}</div>
                    <h2 className="mt-0.5 text-xl font-bold text-neutral-900">
                      {selected.kind === 'file_order' ? selected.fileName : selected.brief.title}
                    </h2>
                    <div className="mt-1 text-xs text-neutral-500">
                      {selected.customerName} · {selected.customerPhone}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={selected.status}
                      onChange={(e) =>
                        void handleStatusChange(selected.id, e.target.value as OrderStatus)
                      }
                      className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-medium text-neutral-900"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => copySummary(selected)}
                      className="rounded-full border border-neutral-200 p-2 text-neutral-600 hover:bg-neutral-50"
                    >
                      {copiedId === selected.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(selected.id)}
                      className="rounded-full border border-neutral-200 p-2 text-neutral-400 hover:border-red-200 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {selected.kind === 'file_order' ? (
                  <div className="space-y-4 text-xs">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      <div className="rounded-2xl bg-neutral-50 p-3">
                        <div className="text-neutral-400">Material</div>
                        <div className="mt-0.5 font-semibold text-neutral-900">
                          {MATERIALS.find((m) => m.id === selected.materialId)?.name ||
                            selected.materialId}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-neutral-50 p-3">
                        <div className="text-neutral-400">Color</div>
                        <div className="mt-0.5 font-semibold text-neutral-900">
                          {FILAMENT_COLORS.find((c) => c.id === selected.colorId)?.name ||
                            selected.colorId}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-neutral-50 p-3">
                        <div className="text-neutral-400">Qty / Infill</div>
                        <div className="mt-0.5 font-semibold text-neutral-900">
                          {selected.quantity} pcs · {selected.infillPercent}%
                        </div>
                      </div>
                    </div>
                    {selected.notes && (
                      <div className="rounded-2xl bg-neutral-50 p-3 text-neutral-700">
                        <strong>Notes:</strong> {selected.notes}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDownloadStl(selected.id, selected.fileName)}
                      className="inline-flex items-center gap-2 rounded-full border border-neutral-200 px-4 py-2 text-xs font-medium text-neutral-800 hover:border-neutral-900"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download {selected.fileName}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4 text-xs">
                    <div className="rounded-2xl bg-neutral-50 p-4 text-neutral-700">
                      {selected.brief.summary}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-neutral-50 p-3">
                        <div className="text-neutral-400">Size</div>
                        <div className="mt-0.5 font-semibold text-neutral-900">
                          {selected.brief.dimensionsMm}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-neutral-50 p-3">
                        <div className="text-neutral-400">Delivery</div>
                        <div className="mt-0.5 font-semibold text-neutral-900">
                          {DELIVERY_OPTIONS.find((d) => d.id === selected.deliveryId)?.label}
                        </div>
                      </div>
                    </div>
                    {selected.referenceImages.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {selected.referenceImages.map((img) => (
                          <a key={img} href={img} target="_blank" rel="noreferrer">
                            <img
                              src={img}
                              alt="Reference"
                              className="h-20 w-20 rounded-xl border border-neutral-200 object-cover"
                            />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-3 border-t border-neutral-100 pt-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="number"
                      value={quoteDraft}
                      onChange={(e) => setQuoteDraft(e.target.value)}
                      placeholder="Final Quote (₹)"
                      className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm text-neutral-900"
                    />
                    <input
                      type="text"
                      value={notesDraft}
                      onChange={(e) => setNotesDraft(e.target.value)}
                      placeholder="Internal slicer notes"
                      className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm text-neutral-900"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSaveDetails(selected.id)}
                      className="rounded-full border border-neutral-300 px-4 py-2 text-xs font-semibold text-neutral-800 hover:border-neutral-900"
                    >
                      Save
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
                      className="inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Send Quote on WhatsApp
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-3xl border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-400">
                Select an order on the left.
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Private Owner P2S Profit Calculator */
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm lg:col-span-7">
            <h2 className="text-lg font-bold text-neutral-900">
              Internal P2S Cost &amp; Profit Calculator
            </h2>
            <div className="grid gap-4 text-xs sm:grid-cols-2">
              <div>
                <label className="text-neutral-500">Material Spool Preset</label>
                <select
                  value={calcMatId}
                  onChange={(e) => {
                    setCalcMatId(e.target.value);
                    const found = MATERIALS.find((m) => m.id === e.target.value);
                    if (found) setSpoolCost(found.spoolCostInrPerKg);
                  }}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-neutral-900"
                >
                  {MATERIALS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (~₹{m.spoolCostInrPerKg}/kg)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-neutral-500">Spool Cost (₹ / kg)</label>
                <input
                  type="number"
                  value={spoolCost}
                  onChange={(e) => setSpoolCost(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-neutral-900"
                />
              </div>
              <div>
                <label className="text-neutral-500">Slicer Grams (g)</label>
                <input
                  type="number"
                  value={gramsUsed}
                  onChange={(e) => setGramsUsed(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-neutral-900"
                />
              </div>
              <div>
                <label className="text-neutral-500">Print Time (hours)</label>
                <input
                  type="number"
                  step="0.1"
                  value={printHours}
                  onChange={(e) => setPrintHours(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-neutral-900"
                />
              </div>
              <div>
                <label className="text-neutral-500">Electricity (₹ / kWh)</label>
                <input
                  type="number"
                  step="0.5"
                  value={bescomRate}
                  onChange={(e) => setBescomRate(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-neutral-900"
                />
              </div>
              <div>
                <label className="text-neutral-500">Failure Buffer (%)</label>
                <input
                  type="number"
                  value={failurePct}
                  onChange={(e) => setFailurePct(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-neutral-900"
                />
              </div>
              <div>
                <label className="text-neutral-500">CAD Hours</label>
                <input
                  type="number"
                  step="0.25"
                  value={cadHours}
                  onChange={(e) => setCadHours(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-neutral-900"
                />
              </div>
              <div>
                <label className="text-neutral-500">CAD Rate (₹ / hr)</label>
                <input
                  type="number"
                  value={cadHourlyRate}
                  onChange={(e) => setCadHourlyRate(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-neutral-900"
                />
              </div>
              <div>
                <label className="text-neutral-500">Packaging (₹)</label>
                <input
                  type="number"
                  value={packagingInr}
                  onChange={(e) => setPackagingInr(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-neutral-900"
                />
              </div>
              <div>
                <label className="text-neutral-500">Markup Multiplier (×)</label>
                <input
                  type="number"
                  step="0.2"
                  value={markup}
                  onChange={(e) => setMarkup(Number(e.target.value) || 1)}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-neutral-900"
                />
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-3xl border border-neutral-200 bg-neutral-900 p-6 text-white lg:col-span-5">
            <div className="text-xs font-medium text-neutral-400">Suggested Quote</div>
            <div className="text-4xl font-extrabold">
              ₹{profit.suggestedPrice.toLocaleString('en-IN')}
            </div>
            <div className="flex gap-2 text-xs">
              <span className="rounded-full bg-emerald-500/20 px-3 py-1 font-medium text-emerald-300">
                Profit ₹{profit.netProfit}
              </span>
              <span className="rounded-full bg-white/10 px-3 py-1 font-medium text-neutral-200">
                {profit.marginPct}% margin
              </span>
            </div>
            <div className="space-y-2 border-t border-white/10 pt-4 text-xs text-neutral-300">
              <div className="flex justify-between">
                <span className="text-neutral-400">Filament</span>
                <span>₹{profit.filamentCost}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Power + Wear + Buffer</span>
                <span>
                  ₹{Math.round(profit.electricityCost + profit.depreciationCost + profit.failureBuffer)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Direct Print Cost</span>
                <span className="font-semibold text-white">₹{profit.directPrintCost}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">CAD Modeling Fee</span>
                <span>₹{profit.cadCost}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
