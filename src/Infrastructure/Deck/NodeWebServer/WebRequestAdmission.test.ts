import assert from 'node:assert/strict';
import test from 'node:test';
import isAdmittedWebRequest from './WebRequestAdmission.js';
import type { WebRequestAdmissionOptions, WebRequestHeaders, WebRequestScheme } from './WebRequestAdmission.js';

const LOCAL_HOST = '127.0.0.1:8420';
const HTTPS: WebRequestAdmissionOptions = { scheme: 'https' };

function withHost(host: string): WebRequestHeaders {
  return { headers: { host }, rawHeaders: ['Host', host] };
}

function withHostAndOrigin(host: string, origin: string): WebRequestHeaders {
  return { headers: { host, origin }, rawHeaders: ['Host', host, 'Origin', origin] };
}

function httpsWithHostCheck(approve: string): WebRequestAdmissionOptions {
  return { scheme: 'https', checkHost: (hostname) => hostname === approve };
}

function recordingCheckHost(scheme: WebRequestScheme): {
  readonly options: WebRequestAdmissionOptions;
  readonly calls: string[];
} {
  const calls: string[] = [];
  return {
    options: {
      scheme,
      checkHost: (hostname) => {
        calls.push(hostname);
        return false;
      },
    },
    calls,
  };
}

test('accepts localhost and IP literal Host headers', () => {
  const hosts = ['127.0.0.1:8420', 'localhost:8420', '[::1]:8420', '127.0.0.1:80', '127.0.0.1', 'localhost', '[::1]'];

  for (const host of hosts) {
    assert.equal(isAdmittedWebRequest(withHost(host)), true, `host ${host}`);
  }
});

test('matches the Host header name case-insensitively in rawHeaders', () => {
  assert.equal(isAdmittedWebRequest({ headers: { host: LOCAL_HOST }, rawHeaders: ['HOST', LOCAL_HOST] }), true);
});

test('rejects a request without a Host header', () => {
  assert.equal(isAdmittedWebRequest({ headers: {}, rawHeaders: [] }), false);
  assert.equal(isAdmittedWebRequest({ headers: {}, rawHeaders: ['Connection', 'close'] }), false);
});

test('rejects foreign, malformed and non-canonical Host headers', () => {
  const hosts = [
    'evil.example:8420',
    'localhost.:8420',
    'user@127.0.0.1:8420',
    '127.0.0.1:8420/x',
    '127.0.0.1:8420/',
    '127.0.0.1:8420?q',
    '127.0.0.1:8420#x',
    'LOCALHOST:8420',
    '::1',
    '',
  ];

  for (const host of hosts) {
    assert.equal(isAdmittedWebRequest(withHost(host)), false, `host ${host}`);
  }
});

test('rejects a Host header that occurs more than once', () => {
  const mixedCase: WebRequestHeaders = {
    headers: { host: LOCAL_HOST },
    rawHeaders: ['Host', LOCAL_HOST, 'host', LOCAL_HOST],
  };
  const sameCase: WebRequestHeaders = {
    headers: { host: LOCAL_HOST },
    rawHeaders: ['Host', LOCAL_HOST, 'Host', LOCAL_HOST],
  };
  const arrayValue: WebRequestHeaders = { headers: { host: [LOCAL_HOST] }, rawHeaders: ['Host', LOCAL_HOST] };

  assert.equal(isAdmittedWebRequest(mixedCase), false);
  assert.equal(isAdmittedWebRequest(sameCase), false);
  assert.equal(isAdmittedWebRequest(arrayValue), false);
});

test('accepts a request without an Origin header', () => {
  assert.equal(isAdmittedWebRequest(withHost(LOCAL_HOST)), true);
});

test('accepts an Origin whose host matches the Host header', () => {
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('127.0.0.1:8420', 'http://127.0.0.1:8420')), true);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('localhost:8420', 'http://localhost:8420')), true);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('[::1]:8420', 'http://[::1]:8420')), true);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('127.0.0.1:80', 'http://127.0.0.1')), true);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('localhost', 'http://localhost')), true);
});

test('rejects an https Origin with the same host and port', () => {
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('127.0.0.1:8420', 'https://127.0.0.1:8420')), false);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('localhost:8420', 'https://localhost:8420')), false);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('127.0.0.1', 'https://127.0.0.1')), false);
});

test('rejects an Origin whose host differs from the Host header', () => {
  assert.equal(isAdmittedWebRequest(withHostAndOrigin(LOCAL_HOST, 'http://127.0.0.1:9999')), false);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin(LOCAL_HOST, 'http://evil.example:8420')), false);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin(LOCAL_HOST, 'http://localhost:8420')), false);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin(LOCAL_HOST, 'https://127.0.0.1')), false);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin(LOCAL_HOST, 'null')), false);
});

test('rejects an Origin with credentials, a path, a query, a hash or uppercase scheme', () => {
  const origins = [
    'http://user@127.0.0.1:8420',
    'http://127.0.0.1:8420/x',
    'http://127.0.0.1:8420/',
    'http://127.0.0.1:8420?q',
    'http://127.0.0.1:8420#x',
    'HTTP://127.0.0.1:8420',
  ];

  for (const origin of origins) {
    assert.equal(isAdmittedWebRequest(withHostAndOrigin(LOCAL_HOST, origin)), false, `origin ${origin}`);
  }
});

