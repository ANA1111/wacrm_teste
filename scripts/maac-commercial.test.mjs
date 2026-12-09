import {test} from 'node:test'
import assert from 'node:assert/strict'
import {canChangeQuote,cents,calendarDate,maintenanceInterval,dueState} from '../src/lib/maac/commercial.ts'
test('draft can be issued',()=>assert.equal(canChangeQuote('rascunho','emitido'),true))
test('issued can be accepted or declined',()=>{assert.equal(canChangeQuote('emitido','aceito'),true);assert.equal(canChangeQuote('emitido','recusado'),true)})
test('cannot skip issuance',()=>assert.equal(canChangeQuote('rascunho','aceito'),false))
test('terminal decisions cannot be reversed',()=>{for(const s of ['aceito','recusado','cancelado'])assert.equal(canChangeQuote(s,'rascunho'),false)})
test('unknown statuses fail closed',()=>{assert.equal(canChangeQuote('__proto__','aceito'),false);assert.equal(canChangeQuote(null,'aceito'),false)})
test('money exact in cents',()=>{assert.equal(cents('199,99'),19999);assert.equal(cents('0.1'),10);assert.equal(cents('999999.99'),99999999)})
test('money rejects malformed and negative',()=>{for(const v of ['-1','1e3','1.001','',2,'1000000'])assert.throws(()=>cents(v))})
test('valid leap date',()=>assert.equal(calendarDate('2028-02-29'),'2028-02-29'))
test('invalid date rejects normalization',()=>{for(const d of ['2027-02-29','2027-04-31','2027-13-01','2027-01-01T00:00:00Z','1999-01-01'])assert.throws(()=>calendarDate(d))})
test('maintenance range',()=>{assert.equal(maintenanceInterval('7'),7);assert.equal(maintenanceInterval('365'),365);for(const v of ['6','366','1.5','-1',''])assert.throws(()=>maintenanceInterval(v))})
test('overdue before today',()=>assert.equal(dueState('2026-12-08','2026-12-09'),'atrasada'))
test('due today and within seven days',()=>{assert.equal(dueState('2026-12-09','2026-12-09'),'proxima');assert.equal(dueState('2026-12-16','2026-12-09'),'proxima')})
test('later is current',()=>assert.equal(dueState('2026-12-17','2026-12-09'),'em_dia'))
