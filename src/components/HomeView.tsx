import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  Flame,
  Globe2,
  GraduationCap,
  Layers,
  MessageSquareText,
  Package,
  Shield,
  Sliders,
  Sparkles,
  Truck,
  Upload,
  Wand2,
  Wrench,
} from 'lucide-react';
import { MATERIALS, STUDIO_CONFIG } from '../../shared/studioConfig';
import type { AppView } from './Navbar';

interface HomeViewProps {
  onNavigate: (view: AppView) => void;
  onStartIdeaPreset: (prompt: string) => void;
  onPickMaterialForQuote: (materialId: string) => void;
}

const SHOWCASE_IDEAS = [
  {
    title: 'Hardware & IoT Enclosures',
    material: 'ABS / PETG-CF',
    priceRange: '₹350 – ₹1,200',
    desc: 'Warp-free PCB cases, ESP32/Raspberry Pi housings, DIN-rail mounts, and functional test jigs shipped nationwide.',
    prompt:
      'I need a custom enclosure for an ESP32 + sensor PCB, roughly 100x65x35 mm, with screw bosses and a USB-C cutout.',
    icon: Cpu,
  },
  {
    title: 'Broken Appliance & Car Clips',
    material: 'PETG / ABS',
    priceRange: '₹250 – ₹600',
    desc: 'Save a ₹5,000 appliance with a custom-modeled replacement knob, hinge, handle clip, or mount from just a photo.',
    prompt:
      'My washing machine plastic control knob broke and I want a stronger replacement printed in matte black.',
    icon: Wrench,
  },
  {
    title: 'College Robotics & Drone Parts',
    material: 'PETG / TPU / PA-CF',
    priceRange: '₹200 – ₹1,500',
    desc: 'Fast turnaround for robotics competitions, FPV GoPro mounts, gearboxes & final-year engineering capstones across India.',
    prompt:
      'We need 4 shock-absorbing FPV drone camera mounts and sensor brackets for our engineering robotics project.',
    icon: GraduationCap,
  },
  {
    title: 'Lithophane Photo Lamps',
    material: 'Arctic White PLA',
    priceRange: '₹550 – ₹1,100',
    desc: 'High-detail single-color backlit photo lamps—stunning personalized anniversary, birthday, or housewarming gifts.',
    prompt:
      'I want a custom backlit lithophane photo lamp as an anniversary gift, around 14 cm tall in white PLA.',
    icon: Sparkles,
  },
  {
    title: '2-Tone UPI QR & Desk Stands',
    material: 'PLA+ (2-Tone Swap)',
    priceRange: '₹350 – ₹750',
    desc: 'Crisp raised-text counter stands, door nameplates, and logo keychains via pause-at-layer filament swaps.',
    prompt:
      'I want a 2-tone matte black and white UPI QR code stand with my shop name raised on top for my counter.',
    icon: Layers,
  },
  {
    title: 'Outdoor Weatherproof Mounts',
    material: 'ASA (UV Safe)',
    priceRange: '₹300 – ₹950',
    desc: 'UV-stabilized outdoor CCTV brackets, solar sensor covers, and automotive mounts built for Indian sun & monsoon.',
    prompt:
      'I need a weatherproof outdoor wall bracket for a CCTV camera exposed to direct sunlight and rain.',
    icon: Shield,
  },
];

type EnvChoice = 'indoor' | 'outdoor' | 'heat' | 'flex';
type LoadChoice = 'display' | 'functional' | 'heavy';

function recommendMaterial(env: EnvChoice, load: LoadChoice): {
  materialId: string;
  reason: string;
} {
  if (env === 'flex') {
    return {
      materialId: 'tpu',
      reason: 'TPU 95A bends without snapping and absorbs vibration & hard impacts.',
    };
  }
  if (env === 'outdoor') {
    return {
      materialId: load === 'heavy' ? 'petg_cf' : 'asa',
      reason:
        load === 'heavy'
          ? 'PETG-CF combines outdoor weather resistance with ultra-stiff carbon fiber strength.'
          : 'ASA resists harsh Indian UV sunlight & monsoon rain without yellowing or warping.',
    };
  }
  if (env === 'heat') {
    return {
      materialId: load === 'heavy' ? 'pa_cf' : 'abs',
      reason:
        load === 'heavy'
          ? 'PA-CF (Nylon Carbon Fiber) withstands up to 120°C and aerospace-grade mechanical loads.'
          : 'Enclosed-chamber ABS handles car cabin heat & warm electronics up to ~95°C warp-free.',
    };
  }
  // Indoor
  if (load === 'heavy') {
    return {
      materialId: 'petg_cf',
      reason: 'PETG-CF prints ultra-stiff with a sleek stealth-matte finish that hides layer lines.',
    };
  }
  if (load === 'functional') {
    return {
      materialId: 'petg',
      reason: 'PETG is our best value functional filament — tough, moisture-resistant, and durable.',
    };
  }
  return {
    materialId: 'pla',
    reason: 'PLA / Matte PLA delivers razor-sharp surface detail at our lowest per-gram price.',
  };
}

