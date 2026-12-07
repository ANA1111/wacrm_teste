export const serviceTypes = ['limpeza', 'instalacao', 'manutencao', 'diagnostico'] as const
export const statuses = ['aberta', 'agendada', 'em_atendimento', 'concluida', 'cancelada'] as const
export type Status = typeof statuses[number]
export const transitions: Record<Status, readonly Status[]> = {
  aberta: ['agendada', 'cancelada'],
  agendada: ['em_atendimento', 'cancelada'],
  em_atendimento: ['concluida', 'cancelada'],
  concluida: [],
  cancelada: [],
}
export function canTransition(from: unknown, to: unknown): boolean {
  return typeof from === 'string' && typeof to === 'string' &&
    (statuses as readonly string[]).includes(from) &&
    (transitions[from as Status] as readonly string[]).includes(to)
}
export function uuid(value: unknown): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) throw Error('invalid_id')
  return value
}
export function field(value: unknown, max: number, required = false): string {
  if (typeof value !== 'string') throw Error('invalid_text')
  const s = value.trim()
  if (s.length > max || (required && !s)) throw Error('invalid_text')
  return s
}
export function amount(value: unknown): number | null {
  if (value === '' || value === null) return null
  if (typeof value !== 'string' || !/^\d{1,7}(?:[.,]\d{1,2})?$/.test(value)) throw Error('invalid_amount')
  const [whole, decimal = ''] = value.replace(',', '.').split('.')
  return Number(whole) * 100 + Number(decimal.padEnd(2, '0'))
}
export function equipmentInput(b: Record<string, unknown>) {
  return { contact_id: uuid(b.contact_id), brand: field(b.brand, 100, true), model: field(b.model, 100), capacity_btu: capacity(b.capacity_btu), serial_number: field(b.serial_number, 100) }
}
function capacity(v: unknown): number | null {
  if (v === '' || v === null) return null
  if (typeof v !== 'string' || !/^\d{1,6}$/.test(v) || Number(v) < 1 || Number(v) > 300000) throw Error('invalid_capacity')
  return Number(v)
}
export function orderInput(b: Record<string, unknown>) {
  if (typeof b.service_type !== 'string' || !(serviceTypes as readonly string[]).includes(b.service_type)) throw Error('invalid_service')
  return { equipment_id: uuid(b.equipment_id), service_type: b.service_type, description: field(b.description, 2000, true), quote_cents: amount(b.quote) }
}
export function appointment(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/.test(value) || !Number.isFinite(Date.parse(value))) throw Error('invalid_appointment')
  return new Date(value).toISOString()
}
