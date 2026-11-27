'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import { connectTelemetrySocket, disconnectTelemetrySocket } from '@/lib/socket';
import { useTelemetryStore } from '@/store/use-telemetry-store';

export function Providers({ children }: { children: React.ReactNode }) {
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

  const accessToken = useTelemetryStore((s) => s.accessToken);
  const activeDeviceId = useTelemetryStore((s) => s.activeDeviceId);

  useEffect(() => {
    if (!accessToken) {
      disconnectTelemetrySocket();
      return;
    }
    const socket = connectTelemetrySocket(accessToken, activeDeviceId);
    return () => {
      socket.disconnect();
    };
  }, [accessToken, activeDeviceId]);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
