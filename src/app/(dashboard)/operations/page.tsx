'use client'
import { useEffect, useState, useCallback, type FormEvent } from 'react'
import { transitions, serviceTypes, type Status } from '@/lib/maac/operations'
type Contact={id:string;name:string|null;phone:string}
type Equipment={id:string;contact_id:string;brand:string;model:string;capacity_btu:number|null;serial_number:string}
type Order={id:string;equipment_id:string;service_type:string;description:string;status:Status;scheduled_at:string|null;quote_cents:number|null;created_at:string}
type Data={contacts:Contact[];equipment:Equipment[];orders:Order[];counts:number[];canWrite:boolean}
const labels:Record<string,string>={aberta:'Aberta',agendada:'Agendada',em_atendimento:'Em atendimento',concluida:'Concluída',cancelada:'Cancelada',limpeza:'Higienização',instalacao:'Instalação',manutencao:'Manutenção',diagnostico:'Diagnóstico'}
const fieldClass='w-full rounded-md border border-border bg-background px-3 py-2 text-sm'
const btn='rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-50'
const date=(v:string)=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Bahia'}).format(new Date(v))
export default function OperationsPage(){
 const [data,setData]=useState<Data|null>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[filter,setFilter]=useState(''),[schedule,setSchedule]=useState<Record<string,string>>({})
 const load=useCallback(async()=>{try{const r=await fetch('/api/maac/operations',{cache:'no-store'});if(!r.ok)throw Error('Não foi possível carregar os dados. Verifique a instalação.');setData(await r.json())}catch(e){setMessage(e instanceof Error?e.message:'Falha de conexão')}},[])
 useEffect(()=>{void load()},[load])
 async function submit(body:Record<string,unknown>, form?:HTMLFormElement){
  if(busy)return;setBusy(true);setMessage('')
  try{const r=await fetch('/api/maac/operations',{method:'POST',headers:{'content-type':'application/json','x-maac-action':'1'},body:JSON.stringify(body)});const result=await r.json();if(!r.ok)throw Error(result.error||'Falha na operação');form?.reset();setMessage('Operação registrada.');await load()}catch(e){setMessage(e instanceof Error?e.message:'Falha de conexão')}finally{setBusy(false)}
 }
 function formSubmit(e:FormEvent<HTMLFormElement>,kind:string){e.preventDefault();const form=e.currentTarget;void submit({kind,...Object.fromEntries(new FormData(form))},form)}
 const contact=(id:string)=>data?.contacts.find(c=>c.id===id)
 const equipment=(id:string)=>data?.equipment.find(a=>a.id===id)
 const deviceName=(a:Equipment)=>[a.brand,a.model,a.capacity_btu?a.capacity_btu+' BTU':''].filter(Boolean).join(' · ')
 const money=(v:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(v/100)
 const visible=data?.orders.filter(o=>!filter||o.status===filter)||[]
 return <div className="space-y-6">
 <header><h1 className="text-2xl font-semibold">Operações de refrigeração</h1><p className="text-sm text-muted-foreground">Equipamentos, ordens de serviço e agenda técnica · horário de Salvador</p></header>
 <p role="status" className="text-sm">{message}</p>
 <button className={btn} disabled={busy} onClick={()=>void load()}>Atualizar dados</button>
 {!data?<p>Carregando dados operacionais…</p>:<>
 <div className="grid gap-3 sm:grid-cols-3">{['Clientes','Equipamentos','Ordens de serviço'].map((label,i)=><div key={label} className="rounded-lg border bg-card p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="text-2xl font-semibold">{data.counts[i]??'—'}</p></div>)}</div>
 <p className="text-xs text-muted-foreground">Listas e seletores: até 100 registros recentes de cada tipo. Os totais incluem todos os registros da conta.</p>
 {data.canWrite&&<div className="grid gap-4 lg:grid-cols-2">
 <form className="space-y-3 rounded-lg border bg-card p-4" onSubmit={e=>formSubmit(e,'equipment')}>
 <h2 className="font-semibold">Cadastrar equipamento</h2>
 <label className="block">Cliente<select name="contact_id" className={fieldClass} required defaultValue=""><option value="">Selecione</option>{data.contacts.map(c=><option key={c.id} value={c.id}>{c.name||c.phone}</option>)}</select></label>
 <label className="block">Marca<input name="brand" className={fieldClass} maxLength={100} required/></label>
 <label className="block">Modelo<input name="model" className={fieldClass} maxLength={100}/></label>
 <label className="block">Capacidade BTU<input name="capacity_btu" className={fieldClass} type="number" min={1} max={300000}/></label>
 <label className="block">Número de série<input name="serial_number" className={fieldClass} maxLength={100}/></label>
 <button className={btn} disabled={busy||!data.contacts.length}>Salvar equipamento</button>
 </form>
 <form className="space-y-3 rounded-lg border bg-card p-4" onSubmit={e=>formSubmit(e,'order')}>
 <h2 className="font-semibold">Nova ordem de serviço</h2>
 <label className="block">Equipamento<select name="equipment_id" className={fieldClass} required defaultValue=""><option value="">Selecione</option>{data.equipment.map(a=><option key={a.id} value={a.id}>{contact(a.contact_id)?.name||'Cliente cadastrado'} — {deviceName(a)}</option>)}</select></label>
 <label className="block">Serviço<select name="service_type" className={fieldClass}>{serviceTypes.map(s=><option key={s} value={s}>{labels[s]}</option>)}</select></label>
 <label className="block">Descrição<textarea name="description" className={fieldClass} required maxLength={2000}/></label>
 <label className="block">Valor estimado (R$)<input name="quote" className={fieldClass} inputMode="decimal" placeholder="Opcional"/></label>
 <button className={btn} disabled={busy||!data.equipment.length}>Criar ordem</button>
 </form></div>}
 <section className="space-y-3"><h2 className="text-lg font-semibold">Equipamentos</h2>{!data.equipment.length&&<p>Nenhum equipamento cadastrado.</p>}{data.equipment.map(a=><div key={a.id} className="rounded-lg border bg-card p-3"><p className="font-medium">{deviceName(a)}</p><p className="text-sm text-muted-foreground">{contact(a.contact_id)?.name||'Cliente cadastrado'}{a.serial_number?' · Série '+a.serial_number:''}</p></div>)}</section>
 <section className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Ordens e agenda</h2><select aria-label="Filtrar situação" value={filter} onChange={e=>setFilter(e.target.value)} className="rounded-md border bg-background p-2"><option value="">Todas as situações</option>{Object.keys(transitions).map(s=><option key={s} value={s}>{labels[s]}</option>)}</select></div>
 {!visible.length&&<p>Nenhuma ordem nesta lista.</p>}{visible.map(o=>{const a=equipment(o.equipment_id);return <article key={o.id} className="space-y-2 rounded-lg border bg-card p-4"><div className="flex flex-wrap justify-between gap-2"><strong>{labels[o.service_type]} · {a?deviceName(a):'Equipamento cadastrado'}</strong><span className="rounded-md bg-muted px-2 py-1 text-sm">{labels[o.status]}</span></div><p className="text-sm">{o.description}</p><p className="text-sm text-muted-foreground">{a?contact(a.contact_id)?.name||'Cliente cadastrado':''}{o.scheduled_at?' · '+date(o.scheduled_at):''}{o.quote_cents!==null?' · Estimativa '+money(o.quote_cents):''}</p>
 {data.canWrite&&<div className="flex flex-wrap items-center gap-2">{(transitions[o.status]||[]).includes('agendada')&&<label className="text-sm">Data e hora (Bahia)<input type="datetime-local" className={fieldClass} value={schedule[o.id]||''} onChange={e=>setSchedule(old=>({...old,[o.id]:e.target.value}))}/></label>}{(transitions[o.status]||[]).map(to=><button key={to} className={btn} disabled={busy||(to==='agendada'&&!schedule[o.id])} onClick={()=>{if(to==='cancelada'&&!window.confirm('Cancelar esta ordem?'))return;void submit({kind:'transition',id:o.id,from:o.status,to,...(to==='agendada'?{scheduled_at:schedule[o.id]+':00-03:00'}:{})})}}>{to==='agendada'?'Agendar':to==='cancelada'?'Cancelar':to==='em_atendimento'?'Iniciar serviço':'Concluir'}</button>)}</div>}
 </article>})}</section></>}
 </div>
}
