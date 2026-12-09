import {test} from 'node:test'
import assert from 'node:assert/strict'
import {measure,probeOllama,ollamaEnabled,MODEL,OLLAMA_TAGS} from './monitor.ts'
const enabled={MAAC_OLLAMA_ENABLED:'1'}
const response=(models)=>new Response(JSON.stringify({models}))
test('disabled by default',()=>assert.equal(ollamaEnabled({}),false))
test('disabled never calls network',async()=>assert.deepEqual(await probeOllama({},async()=>assert.fail()),{state:'desativado',ms:0}))
test('exact local endpoint and required model',async()=>{const r=await probeOllama(enabled,async(url,options)=>{assert.equal(url,OLLAMA_TAGS);assert.equal(options.redirect,'error');assert.ok(options.signal);return response([{name:MODEL}])});assert.equal(r.state,'ok')})
test('missing model fails',async()=>assert.equal((await probeOllama(enabled,async()=>response([{name:'different'}]))).state,'falha'))
test('malformed response fails',async()=>assert.equal((await probeOllama(enabled,async()=>new Response('{}'))).state,'falha'))
test('HTTP error fails',async()=>assert.equal((await probeOllama(enabled,async()=>new Response('',{status:503}))).state,'falha'))
test('network exception does not expose secret',async()=>{const r=await probeOllama(enabled,async()=>{throw Error('SECRET')});assert.equal(r.state,'falha');assert.ok(!JSON.stringify(r).includes('SECRET'))})
test('deadline bounds stuck probe',async()=>assert.equal((await measure(()=>new Promise(()=>{}),10)).state,'falha'))
test('success needs true',async()=>{assert.equal((await measure(async()=>true)).state,'ok');assert.equal((await measure(async()=>false)).state,'falha')})
