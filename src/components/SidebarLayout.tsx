import React, { useState } from 'react';
import {
  BookCopy,
  BookOpen,
  Camera,
  CheckSquare,
  FolderKanban,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  ScanLine,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { ScreenId } from '../types/library';

interface SidebarLayoutProps {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  onLogout: () => void;
  operatorName: string;
  institutionName: string;
  pendingVerification: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: ScreenId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'scan', label: 'Scan Book', icon: ScanLine },
  { id: 'collection', label: 'Book Collection', icon: BookCopy },
  { id: 'categories', label: 'Categories', icon: FolderKanban },
  { id: 'availability', label: 'Availability Management', icon: CheckSquare },
  { id: 'history', label: 'Processing History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const SCREEN_TITLES: Record<ScreenId, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Operator Dashboard',
    subtitle: 'Overview of university book inventory, AI scan pipeline, and copy availability.',
  },
  scan: {
    title: 'Scan Book',
    subtitle: 'Capture a book cover via camera or upload an image for automated AI cataloging.',
  },
  processing: {
    title: 'AI Processing Pipeline',
    subtitle: 'Real-time optical character recognition, metadata extraction, and subject classification.',
  },
  verification: {
    title: 'Book Verification',
    subtitle: 'Review AI-extracted bibliographic fields and confirm classification before saving.',
  },
  collection: {
    title: 'Book Collection',
    subtitle: 'Search, filter, update, and manage all registered academic titles.',
  },
  availability: {
    title: 'Availability Management',
    subtitle: 'Control individual copy circulation status across registered library holdings.',
  },
  categories: {
    title: 'Category Management',
    subtitle: 'Organize academic subject disciplines used by the AI classification engine.',
  },
  history: {
    title: 'Processing History',
    subtitle: 'Audit trail of scanned book covers, OCR confidence scores, and verification outcomes.',
  },
  settings: {
    title: 'System Settings',
    subtitle: 'Configure SmartLib AI OCR accuracy thresholds, operator profile, and catalog defaults.',
  },
};

export const SidebarLayout: React.FC<SidebarLayoutProps> = ({
  activeScreen,
  onNavigate,
  onLogout,
  operatorName,
  institutionName,
  pendingVerification,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const currentMeta = SCREEN_TITLES[activeScreen];

  const isNavHighlighted = (id: ScreenId) => {
    if (activeScreen === id) return true;
    if ((activeScreen === 'processing' || activeScreen === 'verification') && id === 'scan') return true;
    return false;
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#091124] via-[#0f1b3d] to-[#13224d] text-white">
      {/* Brand */}
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            onNavigate('dashboard');
            setMobileMenuOpen(false);
          }}
          className="flex items-center gap-3 text-left cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-400 to-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-950/50 border border-indigo-300/30">
            <BookOpen className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-display font-bold text-base tracking-tight text-white">SmartLib AI</div>
            <div className="text-[11px] text-indigo-200/75 font-medium">University Admin</div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-indigo-200/50">
          Library Operations
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isNavHighlighted(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-md shadow-indigo-950/40'
                  : 'text-slate-300 hover:text-white hover:bg-white/8'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-indigo-300/80'}`} />
                <span>{item.label}</span>
              </span>
              {item.id === 'scan' && pendingVerification && (
                <span className="w-2 h-2 rounded-full bg-amber-400" title="Pending verification" />
              )}
            </button>
          );
        })}
      </nav>

      {/* AI Engine Status Card */}
      <div className="px-4 pb-4">
        <div className="rounded-xl bg-white/6 border border-white/10 p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-200">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            AI Classification Ready
          </div>
          <p className="mt-1 text-[11px] text-slate-300/80 leading-relaxed">
            SmartLib Vision OCR &amp; Academic Subject Classifier active.
          </p>
        </div>
      </div>

      {/* Operator Footer */}
      <div className="px-4 py-4 border-t border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-indigo-500/30 border border-indigo-400/40 flex items-center justify-center text-xs font-bold text-indigo-100 shrink-0">
            {operatorName
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0])
              .join('')
              .toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-white truncate">{operatorName}</div>
            <div className="text-[11px] text-indigo-200/70 truncate">Library Operator</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          title="Sign Out"
          className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-68 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 h-full shadow-2xl">{renderSidebarContent()}</div>
          <div className="flex-1 bg-slate-900/50 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 py-3.5">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900 truncate">
                    {currentMeta.title}
                  </h1>
                  {(activeScreen === 'processing' || activeScreen === 'verification') && (
                    <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
                      AI Intake Workflow
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 truncate">{currentMeta.subtitle}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="hidden xl:block text-right pr-2 border-r border-slate-200">
                <div className="text-xs font-semibold text-slate-700">{institutionName}</div>
                <div className="text-[11px] text-slate-400">Central Catalog Sync Active</div>
              </div>
              {activeScreen !== 'scan' && activeScreen !== 'processing' && (
                <button
                  type="button"
                  onClick={() => onNavigate('scan')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#1e3a8a] to-[#4f46e5] hover:from-[#172554] hover:to-[#4338ca] text-white text-xs sm:text-sm font-semibold shadow-md shadow-indigo-600/20 transition cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Scan New Book</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 px-4 sm:px-8 py-6">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
};
