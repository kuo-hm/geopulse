'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { RadarLogo } from '@/components/ui/brand-logo';
import { api } from '@/lib/api';
import { useTelemetryStore } from '@/store/use-telemetry-store';
import type { RegisterFormValues } from './auth-schemas';
import { registerSchema } from './auth-schemas';

export function RegisterView() {
  const router = useRouter();
  const setAuth = useTelemetryStore((state) => state.setAuth);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const handleRegister = async (values: RegisterFormValues) => {
    setErrorMessage(null);
    try {
      const authResult = await api.register(
        values.email,
        values.password,
        values.name,
      );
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
          : 'Registration failed. Check backend connection.',
      );
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#090b0f] px-5 py-10">
      <div className="w-full max-w-[420px] rounded-2xl border border-zinc-800/80 bg-[#10141a]/95 p-8 shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
        <div className="flex items-center justify-center gap-2.5">
          <RadarLogo size={34} />
          <span className="text-xl font-semibold tracking-tight text-white">
            GeoPulse
          </span>
        </div>

        <h1 className="mt-5 text-center text-2xl font-bold tracking-tight text-white">
          Create Operator Account
        </h1>

        <form
          onSubmit={handleSubmit(handleRegister)}
          className="mt-6 space-y-4"
        >
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Full Name
            </label>
            <input
              type="text"
              {...register('name')}
              placeholder="Alex Mercer"
              className="w-full rounded-lg border border-zinc-700/80 bg-[#161b22] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500/80"
            />
            {errors.name && (
              <p className="mt-1 text-xs text-rose-400">
                {errors.name.message}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Email
            </label>
            <input
              type="email"
              {...register('email')}
              placeholder="operator@geopulse.io"
              className="w-full rounded-lg border border-zinc-700/80 bg-[#161b22] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500/80"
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
              placeholder="Minimum 8 characters"
              className="w-full rounded-lg border border-zinc-700/80 bg-[#161b22] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500/80"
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
            {isSubmitting ? 'Creating...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-zinc-500">
          Already registered?{' '}
          <Link
            href="/login"
            className="font-medium text-emerald-400 hover:text-emerald-300"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
