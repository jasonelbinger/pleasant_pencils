import {behaviorKey,readBehavior,validBehavior} from './behavior';
import {assignmentKey,readAssignments,validAssignments} from './assignments';
import {helpKey} from './helpQueue';
import {readSeating,validData,seatingKey} from './seating';
import {readDisplay,validDisplay,displayKey} from './classroomDisplay';
import {readInventory,validInventory,inventoryKey} from './inventory';
import {readParticipation,validParticipation,participationKey,pickerScreenKey} from './participation';
import {readSubstitute,validSubstitute,substituteKey} from './substitute';
import { exportAccount, importAccount, accountVersion } from './account.svelte';
import { read, pencilKey, defaultBrand, fresh, type PencilData, dayOf } from './pencils';
import { download } from './csv';
export async function fullBackup() {
  const pencils=read(); const hallway=exportAccount(); const at=new Date().toISOString();
  pencils.lastBackupAt=at;
  const payload=JSON.stringify({app:'packtrack',version:1,hallway,pencils,seating:readSeating(),display:readDisplay(),inventory:readInventory(),participation:readParticipation(),substitute:readSubstitute(),assignments:readAssignments(),behavior:readBehavior()},null,2);
  download('packtrack-'+dayOf()+'.json',payload,'application/json');
  if(navigator.locks) await navigator.locks.request(pencilKey,()=>{const current=read();current.lastBackupAt=at;localStorage.setItem(pencilKey,JSON.stringify(current));});
  window.dispatchEvent(new Event(pencilKey));
}
export function restoreFull(text:string,own:boolean) {
  const parsed=JSON.parse(text);
  // Older Hallway-only backups replace the classroom, not just one part of it.
  const p=parsed?.app==='hallway'?{app:'packtrack',version:1,hallway:text,pencils:fresh()}:parsed;
  const h=JSON.parse(p.hallway);
  if(p.app!=='packtrack'||p.version!==1||h.app!=='hallway'||!Number.isInteger(h.version)||h.version>accountVersion||!Array.isArray(h.classes)||!p.pencils?.rules||!Array.isArray(p.pencils.loans)||!p.pencils.classes||!p.pencils.exceptions||!p.pencils.supply)throw Error('Invalid or unsupported PackTrack backup.');
  const pencils={...p.pencils,brand:{...defaultBrand,...p.pencils.brand}} as PencilData;
  if(p.seating!==undefined&&!validData(p.seating))throw Error('Invalid seating charts in backup.');
  if(p.display!==undefined&&!validDisplay(p.display))throw Error('Invalid classroom display in backup.');
  if(p.inventory!==undefined&&!validInventory(p.inventory))throw Error('Invalid classroom inventory in backup.');
  if(p.participation!==undefined&&!validParticipation(p.participation))throw Error('Invalid participation records in backup.');
  if(p.substitute!==undefined&&!validSubstitute(p.substitute))throw Error('Invalid substitute template in backup.');
  if(p.assignments!==undefined&&!validAssignments(p.assignments))throw Error('Invalid assignment checklists in backup.');
  if(p.behavior!==undefined&&!validBehavior(p.behavior))throw Error('Invalid behavior observations in backup.');
  const previousBehavior=localStorage.getItem(behaviorKey);
  const previousAssignments=localStorage.getItem(assignmentKey);
  const previousHelp=localStorage.getItem(helpKey);
  const previousSubstitute=localStorage.getItem(substituteKey);
  const previousPickerScreen=localStorage.getItem(pickerScreenKey);
  const previousParticipation=localStorage.getItem(participationKey);
  const previousInventory=localStorage.getItem(inventoryKey);
  const previousDisplay=localStorage.getItem(displayKey);
  const previousSeating=localStorage.getItem(seatingKey);
  const previous=localStorage.getItem(pencilKey);
  try{localStorage.setItem(pencilKey,JSON.stringify(pencils));if(p.seating!==undefined)localStorage.setItem(seatingKey,JSON.stringify(p.seating));else localStorage.removeItem(seatingKey);if(p.display!==undefined)localStorage.setItem(displayKey,JSON.stringify(p.display));else localStorage.removeItem(displayKey);if(p.inventory!==undefined)localStorage.setItem(inventoryKey,JSON.stringify(p.inventory));else localStorage.removeItem(inventoryKey);if(p.participation!==undefined)localStorage.setItem(participationKey,JSON.stringify(p.participation));else localStorage.removeItem(participationKey);localStorage.removeItem(pickerScreenKey);if(p.substitute!==undefined)localStorage.setItem(substituteKey,JSON.stringify(p.substitute));else localStorage.removeItem(substituteKey);if(p.assignments!==undefined)localStorage.setItem(assignmentKey,JSON.stringify(p.assignments));else localStorage.removeItem(assignmentKey);if(p.behavior!==undefined)localStorage.setItem(behaviorKey,JSON.stringify(p.behavior));else localStorage.removeItem(behaviorKey);localStorage.removeItem(helpKey);importAccount(p.hallway,own);window.dispatchEvent(new Event(helpKey));window.dispatchEvent(new Event(assignmentKey));window.dispatchEvent(new Event(behaviorKey));}catch(e){if(previousBehavior===null)localStorage.removeItem(behaviorKey);else localStorage.setItem(behaviorKey,previousBehavior);if(previousAssignments===null)localStorage.removeItem(assignmentKey);else localStorage.setItem(assignmentKey,previousAssignments);if(previousHelp===null)localStorage.removeItem(helpKey);else localStorage.setItem(helpKey,previousHelp);if(previousSubstitute===null)localStorage.removeItem(substituteKey);else localStorage.setItem(substituteKey,previousSubstitute);if(previousPickerScreen===null)localStorage.removeItem(pickerScreenKey);else localStorage.setItem(pickerScreenKey,previousPickerScreen);if(previousParticipation===null)localStorage.removeItem(participationKey);else localStorage.setItem(participationKey,previousParticipation);if(previousInventory===null)localStorage.removeItem(inventoryKey);else localStorage.setItem(inventoryKey,previousInventory);if(previousDisplay===null)localStorage.removeItem(displayKey);else localStorage.setItem(displayKey,previousDisplay);if(previousSeating===null)localStorage.removeItem(seatingKey);else localStorage.setItem(seatingKey,previousSeating);if(previous===null)localStorage.removeItem(pencilKey);else localStorage.setItem(pencilKey,previous);throw e;}
}
