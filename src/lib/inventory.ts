/** Teacher-managed reusable equipment, separate from consumable pencils. */
export const inventoryKey = 'packtrack.inventory.v1';
export type Item = {id:string; category:string; label:string; retired:boolean};
export type Loan = {id:string; itemId:string; category:string; label:string; studentId:string; studentName:string; classId:string; className:string; issuedAt:string; due:string; closedAt?:string; outcome?:'returned'|'lost'|'voided'};
export type Inventory = {version:1; items:Item[]; loans:Loan[]};
export const emptyInventory = ():Inventory => ({version:1,items:[],loans:[]});
const string = (v:unknown,max:number): v is string => typeof v==='string' && v.length>0 && v.length<=max;
const date = (v:unknown):v is string => typeof v==='string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10)===v;
const timestamp = (v:unknown):v is string => typeof v==='string' && Number.isFinite(Date.parse(v));
const identity = (category:string,label:string) => JSON.stringify([category.trim().toLowerCase(),label.trim().toLowerCase()]);
export function validInventory(value:unknown):value is Inventory {
  if(!value||typeof value!=='object')return false;
  const d=value as Inventory;
  if(d.version!==1||!Array.isArray(d.items)||!Array.isArray(d.loans))return false;
  if(!d.items.every(i=>i&&string(i.id,200)&&string(i.category,80)&&string(i.label,80)&&typeof i.retired==='boolean'))return false;
  if(new Set(d.items.map(i=>i.id)).size!==d.items.length||new Set(d.items.map(i=>identity(i.category,i.label))).size!==d.items.length)return false;
  const items=new Map(d.items.map(i=>[i.id,i]));
  const open=new Set<string>(),ids=new Set<string>();
  for(const l of d.loans){
    if(!l||!string(l.id,200)||ids.has(l.id)||!items.has(l.itemId)||!string(l.category,80)||!string(l.label,80)||!string(l.studentId,200)||!string(l.studentName,200)||!string(l.classId,200)||!string(l.className,200)||!timestamp(l.issuedAt)||!(l.due===''||date(l.due)))return false;
    ids.add(l.id);
    if(l.outcome!==undefined){if(!['returned','lost','voided'].includes(l.outcome)||!timestamp(l.closedAt))return false;}
    else {if(l.closedAt!==undefined||open.has(l.itemId)||items.get(l.itemId)!.retired)return false;open.add(l.itemId);}
  }
  return true;
}
export function readInventory():Inventory {
  const raw=localStorage.getItem(inventoryKey);
  if(!raw)return emptyInventory();
  const data:unknown=JSON.parse(raw);
  if(!validInventory(data))throw Error('Inventory records could not be read. Restore a backup before editing.');
  return data;
}
export async function changeInventory(fn:(data:Inventory)=>void):Promise<Inventory> {
  if(!navigator.locks)throw Error('Use a current Chrome or Edge browser on HTTPS or localhost.');
  return navigator.locks.request(inventoryKey,()=>{
    const d=readInventory();fn(d);
    if(!validInventory(d))throw Error('Invalid inventory records.');
    localStorage.setItem(inventoryKey,JSON.stringify(d));
    window.dispatchEvent(new Event(inventoryKey));
    return d;
  });
}
export const outstanding=(d:Inventory)=>d.loans.filter(l=>!l.outcome);
export const availableItems=(d:Inventory)=>{
  const out=new Set(outstanding(d).map(l=>l.itemId));
  return d.items.filter(i=>!i.retired&&!out.has(i.id));
};
export const overdue=(l:Loan,today:string)=>!l.outcome&&!!l.due&&l.due<today;
export function addItems(d:Inventory,category:string,labels:string[]) {
  category=category.trim();
  if(!string(category,80)||!labels.length||labels.length>200)throw Error('Enter a category and 1–200 item labels.');
  const existing=new Set(d.items.map(i=>identity(i.category,i.label)));
  const canonical=d.items.find(i=>i.category.toLowerCase()===category.toLowerCase())?.category??category;
  const next:Item[]=[];
  for(const raw of labels){
    const label=raw.trim(), key=identity(canonical,label);
    if(!string(label,80))throw Error('Each item needs a label (up to 80 characters).');
    if(existing.has(key))throw Error(canonical+' '+label+' already exists, including retired items.');
    existing.add(key);next.push({id:crypto.randomUUID(),category:canonical,label,retired:false});
  }
  d.items.push(...next);
}
export function checkout(d:Inventory,itemId:string,student:{id:string;name:string;classId:string;className:string},due:string,at=new Date()) {
  const item=availableItems(d).find(i=>i.id===itemId);
  if(!item)throw Error('This item is not available.');
  if(!string(student.id,200)||!string(student.name,200)||!string(student.classId,200)||!string(student.className,200))throw Error('Select a student and class.');
  if(due!==''&&!date(due))throw Error('Choose a valid due date.');
  const loan:Loan={id:crypto.randomUUID(),itemId:item.id,category:item.category,label:item.label,studentId:student.id,studentName:student.name,classId:student.classId,className:student.className,issuedAt:at.toISOString(),due};
  d.loans.push(loan);return loan;
}
export function finishLoan(d:Inventory,id:string,outcome:NonNullable<Loan['outcome']>,at=new Date()) {
  const loan=d.loans.find(l=>l.id===id&&!l.outcome);
  if(!loan)throw Error('This checkout has already been closed.');
  loan.outcome=outcome;loan.closedAt=at.toISOString();
  if(outcome==='lost'){const item=d.items.find(i=>i.id===loan.itemId);if(item)item.retired=true;}
}
export function setRetired(d:Inventory,id:string,retired:boolean) {
  const item=d.items.find(i=>i.id===id);
  if(!item)throw Error('Item not found.');
  if(retired&&outstanding(d).some(l=>l.itemId===id))throw Error('Close the checkout before retiring this item.');
  item.retired=retired;
}
export function inventoryCsv(loans:Loan[],today:string) {
  const quote=(value:string)=>'"'+(/^[\s]*[=+@\-\t\r]/.test(value)?"'"+value:value).replace(/"/g,'""')+'"';
  return [['Category','Item label','Class','Student','Checked out','Due date','Status','Closed at'],...loans.map(l=>[l.category,l.label,l.className,l.studentName,l.issuedAt,l.due,l.outcome??(overdue(l,today)?'overdue':'out'),l.closedAt??''])].map(r=>r.map(quote).join(',')).join('\n');
}
