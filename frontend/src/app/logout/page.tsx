'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { RadarLogo } from '@/components/ui/brand-logo';
import { api } from '@/lib/api';
import { disconnectTelemetrySocket } from '@/lib/realtime/telemetry-socket';
import { STORAGE_KEYS, useTelemetryStore } from '@/store/use-telemetry-store';

export default function LogoutPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const clearAuth = useTelemetryStore((state) => state.clearAuth);

  useEffect(() => {
    let mounted = true;
    const performLogout = async () => {
      const refreshToken =
        useTelemetryStore.getState().refreshToken ??
        (typeof window !== 'undefined'
          ? localStorage.getItem(STORAGE_KEYS.refreshToken)
          : null);
      if (refreshToken) {
        await api.logout(refreshToken).catch(() => undefined);
      }
      disconnectTelemetrySocket();
      queryClient.clear();
      clearAuth();
      if (mounted) {
        router.replace('/login');
      }
    };
    void performLogout();
    return () => {
      mounted = false;
    };
  }, [clearAuth, queryClient, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#090b0f] px-5">
      <div className="w-full max-w-[360px] rounded-2xl border border-zinc-800/80 bg-[#10141a]/95 p-8 text-center shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
        <div className="flex justify-center">
          <RadarLogo size={34} />
        </div>
        <h1 className="mt-4 text-lg font-semibold text-white">Signing out</h1>
        <p className="mt-2 text-xs text-zinc-400">
          Revoking session and returning to login...
        </p>
      </div>
    </div>
  );
}
