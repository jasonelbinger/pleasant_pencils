import {test,expect} from '@playwright/test';
import {fresh,freePencilNumbers,outstandingPencils,returnPencil,setPencilNumbers} from '../src/lib/pencils';
test('numbered pencils remain out across classes until returned',()=>{
 const d=fresh();expect(freePencilNumbers(d)).toEqual([1,2,3,4,5,6,7,8,9,10]);
 d.loans.push({id:'a',studentId:'s',classId:'p1',name:'Sample',className:'Period 1',at:'2026-12-16T10:00:00Z',day:'2026-12-16',extra:false,pencilNumber:4});
 expect(freePencilNumbers(d)).not.toContain(4);expect(outstandingPencils(d)).toHaveLength(1);
 expect(()=>setPencilNumbers(d,[1,2,3])).toThrow();
 returnPencil(d,'a',true);expect(freePencilNumbers(d)).toContain(4);
 d.loans.push({...d.loans[0],id:'b',classId:'p2',returned:false});
 expect(()=>returnPencil(d,'a',false)).toThrow();
});
