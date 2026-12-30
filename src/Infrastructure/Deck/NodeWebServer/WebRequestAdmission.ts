import { isIP } from 'node:net';

type HeaderValue = string | string[] | undefined;

export interface WebRequestHeaders {
  readonly rawHeaders: readonly string[];
  readonly headers: Readonly<Record<string, HeaderValue>>;
}

export type WebRequestScheme = 'http' | 'https';

export interface WebRequestAdmissionOptions {
  readonly scheme: WebRequestScheme;
  readonly checkHost?: (hostname: string) => boolean;
}

interface HeaderLookup {
  readonly present: boolean;
  readonly value: string | undefined;
}

interface SchemeFormat {
  readonly protocol: string;
  readonly authorityPrefix: string;
  readonly defaultPort: number;
}

const HTTP_SCHEME: WebRequestScheme = 'http';
const HTTPS_SCHEME: WebRequestScheme = 'https';
const HTTP_PROTOCOL = 'http:';
const HTTPS_PROTOCOL = 'https:';
const HTTP_AUTHORITY_PREFIX = 'http://';
const HTTPS_AUTHORITY_PREFIX = 'https://';
const HTTP_DEFAULT_PORT = 80;
const HTTPS_DEFAULT_PORT = 443;

const SCHEME_FORMATS: Readonly<Record<WebRequestScheme, SchemeFormat>> = {
  [HTTP_SCHEME]: {
    protocol: HTTP_PROTOCOL,
    authorityPrefix: HTTP_AUTHORITY_PREFIX,
    defaultPort: HTTP_DEFAULT_PORT,
  },
  [HTTPS_SCHEME]: {
    protocol: HTTPS_PROTOCOL,
    authorityPrefix: HTTPS_AUTHORITY_PREFIX,
    defaultPort: HTTPS_DEFAULT_PORT,
  },
};

export default function isAdmittedWebRequest(
  request: WebRequestHeaders,
  options: WebRequestAdmissionOptions = { scheme: HTTP_SCHEME },
): boolean {
  const hostUrl = admittedHostUrl(request, options);
  if (hostUrl === undefined) {
    return false;
  }
  const origin = lookupSingleHeader(request, 'origin');
  if (!origin.present) {
    return true;
  }
  return origin.value !== undefined && isAcceptedOrigin(origin.value, hostUrl, options);
}

function admittedHostUrl(request: WebRequestHeaders, options: WebRequestAdmissionOptions): URL | undefined {
  const host = lookupSingleHeader(request, 'host');
  if (host.value === undefined) {
    return undefined;
  }
  const format = SCHEME_FORMATS[options.scheme];
  const url = parseUrl(`${format.authorityPrefix}${host.value}`);
  if (
    url === undefined ||
    url.protocol !== format.protocol ||
    !isAuthorityOnly(url) ||
    !matchesRawHost(host.value, url, format.defaultPort)
  ) {
    return undefined;
  }
  return isAdmittedHostname(url.hostname, options) ? url : undefined;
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

function matchesRawHost(rawHost: string, url: URL, defaultPort: number): boolean {
  if (rawHost === url.host) {
    return true;
  }
  return url.port === '' && rawHost === `${url.hostname}:${defaultPort}`;
}

function isAdmittedHostname(hostname: string, options: WebRequestAdmissionOptions): boolean {
  if (isLocalHostname(hostname)) {
    return true;
  }
  if (options.scheme !== HTTPS_SCHEME) {
    return false;
  }
  return options.checkHost?.(hostname) === true;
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

function isAcceptedOrigin(originValue: string, hostUrl: URL, options: WebRequestAdmissionOptions): boolean {
  const url = parseUrl(originValue);
  if (url === undefined || url.protocol !== SCHEME_FORMATS[options.scheme].protocol) {
    return false;
  }
  return url.origin === originValue && url.hostname === hostUrl.hostname && effectivePort(url) === effectivePort(hostUrl);
}

function effectivePort(url: URL): number {
  if (url.port !== '') {
    return Number(url.port);
  }
  return url.protocol === HTTPS_PROTOCOL ? HTTPS_DEFAULT_PORT : HTTP_DEFAULT_PORT;
}

function parseUrl(text: string): URL | undefined {
  try {
    return new URL(text);
  } catch {
    return undefined;
  }
}
