import {ChangeDetectorRef, Component, ElementRef, HostListener, inject, ViewChild} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {MatSliderModule} from '@angular/material/slider';
import {Icon} from './icon';
import {PortraitComponent} from './portrait';
import {regions,names,endings,type Line} from './story';
import * as e from './engine';
import {GameSound} from './sound';
import type {Arena} from './arena';
import {Meridian} from './training';
import {Escort} from './escort';

const delays=[45,23,0];
const key='mistbound-v1-';
const pause=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
type Page='title'|'create'|'map'|'dialogue'|'battle'|'ending';
type Pane=''|'settings'|'guide'|'slots'|'journey'|'inventory'|'arts'|'status'|'location'|'result'|'world'|'training'|'loot'|'abandon'|'confirm'|'escort';
function read(id:string){
  try{return JSON.parse(localStorage.getItem(key+id)||'null');}catch{return null;}
}

@Component({
  selector:'mist-game',
  standalone:true,
  imports:[Icon,FormsModule,MatSliderModule,PortraitComponent],
  templateUrl:'./game.html'
})
export class Game {
  @ViewChild('stage') stage?:ElementRef<HTMLElement>;
  private cd=inject(ChangeDetectorRef);
  private sound=new GameSound();
  private arena?:Arena;
  private typing?:number;
  private noticeTimer?:number;
  sculpting=false;
  private runAfter=()=>{};
  private tick=0;
  readonly e=e;
  readonly regions=regions;
  readonly names=names;
  readonly leaves=Array.from({length:14},(_,i)=>i);
  readonly spots=[[83,62],[36,35],[19,62],[62,33],[62,75],[44,56]];
  readonly creation=[
    {key:'face',name:'面容',options:['清俊','剛毅','疏狂']},
    {key:'hair',name:'髮式',options:['高束','披髮','冠髻']},
    {key:'robe',name:'衣袍',options:['墨青','月白','緋紅','靛藍']},
    {key:'gear',name:'面飾',options:['素面','劍痕','硃砂']},
    {key:'sash',name:'腰帶',options:['朱紅','翠玉','金絲']},
  ] as const;
  readonly menu=[
    ['踏入江湖','Sword'],['再續前緣','ScrollText'],['遊戲設定','Settings']
  ];
  readonly mapMenu=[
    ['status','俠客','UserRound'],['inventory','行囊','Backpack'],['arts','武學','BookOpen'],['journey','見聞','ScrollText'],['world','輿圖','Map'],['slots','存檔','Save'],['settings','設定','Settings']
  ] as const;
  readonly endings=['萬家燈火','一橋春水','孤城長夜'];
  readonly artIcons={sword:'Sword',fist:'Hand',storm:'Zap',fire:'Flame'};
  readonly titles:Record<Pane,string>={'':'',settings:'遊戲設定',guide:'江湖指南',slots:'江湖存檔',journey:'江湖見聞',inventory:'隨身行囊',arts:'武學祕笈',status:'俠客小傳',location:'',result:'',world:'天下輿圖',training:'經脈修行',loot:'開啟寶箱',abandon:'暫避鋒芒',confirm:'確認覆寫',escort:'三站護鏢'};
  page:Page='title';
  pane:Pane='';
  selected=0;
  step=0;
  draft=e.recruit();
  player=e.newGame(this.draft);
  slots:(e.Save|null)[]=[0,1,2].map(i=>{const s=read('save'+i);return e.validSave(s)?s:null;});
  slot=-1;
  pending?:e.Save;
  overwrite=-1;
  prefs={sound:55,text:1,quality:1080,theme:0,fast:false,...read('settings')};
  fullscreen=false;
  note='';
  lootText='';
  dialogue:Line[]=[];
  index=0;
  shown='';
  choice=false;
  dialogTitle='';
  battle?:e.Battle;
  ready=false;
  busy=false;
  log='';
  damage='';
  victim='';
  result='';
  selectedArt=0;
  training=new Meridian();
  earned='';
  readonly features=[{key:'eyes',label:'眼型'},{key:'nose',label:'鼻翼'},{key:'jaw',label:'下顎'}] as const;
  timeSaved=true;
  constructor(){
    this.apply();this.sound.play('theme');
    window.setInterval(()=>{
      if(this.slot<0||this.page==='title'||this.page==='create'||document.hidden)return;
      this.player.seconds++;
      if(++this.tick%15===0&&this.page==='map')this.persist();
    },1000);
  }

