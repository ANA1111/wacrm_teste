export type ProbeState = 'ok' | 'falha' | 'desativado'
export type Probe = { state: ProbeState; ms: number }
export const MODEL = 'qwen2.5:1.5b'
export const OLLAMA_TAGS = 'http://maac-v2_ollama:11434/api/tags'
export function ollamaEnabled(env: Record<string, string | undefined>): boolean {
  return env.MAAC_OLLAMA_ENABLED === '1'
}
export async function measure(check: () => Promise<boolean>, timeoutMs = 5000): Promise<Probe> {
  const start = performance.now()
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const ok = await Promise.race([Promise.resolve().then(check), new Promise<boolean>(resolve => { timer = setTimeout(() => resolve(false), timeoutMs) })])
    return { state: ok === true ? 'ok' : 'falha', ms: Math.round(performance.now() - start) }
  } catch {
    return { state: 'falha', ms: Math.round(performance.now() - start) }
  } finally { if (timer !== undefined) clearTimeout(timer) }
}
export async function probeOllama(env: Record<string, string | undefined>, fetcher: typeof fetch = fetch): Promise<Probe> {
  if (!ollamaEnabled(env)) return { state: 'desativado', ms: 0 }
  return measure(async () => {
    const res = await fetcher(OLLAMA_TAGS, { redirect: 'error', signal: AbortSignal.timeout(4000), cache: 'no-store' })
    if (!res.ok) return false
    const body: unknown = await res.json()
    if (!body || typeof body !== 'object' || !('models' in body) || !Array.isArray(body.models)) return false
    return body.models.some((m: unknown) => !!m && typeof m === 'object' && 'name' in m && m.name === MODEL)
  })
}
