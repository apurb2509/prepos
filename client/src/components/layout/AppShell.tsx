import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { PwaPrompt } from './PwaPrompt';

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="relative min-h-screen flex flex-col bg-app text-main overflow-x-clip">
      {/* Fixed GPU-cached geometric pattern layer so scrolling stays buttery 60-120 FPS */}
      <div
        aria-hidden="true"
        className="prepos-bg-pattern pointer-events-none fixed inset-0 z-0 gpu-smooth"
        style={{ contain: 'strict' }}
      />
      <div className="relative z-10 min-h-screen flex flex-col">
        <TopBar onMenuClick={() => setMobileOpen(true)} />
        <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
        <main className="flex-1 px-3 sm:px-5 py-4 sm:py-5 max-w-[1600px] w-full mx-auto">
          <PwaPrompt />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