  get region(){return regions[this.player.region];}
  get goal(){return e.target(this.player);}
  get area(){return e.current(this.player);}
  get done(){return this.player.chapter>=96;}
  get localGoal(){return !this.done&&this.area===this.player.region;}
  get meets(){return this.player.renown>=e.need(this.player);}
  get job(){return e.contract(this.player,this.player.site);}
  get remaining(){return 60-this.draft.attributes.reduce((a,b)=>a+b,0);}
  get line(){return this.dialogue[this.index];}
  get text(){return this.line[1].replaceAll('{name}',this.player.name);}
  get speaker(){const i=this.line[0];return i===-1?this.player.name:i===-2?this.dialogTitle:names[i];}
  get owned(){return e.arts.slice(0,e.unlocked(this.player));}
  get background(){return 'url("art/region-'+this.player.region+'.webp")';}
  get available(){return this.slots.findIndex(s=>!s);}
  get count(){return this.player.chests.filter(c=>Math.floor(c/6)===this.player.region).length;}
  get sideSite(){return (2+this.player.region)%6;}
  chest(i:number){return e.chestSites(this.player.region).includes(i)&&!this.player.chests.includes(this.player.region*6+i);}
  side(i:number){return !this.done&&i===this.sideSite&&this.player.choices[this.player.region]===-1;}
  format(seconds:number){return Math.floor(seconds/3600)+' 時 '+String(Math.floor(seconds/60)%60).padStart(2,'0')+' 分';}
  stamp(s:e.Save){return new Date(s.saved).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});}
  statWidth(x:number){return Math.min(100,x*100/18);}
  icon(id:number){return id===-1?'ShieldCheck':id<0?'FlaskRound':this.artIcons[e.arts[id].kind];}
  action(id:number){return id===-1?'守勢':id===-2?'金瘡藥':id===-3?'還魂丹':e.arts[id].name;}
  notify(text:string){
    clearTimeout(this.noticeTimer);this.note=text;
    this.noticeTimer=window.setTimeout(()=>{this.note='';this.cd.markForCheck();},2700);
  }
  @HostListener('document:click',['$event'])
  click(event:MouseEvent){if((event.target as Element).closest('button'))this.sound.effect('ui');}
  @HostListener('document:fullscreenchange')
  screenChanged(){this.fullscreen=!!document.fullscreenElement;}
  async screen(){
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
    catch{this.notify('此瀏覽器不支援全螢幕');}
    this.cd.markForCheck();
  }
  apply(){
    this.sound.setVolume(this.prefs.sound/100);
    try{localStorage.setItem(key+'settings',JSON.stringify(this.prefs));}catch{this.timeSaved=false;}
  }
  toggleSound(){this.prefs.sound=this.prefs.sound?0:55;this.apply();}
  open(p:Pane){this.pane=p;if(p==='slots'){this.pending=undefined;this.overwrite=-1;}}
  close(){
    if(this.pane==='result'){this.leaveResult();return;}
    if(this.pane==='training'){this.pane='arts';return;}
    if(this.pane==='confirm'){this.pane='slots';return;}
    this.pane='';
  }
  pick(n:number){
    if(n===0){this.draft=e.recruit();this.sculpting=false;this.step=0;this.page='create';}
    else this.open(n===1?'slots':'settings');
  }
  adjust(i:number,amount:number){
    const n=this.draft.attributes[i]+amount;
    if(n>=4&&n<=18&&(amount<0||this.remaining))this.draft.attributes[i]=n;
  }
  randomName(){
    const pick=(s:string[])=>s[Math.floor(Math.random()*s.length)];
    this.draft.name=pick(['江','慕','沈','程','任','葉','陸','許'])+pick(['不歸','無涯','驚寒','照夜','行之','問舟','聽風','孤舟','逐雲']);
  }
  begin(){
    const p=e.newGame(structuredClone(this.draft));
    if(this.available===-1){this.open('slots');this.pending=p;return;}
    this.enter(p,this.available);
  }
  persist(){
    if(this.slot<0)return;
    const p=this.player;
    p.saved=Date.now();
    this.slots[this.slot]=structuredClone(p);
    try{localStorage.setItem(key+'save'+this.slot,JSON.stringify(p));this.timeSaved=true;}
    catch{this.timeSaved=false;this.notify('無法寫入本機，請匯出存檔備份');}
  }
  enter(data:e.Save,i:number){
    this.player=structuredClone(data);this.slot=i;this.step=0;this.selectedArt=0;
    this.pending=undefined;this.map();this.persist();
  }
  useSlot(i:number){
    if(this.pending){
      if(this.slots[i]&&this.pane!=='confirm'){this.overwrite=i;this.pane='confirm';return;}
      this.enter(this.pending,i);
    }else if(this.slots[i])this.enter(this.slots[i]!,i);
  }
  download(p:e.Save){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(p)],{type:'application/json'}));
    a.download='煙雨孤行-'+p.name+'-'+p.chapter+'.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),500);
  }
  async upload(input:HTMLInputElement){
    const file=input.files?.[0];input.value='';if(!file)return;
    try{
      if(file.size>50000)throw Error();
      const p=JSON.parse(await file.text());
      if(!e.validSave(p))throw Error();
      this.pending=p;
    }catch{this.notify('無法讀取這份存檔，請選擇有效的 JSON 檔');}
    this.cd.markForCheck();
  }
  home(){
    if(this.page==='map')this.persist();
    this.slot=-1;this.pane='';this.page='title';this.selected=0;this.sound.play('theme');
  }
  map(){
    this.page='map';this.pane='';this.sound.play('theme');
  }
  visit(site:number){this.player.site=site;this.persist();this.open('location');}
  travel(region:number){this.player.region=region;this.player.site=2;this.persist();this.close();}
  follow(){
    if(this.done){this.rollCredits();return;}
    if(!this.localGoal)this.travel(this.area);
    this.visit(this.goal.site);
  }
  take(){
    const text=e.loot(this.player,this.player.site);
    if(!text)return;
    this.lootText=text;this.open('loot');this.sound.effect('loot');this.persist();
  }
  buy(i:number){
    const price=i?25:18;
    if(this.player.silver<price)return;
    this.player.silver-=price;if(i)this.player.elixirs++;else this.player.pills++;
    this.persist();this.sound.effect('loot');this.notify('已收入行囊');
  }
  forge(i:number){
    const p=this.player;const price=e.equipmentCost(p,i);
    if(p.silver<price||p.forged[i]>=12)return;
    p.silver-=price;p.forged[i]++;this.persist();this.sound.effect('loot');
  }
  toggleArt(id:number){
    const list=this.player.active;
    if(list.includes(id)){
      if(list.length<=2||id<2)return;
      list.splice(list.indexOf(id),1);
    }else{
      if(list.length>=4){this.notify('請先卸下一門進階武學');return;}
      list.push(id);
    }
    this.persist();
  }
  escort = new Escort();
  startEscort(){this.escort=new Escort();this.open('escort');}
  escortMove(i:number){
    if(!this.escort.canGo(i))return;
    this.escort.move(i);
    if(!this.escort.won)return;
    const p=this.player;
    const xp=p.long?36:420;
    p.exp=Math.min(98000,p.exp+xp);
    p.renown+=3;p.silver+=60;
    this.escort.message+=' 閱歷 +3　銀兩 +60　經驗 +'+xp;
    this.persist();this.sound.effect('win');
  }
  drill(){this.training=new Meridian();this.earned='';this.open('training');}
  press(i:number){
    if(this.earned)return;
    this.training.toggle(i);
    if(this.training.lit.size)return;
    const p=this.player;
    const points=this.training.moves<=6?160:110;
    const xp=p.long?15:180;
    e.train(p,this.selectedArt,points);p.exp=Math.min(98000,p.exp+xp);p.drills++;
    if((p.drills%2)===0)p.renown++;
    p.silver+=10;
    this.earned='第 '+e.rank(p,this.selectedArt)+' 重　經驗 +'+xp+'　銀兩 +10'+(p.drills%2===0?'　閱歷 +1':'');
    this.sound.effect('loot');this.persist();
  }

  talk(lines:Line[],title:string,after:()=>void,choice=false){
    this.dialogue=lines;this.index=0;this.dialogTitle=title;this.choice=choice;
    this.pane='';this.page='dialogue';this.sound.play('story');this.runAfter=after;
    this.type();
  }
  type(){
    clearInterval(this.typing);
    this.shown='';
    const text=this.text;
    const delay=delays[this.prefs.text];
    if(!delay){this.shown=text;return;}
    this.typing=window.setInterval(()=>{
      this.shown=text.slice(0,this.shown.length+1);
      if(this.shown===text)clearInterval(this.typing);
      this.cd.markForCheck();
    },delay);
  }
  get choosing(){return this.choice&&this.index===this.dialogue.length-1&&this.shown===this.text;}
  next(skip=false){
    if(this.page!=='dialogue'||this.choosing)return;
    clearInterval(this.typing);
    if(!skip&&this.text!==this.shown){this.shown=this.text;return;}
    if(skip&&this.choice){this.index=this.dialogue.length-1;this.shown=this.text;return;}
    if(skip||this.index===this.dialogue.length-1){this.runAfter();return;}
    this.index++;this.type();
  }
  mainQuest(){
    if(!this.meets)return;
    this.talk(this.goal.before,this.goal.title,()=>this.fight(true));
  }
  sideQuest(){
    const s=this.region.side;
    this.talk(s.before,s.title,()=>this.map(),true);
  }
  choose(i:number){
    const p=this.player;
    p.choices[p.region]=i;p.silver+=i===0?40:120;p.renown+=3;p.pills+=2;
    this.persist();
    const s=this.region.side;
    this.talk(s.choices[i].after,s.title,()=>{this.map();this.notify('支線完成　閱歷 +3　銀兩 +'+(i===0?40:120)+'　金瘡藥 +2');});
  }
  replay(i:number){
    const c=this.region.chapters[i];
    this.talk([...c.before,...c.after],c.title,()=>this.map());
  }
  rollCredits(){
    this.talk(endings[this.player.ending],this.endings[this.player.ending],()=>{this.page='ending';});
  }

  async fight(main:boolean){
    this.pane='';this.page='battle';this.busy=false;this.ready=false;
    this.log='拔劍出鞘……';this.damage='';
    this.sound.play('battle');
    const b=this.battle=new e.Battle(this.player,main);
    this.cd.detectChanges();
    try{
      const {Arena}=await import('./arena');
      if(b!==this.battle)return;
      this.arena=new Arena(this.stage!.nativeElement,{...this.player,boss:b.boss,quality:this.prefs.quality});
      this.log='見招拆招，交替使用不同招式可累積連擊';
    }catch{this.log='無法載入演武場，仍可使用下方招式對戰';}
    this.ready=true;this.cd.markForCheck();
  }
  async move(id:number){
    const b=this.battle;
    if(!b||this.busy||!this.ready||this.pane||!b.can(id))return;
    this.busy=true;
    const wait=this.prefs.fast?410:930;
    const kind=id===-1?'guard':id<0?'heal':e.arts[id].kind;
    this.arena?.strike('hero',kind,wait*.92);
    this.log=this.player.name+'・'+this.action(id);
    this.sound.effect(kind==='sword'||kind==='storm'?'sword':id<0?'ui':'fist');
    await pause(wait*.42);
    const hit=b.act(id);
    this.damage=(hit.critical?'會心 ':'')+(hit.hp>0?'−'+hit.hp:hit.hp<0?'+'+(-hit.hp):hit.label);
    this.victim=id<0?'hero':'foe';this.log=hit.label+(b.combo?'　連擊 × '+(b.combo+1):'');
    this.cd.markForCheck();await pause(wait*.58);
    this.damage='';
    if(!b.victory){
      const i=b.intent;
      this.arena?.strike('enemy',i===1?'guard':i===6?'heal':i===2?'fire':i===4?'storm':i===5?'fist':'sword',wait*.92);
      this.cd.markForCheck();await pause(wait*.42);
      this.sound.effect(i===1||i===6?'ui':i===0?'sword':'fist');
      const reply=b.respond();
      this.damage=reply.miss?'閃避':reply.hp?'−'+reply.hp:e.intentions[i];
      this.log=reply.label+(reply.recoil?'　灼傷 −'+reply.recoil:'');
      this.victim='hero';this.cd.markForCheck();await pause(wait*.58);
    }
    this.damage='';this.busy=false;
    if(b.victory||b.lost){
      this.arena?.dispose();this.arena=undefined;
      const p=this.player;
      this.result='調整武學、強化裝備或補足藥品後再來挑戰。';
      if(b.victory){
        const old=e.level(p);
        const r=b.reward();
        this.result='經驗 +'+r.experience+'　銀兩 +'+r.silver+(r.points?'　閱歷 +'+r.points:'')+
          (r.medicine?'　金瘡藥 +1':'')+(p.victories%4===0?'　還魂丹 +1':'')+(old<e.level(p)?'　升至 '+e.level(p)+' 級':'');
        this.sound.effect('win');
        if(b.main){
          this.lastChapter=this.goal;
          e.finish(p);
          if(p.chapter%8===2)this.result+='　領悟《'+this.region.art.name+'》';
        }
      }
      this.persist();this.open('result');
    }
    this.cd.markForCheck();
  }
  lastChapter?:typeof regions[number]['chapters'][number];
  leaveResult(){
    const b=this.battle;
    this.battle=undefined;this.pane='';
    if(b?.victory&&b.main&&this.lastChapter){
      this.talk(this.lastChapter.after,this.lastChapter.title,()=>{if(this.done)this.rollCredits();else this.map();});
    }else this.map();
  }
  retreat(){
    this.arena?.dispose();this.arena=undefined;this.battle=undefined;
    this.map();this.persist();
  }
  @HostListener('window:keydown',['$event'])
  keys(ev:KeyboardEvent){
    if(ev.altKey||ev.metaKey||ev.ctrlKey||ev.isComposing||ev.repeat)return;
    const k=ev.key;
    if(k==='Escape'){
      if(this.pane)this.close();
      else if(this.page==='create')this.step?this.step--:this.home();
      else if(this.page==='map')this.open('settings');
      else if(this.page==='battle'&&this.ready&&!this.busy)this.open('abandon');
      return;
    }
    if(this.pane||ev.target instanceof HTMLInputElement)return;
    if(this.page==='dialogue'&&(k==='Enter'||k===' ')&&!this.choosing){ev.preventDefault();this.next();return;}
    if(this.page==='title'){
      if(k==='ArrowDown'||k==='ArrowUp'){
        ev.preventDefault();
        this.selected=(this.selected+(k==='ArrowUp'?2:1))%3;
        document.querySelectorAll<HTMLButtonElement>('.start-menu button')[this.selected].focus();
      }else if(k==='Enter'&&!(ev.target instanceof HTMLButtonElement))this.pick(this.selected);
    }
    if(this.page==='battle'&&/^[1-7]$/.test(k))this.move([...this.player.active,-1,-2,-3][Number(k)-1]??-10);
    if(this.page==='map'){
      if(k==='m')this.open('world');
      if(k==='b')this.open('inventory');
      if(k==='j')this.open('journey');
      if(k==='g')this.follow();
      if(/^[1-6]$/.test(k))this.visit(Number(k)-1);
    }
  }
}
