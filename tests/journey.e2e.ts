import {expect,test,type Page} from '@playwright/test';
import {newGame,recruit} from '../src/app/engine';

const open = async(page:Page)=>{
  await page.goto('./');
  await expect(page.locator('.brand')).toBeVisible();
};
const click=(page:Page,label:string)=>page.getByText(label,{exact:true}).first().click();
const speed=async(page:Page)=>{
  await click(page,'遊戲設定');await click(page,'快速');await click(page,'瞬顯');await click(page,'完成');
};
test('創角、五官微調、尋寶、支線、主線、對戰、存檔與讀取',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:1920,height:1080});
  await open(page);await speed(page);
  await click(page,'踏入江湖');
  await page.locator('#nickname').fill('江行舟');
  await click(page,'披髮');await click(page,'月白');await click(page,'硃砂');await click(page,'金絲');
  await click(page,'五官微調');await page.getByLabel('眼型').press('ArrowRight');
  await click(page,'下一步');await click(page,'隨機分配');await click(page,'精簡旅程');await click(page,'啟程');
  await expect(page.locator('.avatar')).toContainText('江行舟');
  await page.locator('.spot').nth(1).click();await click(page,'開啟寶箱');
  await expect(page.locator('.window p')).toContainText('已裝備');
  await click(page,'收下');await click(page,'離開');
  await page.locator('.spot').nth(2).click();await page.locator('.task').first().click();
  await page.locator('.skip').click();
  await page.locator('.choice button').first().click();await page.locator('.skip').click();
  await page.locator('.quest').click();await page.locator('.task.primary').click();
  await page.locator('.dialog').click();await expect(page.locator('.speaker')).toBeVisible();
  await page.locator('.skip').click();
  await expect(page.locator('.stage canvas')).toHaveAttribute('width','1920');
  await expect(page.locator('.stage canvas')).toHaveAttribute('height','1080');
  for(let n=0;n<12;n++){
    await page.waitForFunction(()=>document.querySelector('.window')||document.querySelector('.commands button:enabled'));
    if(await page.locator('.window').count())break;
    await page.locator('.commands button').nth(n%2).click();
  }
  await expect(page.locator('.window h2')).toHaveText('旗開得勝');
  await click(page,'繼續故事');await page.locator('.skip').click();
  await expect(page.locator('.quest')).toContainText('兩副手印');
  await page.reload();await click(page,'再續前緣');await page.locator('.slot button').first().click();
  await expect(page.locator('.quest')).toContainText('兩副手印');
  const s=await page.evaluate(()=>JSON.parse(localStorage.getItem('mistbound-v1-save0')!));
  expect(s.eyes).toBe(5);expect(s.sash).toBe(2);expect(s.weapon).toBe(0);expect(s.choices[0]).toBe(0);
  expect(errors).toEqual([]);
});
test('手機與平板可完成創角並顯示完整半身像',async({page})=>{
  for(const [width,height] of [[390,844],[768,1024],[844,390]]){
    await page.setViewportSize({width,height});await open(page);
    await click(page,'踏入江湖');await click(page,'下一步');await click(page,'啟程');
    await page.locator('.main-spot').click();await page.locator('.task.primary').click();
    await page.locator('.dialog').click();await page.locator('.dialog').click();
    const box=await page.locator('.speaker').boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(-1);expect(box!.x+box!.width).toBeLessThanOrEqual(width+1);
    await expect(page.locator('.words')).toContainText('還有氣');
  }
});
test('第九十六回須戰勝最終首領，結局可重溫',async({page})=>{
  await open(page);await speed(page);
  await page.setViewportSize({width:960,height:540});
  const s=newGame({...recruit(),long:false});
  Object.assign(s,{exp:98000,armor:11,weapon:11,region:11,chapter:95,active:[0,1,12,13],forged:[12,12],choices:Array(12).fill(0),mastery:Array(14).fill(9800),pills:15});
  await page.evaluate(s=>localStorage.setItem('mistbound-v1-save0',JSON.stringify(s)),s);
  await page.reload();await click(page,'再續前緣');await page.locator('.slot button').first().click();
  await page.locator('.main-spot').click();await page.locator('.task.primary').click();await page.locator('.skip').click();
  await expect(page.locator('.enemy h3')).toContainText('裴問津');
  for(let n=0;n<45;n++){
    await page.waitForFunction(()=>document.querySelector('.window')||document.querySelector('.commands button:enabled'));
    if(await page.locator('.window').count())break;
    const id=await page.evaluate(()=>{
      const buttons=Array.from(document.querySelectorAll<HTMLButtonElement>('.commands button'));
      const hp=parseFloat(document.querySelector<HTMLElement>('.hp i')!.style.width);
      if(hp<45)return 5;
      if(document.querySelector('.enemy p')!.textContent!.includes('重擊'))return 4;
      return !buttons[3].disabled?3:1;
    });
    await page.locator('.commands button').nth(id).click();
  }
  await click(page,'繼續故事');await page.locator('.skip').click();await page.locator('.skip').click();
  await expect(page.locator('.final h2')).toHaveText('萬家燈火');
  await click(page,'重遊江湖');await page.locator('.quest').click();await page.locator('.skip').click();
  await expect(page.locator('.final')).toBeVisible();
});
