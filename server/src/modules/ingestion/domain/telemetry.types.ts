export const STREAM_TELEMETRY = 'gps:telemetry';
export const STREAM_STATUS = 'gps:status';
export const STREAM_CMD_RESULTS = 'gps:command_results';
export const GROUP_NAME = 'geopulse-server';
export const CONSUMER_NAME = `consumer-${process.pid}`;

export interface TelemetryPayload {
  type: string;
  imei: string;
  keyword?: string;
  alarm?: string;
  commandAck?: string;
  gpsValid: boolean;
  lat: number;
  lon: number;
  speedKmh: number;
  course: number;
  altitude: number;
  accOn?: boolean;
  batteryPct?: number;
  externalVoltageV?: number;
  externalPower?: boolean;
  fuelPct?: number;
  recordedAt: string;
  rawPayload: string;
}

export function fieldsToMap(fields: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (let i = 0; i + 1 < fields.length; i += 2) {
    map[fields[i]] = fields[i + 1];
  }
  return map;
}
