// Only temporary TURN credentials leave the relay server. This access code is
// separate from the teacher PIN and stays in the browser, not in backups.
const key = 'packtrack.relay.access.v1';
export const relayEndpoint = import.meta.env.VITE_TURN_ENDPOINT as string | undefined;
export function relayAccess() { return typeof localStorage === 'undefined' ? '' : localStorage.getItem(key) ?? ''; }
export function saveRelayAccess(value: string) { if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); }
export async function requestRelay(): Promise<RTCIceServer[]> {
  const access = relayAccess();
  if (relayEndpoint && !access) throw new Error('Relay access code not set on this device');
  const response = await fetch(relayEndpoint || '/api/turn', {
    cache: 'no-store',
    credentials: 'omit',
    signal: AbortSignal.timeout(relayEndpoint ? 75000 : 5000),
    ...(relayEndpoint ? {headers: {Authorization: 'Bearer ' + access}} : {}),
  });
  if (!response.ok) throw new Error('answered ' + response.status);
  const payload = await response.json() as {iceServers?: RTCIceServer[]};
  if (!Array.isArray(payload.iceServers) || !payload.iceServers.some(s => [s.urls].flat().some(u => u.startsWith('turn:') || u.startsWith('turns:')))) throw new Error('No TURN routes returned');
  return payload.iceServers;
}
