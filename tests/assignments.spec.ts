import {test,expect} from '@playwright/test';
import {emptyAssignments,createChecklist,addTemplate,addStudents,setMark,markRemaining,validAssignments,totals,checklistCsv} from '../src/lib/assignments';
test('checklists preserve student marks and class history',()=>{
 const d=emptyAssignments();
 const c=createChecklist(d,'a',{id:'p1',name:'Period 1'},'Homework','2026-12-18',[{id:'s1',name:'Student 1'},{id:'s2',name:'Student 2'},{id:'s3',name:'Student 3'}]);
 const other=createChecklist(d,'b',{id:'p2',name:'Period 2'},'Homework','2026-12-18',[{id:'s1',name:'Student 1'}]);
 setMark(c,'s1','partial');markRemaining(c,['s1','s2'],'complete');
 expect(totals(c)).toEqual({unmarked:1,complete:1,partial:1,missing:0,excused:0});
 expect(other.marks[0].status).toBe('unmarked');
 setMark(c,'s3','excused');setMark(c,'s1','unmarked');
 addStudents(c,[{id:'s2',name:'Changed'},{id:'s4',name:'=formula'}]);
 expect(c.marks).toHaveLength(4);expect(c.marks[1].status).toBe('complete');expect(c.marks[3].status).toBe('unmarked');
 expect(checklistCsv(c)).toContain("'=formula");
 addTemplate(d,'Homework');expect(d.templates.filter(t=>t==='Homework')).toHaveLength(1);
 expect(validAssignments(d)).toBe(true);
 expect(validAssignments({...d,checklists:[{...c,date:'2026-02-30'}]})).toBe(false);
 expect(()=>setMark(c,'unknown','missing')).toThrow();
});