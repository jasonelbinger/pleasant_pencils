/** A classroom board contains no student records. It stays in this browser. */
export const displayKey = 'packtrack.classroom-display.v1';

export const champsFields = [
  ['conversation', 'Conversation', 'Voice level or who students may talk to'],
  ['help', 'Help', 'How to ask for assistance'],
  ['activity', 'Activity', 'What students should be doing'],
  ['movement', 'Movement', 'When students may leave their seats'],
  ['participation', 'Participation', 'What active participation looks like'],
  ['success', 'Success', 'What successful work looks like'],
] as const;
export type ChampsKey = typeof champsFields[number][0];
export const noiseLevels = ['Not specified', 'Silent', 'Whisper', 'Partner talk', 'Table talk', 'Class discussion'] as const;
export type NoiseLevel = typeof noiseLevels[number];
export type Timer = { duration: number; remaining: number; deadline: number | null };
export type Board = {
  label: string;
  agenda: string;
  objectives: string;
  champs: Record<ChampsKey, string>;
  noise: NoiseLevel;
  timer: Timer;
};
export type DisplayData = { version: 1; boards: Record<string, Board> };
export const newTimer = (minutes = 5): Timer => ({duration: minutes * 60_000, remaining: minutes * 60_000, deadline: null});
export const newBoard = (label = 'Classroom'): Board => ({
  label, agenda: '', objectives: '', champs: {conversation:'',help:'',activity:'',movement:'',participation:'',success:''},
  noise: 'Not specified', timer: newTimer(),
});
export const emptyDisplay = (): DisplayData => ({version:1, boards:{}});
const boundedText = (value: unknown, limit: number): value is string => typeof value === 'string' && value.length <= limit;
function validTimer(value: unknown): value is Timer {
  if (!value || typeof value !== 'object') return false;
  const t = value as Timer;
  return Number.isFinite(t.duration) && t.duration >= 30_000 && t.duration <= 120 * 60_000 &&
    Number.isFinite(t.remaining) && t.remaining >= 0 && t.remaining <= t.duration &&
    (t.deadline === null || (Number.isFinite(t.deadline) && t.deadline > 0));
}
function validBoard(value: unknown): value is Board {
  if (!value || typeof value !== 'object') return false;
  const b = value as Board;
  return boundedText(b.label,150) && boundedText(b.agenda,2000) && boundedText(b.objectives,1200) &&
    !!b.champs && champsFields.every(([key]) => boundedText(b.champs[key],200)) &&
    noiseLevels.includes(b.noise) && validTimer(b.timer);
}
export function validDisplay(value: unknown): value is DisplayData {
  if (!value || typeof value !== 'object') return false;
  const d = value as DisplayData;
  return d.version === 1 && !!d.boards && typeof d.boards === 'object' && !Array.isArray(d.boards) &&
    Object.entries(d.boards).every(([key,board]) => key.length <= 200 && validBoard(board));
}
export function readDisplay(): DisplayData {
  const raw = localStorage.getItem(displayKey);
  if (!raw) return emptyDisplay();
  const value: unknown = JSON.parse(raw);
  if (!validDisplay(value)) throw Error('Classroom display records cannot be read. Restore a backup before editing.');
  return value;
}
export function getBoard(data: DisplayData, id: string, label = 'Classroom'): Board {
  return Object.prototype.hasOwnProperty.call(data.boards,id) ? data.boards[id] : newBoard(label);
}
export function updateBoard(id: string, label: string, change: (board: Board) => Board): Board {
  const data = readDisplay();
  const board = change(getBoard(data,id,label));
  const next: DisplayData = {version:1,boards:{...data.boards,[id]:board}};
  if (!validDisplay(next)) throw Error('Invalid classroom display settings.');
  localStorage.setItem(displayKey,JSON.stringify(next));
  window.dispatchEvent(new Event(displayKey));
  return board;
}
export function remainingTime(timer: Timer, now = Date.now()) {
  return timer.deadline === null ? timer.remaining : Math.max(0, Math.min(timer.duration,timer.deadline-now));
}
export function startTimer(timer: Timer, now = Date.now()): Timer {
  const remaining = remainingTime(timer,now) || timer.duration;
  return {...timer,remaining,deadline:now+remaining};
}
export function pauseTimer(timer: Timer, now = Date.now()): Timer {
  return {...timer,remaining:remainingTime(timer,now),deadline:null};
}
export function timerText(timer: Timer, now = Date.now()) {
  const seconds = Math.ceil(remainingTime(timer,now)/1000);
  return Math.floor(seconds/60).toString().padStart(2,'0')+':'+(seconds%60).toString().padStart(2,'0');
}
