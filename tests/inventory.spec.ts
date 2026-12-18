import {test,expect} from '@playwright/test';
import {emptyInventory,addItems,availableItems,checkout,finishLoan,setRetired,validInventory,overdue,inventoryCsv} from '../src/lib/inventory';

const borrower={id:'s1',name:'Sample Student',classId:'p1',className:'Period 1'};
test('numbered inventory is shared between classes and a returned item can be reissued',()=>{
 const data=emptyInventory();addItems(data,'Calculators',['1','2']);
 expect(()=>addItems(data,'calculators',['1','3'])).toThrow();
 expect(data.items).toHaveLength(2);
 const id=data.items[0].id;
 const l=checkout(data,id,borrower,'2026-12-18',new Date('2026-12-18T12:00:00Z'));
 expect(availableItems(data).map(i=>i.label)).toEqual(['2']);
 expect(()=>checkout(data,id,{...borrower,classId:'p2'},'')).toThrow();
 expect(()=>setRetired(data,id,true)).toThrow();
 expect(overdue(l,'2026-12-19')).toBe(true);
 finishLoan(data,l.id,'returned');
 expect(availableItems(data)).toHaveLength(2);
 expect(overdue(l,'2026-12-19')).toBe(false);
 const second=checkout(data,id,{...borrower,classId:'p2',className:'Period 2'},'');
 finishLoan(data,second.id,'lost');
 expect(availableItems(data)).toHaveLength(1);
 setRetired(data,id,false);
 expect(availableItems(data)).toHaveLength(2);
 expect(validInventory(data)).toBe(true);
 expect(data.loans).toHaveLength(2);
 expect(inventoryCsv(data.loans,'2026-12-19')).toContain('Period 2');
});
test('malformed or double-issued backups are rejected and formula-like labels are escaped',()=>{
 const d=emptyInventory();addItems(d,'Books',['=1+1']);
 const l=checkout(d,d.items[0].id,borrower,'');
 expect(validInventory({...d,loans:[l,{...l,id:'second'}]})).toBe(false);
 expect(inventoryCsv(d.loans,'2026-12-18')).toContain('"\'=1+1"');
});
test('add equipment from the teacher sidebar and persist it after refresh',async({page})=>{
 await page.addLocatorHandler(page.locator('.tip'),async tip=>{await tip.getByRole('button',{name:/Skip|Got it/}).click();});
 await page.addLocatorHandler(page.locator('[aria-labelledby="whats-changed-title"]'),async()=>{await page.keyboard.press('Escape');});
 await page.goto('/inventory');
 await page.getByLabel('Item category').fill('Calculators');
 await page.getByLabel('Quantity').fill('2');
 await page.getByRole('button',{name:'Add items'}).click();
 await expect(page.getByText('2 item(s) added.')).toBeVisible();
 await expect(page.getByRole('row',{name:'Calculators 1 Available Retire'})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('row',{name:'Calculators 2 Available Retire'})).toBeVisible();
 expect(await page.getByRole('navigation',{name:'Main'}).getByRole('link',{name:'Classroom Inventory'}).count()).toBe(1);
});
