'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { RadarLogo } from '@/components/ui/brand-logo';
import { api } from '@/lib/api';
import { useTelemetryStore } from '@/store/use-telemetry-store';
import type { LoginFormValues } from './auth-schemas';
import { loginSchema } from './auth-schemas';
import { LoginMapShowcase } from './login-map-showcase';

export function LoginView() {
  const router = useRouter();
  const setAuth = useTelemetryStore((state) => state.setAuth);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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

  const handleSignIn = async (values: LoginFormValues) => {
    setErrorMessage(null);
    try {
      const authResult = await api.login(values.email, values.password);
      setAuth(
        authResult.accessToken,
        authResult.refreshToken,
        authResult.user.email,
      );
      router.push('/dashboard');
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Sign in failed. Check backend connection.',
      );
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    try {
      const { url } = await api.getGoogleAuthUrl();
      window.location.href = url;
    } catch {
      setErrorMessage(
        'Google OAuth requires the NestJS backend running on :8080.',
      );
    }
  };

  return (
    <div className="relative grid min-h-screen w-full grid-cols-1 overflow-hidden bg-[#090b0f] lg:grid-cols-2">
      <div className="relative z-10 flex flex-col items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[420px] rounded-2xl border border-zinc-800/80 bg-[#10141a]/92 p-7 shadow-[0_24px_80px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:p-8">
          <div className="flex items-center justify-center gap-2.5">
            <RadarLogo size={34} />
            <span className="text-xl font-semibold tracking-tight text-white">
              GeoPulse
            </span>
          </div>

          <h1 className="mt-5 text-center text-2xl font-bold tracking-tight text-white">
            Sign in to GeoPulse
          </h1>

          <form
            onSubmit={handleSubmit(handleSignIn)}
            className="mt-6 space-y-4"
          >
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Email
              </label>
              <input
                type="email"
                {...register('email')}
                placeholder="operator@geopulse.io"
                className="w-full rounded-lg border border-zinc-700/80 bg-[#161b22] px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none transition focus:border-emerald-500/80 focus:ring-2 focus:ring-emerald-500/20"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-rose-400">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Password
              </label>
              <input
                type="password"
                {...register('password')}
                placeholder="••••••••"
                className="w-full rounded-lg border border-zinc-700/80 bg-[#161b22] px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none transition focus:border-emerald-500/80 focus:ring-2 focus:ring-emerald-500/20"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-rose-400">
                  {errors.password.message}
                </p>
              )}
            </div>

            {errorMessage && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {errorMessage}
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
            <span className="text-[11px] font-medium tracking-wider text-zinc-500">
              OR
            </span>
            <div className="h-px flex-1 bg-zinc-800" />
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-lg border border-zinc-700/80 bg-[#14181f] py-2.5 text-sm font-medium text-zinc-100 transition hover:border-zinc-600 hover:bg-zinc-800/80"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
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
            <Link
              href="/register"
              className="font-medium text-emerald-400 hover:text-emerald-300"
            >
              Create account
            </Link>
          </p>
        </div>

        <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-[#10141a]/90 px-4 py-1.5 text-xs text-zinc-300 shadow-lg backdrop-blur-md">
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#10b981]" />
          Baanool GPS-311 Protocol Ready
        </div>
      </div>

      <LoginMapShowcase />
    </div>
  );
}
