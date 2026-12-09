export const quoteStatuses = ['rascunho', 'emitido', 'aceito', 'recusado', 'cancelado'] as const
export type QuoteStatus = typeof quoteStatuses[number]
export const quoteTransitions: Record<QuoteStatus, readonly QuoteStatus[]> = {
  rascunho: ['emitido', 'cancelado'],
  emitido: ['aceito', 'recusado', 'cancelado'],
  aceito: [], recusado: [], cancelado: [],
}
export function canChangeQuote(from: unknown, to: unknown): boolean {
  return typeof from === 'string' && typeof to === 'string' &&
    (quoteStatuses as readonly string[]).includes(from) &&
    (quoteTransitions[from as QuoteStatus] as readonly string[]).includes(to)
}
export function cents(value: unknown): number {
  if (typeof value !== 'string' || !/^\d{1,6}(?:[.,]\d{1,2})?$/.test(value)) throw Error('invalid_money')
  const [whole, fraction = ''] = value.replace(',', '.').split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}
export function calendarDate(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '2000-01-01' || value > '2100-12-31') throw Error('invalid_date')
  const d = new Date(value + 'T00:00:00Z')
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== value) throw Error('invalid_date')
  return value
}
export function maintenanceInterval(value: unknown): number {
  if (typeof value !== 'string' || !/^\d{1,3}$/.test(value) || Number(value) < 7 || Number(value) > 365) throw Error('invalid_interval')
  return Number(value)
}
export function dueState(due: string, today: string): 'atrasada' | 'proxima' | 'em_dia' {
  const days = (Date.parse(calendarDate(due)) - Date.parse(calendarDate(today))) / 86400000
  return days < 0 ? 'atrasada' : days <= 7 ? 'proxima' : 'em_dia'
}
