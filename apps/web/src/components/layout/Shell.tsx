import React from 'react';
import {
  Activity,
  Brain,
  CheckCircle2,
  Clock,
  Compass,
  Cpu,
  Layers,
  Radio,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { Badge } from '../common/Badge';

export type ScreenId =
  | 'command'
  | 'eventsense'
  | 'twin'
  | 'prediction'
  | 'twinnode'
  | 'verification'
  | 'audit';

interface ShellProps {
  currentScreen: ScreenId;
  onSelectScreen: (screen: ScreenId) => void;
  isBackendConnected: boolean;
  isWsConnected: boolean;
  tick: number;
  simTime: string;
  seed: number;
  runId: string | null;
  onResetDemo: () => void;
  isResetting: boolean;
  children: React.ReactNode;
}

const SCREEN_TITLES: Record<ScreenId, string> = {
  command: 'Command Centre',
  eventsense: 'EventSense',
  twin: 'Network Twin',
  prediction: 'Prediction & Plans',
  twinnode: 'TwinNode Live Lab',
  verification: 'Verification',
  audit: 'Governance & Audit',
};

export const Shell: React.FC<ShellProps> = ({
  currentScreen,
  onSelectScreen,
  isBackendConnected,
  isWsConnected,
  tick,
  simTime,
  seed,
  runId,
  onResetDemo,
  isResetting,
  children,
}) => {
  const navGroups: {
    group: string;
    items: { id: ScreenId; label: string; icon: React.ReactNode }[];
  }[] = [
    {
      group: 'Operations',
      items: [
        { id: 'command', label: 'Command Centre', icon: <Activity className="w-4 h-4" /> },
        { id: 'eventsense', label: 'EventSense', icon: <Compass className="w-4 h-4" /> },
        { id: 'twin', label: 'Network Twin', icon: <Layers className="w-4 h-4" /> },
      ],
    },
    {
      group: 'Intelligence',
      items: [
        { id: 'prediction', label: 'Prediction & Plans', icon: <Brain className="w-4 h-4" /> },
        { id: 'verification', label: 'Verification', icon: <CheckCircle2 className="w-4 h-4" /> },
      ],
    },
    {
      group: 'Infrastructure',
      items: [
        { id: 'twinnode', label: 'TwinNode Live Lab', icon: <Cpu className="w-4 h-4" /> },
        { id: 'audit', label: 'Governance / Audit', icon: <ShieldAlert className="w-4 h-4" /> },
      ],
    },
  ];

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 text-slate-900 font-sans">
      {/* Left Navigation Rail */}
      <aside className="w-60 flex-shrink-0 flex flex-col border-r border-slate-200 bg-white">
        {/* Brand */}
        <div className="h-14 flex items-center px-4 border-b border-slate-200/80 gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm">
            <Radio className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-semibold tracking-tight text-sm text-slate-900 flex items-center gap-1.5">
              <span>NeuralGrid</span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded border border-slate-200 leading-none">
                v1.5
              </span>
            </div>
            <div className="text-[11px] text-slate-500 leading-tight">
              Network Intelligence
            </div>
          </div>
        </div>

        {/* Navigation Menu */}
        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {navGroups.map((section) => (
            <div key={section.group}>
              <div className="px-2.5 mb-1.5 text-[11px] font-medium text-slate-400">
                {section.group}
              </div>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const active = currentScreen === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => onSelectScreen(item.id)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] transition-colors ${
                        active
                          ? 'bg-blue-50 text-blue-700 font-medium'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
                      }`}
                    >
                      <span className={active ? 'text-blue-600' : 'text-slate-400'}>{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* System Footer */}
        <div className="p-3.5 border-t border-slate-200/80 bg-white space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-semibold text-slate-700 flex-shrink-0">
              T
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-900 truncate">Tanish (Lead)</div>
              <div className="text-[11px] text-slate-500 truncate">Nokia Demo Build · 100 cells</div>
            </div>
          </div>
          <div className="pt-2 border-t border-slate-100 text-[10px] text-slate-400 leading-relaxed">
            Crawl4AI · GDELT DOC · Feedparser
          </div>
        </div>
      </aside>

      {/* Main Container */}
      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        {/* Top Control Bar */}
        <header className="h-14 flex-shrink-0 border-b border-slate-200/80 bg-white px-6 flex items-center justify-between gap-4">
          {/* Left Page Identity & Run Context */}
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-base font-semibold text-slate-900 truncate">
              {SCREEN_TITLES[currentScreen]}
            </h1>
            <Badge type="SYNTHETIC" label="Simulated NOC" />
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
              <span className="text-slate-300">·</span>
              <span className="truncate max-w-[130px]" title={runId || 'INITIAL'}>
                Run {runId ? runId.substring(0, 8) : 'initial'}
              </span>
              <span className="text-slate-300">·</span>
              <span>Seed {seed}</span>
            </div>
          </div>

          {/* Right Status Indicators & Reset Control */}
          <div className="flex items-center gap-2.5 flex-shrink-0">
            {/* Clock & Tick */}
            <div className="hidden sm:flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono text-slate-700 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>Tick {tick}</span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-500">{simTime.substring(11, 19)} UTC</span>
            </div>

            {/* Consolidated API & WebSocket Status Pill */}
            <div
              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs border ${
                isBackendConnected && isWsConnected
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                  : !isBackendConnected
                  ? 'bg-red-50 border-red-200 text-red-700'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
              title={`API: ${isBackendConnected ? 'Online' : 'Disconnected'} | WS: ${
                isWsConnected ? 'Live' : 'Connecting'
              }`}
            >
              <span className="flex items-center gap-1.5 font-medium">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isBackendConnected ? 'bg-emerald-500' : 'bg-red-500'
                  }`}
                />
                <span>API {isBackendConnected ? 'Online' : 'Offline'}</span>
              </span>
              <span className="opacity-30">|</span>
              <span className="flex items-center gap-1.5 font-medium">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isWsConnected ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                <span>{isWsConnected ? 'Live' : 'Connecting'}</span>
              </span>
            </div>

            {/* Reset Demo Button */}
            <button
              onClick={onResetDemo}
              disabled={isResetting}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 rounded-lg transition-colors active:scale-[0.99] disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isResetting ? 'animate-spin' : ''}`} />
              <span>Reset Demo</span>
            </button>
          </div>
        </header>

        {/* Viewport Content */}
        <main className="flex-1 overflow-auto bg-slate-50 px-6 py-5">
          <div className="max-w-[1600px] mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
};
