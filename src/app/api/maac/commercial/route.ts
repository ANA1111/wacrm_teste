import { NextResponse } from 'next/server'
import { getCurrentAccount, requireRole, toErrorResponse } from '@/lib/auth/account'
import { uuid, field } from '@/lib/maac/operations'
import { cents, calendarDate, maintenanceInterval, canChangeQuote } from '@/lib/maac/commercial'
export const dynamic = 'force-dynamic'
const json = (data: unknown, status = 200) => NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}})
export async function GET() {
 try {
  const {supabase,accountId,role}=await getCurrentAccount()
  const results=await Promise.all([
   supabase.from('maac_service_orders').select('id,description,status,service_type').eq('account_id',accountId).order('created_at',{ascending:false}).limit(100),
   supabase.from('maac_equipment').select('id,brand,model,contact_id').eq('account_id',accountId).order('created_at',{ascending:false}).limit(100),
   supabase.from('maac_quotes').select('id,order_id,labor_cents,materials_cents,total_cents,terms,valid_until,status,issued_at,decided_at',{count:'exact'}).eq('account_id',accountId).order('created_at',{ascending:false}).limit(100),
   supabase.from('maac_maintenance_due').select('id,equipment_id,interval_days,next_due,due_status,completed_at',{count:'exact'}).eq('account_id',accountId).order('next_due').order('id').limit(100),
   supabase.from('maac_maintenance_due').select('id',{count:'exact',head:true}).eq('account_id',accountId).eq('due_status','atrasada'),
   supabase.from('maac_maintenance_due').select('id',{count:'exact',head:true}).eq('account_id',accountId).eq('due_status','proxima'),
   supabase.from('maac_service_orders').select('id',{count:'exact',head:true}).eq('account_id',accountId).in('status',['aberta','agendada','em_atendimento']),
  ])
  if(results.some(r=>r.error))return json({error:'Módulo indisponível. Verifique as migrações 061 e 062.'},503)
  const [orders,equipment,quotes,plans,overdue,soon,open]=results
  return json({orders:orders.data,equipment:equipment.data,quotes:quotes.data,plans:plans.data,counts:{quotes:quotes.count,plans:plans.count,overdue:overdue.count,soon:soon.count,open:open.count},canWrite:role!=='viewer'})
 }catch(e){return toErrorResponse(e)}
}
export async function POST(req:Request){
 try {
  const {supabase,accountId}=await requireRole('agent')
  if(req.headers.get('x-maac-action')!=='1'||!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'Requisição inválida'},403)
  const raw=await req.text()
  if(raw.length>12000)return json({error:'Dados excedem limite'},413)
  let b:Record<string,unknown>
  try{b=JSON.parse(raw);if(!b||typeof b!=='object'||Array.isArray(b))throw Error()}catch{return json({error:'Dados inválidos'},400)}
  if(b.kind==='quote'){
   let data
   try{data={account_id:accountId,order_id:uuid(b.order_id),labor_cents:cents(b.labor),materials_cents:cents(b.materials),terms:field(b.terms,2000),valid_until:calendarDate(b.valid_until)};if(data.labor_cents+data.materials_cents===0)throw Error()}catch{return json({error:'Revise valores, validade e ordem'},400)}
   const r=await supabase.from('maac_quotes').insert(data).select('id').single()
   return r.error?json({error:'Não foi possível cadastrar. Cada ordem admite um orçamento nesta versão.'},409):json({id:r.data.id},201)
  }
  if(b.kind==='quote_transition'){
   let id:string
   try{id=uuid(b.id);if(!canChangeQuote(b.from,b.to))throw Error()}catch{return json({error:'Transição inválida'},400)}
   const r=await supabase.from('maac_quotes').update({status:b.to}).eq('account_id',accountId).eq('id',id).eq('status',b.from).select('id').maybeSingle()
   return r.error||!r.data?json({error:'Orçamento alterado, vencido ou indisponível. Atualize a lista.'},409):json({id:r.data.id})
  }
  if(b.kind==='plan'){
   let data
   try{data={account_id:accountId,equipment_id:uuid(b.equipment_id),interval_days:maintenanceInterval(b.interval_days),first_due:calendarDate(b.first_due)};if(data.first_due>'2099-12-31')throw Error()}catch{return json({error:'Revise o equipamento, a data e o intervalo'},400)}
   const r=await supabase.from('maac_maintenance_plans').insert(data).select('id').single()
   return r.error?json({error:'Não foi possível cadastrar. Cada aparelho admite um plano nesta versão.'},409):json({id:r.data.id},201)
  }
  return json({error:'Operação inválida'},400)
 }catch(e){return toErrorResponse(e)}
}
