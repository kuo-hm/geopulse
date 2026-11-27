import { createObserveModule } from '@nestjs/observe';

try {
  process.loadEnvFile?.('.env');
} catch {}
try {
  process.loadEnvFile?.('../.env');
} catch {}

export const { ObserveModule, ObserveInstrument } = createObserveModule();
