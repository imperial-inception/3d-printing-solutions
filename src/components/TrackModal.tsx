import { useState } from 'react';
import { CheckCircle2, Loader2, PackageSearch, Search, X } from 'lucide-react';
import { DELIVERY_OPTIONS, MATERIALS, type OrderStatus } from '../../shared/studioConfig';
import { trackSubmission, type TrackedSubmission } from '../utils/api';

interface TrackModalProps {
  open: boolean;
  onClose: () => void;
}

const STEPS: Array<{ key: OrderStatus; label: string; desc: string }> = [
  { key: 'new', label: 'Order / Brief Received', desc: 'In studio queue for slicer / CAD review' },
  { key: 'quoted', label: 'Quote Confirmed', desc: 'Exact ₹ quote & preview shared' },
  { key: 'printing', label: 'Printing on Bambu Lab P2S', desc: 'Active build in enclosed chamber' },
  { key: 'ready', label: 'QC Passed & Ready / Shipped', desc: 'Dispatched via courier/Porter or ready' },
  { key: 'completed', label: 'Delivered', desc: 'Order completed' },
];

export function TrackModal({ open, onClose }: TrackModalProps) {
  const [queryId, setQueryId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackedSubmission | null>(null);

  if (!open) return null;

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = queryId.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const found = await trackSubmission(clean);
      setResult(found);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order ID not found');
    } finally {
      setLoading(false);
    }
  };

  const activeIdx = result
    ? STEPS.findIndex((s) => s.key === result.status)
    : -1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-2">
            <PackageSearch className="h-5 w-5 text-emerald-400" />
            <h2 className="text-lg font-bold text-white">Track Your Order or CAD Brief</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleTrack} className="mt-4 flex gap-2">
          <input
            type="text"
            value={queryId}
            onChange={(e) => setQueryId(e.target.value)}
            placeholder="Enter Order ID (e.g. 3DP-2027-001 or CAD-2027-001)"
            className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 font-mono text-sm uppercase text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            Track
          </button>
        </form>

        {error && (
          <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
            {error}
          </div>
        )}

        {result && (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-emerald-400">{result.id}</span>
                <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-[11px] text-zinc-300">
                  {result.kind === 'file_order' ? '3D File Print' : 'Custom CAD Brief'}
                </span>
              </div>
              <div className="mt-1.5 text-sm font-semibold text-white">{result.title}</div>
              <div className="mt-2 flex flex-wrap gap-3 text-zinc-400">
                <span>
                  Material:{' '}
                  <strong className="text-zinc-200">
                    {MATERIALS.find((m) => m.id === result.materialId)?.name || result.materialId}
                  </strong>
                </span>
                <span>•</span>
                <span>
                  Delivery:{' '}
                  <strong className="text-zinc-200">
                    {DELIVERY_OPTIONS.find((d) => d.id === result.deliveryId)?.label ||
                      result.deliveryId}
                  </strong>
                </span>
                {result.quoteInr && (
                  <>
                    <span>•</span>
                    <span className="font-mono text-emerald-300">₹{result.quoteInr}</span>
                  </>
                )}
              </div>
            </div>

            {result.status === 'cancelled' ? (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
                This order was marked as cancelled. Reach out on WhatsApp if you&apos;d like to
                reopen it!
              </div>
            ) : (
              <div className="space-y-2.5">
                {STEPS.map((step, idx) => {
                  const done = idx <= activeIdx;
                  return (
                    <div
                      key={step.key}
                      className={`flex items-start gap-3 rounded-xl border p-3 text-xs ${
                        done
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-zinc-100'
                          : 'border-zinc-800/80 bg-zinc-950/60 text-zinc-500'
                      }`}
                    >
                      <CheckCircle2
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          done ? 'text-emerald-400' : 'text-zinc-700'
                        }`}
                      />
                      <div>
                        <div className="font-semibold">{step.label}</div>
                        <div className="text-[11px] opacity-80">{step.desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
