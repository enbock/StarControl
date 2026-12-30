import path from 'node:path';
import { isButtonTypeId } from '../../Core/Deck/ButtonTypeId.js';
import DeckLayout from '../../Core/Deck/DeckLayout.js';
import type { SlotAssignment } from '../../Core/Deck/DeckState.js';

export type TelemetryConfig =
  | { readonly source: 'demo' }
  | {
      readonly source: 'game';
      readonly host: string;
      readonly port: number;
      readonly passphrase: string;
      readonly protoDirectory: string;
    };

export interface TlsConfig {
  readonly certFile: string;
  readonly keyFile: string;
}

export interface ServerConfig {
  readonly host: string;
  readonly port: number;
  readonly siteDirectory: string;
  readonly deckLayout: readonly SlotAssignment[] | undefined;
  readonly layoutFile: string;
  readonly telemetry: TelemetryConfig;
  readonly tls: TlsConfig | undefined;
}

const DEFAULT_HOST = '0.0.0.0';
const DEFAULT_PORT = 8420;
const DEFAULT_SITE_DIRECTORY = 'dist/site';
const DEFAULT_LAYOUT_FILE = 'starcontrol-layout.json';
const DEFAULT_GAME_HOST = '127.0.0.1';
const DEFAULT_GAME_PORT = 2942;
const DEFAULT_PROTO_DIRECTORY = 'proto';
const DEMO_MODE_VALUE = '1';
const DIGITS_PATTERN = /^\d+$/;
const MIN_PORT = 1;
const MAX_PORT = 65535;
const LAYOUT_SEPARATOR = ',';

export default function loadServerConfig(env: NodeJS.ProcessEnv): ServerConfig {
  return {
    host: readValue(env.STARCONTROL_HOST) ?? DEFAULT_HOST,
    port: parsePort(env.STARCONTROL_PORT, 'STARCONTROL_PORT', DEFAULT_PORT),
    siteDirectory: resolvePath(env.STARCONTROL_SITE_DIR, DEFAULT_SITE_DIRECTORY),
    deckLayout: readDeckLayout(env.STARCONTROL_LAYOUT),
    layoutFile: resolvePath(env.STARCONTROL_LAYOUT_FILE, DEFAULT_LAYOUT_FILE),
    telemetry: readTelemetryConfig(env),
    tls: readTlsConfig(env),
  };
}

function readTlsConfig(env: NodeJS.ProcessEnv): TlsConfig | undefined {
  const certFile = readValue(env.STARCONTROL_TLS_CERT_FILE);
  const keyFile = readValue(env.STARCONTROL_TLS_KEY_FILE);
  if (certFile === undefined && keyFile === undefined) {
    return undefined;
  }
  if (certFile === undefined) {
    throw new Error('STARCONTROL_TLS_CERT_FILE must be set when STARCONTROL_TLS_KEY_FILE is set.');
  }
  if (keyFile === undefined) {
    throw new Error('STARCONTROL_TLS_KEY_FILE must be set when STARCONTROL_TLS_CERT_FILE is set.');
  }
  return {
    certFile: path.resolve(process.cwd(), certFile),
    keyFile: path.resolve(process.cwd(), keyFile),
  };
}

function readDeckLayout(raw: string | undefined): readonly SlotAssignment[] | undefined {
  const value = readValue(raw);
  if (value === undefined) {
    return undefined;
  }
  const entries = value.split(LAYOUT_SEPARATOR).map((entry) => entry.trim());
  if (entries.length !== DeckLayout.slotCount) {
    throw new Error(`STARCONTROL_LAYOUT must list ${DeckLayout.slotCount} slots, got ${entries.length}.`);
  }
  return entries.map(parseSlotAssignment);
}

function parseSlotAssignment(entry: string, slotIndex: number): SlotAssignment {
  if (entry === '') {
    return null;
  }
  if (!isButtonTypeId(entry)) {
    throw new Error(
      `Slot ${slotIndex + 1} in STARCONTROL_LAYOUT must be a kebab-case button type id, got "${entry}".`,
    );
  }
  return entry;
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
    protoDirectory: resolvePath(env.STARCONTROL_TELEMETRY_PROTO_DIR, DEFAULT_PROTO_DIRECTORY),
  };
}

function readPassphrase(raw: string | undefined): string {
  if (raw === undefined || raw === '') {
    throw new Error('STARCONTROL_GAME_PASSPHRASE must be set to the game telemetry passphrase.');
  }
  return raw;
}

function resolvePath(raw: string | undefined, defaultPath: string): string {
  return path.resolve(process.cwd(), readValue(raw) ?? defaultPath);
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
