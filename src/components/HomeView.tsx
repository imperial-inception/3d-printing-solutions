import { useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  MessageSquare,
  ShieldCheck,
  Sliders,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import type { AppView } from './Navbar';

interface HomeViewProps {
  onNavigate: (view: AppView) => void;
  onDropFileFromHome: (file: File) => void;
  onPickMaterialForQuote: (materialId: string) => void;
}

const SIMPLE_MATERIALS = [
  {
    id: 'pla',
    title: 'Everyday',
    subtitle: 'Smooth matte finish',
    idealFor: 'Gifts, desk organizers, lamps & visual models',
    rate: 'From ₹6/g',
  },
  {
    id: 'petg',
    title: 'Strong',
    subtitle: 'Tough & durable',
    idealFor: 'Spare parts, mounts, robotics & electronics boxes',
    rate: 'From ₹9/g',
  },
  {
    id: 'asa',
    title: 'Outdoor',
    subtitle: 'Sun & rain resistant',
    idealFor: 'Car accessories, outdoor cameras & weatherproof mounts',
    rate: 'From ₹14/g',
  },
  {
    id: 'tpu',
    title: 'Flexible',
    subtitle: 'Soft & shock-absorbing',
    idealFor: 'Bumpers, drone camera mounts, grips & gaskets',
    rate: 'From ₹14/g',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Do I need a 3D file to order?',
    a: 'Not at all. You can describe your idea or attach a quick phone photo in Pitch an Idea, or build a custom nameplate, project box, or bracket live in our 3D Builder.',
  },
  {
    q: 'Where do you deliver?',
    a: 'We ship tracked across all of India (free shipping on orders ₹1,500+), with express delivery and free pickup available in Bengaluru.',
  },
  {
    q: 'How much does a custom 3D print cost?',
    a: 'Orders start at ₹200. Upload any STL file for an instant estimate, and we confirm the exact final price on WhatsApp before anything prints.',
  },
  {
    q: 'How fast will I get my order?',
    a: 'Most single parts print within 24–48 hours. Local Bengaluru orders arrive same-day/next-day, and pan-India air parcels take 2–4 business days.',
  },
];

export function HomeView({
  onNavigate,
  onDropFileFromHome,
  onPickMaterialForQuote,
}: HomeViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const handleFile = (f?: File) => {
    if (f) onDropFileFromHome(f);
  };

  return (
    <div className="pb-24">
      {/* HERO — Spacious, focused, zero clutter */}
      <section className="mx-auto max-w-4xl px-4 pb-20 pt-16 text-center sm:px-6 sm:pt-24">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-neutral-500">
          Custom 3D Printing &amp; Design · Delivered Across India
        </p>

        <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-extrabold tracking-tight text-neutral-900 sm:text-6xl sm:leading-[1.08]">
          Turn your ideas into real 3D objects.
        </h1>

        <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-neutral-500 sm:text-lg">
          Upload a 3D file for an instant quote, design a custom part live in your browser, or
          simply describe what you need and we&apos;ll create it for you.
        </p>

        {/* Zero-Friction Hero Drop Zone */}
        <div className="mx-auto mt-10 max-w-xl">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`group cursor-pointer rounded-3xl border-2 border-dashed bg-white px-6 py-9 shadow-sm transition ${
              dragging
                ? 'border-neutral-900 bg-neutral-50'
                : 'border-neutral-300 hover:border-neutral-900 hover:shadow-md'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".stl,.step,.stp,.3mf,.obj"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-900 transition group-hover:bg-neutral-900 group-hover:text-white">
              <Upload className="h-5 w-5" />
            </div>
            <div className="mt-4 text-base font-semibold text-neutral-900">
              Drop your 3D file here to get an instant price
            </div>
            <div className="mt-1 text-xs text-neutral-400">
              Supports STL, STEP, 3MF &amp; OBJ · No account needed
            </div>
          </div>

          {/* Two calm secondary paths for non-CAD visitors */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('chat')}
              className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-5 py-2.5 text-sm font-medium text-neutral-800 shadow-xs transition hover:border-neutral-400"
            >
              <MessageSquare className="h-4 w-4 text-neutral-500" />
              No 3D file? Pitch your idea
            </button>
            <button
              type="button"
              onClick={() => onNavigate('builder')}
              className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-5 py-2.5 text-sm font-medium text-neutral-800 shadow-xs transition hover:border-neutral-400"
            >
              <Wand2 className="h-4 w-4 text-neutral-500" />
              Design a sign or box in 3D
            </button>
          </div>
        </div>

        {/* Quiet Single-Line Trust Bar */}
        <p className="mt-10 text-xs text-neutral-400">
          Orders from ₹200 &nbsp;·&nbsp; Free shipping across India over ₹1,500 &nbsp;·&nbsp; Ready
          in 24–48 hrs
        </p>
      </section>

      {/* THREE SIMPLE WAYS TO ORDER */}
      <section className="border-y border-neutral-200/70 bg-white py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-xl">
            <h2 className="text-2xl font-bold text-neutral-900 sm:text-3xl">
              Three simple ways to start
            </h2>
            <p className="mt-2 text-sm text-neutral-500">
              Whether you already have a 3D model or just a quick photo on your phone.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            <button
              type="button"
              onClick={() => onNavigate('quote')}
              className="group flex flex-col justify-between rounded-3xl border border-neutral-200 bg-[#FAFAFA] p-7 text-left transition hover:border-neutral-400 hover:bg-white"
            >
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-neutral-900 shadow-xs ring-1 ring-neutral-200">
                  <Upload className="h-4 w-4" />
                </div>
                <h3 className="mt-5 text-lg font-bold text-neutral-900">Upload a 3D File</h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-500">
                  Inspect your part in 3D, adjust size or material, and see an instant price before
                  you order.
                </p>
              </div>
              <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-neutral-900">
                Upload file
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('builder')}
              className="group flex flex-col justify-between rounded-3xl border border-neutral-200 bg-[#FAFAFA] p-7 text-left transition hover:border-neutral-400 hover:bg-white"
            >
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-neutral-900 shadow-xs ring-1 ring-neutral-200">
                  <Sliders className="h-4 w-4" />
                </div>
                <h3 className="mt-5 text-lg font-bold text-neutral-900">3D Customizer</h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-500">
                  Type your text for a 2-tone nameplate, or customize a box or wall bracket live in
                  3D—zero software needed.
                </p>
              </div>
              <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-neutral-900">
                Open builder
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('chat')}
              className="group flex flex-col justify-between rounded-3xl border border-neutral-200 bg-[#FAFAFA] p-7 text-left transition hover:border-neutral-400 hover:bg-white"
            >
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-neutral-900 shadow-xs ring-1 ring-neutral-200">
                  <Sparkles className="h-4 w-4" />
                </div>
                <h3 className="mt-5 text-lg font-bold text-neutral-900">Pitch an Idea</h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-500">
                  Broken appliance knob or custom gadget? Chat or send a photo—we design the 3D
                  model and print it for you.
                </p>
              </div>
              <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-neutral-900">
                Start chat
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* PLAIN-ENGLISH MATERIALS (4 simple choices, zero jargon) */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-lg">
            <h2 className="text-2xl font-bold text-neutral-900 sm:text-3xl">
              Materials made simple
            </h2>
            <p className="mt-2 text-sm text-neutral-500">
              Pick based on how you&apos;ll use your part—or ask our assistant to choose for you.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('chat')}
            className="text-sm font-medium text-neutral-600 underline underline-offset-4 hover:text-neutral-900"
          >
            Not sure? Ask our AI assistant
          </button>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SIMPLE_MATERIALS.map((mat) => (
            <button
              key={mat.id}
              type="button"
              onClick={() => onPickMaterialForQuote(mat.id)}
              className="group flex flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-6 text-left transition hover:border-neutral-900 hover:shadow-sm"
            >
              <div>
                <div className="flex items-baseline justify-between">
                  <h3 className="text-base font-bold text-neutral-900">{mat.title}</h3>
                  <span className="text-xs font-medium text-neutral-400">{mat.rate}</span>
                </div>
                <div className="mt-0.5 text-xs font-medium text-neutral-500">{mat.subtitle}</div>
                <p className="mt-4 text-xs leading-relaxed text-neutral-500">{mat.idealFor}</p>
              </div>
              <div className="mt-5 text-xs font-medium text-neutral-900 opacity-70 transition group-hover:opacity-100">
                Quote with {mat.title} →
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* SIMPLE 3-STEP PROMISE */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="rounded-3xl bg-neutral-900 px-8 py-12 text-white sm:px-12 sm:py-14">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-400">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Quality checked before every dispatch
              </div>
              <h2 className="mt-3 text-2xl font-bold sm:text-3xl">
                How it works
              </h2>
              <p className="mt-2 text-sm text-neutral-400">
                Simple, transparent pricing with WhatsApp confirmation before anything prints.
              </p>
            </div>

            <div className="grid gap-6 sm:grid-cols-3 lg:col-span-7">
              <div>
                <div className="text-xs font-semibold text-neutral-400">01</div>
                <div className="mt-1.5 font-semibold text-white">Share</div>
                <p className="mt-1 text-xs leading-relaxed text-neutral-400">
                  Upload a 3D file, build one live, or describe your idea.
                </p>
              </div>
              <div>
                <div className="text-xs font-semibold text-neutral-400">02</div>
                <div className="mt-1.5 font-semibold text-white">Confirm</div>
                <p className="mt-1 text-xs leading-relaxed text-neutral-400">
                  Approve the exact preview and final ₹ quote on WhatsApp.
                </p>
              </div>
              <div>
                <div className="text-xs font-semibold text-neutral-400">03</div>
                <div className="mt-1.5 font-semibold text-white">Delivered</div>
                <p className="mt-1 text-xs leading-relaxed text-neutral-400">
                  Tracked courier anywhere in India, or express pickup in Bengaluru.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
      {/* QUIET COLLAPSIBLE FAQ (Zero visual clutter, great for customers & Google SEO) */}
      <section className="mx-auto max-w-3xl px-4 pt-20 sm:px-6">
        <h2 className="text-center text-xl font-bold text-neutral-900 sm:text-2xl">
          Common questions
        </h2>
        <div className="mt-8 divide-y divide-neutral-200 border-y border-neutral-200">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 py-4 text-left text-sm font-medium text-neutral-900 hover:text-neutral-600"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-neutral-400 transition ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="pb-4 text-sm leading-relaxed text-neutral-500">{item.a}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
