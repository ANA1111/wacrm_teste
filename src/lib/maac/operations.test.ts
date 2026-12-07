import {describe,it,expect} from 'vitest'
import {canTransition,equipmentInput,orderInput,amount,appointment} from './operations'
const id='12345678-1234-1234-1234-123456789abc'
describe('MAAC operations',()=>{
 it('valid equipment',()=>expect(equipmentInput({contact_id:id,brand:' LG ',model:'',capacity_btu:'12000',serial_number:''})).toEqual({contact_id:id,brand:'LG',model:'',capacity_btu:12000,serial_number:''}))
 it('rejects invalid capacity',()=>expect(()=>equipmentInput({contact_id:id,brand:'LG',model:'',capacity_btu:'-1',serial_number:''})).toThrow())
 it('rejects malformed customer id',()=>expect(()=>equipmentInput({contact_id:'other',brand:'LG',model:'',capacity_btu:'',serial_number:''})).toThrow())
 it('keeps integer cent values',()=>expect(amount('199,99')).toBe(19999))
 it('optional quote',()=>expect(amount('')).toBeNull())
 it('rejects negative and fractional cents',()=>{for(const v of ['-1','1.999','1e3','1.000,00'])expect(()=>amount(v)).toThrow()})
 it('valid order strips extra account field',()=>expect(orderInput({equipment_id:id,service_type:'limpeza',description:'teste',quote:'100',account_id:'bad'})).toEqual({equipment_id:id,service_type:'limpeza',description:'teste',quote_cents:10000}))
 it('rejects unsupported service',()=>expect(()=>orderInput({equipment_id:id,service_type:'other',description:'teste',quote:''})).toThrow())
 it('enforces transitions',()=>{expect(canTransition('aberta','agendada')).toBe(true);expect(canTransition('agendada','em_atendimento')).toBe(true);expect(canTransition('em_atendimento','concluida')).toBe(true);expect(canTransition('aberta','concluida')).toBe(false);expect(canTransition('concluida','aberta')).toBe(false);expect(canTransition('__proto__','aberta')).toBe(false)})
 it('requires explicit time zone',()=>{expect(appointment('2027-01-01T10:00:00-03:00')).toBe('2027-01-01T13:00:00.000Z');expect(()=>appointment('2027-01-01T10:00')).toThrow()})
})
