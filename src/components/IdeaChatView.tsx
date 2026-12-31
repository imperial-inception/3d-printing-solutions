import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Camera,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Loader2,
  MessageCircle,
  Send,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import {
  DELIVERY_OPTIONS,
  MATERIALS,
  type CadBrief,
  type ChatTurn,
  type DeliveryOption,
  type IdeaBriefRecord,
} from '../../shared/studioConfig';
import { sendIdeaChatTurn, submitIdeaBrief, uploadChatImage } from '../utils/api';

interface IdeaChatViewProps {
  aiMode: 'gemini' | 'guided';
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
}

const INITIAL_BRIEF: CadBrief = {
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
  printabilityNotes: 'Will be designed & sliced for Bambu Lab P2S (256 × 256 × 256 mm enclosed).',
  missingQuestions: [
    'What are you trying to build or fix?',
    'Approximate size (L × W × H in mm or cm)',
    'Indoor, outdoor, or heat exposed?',
  ],
  completionPercent: 10,
  readyToSubmit: false,
};

const QUICK_STARTERS = [
  'My washing machine knob broke — need a stronger replacement (approx 45×45×30 mm)',
  'Custom enclosure for ESP32 + relay board, around 100×65×35 mm, matte black',
  'Shock-absorbing TPU camera mount for a 5-inch FPV drone',
  '2-tone matte black & white UPI QR stand for my shop counter',
  'Backlit lithophane photo lamp gift (14 cm tall, white PLA)',
];

