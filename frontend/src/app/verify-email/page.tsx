'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, XCircle } from 'lucide-react';
import { RadarLogo } from '@/components/ui/brand-logo';
import { api } from '@/lib/api';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const verificationToken = searchParams.get('token') ?? '';
  const [verificationState, setVerificationState] = useState<
    'loading' | 'verified' | 'failed'
  >('loading');

  useEffect(() => {
    if (!verificationToken) {
      setVerificationState('failed');
      return;
    }
    let mounted = true;
    api
      .verifyEmail(verificationToken)
      .then(() => {
        if (mounted) setVerificationState('verified');
      })
      .catch(() => {
        if (mounted) setVerificationState('failed');
      });
    return () => {
      mounted = false;
    };
  }, [verificationToken]);

  return (
    <div className="w-full max-w-[420px] rounded-2xl border border-zinc-800 bg-[#10141a] p-8 text-center">
      <div className="flex justify-center">
        <RadarLogo size={36} />
      </div>
      <h1 className="mt-4 text-xl font-bold text-white">Email Verification</h1>
      {verificationState === 'loading' && (
        <p className="mt-3 text-sm text-zinc-400">
          Verifying your GeoPulse token...
        </p>
      )}
      {verificationState === 'verified' && (
        <div className="mt-4 flex flex-col items-center gap-2 text-emerald-400">
          <CheckCircle2 className="h-8 w-8" />
          <p className="text-sm text-zinc-300">
            Email verified. You can now access the cockpit.
          </p>
        </div>
      )}
      {verificationState === 'failed' && (
        <div className="mt-4 flex flex-col items-center gap-2 text-rose-400">
          <XCircle className="h-8 w-8" />
          <p className="text-sm text-zinc-400">
            Verification token missing or expired.
          </p>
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
      <Suspense
        fallback={<div className="text-sm text-zinc-400">Loading...</div>}
      >
        <VerifyEmailContent />
      </Suspense>
    </div>
  );
}
