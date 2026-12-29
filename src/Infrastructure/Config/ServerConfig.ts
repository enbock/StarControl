import path from 'node:path';

export interface ServerConfig {
  readonly host: string;
  readonly port: number;
  readonly siteDirectory: string;
}

const DEFAULT_HOST = '0.0.0.0';
const DEFAULT_PORT = 8420;
const DEFAULT_SITE_DIRECTORY = 'dist/site';
const DIGITS_PATTERN = /^\d+$/;
const MIN_PORT = 1;
const MAX_PORT = 65535;

export default function loadServerConfig(env: NodeJS.ProcessEnv): ServerConfig {
  return {
    host: readValue(env.STARCONTROL_HOST) ?? DEFAULT_HOST,
    port: parsePort(env.STARCONTROL_PORT),
    siteDirectory: path.resolve(process.cwd(), readValue(env.STARCONTROL_SITE_DIR) ?? DEFAULT_SITE_DIRECTORY),
  };
}

function readValue(raw: string | undefined): string | undefined {
  if (raw === undefined) {
    return undefined;
  }
  const trimmed = raw.trim();
  return trimmed === '' ? undefined : trimmed;
}

function parsePort(raw: string | undefined): number {
  if (raw === undefined) {
    return DEFAULT_PORT;
  }
  const text = raw.trim();
  const port = Number(text);
  if (!DIGITS_PATTERN.test(text) || port < MIN_PORT || port > MAX_PORT) {
    throw new Error(`STARCONTROL_PORT must be an integer from ${MIN_PORT} to ${MAX_PORT}, got "${raw}"`);
  }
  return port;
}