export function IdeaChatView({
  aiMode: initialAiMode,
  initialPrompt,
  onConsumeInitialPrompt,
}: IdeaChatViewProps) {
  const [aiMode, setAiMode] = useState<'gemini' | 'guided'>(initialAiMode);
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      role: 'assistant',
      text:
        "Hi! Don't have a 3D CAD/STL file? No problem — tell me what you want to build or fix (or snap a quick photo/sketch). I'll gather the dimensions, recommend the right Bambu Lab P2S material, and send a clean CAD brief straight to our studio — we ship anywhere in India!",
      timestamp: new Date().toISOString(),
    },
  ]);
  const [brief, setBrief] = useState<CadBrief>(INITIAL_BRIEF);
  const [interactionId, setInteractionId] = useState<string | undefined>(undefined);
  const [referenceImages, setReferenceImages] = useState<string[]>([]);

  const [input, setInput] = useState('');
  const [pendingImageUrl, setPendingImageUrl] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Brief submission state
  const [showSubmitPanel, setShowSubmitPanel] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerArea, setCustomerArea] = useState('');
  const [deliveryId, setDeliveryId] = useState<DeliveryOption['id']>('courier_india');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{
    briefRecord: IdeaBriefRecord;
    whatsappUrl: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setAiMode(initialAiMode);
  }, [initialAiMode]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, thinking]);

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      void sendMessage(initialPrompt);
      onConsumeInitialPrompt?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  const handleImagePick = async (file: File) => {
    setUploadingImage(true);
    setChatError(null);
    try {
      const uploaded = await uploadChatImage(file);
      setPendingImageUrl(uploaded.imageUrl);
      setReferenceImages((prev) =>
        prev.includes(uploaded.imageUrl) ? prev : [...prev, uploaded.imageUrl]
      );
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploadingImage(false);
    }
  };

  const sendMessage = async (overrideText?: string) => {
    const textToSend = (overrideText ?? input).trim();
    const imgToSend = pendingImageUrl || undefined;
    if (!textToSend && !imgToSend) return;
    if (thinking) return;

    const userTurn: ChatTurn = {
      role: 'user',
      text: textToSend || '(Uploaded reference photo)',
      imageUrl: imgToSend,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userTurn];
    setMessages(nextHistory);
    setInput('');
    setPendingImageUrl(null);
    setThinking(true);
    setChatError(null);

    try {
      const res = await sendIdeaChatTurn({
        message: textToSend,
        imageUrl: imgToSend,
        currentBrief: brief,
        history: nextHistory,
        previousInteractionId: interactionId,
      });

      setAiMode(res.aiMode);
      if (res.interactionId) setInteractionId(res.interactionId);
      setBrief(res.brief);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.reply,
          timestamp: new Date().toISOString(),
        },
      ]);
      if (res.brief.readyToSubmit) {
        setShowSubmitPanel(true);
      }
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Could not reach assistant');
    } finally {
      setThinking(false);
    }
  };

  const handleSubmitBrief = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim()) {
      setSubmitError('Please enter your name and WhatsApp/phone number.');
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await submitIdeaBrief({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim() || undefined,
        customerArea: customerArea.trim() || undefined,
        deliveryId,
        brief,
        referenceImages,
        transcript: messages,
      });
      setSubmitted(res);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to send brief');
    } finally {
      setSubmitting(false);
    }
  };

  const recommendedMat =
    MATERIALS.find((m) => m.id === brief.recommendedMaterialId) || MATERIALS[2];

  if (submitted) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-amber-500/40 bg-zinc-900/90 p-8 text-center shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-2xl font-bold text-white">Custom CAD Brief Sent!</h2>
          <p className="mt-1 font-mono text-sm text-amber-300">
            Brief ID: {submitted.briefRecord.id}
          </p>
          <p className="mt-3 text-sm text-zinc-300">
            Our designer now has your requirements for{' '}
            <strong className="text-white">{submitted.briefRecord.brief.title}</strong>
            {submitted.briefRecord.referenceImages.length > 0
              ? ` plus ${submitted.briefRecord.referenceImages.length} reference photo(s)`
              : ''}
            . We&apos;ll review dimensions, confirm the exact CAD + Bambu P2S print quote, and
            share a 3D preview before printing.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-left text-xs">
            <div>
              <div className="text-zinc-500">Suggested Filament</div>
              <div className="font-semibold text-white">{recommendedMat.name}</div>
            </div>
            <div>
              <div className="text-zinc-500">Est. CAD + Print</div>
              <div className="font-mono text-amber-300">
                {brief.estimatedCadFeeRangeInr} + {brief.estimatedPrintRangeInr}
              </div>
            </div>
            <div>
              <div className="text-zinc-500">Size</div>
              <div className="text-zinc-200">{brief.dimensionsMm}</div>
            </div>
            <div>
              <div className="text-zinc-500">Studio Alert</div>
              <div className="text-zinc-200">
                {submitted.briefRecord.telegramSent
                  ? 'Telegram Notified ✅'
                  : 'Saved to Studio Inbox ✅'}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <a
              href={submitted.whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
            >
              <MessageCircle className="h-4 w-4" />
              Continue on WhatsApp
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={() => {
                setSubmitted(null);
                setBrief(INITIAL_BRIEF);
                setReferenceImages([]);
                setInteractionId(undefined);
                setShowSubmitPanel(false);
                setMessages([
                  {
                    role: 'assistant',
                    text: 'Ready for your next idea! Describe what you want to build or upload a sketch/photo.',
                    timestamp: new Date().toISOString(),
                  },
                ]);
              }}
              className="rounded-xl border border-zinc-700 px-5 py-3 text-sm font-medium text-zinc-300 hover:bg-zinc-800 hover:text-white"
            >
              Pitch Another Idea
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-white sm:text-3xl">
              AI Idea-to-CAD Design Assistant
            </h1>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${
                aiMode === 'gemini'
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
              }`}
            >
              {aiMode === 'gemini' ? 'Gemini AI Vision Live' : 'Smart Guided Mode'}
            </span>
          </div>
          <p className="mt-1 text-sm text-zinc-400">
            Describe your custom part or attach a photo/sketch. Watch the CAD Brief fill up live on
            the right, then send it to our designer (ships pan-India!).
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT: CHAT WINDOW */}
        <div className="flex h-[640px] flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/70 lg:col-span-7">
          {/* Quick Starter Chips */}
          {messages.length <= 2 && (
            <div className="border-b border-zinc-800 bg-zinc-950/60 px-4 py-3">
              <div className="mb-2 text-[11px] font-medium text-zinc-500">
                Quick idea starters (click to test):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_STARTERS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendMessage(q)}
                    className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-left text-[11px] text-zinc-300 transition hover:border-amber-400/50 hover:text-white"
                  >
                    {q.slice(0, 48)}…
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Chat Feed */}
          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {messages.map((turn, idx) => {
              const isUser = turn.role === 'user';
              return (
                <div
                  key={`${turn.timestamp}-${idx}`}
                  className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                      isUser
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                  </div>
                  <div
                    className={`max-w-[82%] space-y-2 rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      isUser
                        ? 'bg-emerald-500/15 text-zinc-100 border border-emerald-500/30'
                        : 'bg-zinc-950 text-zinc-200 border border-zinc-800'
                    }`}
                  >
                    {turn.imageUrl && (
                      <img
                        src={turn.imageUrl}
                        alt="Uploaded reference"
                        className="max-h-48 rounded-xl border border-zinc-700 object-contain"
                      />
                    )}
                    <div className="whitespace-pre-line">{turn.text}</div>
                  </div>
                </div>
              );
            })}

            {thinking && (
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="inline-flex items-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-xs text-zinc-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
                  Analyzing dimensions &amp; P2S printability...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {chatError && (
            <div className="border-t border-red-500/30 bg-red-500/10 px-4 py-2 text-xs text-red-300">
              {chatError}
            </div>
          )}

          {/* Pending Image Preview */}
          {pendingImageUrl && (
            <div className="flex items-center gap-3 border-t border-zinc-800 bg-zinc-950/90 px-4 py-2">
              <img
                src={pendingImageUrl}
                alt="Pending attachment"
                className="h-12 w-12 rounded-lg border border-zinc-700 object-cover"
              />
              <span className="text-xs text-emerald-300">
                Reference photo attached — add notes &amp; hit send
              </span>
              <button
                type="button"
                onClick={() => setPendingImageUrl(null)}
                className="ml-auto rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="flex items-center gap-2 border-t border-zinc-800 bg-zinc-950 p-3"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImagePick(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingImage}
              title="Upload photo of broken part or sketch"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900 text-zinc-300 transition hover:border-amber-400/50 hover:text-amber-300"
            >
              {uploadingImage ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ImagePlus className="h-4 w-4" />
              )}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Describe your idea, dimensions (e.g. 100×60×40 mm), indoor/outdoor..."
              className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-amber-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={thinking || (!input.trim() && !pendingImageUrl)}
              className="flex h-10 items-center gap-1.5 rounded-xl bg-amber-400 px-4 text-xs font-bold text-zinc-950 transition hover:bg-amber-300 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </form>
        </div>

        {/* RIGHT: LIVE CAPTURED CAD BRIEF + SUBMIT */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-amber-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  Live Captured CAD Brief
                </div>
                <h2 className="mt-1 text-lg font-bold text-white">{brief.title}</h2>
                <span className="inline-block rounded bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300">
                  {brief.category}
                </span>
              </div>
              <div className="text-right font-mono">
                <div className="text-lg font-bold text-emerald-400">
                  {brief.completionPercent}%
                </div>
                <div className="text-[10px] text-zinc-500">Captured</div>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(8, brief.completionPercent))}%` }}
              />
            </div>

            {/* Structured Specs */}
            <dl className="mt-4 space-y-2.5 text-xs">
              <div className="flex justify-between gap-3 border-b border-zinc-800/70 pb-2">
                <dt className="text-zinc-500">Dimensions</dt>
                <dd className="text-right font-mono text-zinc-200">{brief.dimensionsMm}</dd>
              </div>
              <div className="flex justify-between gap-3 border-b border-zinc-800/70 pb-2">
                <dt className="text-zinc-500">Bambu P2S Fit</dt>
                <dd className="text-right">
                  {brief.fitsP2S ? (
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Single Print (≤256 mm)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <AlertTriangle className="h-3.5 w-3.5" /> Multi-Part Split
                    </span>
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-3 border-b border-zinc-800/70 pb-2">
                <dt className="text-zinc-500">Environment</dt>
                <dd className="text-right text-zinc-200">{brief.environment}</dd>
              </div>
              <div className="flex justify-between gap-3 border-b border-zinc-800/70 pb-2">
                <dt className="text-zinc-500">Suggested Filament</dt>
                <dd className="text-right font-semibold text-emerald-300">
                  {recommendedMat.name} ({brief.colorPreference})
                </dd>
              </div>
              <div className="flex justify-between gap-3 border-b border-zinc-800/70 pb-2">
                <dt className="text-zinc-500">Quantity / Deadline</dt>
                <dd className="text-right text-zinc-200">
                  {brief.quantity} pcs • {brief.deadline}
                </dd>
              </div>
              <div className="flex justify-between gap-3 border-b border-zinc-800/70 pb-2">
                <dt className="text-zinc-500">Est. CAD Modeling</dt>
                <dd className="text-right font-mono font-semibold text-amber-300">
                  {brief.estimatedCadFeeRangeInr}
                </dd>
              </div>
              <div className="flex justify-between gap-3 pb-1">
                <dt className="text-zinc-500">Est. 3D Print</dt>
                <dd className="text-right font-mono font-semibold text-emerald-300">
                  {brief.estimatedPrintRangeInr}
                </dd>
              </div>
            </dl>

            <div className="mt-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 text-[11px] leading-relaxed text-zinc-400">
              <strong className="text-zinc-200">Why {recommendedMat.name}:</strong>{' '}
              {brief.recommendedMaterialReason}
              {brief.twoToneLayerSwap && (
                <div className="mt-1 text-amber-300">
                  ✦ 2-Tone pause-at-layer swap enabled (+₹80).
                </div>
              )}
            </div>

            {referenceImages.length > 0 && (
              <div className="mt-3">
                <div className="mb-1.5 flex items-center gap-1 text-[11px] text-zinc-400">
                  <Camera className="h-3.5 w-3.5" />
                  Attached Reference Photos ({referenceImages.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {referenceImages.map((url) => (
                    <img
                      key={url}
                      src={url}
                      alt="Reference"
                      className="h-14 w-14 rounded-lg border border-zinc-700 object-cover"
                    />
                  ))}
                </div>
              </div>
            )}

            {!showSubmitPanel && (
              <button
                type="button"
                onClick={() => setShowSubmitPanel(true)}
                className="mt-4 w-full rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400"
              >
                Send Brief to Designer →
              </button>
            )}
          </div>

          {/* CUSTOMER SUBMIT PANEL */}
          {showSubmitPanel && (
            <form
              onSubmit={handleSubmitBrief}
              className="space-y-3 rounded-2xl border border-emerald-500/30 bg-zinc-900/90 p-5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">Send This Brief to Designer</h3>
                <span className="font-mono text-[11px] text-emerald-300">Free CAD Review</span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  placeholder="Your Name *"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                />
                <input
                  type="tel"
                  required
                  placeholder="WhatsApp / Phone *"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="City / Pin Code (Anywhere in India)"
                  value={customerArea}
                  onChange={(e) => setCustomerArea(e.target.value)}
                  className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                />
                <select
                  value={deliveryId}
                  onChange={(e) => setDeliveryId(e.target.value as DeliveryOption['id'])}
                  className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                >
                  {DELIVERY_OPTIONS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="email"
                placeholder="Email (optional)"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
              />

              {submitError && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {submitError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sending Brief...
                  </>
                ) : (
                  <>Send Brief &amp; Open WhatsApp</>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
