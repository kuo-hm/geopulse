'use client';

import { AlertTriangle, Bell } from 'lucide-react';
import type { AlertSeverity, LiveAlertItem } from '@/lib/api';
import { useAckAlertMutation } from '@/lib/api';

const ALERT_SEVERITY_STYLES: Record<
  AlertSeverity,
  { container: string; iconColor: string }
> = {
  critical: {
    container:
      'border-rose-500/40 bg-[#2a1519]/88 text-rose-100 hover:border-rose-400/70',
    iconColor: 'text-rose-400',
  },
  warning: {
    container:
      'border-amber-500/40 bg-[#272013]/88 text-amber-100 hover:border-amber-400/70',
    iconColor: 'text-amber-400',
  },
  info: {
    container:
      'border-cyan-500/40 bg-[#102229]/88 text-cyan-100 hover:border-cyan-400/70',
    iconColor: 'text-cyan-400',
  },
};

interface LiveAlertBannerProps {
  alerts: LiveAlertItem[];
  onDismiss: (alertId: string) => void;
}

export function LiveAlertBanner({ alerts, onDismiss }: LiveAlertBannerProps) {
  const ackAlertMutation = useAckAlertMutation();
  const topAlert = alerts[0];
  if (!topAlert) return null;

  const severityStyle = ALERT_SEVERITY_STYLES[topAlert.severity];

  const handleAcknowledge = () => {
    const parsedId = Number(topAlert.id);
    if (Number.isInteger(parsedId) && parsedId > 0) {
      void ackAlertMutation.mutateAsync(parsedId).catch(() => undefined);
    }
    onDismiss(topAlert.id);
  };

  return (
    <div className="absolute right-3 top-28 z-20 sm:right-5 sm:top-20">
      <button
        type="button"
        onClick={handleAcknowledge}
        title="Click to acknowledge alert"
        className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-4 py-2.5 text-left text-xs font-medium shadow-2xl backdrop-blur-xl transition sm:text-sm ${severityStyle.container}`}
      >
        {topAlert.severity === 'info' ? (
          <Bell className={`h-4 w-4 shrink-0 ${severityStyle.iconColor}`} />
        ) : (
          <AlertTriangle
            className={`h-4 w-4 shrink-0 ${severityStyle.iconColor}`}
          />
        )}
        <span>{topAlert.title}</span>
      </button>
    </div>
  );
}
