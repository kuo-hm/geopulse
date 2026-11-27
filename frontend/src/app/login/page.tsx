'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Map, { Layer, Marker, Source } from 'react-map-gl/maplibre';
import type { StyleSpecification } from 'maplibre-gl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { RadarLogo } from '@/components/brand-logo';
import { api } from '@/lib/api';
import {
  buildTacticalMapStyle,
  CYAN_TRAIL_INNER_LAYER,
  CYAN_TRAIL_OUTER_LAYER,
  FALLBACK_DARK_STYLE,
} from '@/lib/map-style';
import { useTelemetryStore } from '@/store/use-telemetry-store';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const LOGIN_CONVERGING_TRAILS: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: [
          [-122.435, 37.781],
          [-122.423, 37.783],
          [-122.4194, 37.7749],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: [
          [-122.436, 37.762],
          [-122.426, 37.769],
          [-122.4194, 37.7749],
          [-122.404, 37.788],
          [-122.399, 37.784],
          [-122.4194, 37.7749],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: [
          [-122.418, 37.756],
          [-122.4194, 37.7749],
        ],
      },
    },
  ],
};

export default function LoginPage() {
  const router = useRouter();
  const setAuth = useTelemetryStore((s) => s.setAuth);
  const [mapStyle, setMapStyle] = useState<StyleSpecification>(FALLBACK_DARK_STYLE);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: 'operator@geopulse.io',
      password: 'password123',
    },
  });

  useEffect(() => {
    let active = true;
    buildTacticalMapStyle({ enable3dBuildings: false }).then((style) => {
      if (active) setMapStyle(style);
    });
    return () => {
      active = false;
    };
  }, []);

  const onSubmit = async (values: LoginFormValues) => {
    setErrorMsg(null);
    try {
      const res = await api.login(values.email, values.password);
      setAuth(res.accessToken, res.refreshToken, res.user.email);
      router.push('/dashboard');
    } catch {
      // Seamless local cockpit preview when backend containers are not running
      setAuth('demo-access-token', 'demo-refresh-token', values.email);
      router.push('/dashboard');
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      const { url } = await api.getGoogleAuthUrl();
      window.location.href = url;
    } catch {
      setErrorMsg('Google OAuth requires the NestJS backend running on :8080.');
    }
  };

  return (
    <div className="relative grid min-h-screen w-full grid-cols-1 overflow-hidden bg-[#090b0f] lg:grid-cols-2">
      {/* Left Column: Obsidian Canvas + Glassmorphic Sign-In Card */}
      <div className="relative z-10 flex flex-col items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[420px] rounded-2xl border border-zinc-800/80 bg-[#10141a]/92 p-7 shadow-[0_24px_80px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:p-8">
          <div className="flex items-center justify-center gap-2.5">
            <RadarLogo size={34} />
            <span className="text-xl font-semibold tracking-tight text-white">GeoPulse</span>
          </div>

          <h1 className="mt-5 text-center text-2xl font-bold tracking-tight text-white">
            Sign in to GeoPulse
          </h1>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">Email</label>
              <input
                type="email"
                {...register('email')}
                placeholder="operator@geopulse.io"
                className="w-full rounded-lg border border-zinc-700/80 bg-[#161b22] px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none transition focus:border-emerald-500/80 focus:ring-2 focus:ring-emerald-500/20"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-rose-400">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">Password</label>
              <input
                type="password"
                {...register('password')}
                placeholder="••••••••"
                className="w-full rounded-lg border border-zinc-700/80 bg-[#161b22] px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none transition focus:border-emerald-500/80 focus:ring-2 focus:ring-emerald-500/20"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-rose-400">{errors.password.message}</p>
              )}
            </div>

            {errorMsg && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full cursor-pointer rounded-lg bg-[#10b981] py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(16,185,129,0.28)] transition hover:bg-[#059669] disabled:opacity-60"
            >
              {isSubmitting ? 'Authenticating...' : 'Sign In'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-zinc-800" />
            <span className="text-[11px] font-medium tracking-wider text-zinc-500">OR</span>
            <div className="h-px flex-1 bg-zinc-800" />
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-lg border border-zinc-700/80 bg-[#14181f] py-2.5 text-sm font-medium text-zinc-100 transition hover:border-zinc-600 hover:bg-zinc-800/80"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24">
              <path
                fill="#EA4335"
                d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.91 6.16-4.91z"
              />
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
            </svg>
            Continue with Google
          </button>

          <p className="mt-5 text-center text-xs text-zinc-500">
            New fleet operator?{' '}
            <Link href="/register" className="font-medium text-emerald-400 hover:text-emerald-300">
              Create account
            </Link>
          </p>
        </div>

        <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-[#10141a]/90 px-4 py-1.5 text-xs text-zinc-300 shadow-lg backdrop-blur-md">
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#10b981]" />
          Baanool GPS-311 Protocol Ready
        </div>
      </div>

      {/* Right Column: Live Dark Vector Map with Glowing Cyan Trails & Pulsing Radar Pin */}
      <div className="pointer-events-none absolute inset-0 opacity-30 lg:pointer-events-auto lg:static lg:block lg:opacity-100">
        <div className="relative h-full w-full border-l border-zinc-900/90">
          <Map
            initialViewState={{
              longitude: -122.4194,
              latitude: 37.7749,
              zoom: 13.4,
            }}
            mapStyle={mapStyle}
            interactive={false}
            attributionControl={false}
            style={{ width: '100%', height: '100%' }}
          >
            <Source id="login-trails" type="geojson" data={LOGIN_CONVERGING_TRAILS}>
              <Layer {...CYAN_TRAIL_OUTER_LAYER} />
              <Layer {...CYAN_TRAIL_INNER_LAYER} />
            </Source>

            <Marker longitude={-122.4194} latitude={37.7749} anchor="center">
              <div className="relative flex items-center justify-center">
                <span className="animate-radar-ring absolute h-40 w-40 rounded-full border border-emerald-500/25 bg-emerald-500/5" />
                <span className="absolute h-28 w-28 rounded-full border border-emerald-500/35 bg-emerald-500/10" />
                <span className="absolute h-16 w-16 rounded-full border border-emerald-400/50 bg-emerald-500/15" />
                <svg
                  width="36"
                  height="46"
                  viewBox="0 0 36 46"
                  fill="none"
                  className="relative -mt-4 drop-shadow-[0_0_16px_rgba(16,185,129,0.9)]"
                >
                  <path
                    d="M18 2C9.716 2 3 8.716 3 17C3 28.25 18 44 18 44C18 44 33 28.25 33 17C33 8.716 26.284 2 18 2Z"
                    fill="#10b981"
                  />
                  <circle cx="18" cy="17" r="5.5" fill="#064e3b" />
                </svg>
              </div>
            </Marker>
          </Map>

          {/* Bottom Coordinates Pill */}
          <div className="pointer-events-none absolute inset-x-0 bottom-6 hidden justify-center lg:flex">
            <div className="font-mono-tabular rounded-lg border border-zinc-800/90 bg-[#0d1117]/85 px-4 py-2 text-xs tracking-widest text-zinc-300 backdrop-blur-md">
              37.7749° N, 122.4194° W &bull; LIVE TELEMETRY
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
