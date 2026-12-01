import { describe, expect, it } from 'vitest';

import { CODE_MODEL, DEFAULT_MODEL, GATEWAY_MODELS, isKnownModel, modelLabel } from './models';

describe('model catalog', () => {
  it('exposes the two MindLarp gateway models', () => {
    expect(GATEWAY_MODELS.map((model) => model.id)).toEqual([DEFAULT_MODEL, CODE_MODEL]);
  });

  it('resolves labels with raw-id fallback', () => {
    expect(modelLabel(DEFAULT_MODEL)).toBe('Larp 1');
    expect(modelLabel(CODE_MODEL)).toBe('Larp 1 Code');
    expect(modelLabel('unknown-model')).toBe('unknown-model');
  });

  it('recognizes known models', () => {
    expect(isKnownModel(CODE_MODEL)).toBe(true);
    expect(isKnownModel('gpt-5.2')).toBe(false);
  });
});
