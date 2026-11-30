'use client';

import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  mapApiAlertToLiveAlert,
  useAlertsQuery,
  useDevicesQuery,
} from '@/lib/api';
import { useTelemetryStore } from '@/store/use-telemetry-store';

export function DashboardGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const hydrated = useTelemetryStore((state) => state.hydrated);
  const accessToken = useTelemetryStore((state) => state.accessToken);
  const syncDevicesFromApi = useTelemetryStore(
    (state) => state.syncDevicesFromApi,
  );
  const setAlerts = useTelemetryStore((state) => state.setAlerts);

  const isAuthenticated = hydrated && Boolean(accessToken);

  useEffect(() => {
    if (hydrated && !accessToken) {
      router.replace('/login');
    }
  }, [hydrated, accessToken, router]);

  const { data: apiDevices } = useDevicesQuery({
    enabled: isAuthenticated,
  });

  const { data: alertsResponse } = useAlertsQuery({
    enabled: isAuthenticated,
  });

  useEffect(() => {
    if (Array.isArray(apiDevices)) {
      syncDevicesFromApi(apiDevices);
    }
  }, [apiDevices, syncDevicesFromApi]);

  useEffect(() => {
    if (Array.isArray(alertsResponse?.items)) {
      setAlerts(alertsResponse.items.map(mapApiAlertToLiveAlert));
    }
  }, [alertsResponse, setAlerts]);

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090b] text-sm text-zinc-400">
        Verifying session...
      </div>
    );
  }

  return <>{children}</>;
}
