'use client'
import { useCallback,useEffect,useState,type FormEvent } from 'react'
import {quoteTransitions,type QuoteStatus} from '@/lib/maac/commercial'
type Quote={id:string;order_id:string;labor_cents:number;materials_cents:number;total_cents:number;terms:string;valid_until:string;status:QuoteStatus}
type Plan={id:string;equipment_id:string;interval_days:number;next_due:string;due_status:string;completed_at:string|null}
type Data={orders:{id:string;description:string;status:string}[];equipment:{id:string;brand:string;model:string}[];quotes:Quote[];plans:Plan[];counts:Record<string,number>;canWrite:boolean}
const labels:Record<string,string>={rascunho:'Rascunho',emitido:'Emitido internamente',aceito:'Aceito',recusado:'Recusado',cancelado:'Cancelado',atrasada:'Atrasada',proxima:'Vence em até 7 dias',em_dia:'Em dia'}
const actions:Record<string,string>={emitido:'Emitir internamente',aceito:'Registrar aceite',recusado:'Registrar recusa',cancelado:'Cancelar'}
const input='w-full rounded-md border border-border bg-background p-2 text-sm'
const button='rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-50'
const money=(v:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(v/100)
const date=(v:string)=>v.split('-').reverse().join('/')
export default function CommercialPage(){
 const [data,setData]=useState<Data|null>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
 const load=useCallback(async()=>{try{const r=await fetch('/api/maac/commercial',{cache:'no-store'});const d=await r.json();if(!r.ok)throw Error(d.error||'Falha ao carregar');setData(d)}catch(e){setMessage(e instanceof Error?e.message:'Falha de conexão')}},[])
 useEffect(()=>{void load()},[load])
 async function submit(body:Record<string,unknown>,form?:HTMLFormElement){
  if(busy)return;setBusy(true);setMessage('')
  try{const r=await fetch('/api/maac/commercial',{method:'POST',headers:{'content-type':'application/json','x-maac-action':'1'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.error||'Falha na operação');form?.reset();setMessage('Registro salvo. Nenhuma mensagem enviada.');await load()}catch(e){setMessage(e instanceof Error?e.message:'Falha de conexão')}finally{setBusy(false)}
 }
 function formSubmit(e:FormEvent<HTMLFormElement>,kind:string){e.preventDefault();const f=e.currentTarget;void submit({kind,...Object.fromEntries(new FormData(f))},f)}
 const order=(id:string)=>data?.orders.find(o=>o.id===id)?.description||'Ordem vinculada'
 const equipment=(id:string)=>{const e=data?.equipment.find(x=>x.id===id);return e?[e.brand,e.model].filter(Boolean).join(' · '):'Equipamento vinculado'}
 return <div className="space-y-6">
  <header><h1 className="text-2xl font-semibold">Comercial e manutenção preventiva</h1><p className="text-sm text-muted-foreground">Monitoramento interno de propostas e vencimentos · sem disparos externos</p></header>
  <p role="status" className="text-sm">{message}</p><button className={button} onClick={()=>void load()} disabled={busy}>Atualizar dados</button>
  {!data?<p>Dados ainda não carregados.</p>:<>
  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[['Ordens em aberto','open'],['Orçamentos','quotes'],['Preventivas atrasadas','overdue'],['Vencem em até 7 dias','soon']].map(([label,key])=><div key={key} className="rounded-lg border bg-card p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="text-2xl font-semibold">{data.counts[key]??'—'}</p></div>)}</div>
  <p className="text-xs text-muted-foreground">Totais de toda a conta; listas com até 100 registros. Planos por ordem de vencimento. Indicadores operacionais, não auditoria de infraestrutura ou faturamento.</p>
  {data.canWrite&&<div className="grid gap-4 lg:grid-cols-2">
   <form className="space-y-3 rounded-lg border bg-card p-4" onSubmit={e=>formSubmit(e,'quote')}>
    <h2 className="font-semibold">Novo orçamento interno</h2>
    <label className="block">Ordem de serviço<select name="order_id" required className={input} defaultValue=""><option value="">Selecione</option>{data.orders.map(o=><option key={o.id} value={o.id}>{o.description.slice(0,90)}</option>)}</select></label>
    <label className="block">Mão de obra (R$)<input name="labor" required inputMode="decimal" className={input} defaultValue="0,00"/></label>
    <label className="block">Materiais (R$)<input name="materials" required inputMode="decimal" className={input} defaultValue="0,00"/></label>
    <label className="block">Validade<input name="valid_until" type="date" required min="2000-01-01" max="2100-12-31" className={input}/></label>
    <label className="block">Condições e observações<textarea name="terms" maxLength={2000} className={input}/></label>
    <button className={button} disabled={busy||!data.orders.length}>Criar rascunho</button>
   </form>
   <form className="space-y-3 rounded-lg border bg-card p-4" onSubmit={e=>formSubmit(e,'plan')}>
    <h2 className="font-semibold">Plano preventivo</h2>
    <label className="block">Equipamento<select name="equipment_id" className={input} required defaultValue=""><option value="">Selecione</option>{data.equipment.map(a=><option key={a.id} value={a.id}>{equipment(a.id)}</option>)}</select></label>
    <label className="block">Primeiro vencimento<input name="first_due" type="date" min="2000-01-01" max="2099-12-31" required className={input}/></label>
    <label className="block">Intervalo em dias<input name="interval_days" type="number" min={7} max={365} defaultValue={90} required className={input}/></label>
    <p className="text-xs text-muted-foreground">Depois de concluída uma higienização ou manutenção, o próximo vencimento será recalculado. Sem envio automático.</p>
    <button className={button} disabled={busy||!data.equipment.length}>Cadastrar plano</button>
   </form></div>}
   <section className="space-y-3"><h2 className="text-lg font-semibold">Orçamentos</h2>{!data.quotes.length&&<p>Nenhum orçamento.</p>}{data.quotes.map(q=><article key={q.id} className="space-y-2 rounded-lg border bg-card p-4"><div className="flex flex-wrap justify-between gap-2"><strong>{money(q.total_cents)}</strong><span>{labels[q.status]}</span></div><p className="text-sm">{order(q.order_id)}</p><p className="text-xs text-muted-foreground">Referência {q.id} · Validade {date(q.valid_until)}</p><p className="text-sm">Mão de obra: {money(q.labor_cents)} · Materiais: {money(q.materials_cents)}</p><p className="whitespace-pre-wrap text-sm">{q.terms}</p>{data.canWrite&&<div className="flex flex-wrap gap-2">{(quoteTransitions[q.status]||[]).map(to=><button key={to} disabled={busy} className={button} onClick={()=>{if(window.confirm(actions[to]+'? Nenhuma mensagem será enviada.'))void submit({kind:'quote_transition',id:q.id,from:q.status,to})}}>{actions[to]}</button>)}</div>}</article>)}</section>
   <section className="space-y-3"><h2 className="text-lg font-semibold">Manutenção preventiva ({data.counts.plans??'—'})</h2>{!data.plans.length&&<p>Nenhum plano.</p>}{data.plans.map(p=><article key={p.id} className="rounded-lg border bg-card p-4"><div className="flex flex-wrap justify-between gap-2"><strong>{equipment(p.equipment_id)}</strong><span className={p.due_status==='atrasada'?'text-red-500 font-medium':p.due_status==='proxima'?'text-amber-600 font-medium':'text-muted-foreground'}>{labels[p.due_status]}</span></div><p className="text-sm">Vencimento: {date(p.next_due)} · a cada {p.interval_days} dias</p></article>)}</section>
  </>}
 </div>
}