export function HomeView({
  onNavigate,
  onStartIdeaPreset,
  onPickMaterialForQuote,
}: HomeViewProps) {
  const [quizEnv, setQuizEnv] = useState<EnvChoice>('indoor');
  const [quizLoad, setQuizLoad] = useState<LoadChoice>('functional');

  const rec = recommendMaterial(quizEnv, quizLoad);
  const recMat = MATERIALS.find((m) => m.id === rec.materialId) || MATERIALS[2];

  return (
    <div className="space-y-16 pb-20">
      {/* HERO */}
      <section className="relative overflow-hidden border-b border-zinc-800/80 bg-cad-grid">
        <div className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 left-10 h-64 w-64 rounded-full bg-amber-500/10 blur-3xl" />

        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-medium text-emerald-300">
                <Globe2 className="h-3.5 w-3.5" />
                <span>Pan-India Air Shipping (Free ≥ ₹1,500) • Express Same-Day in Bengaluru</span>
              </div>

              <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
                Upload a 3D File, Build Live, or{' '}
                <span className="bg-gradient-to-r from-emerald-400 to-amber-300 bg-clip-text text-transparent">
                  Just Pitch Your Idea.
                </span>
              </h1>

              <p className="max-w-2xl text-base leading-relaxed text-zinc-300 sm:text-lg">
                Anyone across India can order precision parts printed on our enclosed{' '}
                <strong className="text-white">Bambu Lab P2S</strong>. Inspect{' '}
                <code className="text-emerald-300">.STL</code> layers live in 3D, customize signs
                &amp; enclosures with zero CAD skills, or chat with our AI Design Assistant to turn
                a sketch or broken part into a finished print.
              </p>

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  onClick={() => onNavigate('quote')}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
                >
                  <Upload className="h-4 w-4" />
                  <span>Upload 3D File</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  onClick={() => onNavigate('builder')}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-5 py-3.5 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
                >
                  <Wand2 className="h-4 w-4" />
                  <span>Instant 3D Builder</span>
                </button>
                <button
                  onClick={() => onNavigate('chat')}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-5 py-3.5 text-sm font-semibold text-amber-200 transition hover:bg-amber-500/20"
                >
                  <MessageSquareText className="h-4 w-4" />
                  <span>AI Idea Chat</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs text-zinc-400">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  Ships tracked to every Indian pin code
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  Same-day pickup / Porter in Bengaluru
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-sky-400" />
                  Starting ₹200 min order
                </span>
              </div>
            </div>

            {/* P2S MACHINE SPEC CARD */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-2xl">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                  <div>
                    <div className="font-mono text-xs uppercase tracking-wider text-emerald-400">
                      Production Hardware
                    </div>
                    <div className="text-xl font-bold text-white">
                      {STUDIO_CONFIG.printer.model}
                    </div>
                    <div className="text-xs text-zinc-400">{STUDIO_CONFIG.printer.type}</div>
                  </div>
                  <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-xs text-emerald-300">
                    ONLINE
                  </span>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3">
                    <dt className="text-zinc-400">Build Volume</dt>
                    <dd className="mt-1 font-mono text-sm font-semibold text-white">
                      256 × 256 × 256 mm
                    </dd>
                  </div>
                  <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3">
                    <dt className="text-zinc-400">Hotend / Bed</dt>
                    <dd className="mt-1 font-mono text-sm font-semibold text-white">
                      300°C / 110°C
                    </dd>
                  </div>
                  <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3">
                    <dt className="text-zinc-400">Extruder &amp; Nozzle</dt>
                    <dd className="mt-1 font-medium text-zinc-200">Hardened Steel (CF-Ready)</dd>
                  </div>
                  <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3">
                    <dt className="text-zinc-400">Color Capability</dt>
                    <dd className="mt-1 font-medium text-zinc-200">
                      Single-Color + 2-Tone Layer Swap
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-200/90">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                    <Flame className="h-3.5 w-3.5" />
                    True Engineering Plastics
                  </div>
                  <p className="mt-1 text-zinc-300">
                    Enclosed chamber prints warp-free <strong>ABS, ASA, PETG, TPU</strong>, and
                    stiff <strong>PETG-CF / PA-CF</strong> carbon-fiber parts—packed safely and
                    shipped pan-India.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* THREE UNIQUE WAYS TO ORDER */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-white sm:text-3xl">
            3 Ways to Bring Your Part to Life
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Unlike standard STL-only portals, you can order with a file, design right in your
            browser, or just describe an idea.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          <div className="flex flex-col justify-between rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-300">
                <Upload className="h-3.5 w-3.5" />
                TRACK 1 • HAVE A 3D FILE
              </div>
              <h3 className="mt-3 text-lg font-bold text-white">
                3D Layer Inspector &amp; Instant Quote
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                Drop your <code>.STL</code>, <code>.STEP</code>, <code>.3MF</code>, or{' '}
                <code>.OBJ</code>. Scrub through print layers live, scale from 50%–200%, fix
                inch-scaled exports in 1 click, and get instant ₹ pricing.
              </p>
            </div>
            <button
              onClick={() => onNavigate('quote')}
              className="mt-6 inline-flex w-fit items-center gap-2 rounded-lg bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500 hover:text-zinc-950"
            >
              Upload &amp; Inspect File <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-emerald-500/35 bg-zinc-900/80 p-6 shadow-lg shadow-emerald-500/5">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1 font-mono text-[11px] font-bold text-zinc-950">
                <Wand2 className="h-3.5 w-3.5" />
                TRACK 2 • ZERO-CAD BUILDER
              </div>
              <h3 className="mt-3 text-lg font-bold text-white">
                Live Parametric 3D Customizer
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                Type your name for a <strong>2-Tone Door/Desk Sign</strong>, or drag sliders to
                generate a custom <strong>PCB Enclosure</strong> or <strong>Wall L-Bracket</strong>{' '}
                in real-time 3D—and order or download the free <code>.STL</code>!
              </p>
            </div>
            <button
              onClick={() => onNavigate('builder')}
              className="mt-6 inline-flex w-fit items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400"
            >
              Open 3D Builder <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-amber-500/35 bg-zinc-900/60 p-6">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-3 py-1 font-mono text-[11px] font-semibold text-amber-300">
                <MessageSquareText className="h-3.5 w-3.5" />
                TRACK 3 • ONLY HAVE AN IDEA
              </div>
              <h3 className="mt-3 text-lg font-bold text-white">
                AI Idea-to-CAD Design Assistant
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                Snap a photo of a broken part or describe a custom gadget. Our AI captures
                dimensions, picks the right filament, and hands a clean CAD brief to our designer
                who models &amp; prints it for you.
              </p>
            </div>
            <button
              onClick={() => onNavigate('chat')}
              className="mt-6 inline-flex w-fit items-center gap-2 rounded-lg bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-300 transition hover:bg-amber-500 hover:text-zinc-950"
            >
              Pitch Your Idea <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* UNIQUE INTERACTIVE SMART FILAMENT RECOMMENDER QUIZ */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="rounded-3xl border border-zinc-800 bg-gradient-to-br from-zinc-900 via-zinc-900/90 to-emerald-950/30 p-6 sm:p-8">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-7">
              <div>
                <div className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-emerald-400">
                  <Sliders className="h-3.5 w-3.5" />
                  Not sure which plastic to pick?
                </div>
                <h2 className="mt-1 text-2xl font-bold text-white">
                  5-Second Smart Filament Matcher
                </h2>
              </div>

              <div>
                <div className="mb-2 text-xs font-semibold text-zinc-400">
                  1. Where will this part be used?
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      ['indoor', 'Indoor / Desk'],
                      ['outdoor', 'Outdoors / Sun'],
                      ['heat', 'Car / Hot Electronics'],
                      ['flex', 'Flexible / Shock'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setQuizEnv(id)}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                        quizEnv === id
                          ? 'border-emerald-400 bg-emerald-500/20 text-white'
                          : 'border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {quizEnv !== 'flex' && (
                <div>
                  <div className="mb-2 text-xs font-semibold text-zinc-400">
                    2. How much strength does it need?
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['display', 'Display / Decor'],
                        ['functional', 'Everyday Functional'],
                        ['heavy', 'Heavy Duty / Stiff'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setQuizLoad(id)}
                        className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                          quizLoad === id
                            ? 'border-amber-400 bg-amber-500/20 text-white'
                            : 'border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* LIVE RECOMMENDATION RESULT CARD */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-emerald-500/40 bg-zinc-950/90 p-5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    BEST BAMBU P2S MATCH
                  </span>
                  <span className="font-mono text-sm font-bold text-amber-300">
                    ₹{recMat.pricePerGramInr}/g
                  </span>
                </div>
                <div className="mt-2 text-xl font-extrabold text-white">{recMat.name}</div>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">{rec.reason}</p>

                <div className="mt-3 flex flex-wrap gap-2 font-mono text-[11px] text-zinc-400">
                  <span className="rounded-md bg-zinc-900 px-2 py-1">
                    Heat: up to {recMat.heatResistanceC}°C
                  </span>
                  <span className="rounded-md bg-zinc-900 px-2 py-1">
                    {recMat.outdoorSafe ? 'Outdoor UV Safe' : 'Indoor Best'}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onPickMaterialForQuote(recMat.id)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
                  >
                    Quote with {recMat.name.split(' ')[0]}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onStartIdeaPreset(
                        `I want a custom part printed in ${recMat.name} (${quizEnv} use).`
                      )
                    }
                    className="rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
                  >
                    Pitch Idea
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* WHAT WE PRINT */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-white sm:text-3xl">
            Popular Custom Projects (Click Any to Customize)
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Single-color precision &amp; 2-tone layer-swap prints crafted on our Bambu Lab P2S.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SHOWCASE_IDEAS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="group flex flex-col justify-between rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 transition hover:border-emerald-500/40 hover:bg-zinc-900"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-800 text-emerald-400 group-hover:bg-emerald-500/15">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-full border border-zinc-700 bg-zinc-950 px-2.5 py-0.5 font-mono text-[11px] text-zinc-300">
                      {item.material}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-white">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{item.desc}</p>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-zinc-800/80 pt-3">
                  <span className="font-mono text-xs font-semibold text-emerald-300">
                    {item.priceRange}
                  </span>
                  <button
                    onClick={() => onStartIdeaPreset(item.prompt)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-amber-300 transition hover:text-amber-200"
                  >
                    Customize this <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* TRANSPARENT MATERIAL RATES */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-white sm:text-3xl">
            Transparent All-India Material Rates
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Minimum order ₹{STUDIO_CONFIG.pricing.minimumOrderInr}. Free Pan-India courier on
            orders ₹1,500+. Up to 20% batch discounts for 10–25+ pieces.
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-900/50">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-zinc-800 bg-zinc-950/70 text-xs uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-3">Filament</th>
                <th className="px-4 py-3">Rate / Gram</th>
                <th className="px-4 py-3">Max Temp</th>
                <th className="px-4 py-3">Outdoor / UV</th>
                <th className="px-4 py-3">Best For</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {MATERIALS.map((mat) => (
                <tr key={mat.id} className="hover:bg-zinc-900/80">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-white">{mat.name}</div>
                    <div className="text-[11px] text-emerald-400">{mat.shortTag}</div>
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-amber-300">
                    ₹{mat.pricePerGramInr}/g
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-zinc-300">
                    ~{mat.heatResistanceC}°C
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {mat.outdoorSafe ? (
                      <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                        Yes
                      </span>
                    ) : (
                      <span className="rounded bg-zinc-800 px-2 py-0.5 text-zinc-400">Indoor</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-zinc-400">{mat.bestFor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* PAN-INDIA SHIPPING + BENGALURU EXPRESS */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid gap-6 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-6 md:grid-cols-2">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Truck className="h-4 w-4 text-emerald-400" />
              Nationwide India Shipping (Bluedart / DTDC / Delhivery)
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {STUDIO_CONFIG.serviceRadiusAreas.map((area) => (
                <span
                  key={area}
                  className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1 text-xs text-zinc-300"
                >
                  {area}
                </span>
              ))}
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Package className="h-4 w-4 text-amber-400" />
              Same-Day Pickup &amp; Express Hub (North Bengaluru)
            </div>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              Our studio is based in <strong className="text-zinc-200">Devanahalli, Bengaluru</strong>{' '}
              (minutes from KIADB Aerospace &amp; Hardware Parks and Kempegowda Airport)—offering
              free local pickup, 2-hour Porter delivery across Bengaluru, and fast air dispatch
              nationwide.
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {STUDIO_CONFIG.nearbyColleges.map((college) => (
                <span
                  key={college}
                  className="rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-0.5 text-[11px] text-zinc-400"
                >
                  {college}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
