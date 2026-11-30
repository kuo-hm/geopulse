'use client';

import { useMemo, useState } from 'react';
import { History, RefreshCw, Send, Sliders, Terminal } from 'lucide-react';
import { ModalShell } from '@/components/ui/modal-shell';
import type { CobanCommandType } from '@/lib/api';
import { useCommandsQuery } from '@/lib/api';
import { useTelemetryStore } from '@/store/use-telemetry-store';
import { CommandHistoryTab } from './components/command-history-tab';
import { PresetsTab } from './components/presets-tab';
import { SendCommandTab } from './components/send-command-tab';

export type CommandConsoleTab = 'presets' | 'send' | 'history';

interface CommandConsoleModalProps {
  deviceId: number;
  deviceName: string;
  imei: string;
  initialTab?: CommandConsoleTab;
  onClose: () => void;
  onSend: (
    commandType: CobanCommandType,
    params?: Record<string, unknown>,
  ) => Promise<void>;
}

export function CommandConsoleModal({
  deviceId,
  deviceName,
  imei,
  initialTab = 'presets',
  onClose,
  onSend,
}: CommandConsoleModalProps) {
  const devices = useTelemetryStore((state) => state.devices);
  const device = useMemo(
    () => devices.find((candidate) => candidate.id === deviceId),
    [devices, deviceId],
  );

  const [activeTab, setActiveTab] = useState<CommandConsoleTab>(initialTab);

  const {
    data: commandsResponse,
    isLoading: isHistoryLoading,
    isFetching: isHistoryFetching,
    refetch: refetchHistory,
  } = useCommandsQuery(deviceId, 50);

  const commandHistory = commandsResponse?.items ?? [];

  return (
    <ModalShell
      title="Coban GPS-311 Command Console"
      subtitle={
        <span>
          {deviceName} &bull; <span className="font-mono-tabular">{imei}</span>
        </span>
      }
      icon={<Terminal className="h-4 w-4 text-emerald-400" />}
      onClose={onClose}
    >
      <div className="mt-3 flex items-center justify-between border-b border-zinc-800/80 pb-2">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('presets')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              activeTab === 'presets'
                ? 'border border-cyan-500/35 bg-cyan-500/15 text-cyan-300'
                : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            Presets &amp; Settings
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('send')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              activeTab === 'send'
                ? 'border border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
            }`}
          >
            <Send className="h-3.5 w-3.5" />
            Send Command
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              activeTab === 'history'
                ? 'border border-cyan-500/35 bg-cyan-500/15 text-cyan-300'
                : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            History ({commandHistory.length})
          </button>
        </div>

        {activeTab === 'history' && (
          <button
            type="button"
            onClick={() => void refetchHistory()}
            disabled={isHistoryFetching}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-zinc-700 px-2.5 py-1 text-[11px] text-zinc-300 hover:bg-zinc-800 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3 w-3 ${isHistoryFetching ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
        )}
      </div>

      {activeTab === 'presets' && (
        <PresetsTab
          deviceId={deviceId}
          device={device}
          onSendCommand={(commandType) => onSend(commandType)}
        />
      )}

      {activeTab === 'send' && (
        <SendCommandTab
          imei={imei}
          onSend={onSend}
          onSent={() => setActiveTab('history')}
          onClose={onClose}
        />
      )}

      {activeTab === 'history' && (
        <CommandHistoryTab
          deviceId={deviceId}
          commands={commandHistory}
          isLoading={isHistoryLoading}
        />
      )}
    </ModalShell>
  );
}
