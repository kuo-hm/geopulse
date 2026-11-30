'use client';

import { useEffect, useState } from 'react';
import type { ApiCommand } from '@/lib/api';
import {
  useCancelCommandMutation,
  useRetryCommandMutation,
} from '@/lib/api';
import { COMMAND_STATUS_BADGE_CLASSES } from '../command-catalog';

interface CommandHistoryTabProps {
  deviceId: number;
  commands: ApiCommand[];
  isLoading: boolean;
}

export function CommandHistoryTab({
  deviceId,
  commands,
  isLoading,
}: CommandHistoryTabProps) {
  const retryMutation = useRetryCommandMutation();
  const cancelMutation = useCancelCommandMutation();
  const [activeCommandId, setActiveCommandId] = useState<number | null>(null);
  const [currentTimeMs, setCurrentTimeMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTimeMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleRetry = async (commandId: number) => {
    setActiveCommandId(commandId);
    try {
      await retryMutation.mutateAsync({ deviceId, commandId });
    } finally {
      setActiveCommandId(null);
    }
  };

  const handleCancel = async (commandId: number) => {
    setActiveCommandId(commandId);
    try {
      await cancelMutation.mutateAsync({ deviceId, commandId });
    } finally {
      setActiveCommandId(null);
    }
  };

  if (isLoading && commands.length === 0) {
    return (
      <div className="py-10 text-center text-xs text-zinc-500">
        Loading command history...
      </div>
    );
  }

  if (commands.length === 0) {
    return (
      <div className="py-10 text-center text-xs text-zinc-500">
        No commands sent to this device yet.
      </div>
    );
  }

  return (
    <div className="mt-3 max-h-[380px] space-y-2 overflow-y-auto pr-1">
      {commands.map((commandItem) => {
        const remainingSeconds = commandItem.expiresAt
          ? Math.max(
              0,
              Math.ceil(
                (new Date(commandItem.expiresAt).getTime() - currentTimeMs) /
                  1000,
              ),
            )
          : null;
        const isBusy = activeCommandId === commandItem.id;

        return (
          <div
            key={commandItem.id}
            className="rounded-xl border border-zinc-800 bg-[#0d1015] p-3 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-white">
                  #{commandItem.id} {commandItem.commandType}
                </span>
                <span
                  className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${COMMAND_STATUS_BADGE_CLASSES[commandItem.status]}`}
                >
                  {commandItem.status}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {commandItem.status === 'pending' && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleCancel(commandItem.id)}
                    className="cursor-pointer rounded border border-zinc-700 bg-zinc-800/80 px-2 py-0.5 text-[10px] font-semibold text-zinc-300 hover:border-rose-500/50 hover:text-rose-300 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                )}
                {(commandItem.status === 'failed' ||
                  commandItem.status === 'cancelled') && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleRetry(commandItem.id)}
                    className="cursor-pointer rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50"
                  >
                    Retry
                  </button>
                )}
                <span className="font-mono-tabular text-[11px] text-zinc-500">
                  {new Date(
                    commandItem.sentAt ?? commandItem.createdAt,
                  ).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="mt-1.5 text-[11px] text-zinc-400">
              <span className="text-zinc-500">Sent:</span>{' '}
              <code className="font-mono-tabular text-zinc-200">
                {commandItem.rawCommand}
              </code>
            </div>

            {commandItem.status === 'sent' && remainingSeconds !== null && (
              <div className="mt-1 text-[11px] text-cyan-300/90">
                {remainingSeconds > 0
                  ? `Waiting for tracker ACK · ${remainingSeconds}s left`
                  : 'ACK window expired · finalizing timeout...'}
              </div>
            )}

            {commandItem.status === 'pending' && (
              <div className="mt-1 text-[11px] text-amber-300/90">
                {commandItem.dispatchedAt
                  ? `Dispatching to TCP gateway${remainingSeconds != null ? ` · ${remainingSeconds}s` : ''}...`
                  : 'Queued (device offline — sends on reconnect)'}
              </div>
            )}

            {commandItem.responsePayload && (
              <div className="mt-1 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-200">
                <span className="text-emerald-400">Response:</span>{' '}
                <code className="font-mono-tabular break-all">
                  {commandItem.responsePayload}
                </code>
                {commandItem.ackedAt && (
                  <span className="ml-2 text-[10px] text-emerald-400/80">
                    ({new Date(commandItem.ackedAt).toLocaleTimeString()})
                  </span>
                )}
              </div>
            )}

            {commandItem.errorMsg && (
              <div className="mt-1 rounded-md border border-rose-500/25 bg-rose-500/10 px-2 py-1 text-[11px] text-rose-300">
                {commandItem.status === 'cancelled'
                  ? commandItem.errorMsg
                  : `Error: ${commandItem.errorMsg}`}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
