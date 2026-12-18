import {test,expect} from '@playwright/test';
import {emptyParticipation,candidates,weightedPick,setWeight,record,count,validParticipation,screenRotation} from '../src/lib/participation';
const students=[{id:'a',name:'Alex'},{id:'b',name:'Blake'},{id:'c',name:'Casey'}];
const day='2026-12-18';
test('equal mode ignores private weights, weighted mode uses exact documented ratios',()=>{
 const d=emptyParticipation();setWeight(d,'p1','b',3);
 record(d,'p1','Period 1',day,'participated',students[0]);
 expect(candidates(d,'p1',day,students,{noRepeat:false,weighted:false,boostUnheard:true}).map(s=>s.weight)).toEqual([1,1,1]);
 const weighted=candidates(d,'p1',day,students,{noRepeat:false,weighted:true,boostUnheard:true});
 expect(weighted.map(s=>s.weight)).toEqual([1,6,2]);
 expect(weightedPick(weighted,()=>0)?.id).toBe('a');
 expect(weightedPick(weighted,()=>0.5)?.id).toBe('b');
 expect(weightedPick(weighted,()=>0.99)?.id).toBe('c');
});
test('rounds are separate from participation records and never repeat until reset',()=>{
 const d=emptyParticipation(),options={noRepeat:true,weighted:false,boostUnheard:false};
 record(d,'p1','Period 1',day,'called',students[1]);
 expect(candidates(d,'p1',day,students,options).map(s=>s.id)).toEqual(['a','c']);
 expect(count(d,'p1','b',day,'participated')).toBe(0);
 record(d,'p2','Period 2',day,'called',students[0]);
 expect(candidates(d,'p1',day,students,options).map(s=>s.id)).toEqual(['a','c']);
 record(d,'p1','Period 1',day,'reset');
 expect(candidates(d,'p1',day,students,options).length).toBe(3);
 expect(count(d,'p1','b',day,'called')).toBe(1);
 expect(validParticipation(d)).toBe(true);
 expect(validParticipation({...d,weights:[{classId:'p1',studentId:'b',weight:99}]})).toBe(false);
});
test('spin rotation aligns selected sector with pointer',()=>{
 for(let i=0;i<7;i++){const rotation=screenRotation(1800,i,7);const final=(rotation+(i+.5)*360/7)%360;expect(Math.min(final,360-final)).toBeCloseTo(0,8);}
});
