'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTelemetryStore } from '@/store/use-telemetry-store';

export default function HomePage() {
  const router = useRouter();
  const hydrated = useTelemetryStore((state) => state.hydrated);
  const accessToken = useTelemetryStore((state) => state.accessToken);

  useEffect(() => {
    if (!hydrated) return;
    router.replace(accessToken ? '/dashboard' : '/login');
  }, [hydrated, accessToken, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#09090b] text-sm text-zinc-400">
      Initializing GeoPulse Telemetry...
    </div>
  );
}
