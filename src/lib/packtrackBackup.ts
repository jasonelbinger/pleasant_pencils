import {readSeating,validData,seatingKey} from './seating';
import {readDisplay,validDisplay,displayKey} from './classroomDisplay';
import { exportAccount, importAccount, accountVersion } from './account.svelte';
import { read, pencilKey, defaultBrand, type PencilData, dayOf } from './pencils';
import { download } from './csv';
export async function fullBackup() {
  const pencils=read(); const hallway=exportAccount(); const at=new Date().toISOString();
  pencils.lastBackupAt=at;
  const payload=JSON.stringify({app:'packtrack',version:1,hallway,pencils,seating:readSeating(),display:readDisplay()},null,2);
  download('packtrack-'+dayOf()+'.json',payload,'application/json');
  if(navigator.locks) await navigator.locks.request(pencilKey,()=>{const current=read();current.lastBackupAt=at;localStorage.setItem(pencilKey,JSON.stringify(current));});
  window.dispatchEvent(new Event(pencilKey));
}
export function restoreFull(text:string,own:boolean) {
  const p=JSON.parse(text);const h=JSON.parse(p.hallway);
  if(p.app!=='packtrack'||p.version!==1||h.app!=='hallway'||!Number.isInteger(h.version)||h.version>accountVersion||!Array.isArray(h.classes)||!p.pencils?.rules||!Array.isArray(p.pencils.loans)||!p.pencils.classes||!p.pencils.exceptions||!p.pencils.supply)throw Error('Invalid or unsupported PackTrack backup.');
  const pencils={...p.pencils,brand:{...defaultBrand,...p.pencils.brand}} as PencilData;
  if(p.seating!==undefined&&!validData(p.seating))throw Error('Invalid seating charts in backup.');
  if(p.display!==undefined&&!validDisplay(p.display))throw Error('Invalid classroom display in backup.');
  const previousDisplay=localStorage.getItem(displayKey);
  const previousSeating=localStorage.getItem(seatingKey);
  const previous=localStorage.getItem(pencilKey);
  try{localStorage.setItem(pencilKey,JSON.stringify(pencils));if(p.seating!==undefined)localStorage.setItem(seatingKey,JSON.stringify(p.seating));else localStorage.removeItem(seatingKey);if(p.display!==undefined)localStorage.setItem(displayKey,JSON.stringify(p.display));else localStorage.removeItem(displayKey);importAccount(p.hallway,own);}catch(e){if(previousDisplay===null)localStorage.removeItem(displayKey);else localStorage.setItem(displayKey,previousDisplay);if(previousSeating===null)localStorage.removeItem(seatingKey);else localStorage.setItem(seatingKey,previousSeating);if(previous===null)localStorage.removeItem(pencilKey);else localStorage.setItem(pencilKey,previous);throw e;}
}
