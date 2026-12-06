'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { PulseWaveLogo } from '@/components/ui/brand-logo';
import { useTelemetryStore } from '@/store/use-telemetry-store';

const NAVIGATION_ITEMS = [
  { label: 'Live Map', mobileLabel: 'Live Map', href: '/dashboard' },
  { label: 'Playback', mobileLabel: 'Playback', href: '/dashboard/playback' },
  {
    label: 'Geofences',
    mobileLabel: 'Geofences',
    href: '/dashboard/geofences',
  },
  { label: 'Reports', mobileLabel: 'Reports', href: '/dashboard/reports' },
  { label: 'Fuel', mobileLabel: 'Fuel', href: '/dashboard/fuel' },
  {
    label: 'Maintenance',
    mobileLabel: 'Service',
    href: '/dashboard/maintenance',
  },
] as const;

function isRouteActive(pathname: string, href: string): boolean {
  if (href === '/dashboard') return pathname === '/dashboard';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function DashboardNavbar() {
  const pathname = usePathname();
  const socketConnected = useTelemetryStore((state) => state.socketConnected);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 p-3 sm:p-4">
      <div className="pointer-events-auto mx-auto flex max-w-[1440px] items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-[#0d1117]/88 px-3 py-2.5 shadow-2xl backdrop-blur-xl sm:px-5">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <PulseWaveLogo size={26} />
          <span className="text-base font-semibold tracking-tight text-white sm:text-lg">
            GeoPulse
          </span>
        </Link>

        <nav className="hidden items-center gap-1.5 md:flex">
          {NAVIGATION_ITEMS.map((navItem) => {
            const active = isRouteActive(pathname, navItem.href);
            return (
              <Link
                key={navItem.href}
                href={navItem.href}
                className={
                  active
                    ? 'rounded-lg border border-cyan-400/70 bg-cyan-500/15 px-3.5 py-1.5 text-xs font-medium text-cyan-200 shadow-[0_0_16px_rgba(34,211,238,0.2)]'
                    : 'rounded-lg px-3.5 py-1.5 text-xs font-medium text-zinc-400 transition hover:bg-zinc-800/60 hover:text-zinc-100'
                }
              >
                {navItem.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/12 px-3 py-1.5 text-xs font-medium text-emerald-300">
            <span
              className={`h-2 w-2 rounded-full ${
                socketConnected
                  ? 'bg-emerald-400 shadow-[0_0_8px_#10b981]'
                  : 'bg-amber-400'
              }`}
            />
            {socketConnected ? 'Connected' : 'Reconnecting'}
          </div>
          <Link
            href="/logout"
            title="Sign Out"
            aria-label="Sign Out"
            className="inline-flex items-center justify-center rounded-lg border border-zinc-700/80 bg-zinc-900/80 p-1.5 text-zinc-300 transition hover:border-rose-500/50 hover:text-rose-300"
          >
            <LogOut className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="pointer-events-auto mt-2 flex items-center justify-center gap-1.5 md:hidden">
        {NAVIGATION_ITEMS.map((navItem) => {
          const active = isRouteActive(pathname, navItem.href);
          return (
            <Link
              key={navItem.href}
              href={navItem.href}
              className={
                active
                  ? 'rounded-md border border-cyan-400/60 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-medium text-cyan-200 backdrop-blur-md'
                  : 'rounded-md border border-zinc-800 bg-[#0d1117]/85 px-2.5 py-1 text-[11px] text-zinc-300 backdrop-blur-md'
              }
            >
              {navItem.mobileLabel}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
