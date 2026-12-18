import {test,expect} from '@playwright/test';
import {emptySubstitute,validSubstitute,printDesks} from '../src/lib/substitute';
test('substitute templates validate bounded text',()=>{
 const data=emptySubstitute();data.routines.attendance='Take attendance on the approved roster.';data.plans.p1='Read chapter one.';
 expect(validSubstitute(data)).toBe(true);
 expect(validSubstitute({...data,plans:{p1:'a'.repeat(5001)}})).toBe(false);
});
test('print desks strip private rules, student IDs and labels unless explicitly opted in',()=>{
 const chart={desks:[{id:'d1',label:'1',x:10,y:10,unavailable:false,tags:['Preferential seating']},{id:'d2',label:'2',x:20,y:20,unavailable:true,tags:[]}],assignments:{d1:'private-id',d2:'private-id'},rules:[{kind:'zone',a:'private-id',b:'front'}]};
 const names=new Map([['private-id','Alex A.']]);
 const anonymous=printDesks(chart,names,false);
 expect(anonymous).toEqual([{label:'1',x:10,y:10,unavailable:false},{label:'2',x:20,y:20,unavailable:true}]);
 const named=printDesks(chart,names,true);
 expect(named[0].name).toBe('Alex A.');
 expect(named[1].name).toBeUndefined();
 expect(JSON.stringify(named)).not.toContain('private-id');
 expect(JSON.stringify(named)).not.toContain('Preferential seating');
});
test('saved template survives refresh and print preview hides editor controls',async({page})=>{
 await page.addLocatorHandler(page.locator('.tip'),async tip=>{await tip.getByRole('button',{name:/Skip|Got it/}).click();});
 await page.addLocatorHandler(page.locator('[aria-labelledby="whats-changed-title"]'),async()=>{await page.keyboard.press('Escape');});
 await page.goto('/substitute');
 await page.getByLabel('Welcome & overview').fill('Welcome to class. Start with silent reading.');
 await page.getByRole('button',{name:'Save reusable template'}).click();
 await expect(page.getByText('Substitute template saved.')).toBeVisible();
 await page.reload();
 await expect(page.getByLabel('Welcome & overview')).toHaveValue('Welcome to class. Start with silent reading.');
 await expect(page.getByLabel('Include student display names in seating assignments (optional)')).not.toBeChecked();
 await page.emulateMedia({media:'print'});
 await expect(page.getByRole('button',{name:'Save reusable template'})).not.toBeVisible();
 await expect(page.getByRole('article',{name:'Substitute packet preview'})).toContainText('Welcome to class. Start with silent reading.');
});
