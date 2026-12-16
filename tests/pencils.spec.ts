import { test, expect } from '@playwright/test';
import { fresh, available, blocked, counts, monday, rulesFor } from '../src/lib/pencils';
test('pencil issue cap, allowances and voids', () => {
  const data = fresh(), at = new Date(2026,11,16,10);
  expect(monday(at)).toBe('2026-12-14');
  expect(available(data,'a',at)).toBe(10);
  for(let i=0;i<10;i++) data.loans.push({id:String(i),studentId:String(i),classId:'a',className:'Period 1',name:'Sample',at:at.toISOString(),day:'2026-12-16',extra:false});
  expect(available(data,'a',at)).toBe(0);
  expect(available(data,'b',at)).toBe(10);
  expect(blocked(data,'b','0',at)).toContain('allowance');
  data.loans[0].voided=true;
  expect(available(data,'a',at)).toBe(1);
  expect(counts(data,'0',at).weekly).toBe(0);
  data.classes.a={cap:12};
  expect(rulesFor(data,'a').cap).toBe(12);
  expect(available(data,'a',at)).toBe(3);
});
