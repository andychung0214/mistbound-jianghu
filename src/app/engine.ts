import {regions} from './story';

export type Art = typeof regions[number]['art'];
export const arts:Art[] = [
  {name:'折柳劍',kind:'sword',description:'劍勢如柳，挑開對手的空門。'},
  {name:'碎石掌',kind:'fist',description:'掌勁直透岩石，既破守勢，也能收聚真氣。'},
  ...regions.map(r=>r.art),
];
export const stats=['資質','智慧','武力','御劍','徒手','身法'];
export const perks=['加速武學修習','增加內力上限與回氣','提升出招威力','精通劍招、氣勁','精通拳掌、火勁','增加閃避與會心機率'];
export interface Look {face:number;hair:number;robe:number;gear:number;eyes:number;nose:number;jaw:number;sash:number}
export interface Hero extends Look {
  name:string; attributes:number[]; long:boolean;
}
export function recruit():Hero{
  return {name:'',attributes:[10,10,10,10,10,10],long:true,face:0,hair:0,robe:0,gear:0,eyes:0,nose:0,jaw:0,sash:0};
}
export function randomize(){
  const a=Array(6).fill(4) as number[];
  for(let i=0;i<36;){
    const j=Math.floor(Math.random()*6);
    if(a[j]<18){a[j]++;i++;}
  }
  return a;
}
export interface Save extends Hero {
  position?:{x:number;z:number;region:number};
  branches?:number[];
  visits?:number[];
  decisions?:string[];
  v:1; chapter:number; region:number; site:number; exp:number; mastery:number[]; active:number[];
  silver:number; pills:number; elixirs:number; chests:number[]; choices:number[];
  weapon:number; armor:number; forged:number[]; wins:number; renown:number;
  seconds:number; saved:number; drills:number; victories:number; ending:number;
}
export function newGame(hero:Hero):Save {
  return {...hero,name:hero.name.trim()||'江無名',v:1,chapter:0,region:0,site:2,exp:0,
    mastery:arts.map(()=>0),active:[0,1],silver:90,pills:4,elixirs:2,chests:[],choices:regions.map(()=>-1),
    weapon:-1,armor:-1,forged:[0,0],wins:0,renown:0,seconds:0,saved:Date.now(),drills:0,victories:0,ending:-1};
}
export const current=(p:Save)=>Math.min(11,Math.floor(p.chapter/8));
export const target=(p:Save)=>regions[current(p)].chapters[p.chapter%8];
export const level=(p:Save)=>1+Math.min(98,Math.floor(p.exp/1000));
export const rank=(p:Save,id:number)=>1+Math.min(98,Math.floor(p.mastery[id]/100));
export const power=(p:Save)=>Math.round(23+p.attributes[2]*1.1+level(p)*3.4+5*(p.weapon+1)+p.forged[0]*2);
export const health=(p:Save)=>Math.round(218+p.attributes[2]*4+level(p)*24+(p.armor+1)*32+p.forged[1]*14);
export const qi=(p:Save)=>64+p.attributes[1]*3;
export const unlocked=(p:Save)=>Math.min(arts.length,2+Math.floor((p.chapter+6)/8));
export const need=(p:Save)=>!p.long||p.chapter===0||p.chapter>=96?0:72;
export const itemName=(p:Save,i:number)=>i===0?(regions[p.weapon]?.weapon||'舊鐵劍'):(regions[p.armor]?.armor||'粗布衣');
export const equipmentCost=(p:Save,i:number)=>80+60*p.forged[i];
export function equip(p:Save,area:number,i:number){
  if(area<0 || !p.chests.includes(area*6+chestSites(area)[i]))return;
  if(i===0)p.weapon=area;else p.armor=area;
}
export function chestSites(region:number){return [1,3,5].map(i=>(i+region)%6);}
export function loot(p:Save,site:number){
  const key=p.region*6+site;
  const i=chestSites(p.region).indexOf(site);
  if(i<0||p.chests.includes(key))return '';
  p.chests.push(key);
  if(i<2){
    const auto=p.region>(i===0?p.weapon:p.armor);
    if(auto)equip(p,p.region,i);
    return (i===0?regions[p.region].weapon:regions[p.region].armor)+(auto?'　已裝備':'　已收入行囊');
  }
  p.silver+=100;p.pills+=3;p.elixirs+=2;
  return '金瘡藥 × 3　還魂丹 × 2　銀兩 × 100';
}
export function validSave(x:any): x is Save{
  const range=(v:unknown,lo:number,hi:number)=>typeof v==='number'&&Number.isInteger(v)&&v>=lo&&v<=hi;
  const list=(a:any,n:number,max:number,min=0)=>Array.isArray(a)&&a.length===n&&a.every(v=>range(v,min,max));
  if(x?.position!==undefined&&(!x.position||!Number.isFinite(x.position.x)||!Number.isFinite(x.position.z)||!range(x.position.region,0,11)))return false;
  if(x?.branches!==undefined&&!list(x.branches,3,7,-1))return false;
  if(x?.visits!==undefined&&!list(x.visits,72,Number.MAX_SAFE_INTEGER))return false;
  if(x?.decisions!==undefined&&(!Array.isArray(x.decisions)||x.decisions.length>3||!x.decisions.every((v:any)=>typeof v==='string'&&v.length<=120)))return false;
  return !!x && x.v===1&&typeof x.long==='boolean'&&typeof x.name==='string'&&x.name.length>0&&x.name.length<=16&&x.name.trim().length>0
    && range(x.chapter,0,96)&&range(x.region,0,11)&&range(x.site,0,5)&&range(x.ending,-1,2)&&(x.chapter===96?x.ending>=0:x.ending===-1)
    &&list(x.attributes,6,18,4)&&x.attributes.reduce((n:number,a:number)=>n+a,0)===60&&list(x.mastery,arts.length,9800)&&list(x.choices,12,1,-1)&&list(x.forged,2,12)
    &&Array.isArray(x.active)&&x.active.length>=2&&x.active[0]===0&&x.active[1]===1&&new Set(x.active).size===x.active.length&&x.active.length<=4&&list(x.active,x.active.length,unlocked(x)-1)
    &&Array.isArray(x.chests)&&x.chests.length<=36&&list(x.chests,x.chests.length,71)
    &&['armor','weapon'].every(k=>range(x[k],-1,11))&&['face','hair','gear'].every(k=>range(x[k],0,2))
    &&['eyes','nose','jaw'].every(k=>range(x[k],-100,100))&&range(x.sash,0,2)&&range(x.robe,0,3)&&['silver','exp','pills','elixirs','renown','wins','victories','drills','seconds','saved'].every(k=>range(x[k],0,Number.MAX_SAFE_INTEGER));
}
export const talents=['劍','掌','雷','火'];
export const types=['sword','fist','storm','fire'] as const;
export const cost=(id:number)=>id===0?0:id===1?0:([16,22,32,28][types.indexOf(arts[id].kind)]+Math.floor(id/6)*3);
export const bonus=(id:number)=>id===0?'回氣 8':id===1?'回氣 14・破防':['卸勁減傷','破防追擊','雷擊截招','灼傷兩回','吸取氣血','雷擊奪氣','震退截招','灼傷三回','會心一擊','天雷破防','護體回春','焚心重創'][id-2];
export function train(p:Save,id:number,amount:number){
  p.mastery[id]=Math.min(9800,p.mastery[id]+Math.round(amount*(1+p.attributes[0]/30)));
}
export function finish(p:Save){
  p.chapter++;
  if(p.chapter%8===2){
    const id=unlocked(p)-1;
    if(p.active.length===4)p.active.pop();
    p.active.push(id);
  }
  p.region=current(p);p.renown=0;
  if(p.chapter===96){
    const good=p.choices.filter(x=>x===0).length;
    p.ending=good>=8?0:good<=4?2:1;
  }
}
const prefixes=['落雲','青崖','黑水','七星','伏波','赤巾','漠北','孤山','夜行','無影','飛沙','斷潮','江左','踏霜','寒潭','朔風'];
const foes=['刀客','鐵衛','快劍','槍王','盜匪','判官','長老','遊俠','掌門','叛徒','拳師','密探'];
const tasks=['護送藥材','解救人質','攔截密信','夜探敵營','追緝逃犯','守護商隊','清剿山寨','奪回糧餉','比武招親','尋訪劍譜','營救船夫','挑戰擂臺'];
export const traits=['遇強則強','金鐘護體','烈毒淬刃','借力卸劍','封脈擒拿','孤注一擲','追魂奪氣','枯木逢春'];
export const traitHelp=['氣血低於一半時傷害提高','每三回合架勢穩固','招式附加毒傷，守勢可解','劍、雷傷害降低','拳掌、火傷害降低','攻高血少','攻擊時吸收內力','每四回合回復氣血'];
export function contract(p:Save,site:number){
  const seed=1+site*1031+p.wins*67+p.chapter*739+p.region*181;
  const pick=(n:number)=>Math.floor(Math.abs(Math.sin(seed*n)*10000)%n);
  const difficulty=(site+p.wins)%3;
  return {name:prefixes[pick(16)]+foes[pick(12)], task:tasks[(pick(17)+site)%12],trait:pick(8),difficulty};
}
export const intentions=['平擊','蓄力','重擊','架招','連擊','破氣','回春'];
export const intentHelp=['穩定出招','下回合重擊','宜守勢化解','掌法可破防','雙倍攻勢','削減內力','回復氣血'];
const patterns=[[0,1,2,3,0,4],[3,0,5,1,2,4],[0,3,4,6,1,2],[5,0,1,2,3,4,0],[1,2,4,3,5,6],[4,0,3,0,1,2]];
export interface Effect {label:string;hp:number;critical?:boolean;miss?:boolean;recoil?:number}
export class Battle {
  name:string;hp:number;mp:number;max:number;foe:number;atk:number;
  difficulty:number;trait:number;boss:boolean;pattern:number[];weak:number;
  turn=1;guard=false;block=false;fire=0;poison=0;combo=0;last='';riposte=false;
  constructor(public p:Save, public main:boolean){
    const c=contract(p,p.site);
    this.name=main?target(p).enemy:c.name;
    this.hp=health(p);this.mp=qi(p);
    this.boss=main&&p.chapter%8===7;
    const stage=main?p.chapter+1:Math.max(1,Math.min(p.chapter+1,p.region*8+8));
    this.trait=main?(stage<5?-1:(stage-1)%8):c.trait;
    this.difficulty=main?1:c.difficulty;
    const base=38+stage*3.95;
    const scale=1+Math.min(1,stage/30)*0.36;
    const mult=main?(stage===1?5:this.boss?(stage===96?25:18):10):(p.long?15:9)+this.difficulty*3;
    this.max=this.foe=Math.round(base*scale*mult*(this.trait===5?.8:1));
    this.atk=(22+stage*2.05)*(this.boss?1.31:.9+this.difficulty*.095);
    this.weak=(stage+p.site+p.wins)%2;
    this.pattern=patterns[main?(stage-1)%6:(p.wins+p.site)%6];
  }
  get intent(){
    const move=this.pattern[(this.turn-1)%this.pattern.length];
    if(move===1||move===2)return move;
    if(this.trait===1&&this.turn%3===0)return 3;
    if(this.trait===7&&this.turn%4===0)return 6;
    return move;
  }
  get victory(){return this.foe<=0;}
  get lost(){return this.hp<=0;}
  can(id:number){
    if(id===-1)return true;
    if(id===-2)return this.p.pills>0&&this.hp<health(this.p);
    if(id===-3)return this.p.elixirs>0&&this.mp<qi(this.p);
    return this.p.active.includes(id)&&this.mp>=cost(id);
  }
  act(id:number,rng=Math.random,terrain=1):Effect {
    const p=this.p;
    if(!this.can(id)||this.lost||this.victory)throw Error('無法出招');
    this.guard=id===-1;this.block=false;
    if(this.guard){this.mp=Math.min(qi(p),this.mp+30);this.poison=0;this.riposte=true;return {label:'凝神守勢',hp:0};}
    if(id===-2){p.pills--; const n=Math.min(health(p)-this.hp,Math.ceil(health(p)*.55));this.hp+=n;return {label:'金瘡藥',hp:-n};}
    if(id===-3){p.elixirs--;this.mp=qi(p);return {label:'還魂丹',hp:0};}
    const art=arts[id];
    const hand=art.kind==='fist'||art.kind==='fire';
    const affinity=p.attributes[hand?4:3];
    const critical=rng()<.05+p.attributes[5]*.007+(id===10?.48:0);
    const counter=this.intent===3&&(hand||id===3||id===11);
    const weak=this.weak===Number(hand);
    const resisted=this.trait===(hand?4:3);
    this.combo=this.last&&this.last!==art.kind?Math.min(3,this.combo+1):0;
    this.last=art.kind;
    const multiplier=[1,.93,1.28,1.56,1.86,1.52,1.55,2,1.52,1.65,1.75,2.2,1.88,2.5][id];
    let amount=power(p)*multiplier*(.86+affinity*.015+rank(p,id)*.005)*(weak?1.24:1)*(critical?1.55:1)
      *(this.intent===3?(counter?1.45:.32):1)*(resisted?.68:1)*(1+this.combo*.09)*(this.riposte?1.45:1);
    this.riposte=false;
    if(id===2||id===12)this.block=true;
    if(id===4||id===8)this.block=this.intent===2||this.intent===4;
    if(id===5||id===9||id===13)this.fire=id===5?2:3;
    if(id===6||id===12)this.hp=Math.min(health(p),this.hp+Math.ceil(amount*.2));
    if(id===7)this.mp+=12;
    this.mp=Math.min(qi(p),this.mp-cost(id)+(id===0?8:id===1?14:0)+Math.floor(p.attributes[1]/5));
    const hit=Math.max(1,Math.round(amount*terrain*(.94+rng()*.12)));
    this.foe=Math.max(0,this.foe-hit);
    train(p,id,p.long?2:25);
    return {label:art.name+(counter?'・破防':weak?'・克制':''),hp:hit,critical};
  }
  respond(rng=Math.random,terrain=1):Effect{
    const i=this.intent;
    const fire=this.fire > 0?Math.round(power(this.p)*.34):0;
    if(this.fire>0)this.fire--;this.foe=Math.max(0,this.foe-fire);
    if(this.victory)return {label:'燎火',hp:0,recoil:fire};
    const scale=(this.trait===0&&this.foe<this.max/2?1.5:this.trait===5?1.28:1)*(this.boss&&this.foe<this.max*.35?1.22:1);
    let amount=this.atk*[1,0,2.7,.34,1.85,.84,0][i]*scale*terrain;
    const dodge=amount>0&&rng()<this.p.attributes[5]*.007;
    if(i===6)this.foe=Math.min(this.max,this.foe+Math.floor(this.max*.07));
    if(this.trait===2&&!this.guard&&amount&&!dodge)this.poison=3;
    if(this.guard||this.block)amount*=this.guard?.18:.33;
    if(dodge)amount=0;
    if(amount&&!this.guard&&(i===5||this.trait===6))this.mp=Math.max(0,this.mp-(i===5?20:7));
    if(this.poison>0){amount+=Math.round(this.atk*.24);this.poison--;}
    const hit=Math.round(amount);
    this.hp=Math.max(0,this.hp-hit);this.turn++;
    return {label:this.name+'・'+intentions[i],hp:hit,miss:dodge,recoil:fire};
  }
  reward(){
    const p=this.p;
    const experience=this.main?(p.long?(p.chapter===0?1000:185):1050):p.long?10+4*this.difficulty:330;
    const points=this.main?0:1+Number(this.difficulty===2);
    const silver=this.main?(this.boss?180:60):14+this.difficulty*8;
    p.exp=Math.min(98000,p.exp+experience);p.silver+=silver;
    if(!this.main){p.renown+=points;p.wins++;}
    p.victories++;
    const medicine=this.main||p.wins%3===0;
    if(medicine)p.pills++;
    if(p.victories%4===0)p.elixirs++;
    return {experience,silver,points,medicine};
  }
}
