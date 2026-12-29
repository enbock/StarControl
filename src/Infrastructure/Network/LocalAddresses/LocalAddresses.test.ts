import assert from 'node:assert/strict';
import test from 'node:test';
import type { NetworkInterfaceInfo } from 'node:os';
import { selectLocalIpv4 } from './LocalAddresses.js';

function ipv4(address: string, internal: boolean): NetworkInterfaceInfo {
  return {
    address,
    netmask: '255.255.255.0',
    family: 'IPv4',
    mac: '00:00:00:00:00:00',
    internal,
    cidr: `${address}/24`,
  };
}

function ipv6(address: string, internal: boolean): NetworkInterfaceInfo {
  return {
    address,
    netmask: 'ffff:ffff:ffff:ffff::',
    family: 'IPv6',
    mac: '00:00:00:00:00:00',
    internal,
    cidr: `${address}/64`,
    scopeid: 0,
  };
}

test('selects only non-internal IPv4 addresses sorted and without duplicates', () => {
  const selected = selectLocalIpv4({
    Loopback: [ipv4('127.0.0.1', true)],
    Ethernet: [ipv6('fe80::1', false), ipv4('192.168.1.20', false), ipv4('10.0.0.5', false)],
    EthernetAlias: [ipv4('192.168.1.20', false), ipv4('169.254.10.1', true)],
    Virtual: undefined,
  });

  assert.deepEqual(selected, ['10.0.0.5', '192.168.1.20']);
});

test('selects nothing when no non-internal IPv4 address exists', () => {
  assert.deepEqual(selectLocalIpv4({ Loopback: [ipv4('127.0.0.1', true)], Ethernet: [ipv6('fe80::1', false)] }), []);
});
