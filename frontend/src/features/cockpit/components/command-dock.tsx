'use client';

import {
  Lock,
  Navigation,
  ShieldCheck,
  Terminal,
  Unlock,
} from 'lucide-react';
import type { CommandConsoleTab } from '@/features/commands/command-console-modal';
import type { CobanCommandType, VehicleTelemetry } from '@/lib/api';

interface CommandDockProps {
  device: VehicleTelemetry;
  commandToast: { kind: 'info' | 'error'; text: string } | null;
  lastReceivedEvent: { deviceId: number; message: string; at: string } | null;
  onOpenConsoleTab: (tab: CommandConsoleTab) => void;
  onRequestCutOil: () => void;
  onTriggerCommand: (commandType: CobanCommandType) => void;
}

export function CommandDock({
  device,
  commandToast,
  lastReceivedEvent,
  onOpenConsoleTab,
  onRequestCutOil,
  onTriggerCommand,
}: CommandDockProps) {
  return (
    <div className="absolute bottom-4 right-3 z-20 w-[calc(100vw-24px)] max-w-[330px] rounded-2xl border border-zinc-800/85 bg-[#11151b]/90 p-3.5 shadow-[0_24px_70px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:bottom-5 sm:right-5">
      <div className="mb-2.5 flex items-center justify-between">
        <span className="text-xs font-semibold text-zinc-200">
          Tactical Command Dock
        </span>
        <div className="flex items-center gap-1.5">
          {device.oilCut && (
            <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
              IMMOBILIZED
            </span>
          )}
          <button
            type="button"
            onClick={() => onOpenConsoleTab('presets')}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-medium text-cyan-300 transition hover:bg-cyan-500/20"
          >
            Presets
          </button>
          <button
            type="button"
            onClick={() => onOpenConsoleTab('history')}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-zinc-700/80 bg-[#171c23] px-2 py-0.5 text-[10px] font-medium text-zinc-300 transition hover:border-cyan-500/50 hover:text-cyan-300"
          >
            History
          </button>
          <button
            type="button"
            onClick={() => onOpenConsoleTab('send')}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-zinc-700/80 bg-[#171c23] px-2 py-0.5 text-[10px] font-medium text-zinc-300 transition hover:border-emerald-500/50 hover:text-emerald-300"
          >
            <Terminal className="h-3 w-3" />
            All A–Z
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onRequestCutOil}
          className="cursor-pointer rounded-lg bg-[#f43f5e] px-3 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(244,63,94,0.3)] transition hover:bg-[#e11d48]"
        >
          Cut Oil &amp; Engine
        </button>
        <button
          type="button"
          onClick={() => onTriggerCommand('resume_oil')}
          className="cursor-pointer rounded-lg bg-[#10b981] px-3 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(16,185,129,0.28)] transition hover:bg-[#059669]"
        >
          Resume Oil
        </button>
      </div>

      <div className="mt-2 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => onTriggerCommand('arm')}
          className={`flex cursor-pointer items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition ${
            device.armed
              ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
              : 'border-zinc-700/80 bg-[#171c23] text-zinc-200 hover:bg-zinc-800'
          }`}
        >
          <Lock className="h-3 w-3" />
          Arm
        </button>
        <button
          type="button"
          onClick={() => onTriggerCommand('disarm')}
          className="flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-zinc-700/80 bg-[#171c23] px-2 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
        >
          <Unlock className="h-3 w-3" />
          Disarm
        </button>
        <button
          type="button"
          onClick={() => onTriggerCommand('locate')}
          className="flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-zinc-700/80 bg-[#171c23] px-2 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
        >
          <Navigation className="h-3 w-3" />
          Locate Now
        </button>
      </div>

      {commandToast && (
        <div
          className={`mt-2.5 flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] ${
            commandToast.kind === 'error'
              ? 'border-rose-500/35 bg-rose-500/10 text-rose-300'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          {commandToast.text}
        </div>
      )}

      {lastReceivedEvent && lastReceivedEvent.deviceId === device.id && (
        <div className="mt-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] text-cyan-200">
          <div className="flex items-center justify-between text-[10px] text-cyan-400">
            <span>LIVE DATA RECEIVED</span>
            <span className="font-mono-tabular">
              {new Date(lastReceivedEvent.at).toLocaleTimeString()}
            </span>
          </div>
          <div className="font-mono-tabular mt-0.5 truncate">
            {lastReceivedEvent.message}
          </div>
        </div>
      )}
    </div>
  );
}
