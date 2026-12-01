import type { CatalogModel } from './types';

/**
 * MindLarp serves its own models through one OpenAI-compatible gateway
 * (the mindlarp.com API). Every user shares a single server-side key; there
 * are no per-user providers anymore.
 */
export const GATEWAY_PROVIDER = 'mindlarp';

export const GATEWAY_MODELS: CatalogModel[] = [
  { id: 'MindLarp-Larp-1', label: 'Larp 1', contextWindow: 1_000_000 },
  { id: 'MindLarp-Larp-1-Code', label: 'Larp 1 Code', contextWindow: 1_000_000 },
];

export const DEFAULT_MODEL = 'MindLarp-Larp-1';
export const CODE_MODEL = 'MindLarp-Larp-1-Code';

export const DEFAULT_GATEWAY_BASE_URL = 'https://mindlarp.com/v1';

export function modelLabel(modelId: string): string {
  return GATEWAY_MODELS.find((model) => model.id === modelId)?.label ?? modelId;
}

export function isKnownModel(modelId: string): boolean {
  return GATEWAY_MODELS.some((model) => model.id === modelId);
}
