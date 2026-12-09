'use client'
import {useState} from 'react'
type Probe={state:'ok'|'falha'|'desativado';ms:number}
type Data={checkedAt:string;database:Probe;modules:(Probe&{name:string})[];ollama:Probe;meta:string;paidAi:string;rssMiB:number;heapMiB:number;uptimeSeconds:number}
const names:Record<string,string>={maac_equipment:'Equipamentos',maac_service_orders:'Ordens de serviço',maac_quotes:'Orçamentos',maac_maintenance_due:'Manutenção preventiva'}
const labels:Record<Probe['state'],string>={ok:'Disponível',falha:'Falha na verificação',desativado:'Desativado'}
export default function MonitorPage(){
 const [data,setData]=useState<Data|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('')
 async function refresh(){if(busy)return;setBusy(true);setError('');setData(null);try{const r=await fetch('/api/maac/monitor',{cache:'no-store'});if(!r.ok)throw Error(r.status===403?'Acesso restrito a administradores.':'Não foi possível verificar o ambiente.');setData(await r.json())}catch(e){setError(e instanceof Error?e.message:'Falha de conexão')}finally{setBusy(false)}}
 const checks=data?[{name:'Banco de dados',...data.database},...data.modules.map(m=>({...m,name:names[m.name]||m.name})),{name:'Ollama · modelo instalado',...data.ollama}]:[]
 return <div className="space-y-5"><header><h1 className="text-2xl font-semibold">Central de monitoramento</h1><p className="text-sm text-muted-foreground">Verificações sob demanda · somente administradores</p></header>
 <button className="rounded-md bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50" disabled={busy} onClick={()=>void refresh()}>{busy?'Verificando…':'Executar verificação'}</button><p role="status" className="text-sm">{error||(!data&&!busy?'Nenhuma verificação realizada nesta sessão.':'')}</p>
 {data&&<><p className="text-xs text-muted-foreground">Última verificação: {new Date(data.checkedAt).toLocaleString('pt-BR',{timeZone:'America/Bahia'})}</p><div className="grid gap-3 sm:grid-cols-2">{checks.map(c=><article key={c.name} className="rounded-lg border bg-card p-4"><p className="text-sm text-muted-foreground">{c.name}</p><strong className={c.state==='falha'?'text-red-500':c.state==='ok'?'text-emerald-500':'text-muted-foreground'}>{labels[c.state]}</strong><p className="text-xs">{c.state==='desativado'?'Sem consulta de rede':c.ms+' ms'}</p></article>)}</div>
 <div className="grid gap-3 sm:grid-cols-3">{[['Memória RSS do processo',data.rssMiB+' MiB'],['Heap usado',data.heapMiB+' MiB'],['Tempo ativo',data.uptimeSeconds+' s']].map(([l,v])=><article key={l} className="rounded-lg border bg-card p-4"><p className="text-sm text-muted-foreground">{l}</p><strong>{v}</strong></article>)}</div>
 <article className="rounded-lg border bg-card p-4"><h2 className="font-semibold">Proteções de homologação</h2><p>Meta: {data.meta} · IA paga: {data.paidAi}</p><p className="text-xs text-muted-foreground">Estado das proteções do código; não representa faturamento real nem fiscalização de todas as conexões externas.</p></article></>}
 <p className="text-xs text-muted-foreground">A memória indicada pertence ao processo web, não à VPS inteira. A consulta do Ollama verifica apenas a presença do modelo, não executa inferência. Não há coleta contínua ou histórico nesta fase.</p></div>
}
