import { Box } from 'lucide-react';
import { STUDIO_CONFIG } from '../../shared/studioConfig';

export type AppView = 'home' | 'quote' | 'builder' | 'chat' | 'admin';

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenTrack: () => void;
}

export function Navbar({ activeView, onNavigate, onOpenTrack }: NavbarProps) {
  const links: Array<{ id: AppView; label: string }> = [
    { id: 'quote', label: 'Upload File' },
    { id: 'builder', label: '3D Builder' },
    { id: 'chat', label: 'Pitch an Idea' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        {/* Clean Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2.5 text-left transition hover:opacity-80"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-900 text-white">
            <Box className="h-4 w-4" />
          </span>
          <span className="text-[15px] font-bold tracking-tight text-neutral-900">
            {STUDIO_CONFIG.brandName}
          </span>
        </button>

        {/* Minimal Center Nav */}
        <nav className="hidden items-center gap-1 md:flex">
          {links.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                  active
                    ? 'bg-neutral-100 text-neutral-900'
                    : 'text-neutral-500 hover:text-neutral-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Quiet Right Actions */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenTrack}
            className="text-sm font-medium text-neutral-500 transition hover:text-neutral-900"
          >
            Track Order
          </button>
          <button
            type="button"
            onClick={() => onNavigate('quote')}
            className="rounded-full bg-neutral-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-neutral-700"
          >
            Get Quote
          </button>
        </div>
      </div>

      {/* Compact Mobile Nav */}
      <div className="flex items-center justify-center gap-1 border-t border-neutral-100 px-4 py-2 md:hidden">
        {links.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                active
                  ? 'bg-neutral-900 text-white'
                  : 'text-neutral-600 hover:bg-neutral-100'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </header>
  );
}
