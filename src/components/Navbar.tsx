import {
  Box,
  Globe2,
  Layers,
  MessageSquareText,
  PackageSearch,
  ShieldCheck,
  Upload,
  Wand2,
} from 'lucide-react';
import { STUDIO_CONFIG } from '../../shared/studioConfig';

export type AppView = 'home' | 'quote' | 'builder' | 'chat' | 'admin';

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenTrack: () => void;
  aiMode: 'gemini' | 'guided';
}

export function Navbar({ activeView, onNavigate, onOpenTrack, aiMode }: NavbarProps) {
  const navItems: Array<{ id: AppView; label: string; icon: typeof Box; badge?: string }> = [
    { id: 'home', label: 'Studio', icon: Layers },
    { id: 'quote', label: 'Upload & Quote', icon: Upload },
    { id: 'builder', label: '3D Builder', icon: Wand2, badge: 'New' },
    {
      id: 'chat',
      label: 'AI Idea Chat',
      icon: MessageSquareText,
      badge: aiMode === 'gemini' ? 'Gemini' : 'AI',
    },
    { id: 'admin', label: 'Admin', icon: ShieldCheck },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          onClick={() => onNavigate('home')}
          className="flex items-center gap-3 text-left transition hover:opacity-90"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-400 shadow-inner">
            <Box className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-white">
                {STUDIO_CONFIG.brandName}
              </span>
              <span className="hidden rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-300 sm:inline-block">
                Bambu P2S
              </span>
            </div>
            <div className="flex items-center gap-1 text-xs text-zinc-400">
              <Globe2 className="h-3 w-3 text-amber-400" />
              <span>{STUDIO_CONFIG.locationShort}</span>
            </div>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <nav className="flex flex-wrap items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900/80 p-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition sm:px-3 sm:text-sm ${
                    active
                      ? 'bg-emerald-500 text-zinc-950 shadow-sm'
                      : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  <span>{item.label}</span>
                  {item.badge && (
                    <span
                      className={`hidden rounded px-1.5 py-0.5 font-mono text-[10px] lg:inline-block ${
                        active
                          ? 'bg-zinc-950/20 text-zinc-950'
                          : 'bg-zinc-800 text-emerald-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onOpenTrack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-emerald-500/40 hover:text-white"
          >
            <PackageSearch className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden sm:inline">Track Order</span>
          </button>
        </div>
      </div>
    </header>
  );
}