test('rejects a duplicated Origin header', () => {
  const origin = 'http://127.0.0.1:8420';

  assert.equal(
    isAdmittedWebRequest({
      headers: { host: LOCAL_HOST, origin },
      rawHeaders: ['Host', LOCAL_HOST, 'Origin', origin, 'origin', origin],
    }),
    false,
  );
  assert.equal(
    isAdmittedWebRequest({
      headers: { host: LOCAL_HOST, origin: [origin, origin] },
      rawHeaders: ['Host', LOCAL_HOST, 'Origin', origin],
    }),
    false,
  );
});

test('rejects an Origin that appears only in rawHeaders', () => {
  assert.equal(
    isAdmittedWebRequest({
      headers: { host: LOCAL_HOST },
      rawHeaders: ['Host', LOCAL_HOST, 'Origin', 'http://127.0.0.1:8420'],
    }),
    false,
  );
});

test('accepts local and IP literal Host headers in https mode', () => {
  const hosts = ['127.0.0.1:8420', 'localhost:8420', '[::1]:8420', '127.0.0.1', '127.0.0.1:443'];

  for (const host of hosts) {
    assert.equal(isAdmittedWebRequest(withHost(host), HTTPS), true, `host ${host}`);
  }
});

test('accepts an https Origin whose host and port match the Host header in https mode', () => {
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('127.0.0.1:8420', 'https://127.0.0.1:8420'), HTTPS), true);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('localhost:8420', 'https://localhost:8420'), HTTPS), true);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('[::1]:8420', 'https://[::1]:8420'), HTTPS), true);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('127.0.0.1', 'https://127.0.0.1'), HTTPS), true);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('127.0.0.1:443', 'https://127.0.0.1'), HTTPS), true);
});

test('rejects an http Origin with the same host and port in https mode', () => {
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('127.0.0.1:8420', 'http://127.0.0.1:8420'), HTTPS), false);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('localhost:8420', 'http://localhost:8420'), HTTPS), false);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('[::1]:8420', 'http://[::1]:8420'), HTTPS), false);
});

test('accepts a host name approved by checkHost in https mode', () => {
  const options = httpsWithHostCheck('deck.test');

  assert.equal(isAdmittedWebRequest(withHost('deck.test:8420'), options), true);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('deck.test:8420', 'https://deck.test:8420'), options), true);
});

test('rejects a host name checkHost does not approve in https mode', () => {
  const options = httpsWithHostCheck('deck.test');

  assert.equal(isAdmittedWebRequest(withHost('other.test:8420'), options), false);
  assert.equal(isAdmittedWebRequest(withHost('deck.test.:8420'), options), false);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('deck.test:8420', 'https://other.test:8420'), options), false);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('deck.test:8420', 'https://localhost:8420'), options), false);
});

test('rejects a host name in https mode without checkHost', () => {
  assert.equal(isAdmittedWebRequest(withHost('deck.test:8420'), HTTPS), false);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('deck.test:8420', 'https://deck.test:8420'), HTTPS), false);
});

test('does not consult checkHost in http mode', () => {
  const spy = recordingCheckHost('http');

  assert.equal(isAdmittedWebRequest(withHost('deck.test:8420'), spy.options), false);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('deck.test:8420', 'http://deck.test:8420'), spy.options), false);
  assert.equal(isAdmittedWebRequest(withHost('localhost:8420'), spy.options), true);
  assert.deepEqual(spy.calls, []);
});

test('does not consult checkHost for local and IP literal host names in https mode', () => {
  const spy = recordingCheckHost('https');

  assert.equal(isAdmittedWebRequest(withHost('localhost:8420'), spy.options), true);
  assert.equal(isAdmittedWebRequest(withHost('127.0.0.1:8420'), spy.options), true);
  assert.equal(isAdmittedWebRequest(withHost('[::1]:8420'), spy.options), true);
  assert.deepEqual(spy.calls, []);
});

test('rejects an https Origin whose host or port differs from the Host header', () => {
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('127.0.0.1:8420', 'https://127.0.0.1:9999'), HTTPS), false);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('127.0.0.1:8420', 'https://localhost:8420'), HTTPS), false);
  assert.equal(isAdmittedWebRequest(withHostAndOrigin('127.0.0.1:8420', 'https://127.0.0.1'), HTTPS), false);
});

test('rejects a duplicated Origin header in https mode', () => {
  const origin = 'https://127.0.0.1:8420';

  assert.equal(
    isAdmittedWebRequest(
      {
        headers: { host: LOCAL_HOST, origin },
        rawHeaders: ['Host', LOCAL_HOST, 'Origin', origin, 'origin', origin],
      },
      HTTPS,
    ),
    false,
  );
  assert.equal(
    isAdmittedWebRequest(
      {
        headers: { host: LOCAL_HOST, origin: [origin, origin] },
        rawHeaders: ['Host', LOCAL_HOST, 'Origin', origin],
      },
      HTTPS,
    ),
    false,
  );
});
