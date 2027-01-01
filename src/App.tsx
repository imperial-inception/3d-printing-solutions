import { useState } from 'react';
import { STUDIO_CONFIG } from '../shared/studioConfig';
import { AdminView } from './components/AdminView';
import { BuilderView, type BuilderOrderTransfer } from './components/BuilderView';
import { HomeView } from './components/HomeView';
import { IdeaChatView } from './components/IdeaChatView';
import { Navbar, type AppView } from './components/Navbar';
import { QuoteView } from './components/QuoteView';
import { TrackModal } from './components/TrackModal';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('home');
  const [droppedHomeFile, setDroppedHomeFile] = useState<File | null>(null);
  const [presetMaterialId, setPresetMaterialId] = useState<string | null>(null);
  const [builderTransfer, setBuilderTransfer] = useState<BuilderOrderTransfer | null>(null);
  const [trackOpen, setTrackOpen] = useState(false);

  const navigate = (view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDropFileFromHome = (file: File) => {
    setDroppedHomeFile(file);
    navigate('quote');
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
    <div className="flex min-h-screen flex-col bg-[#FAFAFA] text-neutral-900">
      <Navbar
        activeView={activeView}
        onNavigate={navigate}
        onOpenTrack={() => setTrackOpen(true)}
      />

      <main className="flex-1">
        {activeView === 'home' && (
          <HomeView
            onNavigate={navigate}
            onDropFileFromHome={handleDropFileFromHome}
            onPickMaterialForQuote={handlePickMaterialForQuote}
          />
        )}
        {activeView === 'quote' && (
          <QuoteView
            onSwitchToChat={() => navigate('chat')}
            onSwitchToBuilder={() => navigate('builder')}
            initialFile={droppedHomeFile}
            onConsumeInitialFile={() => setDroppedHomeFile(null)}
            initialMaterialId={presetMaterialId}
            onConsumeInitialMaterial={() => setPresetMaterialId(null)}
            prefilledTransfer={builderTransfer}
            onConsumeTransfer={() => setBuilderTransfer(null)}
          />
        )}
        {activeView === 'builder' && <BuilderView onSendToQuote={handleBuilderToQuote} />}
        {activeView === 'chat' && <IdeaChatView />}
        {activeView === 'admin' && <AdminView />}
      </main>

      <TrackModal open={trackOpen} onClose={() => setTrackOpen(false)} />

      <footer className="border-t border-neutral-200/80 bg-white py-8 text-xs text-neutral-400">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
          <div>
            <span className="font-semibold text-neutral-700">{STUDIO_CONFIG.brandName}</span>
            <span className="mx-2">·</span>
            <span>Ships across India</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button onClick={() => navigate('quote')} className="hover:text-neutral-900">
              Upload File
            </button>
            <button onClick={() => navigate('builder')} className="hover:text-neutral-900">
              3D Builder
            </button>
            <button onClick={() => navigate('chat')} className="hover:text-neutral-900">
              Pitch an Idea
            </button>
            <a
              href={`https://wa.me/${STUDIO_CONFIG.contact.defaultWhatsappDigits}`}
              target="_blank"
              rel="noreferrer"
              className="hover:text-neutral-900"
            >
              WhatsApp
            </a>
            <button onClick={() => setTrackOpen(true)} className="hover:text-neutral-900">
              Track Order
            </button>
            <button onClick={() => navigate('admin')} className="hover:text-neutral-900">
              Studio Login
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
