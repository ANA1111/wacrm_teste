import { describe, expect, it } from 'vitest'
import { assertMetaDisabled, assertLocalAi, assertPaidEmbeddingsDisabled, isHomologation, LOCAL_AI_BASE, LOCAL_AI_MODEL } from './homologation'
const env = { NODE_ENV: 'production', MAAC_OLLAMA_ENABLED: '1' }
const endpoint = LOCAL_AI_BASE + '/chat/completions'
describe('MAAC zero-cost homologation guards', () => {
  it('defaults to locked even without env', () => expect(isHomologation({})).toBe(true))
  it('does not unlock production via a false flag', () => expect(isHomologation({ ...env, MAAC_HOMOLOGATION: '0' })).toBe(true))
  it('blocks Meta operations', () => expect(() => assertMetaDisabled(env)).toThrow('MAAC_META_BLOCKED'))
  it('blocks paid embeddings', () => expect(() => assertPaidEmbeddingsDisabled(env)).toThrow('MAAC_EMBEDDINGS_BLOCKED'))
  it('blocks local AI until explicit enablement', () => expect(() => assertLocalAi('openai_compatible', endpoint, LOCAL_AI_MODEL, {NODE_ENV:'production'})).toThrow('MAAC_OLLAMA_DISABLED'))
  it('permits exact local AI', () => expect(() => assertLocalAi('openai_compatible', endpoint, LOCAL_AI_MODEL, env)).not.toThrow())
  for (const [provider, url, model] of [
    ['openai', endpoint, LOCAL_AI_MODEL],
    ['anthropic', endpoint, LOCAL_AI_MODEL],
    ['openai_compatible', 'https://api.openai.com/v1/chat/completions', LOCAL_AI_MODEL],
    ['openai_compatible', endpoint + '?x=1', LOCAL_AI_MODEL],
    ['openai_compatible', endpoint.replace('11434', '8000'), LOCAL_AI_MODEL],
    ['openai_compatible', endpoint, 'other-model'],
  ]) it('rejects unapproved AI: ' + provider + url + model, () => expect(() => assertLocalAi(provider, url, model, env)).toThrow('MAAC_AI_BLOCKED'))
  it('can enforce the guard during mocked tests', () => expect(() => assertMetaDisabled({NODE_ENV:'test', MAAC_HOMOLOGATION:'1'})).toThrow())
  it('retains upstream mocked test behavior', () => expect(() => assertMetaDisabled({NODE_ENV:'test'})).not.toThrow())
})
