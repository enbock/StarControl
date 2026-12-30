import { readFileSync } from 'node:fs';
import { createSecureContext } from 'node:tls';
import type { TlsConfig } from '../../Config/ServerConfig.js';

export interface TlsCredentials {
  readonly cert: string;
  readonly key: string;
}

interface CredentialKind {
  readonly name: string;
  readonly variable: string;
}

const CERTIFICATE_KIND: CredentialKind = { name: 'certificate', variable: 'STARCONTROL_TLS_CERT_FILE' };
const KEY_KIND: CredentialKind = { name: 'key', variable: 'STARCONTROL_TLS_KEY_FILE' };

export default function loadTlsCredentials(config: TlsConfig): TlsCredentials {
  const cert = readCredentialText(config.certFile, CERTIFICATE_KIND);
  const key = readCredentialText(config.keyFile, KEY_KIND);
  verifyPair(config, cert, key);
  return { cert, key };
}

function readCredentialText(file: string, kind: CredentialKind): string {
  const text = readFileText(file, kind);
  if (text.trim() === '') {
    throw new Error(`TLS ${kind.name} file "${file}" (${kind.variable}) is empty`);
  }
  return text;
}

function readFileText(file: string, kind: CredentialKind): string {
  try {
    return readFileSync(file, 'utf8');
  } catch (error) {
    throw new Error(`Cannot read TLS ${kind.name} file "${file}" (${kind.variable}): ${readFailureReason(error)}`);
  }
}

function readFailureReason(error: unknown): string {
  if (error instanceof Error) {
    const { code } = error as NodeJS.ErrnoException;
    return typeof code === 'string' && code !== '' ? code : error.message;
  }
  return String(error);
}

function verifyPair(config: TlsConfig, cert: string, key: string): void {
  try {
    createSecureContext({ cert, key });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `TLS certificate "${config.certFile}" and key "${config.keyFile}" are not a valid matching pair: ${reason}`,
    );
  }
}
