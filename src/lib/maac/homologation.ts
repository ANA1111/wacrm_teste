// MAAC homologation: no live Meta operations or paid AI providers.
export const LOCAL_AI_BASE = 'http://maac-v2_ollama:11434/v1'
export const LOCAL_AI_MODEL = 'qwen2.5:1.5b'

// The only exception is the upstream unit-test environment, using mocked fetch.
export function isHomologation(env: Record<string, string | undefined> = process.env): boolean {
  return env.NODE_ENV !== 'test' || env.MAAC_HOMOLOGATION === '1'
}

export function assertMetaDisabled(env: Record<string, string | undefined> = process.env): void {
  if (isHomologation(env)) throw new Error('MAAC_META_BLOCKED: envio e conexão reais desativados na homologação')
}

export function assertLocalAi(provider: string, endpoint: string, model: string, env: Record<string, string | undefined> = process.env): void {
  if (!isHomologation(env)) return
  if (env.MAAC_OLLAMA_ENABLED !== '1') throw new Error('MAAC_OLLAMA_DISABLED: rede privada ainda não homologada')
  if (provider !== 'openai_compatible' || endpoint !== LOCAL_AI_BASE + '/chat/completions' || model !== LOCAL_AI_MODEL) {
    throw new Error('MAAC_AI_BLOCKED: somente Ollama local e modelo autorizado')
  }
}

export function assertPaidEmbeddingsDisabled(env: Record<string, string | undefined> = process.env): void {
  if (isHomologation(env)) throw new Error('MAAC_EMBEDDINGS_BLOCKED: use busca textual')
}
