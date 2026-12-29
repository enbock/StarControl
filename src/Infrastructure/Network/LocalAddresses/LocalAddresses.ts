import os from 'node:os';
import type { NetworkInterfaceInfo } from 'node:os';

export function selectLocalIpv4(interfaces: NodeJS.Dict<NetworkInterfaceInfo[]>): string[] {
  const addresses = new Set<string>();
  for (const entries of Object.values(interfaces)) {
    for (const entry of entries ?? []) {
      if (entry.family === 'IPv4' && !entry.internal) {
        addresses.add(entry.address);
      }
    }
  }
  return [...addresses].sort();
}

export default async function listLocalIpv4Addresses(): Promise<string[]> {
  return selectLocalIpv4(os.networkInterfaces());
}
