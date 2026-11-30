import { appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
import type { TelemetryPayload } from './domain/telemetry.types.js';

@Injectable()
export class UnregisteredTelemetryLogger {
  private readonly logger = new Logger(UnregisteredTelemetryLogger.name);

  async log(data: TelemetryPayload): Promise<void> {
    this.logger.warn('Received telemetry for unregistered IMEI; writing to raw log', {
      imei: data.imei,
    });
    const logPath = process.env.UNREGISTERED_GPS_LOG_FILE || 'logs/unregistered-gps.jsonl';
    try {
      await mkdir(dirname(logPath), { recursive: true });
      await appendFile(
        logPath,
        `${JSON.stringify({ ts: new Date().toISOString(), ...data })}\n`,
        'utf8',
      );
    } catch (err) {
      this.logger.warn('Failed writing unregistered GPS log', { error: String(err) });
    }
  }
}
