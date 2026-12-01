import 'server-only';

import { DEFAULT_GATEWAY_BASE_URL } from '@/lib/models';

export interface GatewayKey {
  apiKey: string;
  baseUrl: string;
}

/**
 * The single shared MindLarp gateway key, configured server-side (Vercel env).
 * Never exposed to the browser. Returns null when the key is not configured.
 */
export function resolveGatewayKey(): GatewayKey | null {
  const apiKey = process.env.MINDLARP_API_KEY;
  if (!apiKey) return null;
  return {
    apiKey,
    baseUrl: process.env.MINDLARP_GATEWAY_BASE_URL || DEFAULT_GATEWAY_BASE_URL,
  };
}
