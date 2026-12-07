import { NextResponse } from 'next/server'
import { getCurrentAccount, requireRole, toErrorResponse } from '@/lib/auth/account'
import { equipmentInput, orderInput, canTransition, uuid, appointment } from '@/lib/maac/operations'
export const dynamic = 'force-dynamic'
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
export async function GET() {
  try {
    const {supabase, accountId, role} = await getCurrentAccount()
    const [c,e,o] = await Promise.all([
      supabase.from('contacts').select('id,name,phone',{count:'exact'}).eq('account_id',accountId).order('created_at',{ascending:false}).limit(100),
      supabase.from('maac_equipment').select('id,contact_id,brand,model,capacity_btu,serial_number',{count:'exact'}).eq('account_id',accountId).order('created_at',{ascending:false}).limit(100),
      supabase.from('maac_service_orders').select('id,equipment_id,service_type,description,status,scheduled_at,quote_cents,created_at',{count:'exact'}).eq('account_id',accountId).order('created_at',{ascending:false}).limit(100),
    ])
    if(c.error||e.error||o.error) return json({error:'Não foi possível carregar. Verifique as migrações do CRM.'},503)
    return json({contacts:c.data,equipment:e.data,orders:o.data,counts:[c.count,e.count,o.count],canWrite:role!=='viewer'})
  } catch(e) { return toErrorResponse(e) }
}
export async function POST(req: Request) {
  try {
    const {supabase, accountId} = await requireRole('agent')
    if(req.headers.get('x-maac-action')!=='1'||!req.headers.get('content-type')?.startsWith('application/json')) return json({error:'Requisição inválida'},403)
    const raw = await req.text()
    if(raw.length>12000) return json({error:'Dados excedem limite'},413)
    let b: Record<string,unknown>
    try { b=JSON.parse(raw); if(!b||typeof b!=='object'||Array.isArray(b))throw Error() } catch { return json({error:'Dados inválidos'},400) }
    if(b.kind==='equipment') {
      let data;try{data=equipmentInput(b)}catch{return json({error:'Revise os dados do aparelho'},400)}
      const result=await supabase.from('maac_equipment').insert({...data,account_id:accountId}).select('id').single()
      return result.error?json({error:'Não foi possível cadastrar o aparelho'},409):json({id:result.data.id},201)
    }
    if(b.kind==='order') {
      let data;try{data=orderInput(b)}catch{return json({error:'Revise os dados da ordem'},400)}
      const result=await supabase.from('maac_service_orders').insert({...data,account_id:accountId}).select('id').single()
      return result.error?json({error:'Não foi possível criar a ordem'},409):json({id:result.data.id},201)
    }
    if(b.kind==='transition') {
      let id:string;let scheduled_at:string|undefined
      try {id=uuid(b.id);if(!canTransition(b.from,b.to))throw Error();if(b.to==='agendada')scheduled_at=appointment(b.scheduled_at)} catch{return json({error:'Transição ou data inválida'},400)}
      const result=await supabase.from('maac_service_orders').update({status:b.to,...(scheduled_at?{scheduled_at}:{})}).eq('account_id',accountId).eq('id',id).eq('status',b.from).select('id').maybeSingle()
      return result.error||!result.data?json({error:'Ordem alterada, indisponível ou data inválida. Atualize a lista.'},409):json({id:result.data.id})
    }
    return json({error:'Operação inválida'},400)
  } catch(e) { return toErrorResponse(e) }
}
