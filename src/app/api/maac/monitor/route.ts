import {NextResponse} from 'next/server'
import {requireRole,toErrorResponse} from '@/lib/auth/account'
import {measure,probeOllama} from '@/lib/maac/monitor'
export const dynamic='force-dynamic'
export async function GET(){
 try {
  const {supabase,accountId}=await requireRole('admin')
  const tables=['maac_equipment','maac_service_orders','maac_quotes','maac_maintenance_due'] as const
  const [database,...results]=await Promise.all([
   measure(async()=>{const r=await supabase.from('accounts').select('id').eq('id',accountId).abortSignal(AbortSignal.timeout(4000)).single();return !r.error&&r.data?.id===accountId}),
   ...tables.map(table=>measure(async()=>{const r=await supabase.from(table).select('id').eq('account_id',accountId).limit(1).abortSignal(AbortSignal.timeout(4000));return !r.error})),
  ])
  const ollama=await probeOllama(process.env)
  const memory=process.memoryUsage()
  return NextResponse.json({checkedAt:new Date().toISOString(),database,modules:tables.map((name,i)=>({name,...results[i]})),ollama,meta:'bloqueado',paidAi:'bloqueado',rssMiB:Math.round(memory.rss/1048576),heapMiB:Math.round(memory.heapUsed/1048576),uptimeSeconds:Math.floor(process.uptime())},{headers:{'Cache-Control':'no-store'}})
 }catch(e){return toErrorResponse(e)}
}
