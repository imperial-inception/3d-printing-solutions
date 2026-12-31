import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Loader2,
  MessageCircle,
  Send,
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
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
}

const INITIAL_BRIEF: CadBrief = {
  title: 'Your Custom Project',
  category: 'Custom Design',
  summary: '',
  useCase: '',
  dimensionsMm: 'Not shared yet',
  fitsP2S: true,
  environment: 'Not shared yet',
  recommendedMaterialId: 'petg',
  recommendedMaterialReason: 'Strong everyday material for custom parts',
  colorPreference: 'Matte Black',
  twoToneLayerSwap: false,
  quantity: 1,
  deadline: '2–3 days',
  budgetHint: 'Standard quote',
  cadComplexity: 'medium',
  estimatedCadFeeRangeInr: '₹400 – ₹1,000',
  estimatedPrintRangeInr: '₹200 – ₹600',
  printabilityNotes: '',
  missingQuestions: [],
  completionPercent: 10,
  readyToSubmit: false,
};

const QUICK_IDEAS = [
  'Replace a broken appliance knob',
  'Custom box for an electronics board',
  'Personalized photo night lamp',
  '2-tone QR stand for my shop',
];

export function IdeaChatView({ initialPrompt, onConsumeInitialPrompt }: IdeaChatViewProps) {
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      role: 'assistant',
      text: "Hi! Don't have a 3D file? Tell me what you'd like to make or fix—or attach a photo or rough sketch. I'll gather the details so our designer can create and print it for you.",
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

  // Submit panel
  const [showSubmit, setShowSubmit] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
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
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, thinking]);

  useEffect(() => {
    if (initialPrompt?.trim()) {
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
      setChatError(err instanceof Error ? err.message : 'Could not attach photo');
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
      text: textToSend || '(Photo attached)',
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

      if (res.interactionId) setInteractionId(res.interactionId);
      setBrief(res.brief);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.reply.replace(/\*\*/g, ''),
          timestamp: new Date().toISOString(),
        },
      ]);
      if (res.brief.readyToSubmit) {
        setShowSubmit(true);
      }
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Please try sending that again.');
    } finally {
      setThinking(false);
    }
  };

  const handleSubmitBrief = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim()) {
      setSubmitError('Please enter your name and WhatsApp number.');
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await submitIdeaBrief({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerArea: customerArea.trim() || undefined,
        deliveryId,
        brief,
        referenceImages,
        transcript: messages,
      });
      setSubmitted(res);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not send brief');
    } finally {
      setSubmitting(false);
    }
  };

  const recommendedMat =
    MATERIALS.find((m) => m.id === brief.recommendedMaterialId) || MATERIALS[2];
  const hasStarted = messages.length > 1;

  if (submitted) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 sm:px-6">
        <div className="rounded-3xl border border-neutral-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-2xl font-bold text-neutral-900">Idea Sent to Designer</h2>
          <p className="mt-1 text-sm text-neutral-500">
            Reference ID: <span className="font-semibold text-neutral-900">{submitted.briefRecord.id}</span>
          </p>
          <p className="mt-3 text-sm leading-relaxed text-neutral-500">
            We&apos;ll review your notes for{' '}
            <strong className="text-neutral-900">{submitted.briefRecord.brief.title}</strong> and
            share a 3D preview &amp; final price on WhatsApp before printing.
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <a
              href={submitted.whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-neutral-900 px-5 py-3 text-sm font-medium text-white transition hover:bg-neutral-700"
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
                setShowSubmit(false);
                setMessages([
                  {
                    role: 'assistant',
                    text: 'What would you like to design next? Describe your idea or attach a quick photo.',
                    timestamp: new Date().toISOString(),
                  },
                ]);
              }}
              className="rounded-full px-5 py-2.5 text-sm font-medium text-neutral-500 hover:text-neutral-900"
            >
              Start a new idea
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 max-w-xl">
        <h1 className="text-2xl font-bold text-neutral-900 sm:text-3xl">Pitch Your Idea</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Describe what you need or upload a photo. We&apos;ll capture your specs and prepare the
          3D design for you.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* LEFT: CALM LIGHT CHAT */}
        <div className="flex h-[580px] flex-col overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-sm lg:col-span-7">
          {/* Chat Messages */}
          <div className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
            {messages.map((turn, idx) => {
              const isUser = turn.role === 'user';
              return (
                <div
                  key={`${turn.timestamp}-${idx}`}
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[82%] space-y-2 rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      isUser
                        ? 'bg-neutral-900 text-white'
                        : 'bg-neutral-100 text-neutral-800'
                    }`}
                  >
                    {turn.imageUrl && (
                      <img
                        src={turn.imageUrl}
                        alt="Uploaded reference"
                        className="max-h-44 rounded-xl object-contain"
                      />
                    )}
                    <div className="whitespace-pre-line">{turn.text}</div>
                  </div>
                </div>
              );
            })}

            {/* Clean Quick Chips on First Visit */}
            {!hasStarted && (
              <div className="flex flex-wrap gap-2 pt-2">
                {QUICK_IDEAS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendMessage(q)}
                    className="rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 text-xs font-medium text-neutral-600 transition hover:border-neutral-900 hover:text-neutral-900"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {thinking && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl bg-neutral-100 px-4 py-2.5 text-xs text-neutral-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Thinking...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {chatError && (
            <div className="border-t border-red-100 bg-red-50 px-5 py-2 text-xs text-red-700">
              {chatError}
            </div>
          )}

          {pendingImageUrl && (
            <div className="flex items-center gap-3 border-t border-neutral-100 bg-neutral-50 px-5 py-2.5">
              <img
                src={pendingImageUrl}
                alt="Attachment preview"
                className="h-11 w-11 rounded-lg object-cover"
              />
              <span className="text-xs text-neutral-600">Photo attached — add details &amp; send</span>
              <button
                type="button"
                onClick={() => setPendingImageUrl(null)}
                className="ml-auto rounded-full p-1 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-900"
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
            className="flex items-center gap-2 border-t border-neutral-100 bg-white p-3.5"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImagePick(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingImage}
              title="Attach photo or sketch"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-neutral-600 transition hover:border-neutral-900 hover:text-neutral-900"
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
              placeholder="Describe your idea, rough size, or attach a photo..."
              className="flex-1 rounded-full border border-neutral-200 bg-neutral-50 px-4 py-2.5 text-sm text-neutral-900 placeholder-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={thinking || (!input.trim() && !pendingImageUrl)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-white transition hover:bg-neutral-700 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>

        {/* RIGHT: CLEAN PROJECT SUMMARY + SEND FORM */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm">
            <div className="text-xs font-medium text-neutral-400">Your Project Brief</div>
            <h2 className="mt-1 text-lg font-bold text-neutral-900">{brief.title}</h2>

            <dl className="mt-5 space-y-3 text-xs">
              <div className="flex justify-between gap-4 border-b border-neutral-100 pb-2.5">
                <dt className="text-neutral-400">Approximate Size</dt>
                <dd className="text-right font-medium text-neutral-900">{brief.dimensionsMm}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-neutral-100 pb-2.5">
                <dt className="text-neutral-400">Recommended Material</dt>
                <dd className="text-right font-medium text-neutral-900">
                  {recommendedMat.name.split(' ')[0]} · {brief.colorPreference}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-neutral-100 pb-2.5">
                <dt className="text-neutral-400">Quantity</dt>
                <dd className="text-right font-medium text-neutral-900">{brief.quantity}</dd>
              </div>
              <div className="flex justify-between gap-4 pb-1">
                <dt className="text-neutral-400">Estimated Range</dt>
                <dd className="text-right font-semibold text-neutral-900">
                  Design {brief.estimatedCadFeeRangeInr} + Print {brief.estimatedPrintRangeInr}
                </dd>
              </div>
            </dl>

            {referenceImages.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {referenceImages.map((url) => (
                  <img
                    key={url}
                    src={url}
                    alt="Reference"
                    className="h-14 w-14 rounded-xl border border-neutral-200 object-cover"
                  />
                ))}
              </div>
            )}

            {!showSubmit && (
              <button
                type="button"
                onClick={() => setShowSubmit(true)}
                className="mt-6 w-full rounded-full bg-neutral-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-neutral-700"
              >
                Send to Designer
              </button>
            )}
          </div>

          {showSubmit && (
            <form
              onSubmit={handleSubmitBrief}
              className="space-y-3 rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm"
            >
              <h3 className="text-sm font-bold text-neutral-900">Where should we send your quote?</h3>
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
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="City / Pin Code"
                  value={customerArea}
                  onChange={(e) => setCustomerArea(e.target.value)}
                  className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-900 placeholder-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none"
                />
                <select
                  value={deliveryId}
                  onChange={(e) => setDeliveryId(e.target.value as DeliveryOption['id'])}
                  className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-xs text-neutral-900 focus:border-neutral-900 focus:bg-white focus:outline-none"
                >
                  {DELIVERY_OPTIONS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.id === 'courier_india'
                        ? 'Pan-India Courier'
                        : d.id === 'porter_north_blr'
                        ? 'Bengaluru Express'
                        : 'Free Pickup'}
                    </option>
                  ))}
                </select>
              </div>

              {submitError && (
                <div className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
                  {submitError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-neutral-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sending...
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
