'use client';

import { useMemo, useState } from 'react';
import { AlertTriangle, Send } from 'lucide-react';
import type { CobanCommandType } from '@/lib/api';
import type { CommandDef } from '../command-catalog';
import {
  buildCommandFramePreview,
  COBAN_COMMANDS,
  COMMAND_CATEGORIES,
} from '../command-catalog';

interface SendCommandTabProps {
  imei: string;
  onSend: (
    commandType: CobanCommandType,
    params?: Record<string, unknown>,
  ) => Promise<void>;
  onSent: () => void;
  onClose: () => void;
}

export function SendCommandTab({
  imei,
  onSend,
  onSent,
  onClose,
}: SendCommandTabProps) {
  const [selectedType, setSelectedType] =
    useState<CobanCommandType>('query_status');
  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  const [isSending, setIsSending] = useState(false);

  const selectedCommand = useMemo(
    () =>
      COBAN_COMMANDS.find((command) => command.type === selectedType) ??
      COBAN_COMMANDS[0],
    [selectedType],
  );

  const handleSelectCommand = (nextCommand: CommandDef) => {
    setSelectedType(nextCommand.type);
    const defaultParams: Record<string, string> = {};
    for (const paramDef of nextCommand.params) {
      defaultParams[paramDef.key] = paramDef.defaultValue;
    }
    setParamValues(defaultParams);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSending(true);
    try {
      let resolvedParams: Record<string, unknown> | undefined;
      if (selectedCommand.params.length > 0) {
        resolvedParams = {};
        for (const paramDef of selectedCommand.params) {
          const rawValue = (
            paramValues[paramDef.key] ?? paramDef.defaultValue
          ).trim();
          resolvedParams[paramDef.key] =
            paramDef.type === 'number' ? Number(rawValue) : rawValue;
        }
      }
      await onSend(selectedCommand.type, resolvedParams);
      onSent();
    } finally {
      setIsSending(false);
    }
  };

  const framePreview = buildCommandFramePreview(
    imei,
    selectedCommand,
    paramValues,
  );

  return (
    <form onSubmit={handleSubmit}>
      <div className="mt-4 space-y-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-400">
            Command (A–Z)
          </label>
          <select
            value={selectedCommand.type}
            onChange={(event) => {
              const nextCommand = COBAN_COMMANDS.find(
                (command) => command.type === event.target.value,
              );
              if (nextCommand) handleSelectCommand(nextCommand);
            }}
            className="w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
          >
            {COMMAND_CATEGORIES.map((category) => (
              <optgroup key={category} label={category}>
                {COBAN_COMMANDS.filter(
                  (command) => command.category === category,
                ).map((command) => (
                  <option key={command.type} value={command.type}>
                    [{command.code}] {command.label} ({command.type})
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <p className="mt-1.5 text-xs text-zinc-400">
            {selectedCommand.description}
          </p>
        </div>

        {selectedCommand.params.length > 0 && (
          <div className="grid grid-cols-2 gap-2.5">
            {selectedCommand.params.map((paramDef) => (
              <div key={paramDef.key}>
                <label className="mb-1 block text-xs text-zinc-400">
                  {paramDef.label}
                </label>
                {paramDef.type === 'select' && paramDef.options ? (
                  <select
                    value={paramValues[paramDef.key] ?? paramDef.defaultValue}
                    onChange={(event) =>
                      setParamValues((prev) => ({
                        ...prev,
                        [paramDef.key]: event.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                  >
                    {paramDef.options.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    required
                    type={paramDef.type}
                    value={paramValues[paramDef.key] ?? paramDef.defaultValue}
                    onChange={(event) =>
                      setParamValues((prev) => ({
                        ...prev,
                        [paramDef.key]: event.target.value,
                      }))
                    }
                    placeholder={paramDef.placeholder}
                    className="font-mono-tabular w-full rounded-lg border border-zinc-700 bg-[#171b24] px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                  />
                )}
              </div>
            ))}
          </div>
        )}

        <div className="rounded-lg border border-zinc-800 bg-[#0d1015] px-3 py-2">
          <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
            Downlink Frame
          </div>
          <code className="font-mono-tabular mt-0.5 block break-all text-xs text-emerald-300">
            {framePreview}
          </code>
        </div>

        {selectedCommand.danger && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              High-impact command ({selectedCommand.code}). Verify parameters
              before dispatching.
            </span>
          </div>
        )}
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-lg border border-zinc-700 px-4 py-2 text-xs text-zinc-300 hover:bg-zinc-800"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSending}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
            selectedCommand.danger
              ? 'bg-[#f43f5e] hover:bg-[#e11d48]'
              : 'bg-[#10b981] hover:bg-[#059669]'
          }`}
        >
          <Send className="h-3.5 w-3.5" />
          {isSending ? 'Sending...' : `Send [${selectedCommand.code}]`}
        </button>
      </div>
    </form>
  );
}
