import { isIP } from 'node:net';

type HeaderValue = string | string[] | undefined;

export interface WebRequestHeaders {
  readonly rawHeaders: readonly string[];
  readonly headers: Readonly<Record<string, HeaderValue>>;
}

interface HeaderLookup {
  readonly present: boolean;
  readonly value: string | undefined;
}

const ACCEPTED_ORIGIN_PROTOCOLS: ReadonlySet<string> = new Set(['http:', 'https:']);
const HTTP_DEFAULT_PORT = 80;
const HTTPS_DEFAULT_PORT = 443;

export default function isAdmittedWebRequest(request: WebRequestHeaders): boolean {
  const hostUrl = admittedHostUrl(request);
  if (hostUrl === undefined) {
    return false;
  }
  const origin = lookupSingleHeader(request, 'origin');
  if (!origin.present) {
    return true;
  }
  return origin.value !== undefined && isAcceptedOrigin(origin.value, hostUrl);
}

function admittedHostUrl(request: WebRequestHeaders): URL | undefined {
  const host = lookupSingleHeader(request, 'host');
  if (host.value === undefined) {
    return undefined;
  }
  const url = parseUrl(`http://${host.value}`);
  if (url === undefined || !isAuthorityOnly(url) || !matchesRawHost(host.value, url)) {
    return undefined;
  }
  return isLocalHostname(url.hostname) ? url : undefined;
}

function lookupSingleHeader(request: WebRequestHeaders, name: string): HeaderLookup {
  const occurrences = countRawHeader(request.rawHeaders, name);
  const value = request.headers[name];
  if (occurrences === 0 && value === undefined) {
    return { present: false, value: undefined };
  }
  if (occurrences !== 1 || typeof value !== 'string') {
    return { present: true, value: undefined };
  }
  return { present: true, value };
}

function countRawHeader(rawHeaders: readonly string[], name: string): number {
  let count = 0;
  for (let index = 0; index + 1 < rawHeaders.length; index += 2) {
    if (rawHeaders[index]?.toLowerCase() === name) {
      count += 1;
    }
  }
  return count;
}

function isAuthorityOnly(url: URL): boolean {
  return (
    url.username === '' &&
    url.password === '' &&
    url.pathname === '/' &&
    url.search === '' &&
    url.hash === ''
  );
}

function matchesRawHost(rawHost: string, url: URL): boolean {
  if (rawHost === url.host) {
    return true;
  }
  return url.port === '' && rawHost === `${url.hostname}:${HTTP_DEFAULT_PORT}`;
}

function isLocalHostname(hostname: string): boolean {
  if (hostname === 'localhost') {
    return true;
  }
  return isIP(stripIpv6Brackets(hostname)) !== 0;
}

function stripIpv6Brackets(hostname: string): string {
  return hostname.startsWith('[') && hostname.endsWith(']') ? hostname.slice(1, -1) : hostname;
}

function isAcceptedOrigin(originValue: string, hostUrl: URL): boolean {
  const url = parseUrl(originValue);
  if (url === undefined || !ACCEPTED_ORIGIN_PROTOCOLS.has(url.protocol)) {
    return false;
  }
  return url.origin === originValue && url.hostname === hostUrl.hostname && effectivePort(url) === effectivePort(hostUrl);
}

function effectivePort(url: URL): number {
  if (url.port !== '') {
    return Number(url.port);
  }
  return url.protocol === 'https:' ? HTTPS_DEFAULT_PORT : HTTP_DEFAULT_PORT;
}

function parseUrl(text: string): URL | undefined {
  try {
    return new URL(text);
  } catch {
    return undefined;
  }
}
