import {test,expect} from '@playwright/test';
import {newBoard, newTimer, startTimer, pauseTimer, remainingTime, timerText, validDisplay, emptyDisplay, getBoard} from '../src/lib/classroomDisplay';

test('timer uses a deadline, supports pause/resume, and stops at zero',()=>{
 const timer=startTimer(newTimer(5),1000);
 expect(timerText(timer,61_000)).toBe('04:00');
 const paused=pauseTimer(timer,61_000);
 expect(remainingTime(paused,900_000)).toBe(240_000);
 const resumed=startTimer(paused,900_000);
 expect(timerText(resumed,1_140_001)).toBe('00:00');
 expect(startTimer(resumed,1_200_000).remaining).toBe(300_000);
});
test('each classroom has its own board and malformed display data is rejected',()=>{
 const data=emptyDisplay();
 const board=newBoard('Period 1');
 board.agenda='Bell work';
 data.boards.p1=board;
 expect(getBoard(data,'p2','Period 2').agenda).toBe('');
 expect(getBoard(data,'p1').agenda).toBe('Bell work');
 expect(validDisplay(data)).toBe(true);
 expect(validDisplay({...data,boards:{p1:{...board,timer:{duration:-1,remaining:100,deadline:null}}}})).toBe(false);
});

test('teacher board saves and projector updates without refreshing',async({page,context})=>{
 await page.addLocatorHandler(page.locator('.tip'),async tip=>{await tip.getByRole('button',{name:/Skip|Got it/}).click();});
 await page.addLocatorHandler(page.locator('[aria-labelledby="whats-changed-title"]'),async()=>{await page.keyboard.press('Escape');});
 await page.goto('/classroom-display');
 await page.getByLabel('Learning objectives').fill('Find evidence in the text.');
 await page.getByLabel('Agenda',{exact:true}).fill('Read and annotate.');
 await page.getByLabel('Expected voice level').selectOption('Silent');
 await page.getByLabel('Conversation',{exact:true}).fill('No conversation.');
 await page.getByRole('button',{name:'Save board',exact:true}).click();
 const screen=await context.newPage();
 await screen.goto('/classroom-screen?class=__general__');
 await expect(screen.getByText('Read and annotate.')).toBeVisible();
 await expect(screen.getByText('Silent',{exact:true})).toBeVisible();
 await expect(screen.getByText('No conversation.')).toBeVisible();
 await page.getByLabel('Agenda',{exact:true}).fill('Discuss the evidence.');
 await page.getByRole('button',{name:'Save board',exact:true}).click();
 await expect(screen.getByText('Discuss the evidence.')).toBeVisible();
 await page.getByRole('button',{name:'1 min',exact:true}).click();
 await expect(screen.getByRole('timer')).toHaveText('01:00');
 await page.getByRole('button',{name:'Start',exact:true}).click();
 await expect(screen.getByRole('timer')).not.toHaveText('01:00');
 await page.getByRole('button',{name:'Pause',exact:true}).click();
 await expect(screen.getByText('Timer paused')).toBeVisible();
 await page.getByRole('button',{name:'Reset',exact:true}).click();
 await expect(screen.getByRole('timer')).toHaveText('01:00');
 await screen.reload();
 await expect(screen.getByText('Discuss the evidence.')).toBeVisible();
});
