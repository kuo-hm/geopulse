'use client';

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { queryKeys } from '@/lib/api/queries';
import {
  connectTelemetrySocket,
  disconnectTelemetrySocket,
  subscribeTelemetryDevice,
} from '@/lib/realtime/telemetry-socket';
import { useTelemetryStore } from '@/store/use-telemetry-store';

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            retry: 1,
          },
        },
      }),
  );

  const hydrateFromStorage = useTelemetryStore(
    (state) => state.hydrateFromStorage,
  );
  const accessToken = useTelemetryStore((state) => state.accessToken);
  const activeDeviceId = useTelemetryStore((state) => state.activeDeviceId);

  useEffect(() => {
    hydrateFromStorage();
  }, [hydrateFromStorage]);

  useEffect(() => {
    if (!accessToken) {
      disconnectTelemetrySocket();
      return;
    }

    const socket = connectTelemetrySocket(accessToken, {
      onCommandResult: (deviceId) => {
        void queryClient.invalidateQueries({
          queryKey: ['devices', deviceId, 'commands'],
        });
      },
      onAlertReceived: () => {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.alerts.unacknowledged,
        });
      },
    });

    return () => {
      socket.disconnect();
    };
  }, [accessToken, queryClient]);

  useEffect(() => {
    subscribeTelemetryDevice(activeDeviceId);
  }, [activeDeviceId]);

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
