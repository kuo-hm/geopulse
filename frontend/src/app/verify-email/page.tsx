'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, XCircle } from 'lucide-react';
import { RadarLogo } from '@/components/brand-logo';
import { api } from '@/lib/api';

function VerifyEmailInner() {
  const params = useSearchParams();
  const token = params.get('token') ?? '';
  const [status, setStatus] = useState<'loading' | 'ok' | 'error'>('loading');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      return;
    }
    api
      .verifyEmail(token)
      .then(() => setStatus('ok'))
      .catch(() => setStatus('error'));
  }, [token]);

  return (
    <div className="w-full max-w-[420px] rounded-2xl border border-zinc-800 bg-[#10141a] p-8 text-center">
      <div className="flex justify-center">
        <RadarLogo size={36} />
      </div>
      <h1 className="mt-4 text-xl font-bold text-white">Email Verification</h1>
      {status === 'loading' && (
        <p className="mt-3 text-sm text-zinc-400">Verifying your GeoPulse token...</p>
      )}
      {status === 'ok' && (
        <div className="mt-4 flex flex-col items-center gap-2 text-emerald-400">
          <CheckCircle2 className="h-8 w-8" />
          <p className="text-sm text-zinc-300">Email verified. You can now access the cockpit.</p>
        </div>
      )}
      {status === 'error' && (
        <div className="mt-4 flex flex-col items-center gap-2 text-rose-400">
          <XCircle className="h-8 w-8" />
          <p className="text-sm text-zinc-400">Verification token missing or expired.</p>
        </div>
      )}
      <Link
        href="/login"
        className="mt-6 inline-block rounded-lg bg-[#10b981] px-5 py-2 text-sm font-semibold text-white hover:bg-[#059669]"
      >
        Back to Sign In
      </Link>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#090b0f] px-5">
      <Suspense fallback={<div className="text-sm text-zinc-400">Loading...</div>}>
        <VerifyEmailInner />
      </Suspense>
    </div>
  );
}
