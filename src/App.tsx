import { useEffect, useState } from 'react';
import { STUDIO_CONFIG } from '../shared/studioConfig';
import { AdminView } from './components/AdminView';
import { BuilderView, type BuilderOrderTransfer } from './components/BuilderView';
import { HomeView } from './components/HomeView';
import { IdeaChatView } from './components/IdeaChatView';
import { Navbar, type AppView } from './components/Navbar';
import { QuoteView } from './components/QuoteView';
import { TrackModal } from './components/TrackModal';
import { fetchPublicConfig } from './utils/api';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('home');
  const [aiMode, setAiMode] = useState<'gemini' | 'guided'>('guided');
  const [presetPrompt, setPresetPrompt] = useState<string | null>(null);
  const [presetMaterialId, setPresetMaterialId] = useState<string | null>(null);
  const [builderTransfer, setBuilderTransfer] = useState<BuilderOrderTransfer | null>(null);
  const [trackOpen, setTrackOpen] = useState(false);

  useEffect(() => {
    fetchPublicConfig()
      .then((cfg) => setAiMode(cfg.aiMode))
      .catch(() => {
        // Keep defaults if API is still warming up
      });
  }, []);

  const navigate = (view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartIdeaPreset = (prompt: string) => {
    setPresetPrompt(prompt);
    navigate('chat');
  };

  const handlePickMaterialForQuote = (materialId: string) => {
    setPresetMaterialId(materialId);
    navigate('quote');
  };

  const handleBuilderToQuote = (transfer: BuilderOrderTransfer) => {
    setBuilderTransfer(transfer);
    navigate('quote');
  };

  return (
    <div className="flex min-h-screen flex-col bg-zinc-950 text-zinc-100">
      <Navbar
        activeView={activeView}
        onNavigate={navigate}
        onOpenTrack={() => setTrackOpen(true)}
        aiMode={aiMode}
      />

      <main className="flex-1">
        {activeView === 'home' && (
          <HomeView
            onNavigate={navigate}
            onStartIdeaPreset={handleStartIdeaPreset}
            onPickMaterialForQuote={handlePickMaterialForQuote}
          />
        )}
        {activeView === 'quote' && (
          <QuoteView
            onSwitchToChat={() => navigate('chat')}
            onSwitchToBuilder={() => navigate('builder')}
            initialMaterialId={presetMaterialId}
            onConsumeInitialMaterial={() => setPresetMaterialId(null)}
            prefilledTransfer={builderTransfer}
            onConsumeTransfer={() => setBuilderTransfer(null)}
          />
        )}
        {activeView === 'builder' && <BuilderView onSendToQuote={handleBuilderToQuote} />}
        {activeView === 'chat' && (
          <IdeaChatView
            aiMode={aiMode}
            initialPrompt={presetPrompt}
            onConsumeInitialPrompt={() => setPresetPrompt(null)}
          />
        )}
        {activeView === 'admin' && <AdminView />}
      </main>

      <TrackModal open={trackOpen} onClose={() => setTrackOpen(false)} />

      <footer className="border-t border-zinc-800/80 bg-zinc-950 py-8 text-xs text-zinc-500">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6">
          <div>
            <strong className="text-zinc-300">{STUDIO_CONFIG.brandName}</strong> •{' '}
            {STUDIO_CONFIG.locationShort} • {STUDIO_CONFIG.printer.model} (256³ mm Enclosed)
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button onClick={() => navigate('quote')} className="hover:text-emerald-400">
              Upload STL
            </button>
            <button onClick={() => navigate('builder')} className="hover:text-emerald-400">
              3D Builder
            </button>
            <button onClick={() => navigate('chat')} className="hover:text-amber-300">
              AI Idea Chat
            </button>
            <button onClick={() => setTrackOpen(true)} className="hover:text-white">
              Track Order
            </button>
            <button onClick={() => navigate('admin')} className="hover:text-white">
              Owner Admin
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
