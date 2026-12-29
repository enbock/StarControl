import path from 'node:path';

export type TelemetryConfig =
  | { readonly source: 'demo' }
  | {
      readonly source: 'game';
      readonly host: string;
      readonly port: number;
      readonly passphrase: string;
      readonly protoDirectory: string;
    };

export interface ServerConfig {
  readonly host: string;
  readonly port: number;
  readonly siteDirectory: string;
  readonly telemetry: TelemetryConfig;
}

const DEFAULT_HOST = '0.0.0.0';
const DEFAULT_PORT = 8420;
const DEFAULT_SITE_DIRECTORY = 'dist/site';
const DEFAULT_GAME_HOST = '127.0.0.1';
const DEFAULT_GAME_PORT = 2942;
const DEFAULT_PROTO_DIRECTORY = 'proto';
const DEMO_MODE_VALUE = '1';
const DIGITS_PATTERN = /^\d+$/;
const MIN_PORT = 1;
const MAX_PORT = 65535;

export default function loadServerConfig(env: NodeJS.ProcessEnv): ServerConfig {
  return {
    host: readValue(env.STARCONTROL_HOST) ?? DEFAULT_HOST,
    port: parsePort(env.STARCONTROL_PORT, 'STARCONTROL_PORT', DEFAULT_PORT),
    siteDirectory: resolveDirectory(env.STARCONTROL_SITE_DIR, DEFAULT_SITE_DIRECTORY),
    telemetry: readTelemetryConfig(env),
  };
}

function readTelemetryConfig(env: NodeJS.ProcessEnv): TelemetryConfig {
  const demoMode = readValue(env.STARCONTROL_DEMO);
  if (demoMode === undefined) {
    return readGameTelemetryConfig(env);
  }
  if (demoMode === DEMO_MODE_VALUE) {
    return { source: 'demo' };
  }
  throw new Error('STARCONTROL_DEMO must be unset or "1".');
}

function readGameTelemetryConfig(env: NodeJS.ProcessEnv): TelemetryConfig {
  return {
    source: 'game',
    host: readValue(env.STARCONTROL_GAME_HOST) ?? DEFAULT_GAME_HOST,
    port: parsePort(env.STARCONTROL_GAME_PORT, 'STARCONTROL_GAME_PORT', DEFAULT_GAME_PORT),
    passphrase: readPassphrase(env.STARCONTROL_GAME_PASSPHRASE),
    protoDirectory: resolveDirectory(env.STARCONTROL_TELEMETRY_PROTO_DIR, DEFAULT_PROTO_DIRECTORY),
  };
}

function readPassphrase(raw: string | undefined): string {
  if (raw === undefined || raw === '') {
    throw new Error('STARCONTROL_GAME_PASSPHRASE must be set to the game telemetry passphrase.');
  }
  return raw;
}

function resolveDirectory(raw: string | undefined, defaultDirectory: string): string {
  return path.resolve(process.cwd(), readValue(raw) ?? defaultDirectory);
}

function readValue(raw: string | undefined): string | undefined {
  if (raw === undefined) {
    return undefined;
  }
  const trimmed = raw.trim();
  return trimmed === '' ? undefined : trimmed;
}

function parsePort(raw: string | undefined, variable: string, defaultPort: number): number {
  if (raw === undefined) {
    return defaultPort;
  }
  const text = raw.trim();
  const port = Number(text);
  if (!DIGITS_PATTERN.test(text) || port < MIN_PORT || port > MAX_PORT) {
    throw new Error(`${variable} must be an integer from ${MIN_PORT} to ${MAX_PORT}, got "${raw}"`);
  }
  return port;
}
