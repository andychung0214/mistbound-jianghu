import {Battle, arts} from './engine';

const battlefields=[
  {blocks:[9,15,33,39],cover:[23,25,10,38]},
  {blocks:[8,16,32,40],cover:[10,22,26,38]},
  {blocks:[2,17,31,46],cover:[8,22,26,40]},
  {blocks:[10,15,33,38],cover:[16,24,32]},
];
const cells=Array.from({length:49},(_,i)=>i);
export const separation=(a:number,b:number)=>Math.abs(a%7-b%7)+Math.abs(Math.floor(a/7)-Math.floor(b/7));
export const reach=(id:number)=>id<0?0:({sword:3,fist:1,storm:5,fire:4})[arts[id].kind]+Number(id===8||id===12);
const offsets=[-7,1,7,-1];
function flood(source:number,stops:number[],limit:number){
  const costs=new Map([[source,0]]),queue=[source];
  for(let index=0;index<queue.length;index++){
    const pos=queue[index],depth=costs.get(pos)!+1;
    if(depth>limit)continue;
    for(const step of offsets){
      const n=pos+step;
      if(n<0||n>48||costs.has(n)||stops.includes(n)||separation(pos,n)!==1)continue;
      costs.set(n,depth);queue.push(n);
    }
  }
  return costs;
}
export class Tactics {
  hero=29;
  enemy=19;
  readonly blocked:number[];
  readonly cover:number[];
  readonly stride:number;
  private charged=29;
  private start=29;
  spent=0;
  constructor(public b:Battle){
    const terrain=battlefields[(b.p.region+b.p.site+b.p.chapter)%battlefields.length];
    this.blocked=terrain.blocks;this.cover=terrain.cover;
    this.stride=b.p.attributes[5]>=15?4:3;
  }
  get remaining(){return this.stride-this.spent;}
  get movement(){return flood(this.hero,[...this.blocked,this.enemy],this.remaining);}
  get shelter(){return this.cover.includes(this.hero);}
  get proximity(){return separation(this.hero,this.enemy);}
  private range(pos:number,id:number){
    if(id<0)return [pos];
    if(arts[id].kind==='storm')return cells.filter(i=>!this.blocked.includes(i)&&separation(i,pos)<=reach(id));
    return [...flood(pos,this.blocked,reach(id)).keys()];
  }
  get danger(){
    if(this.b.intent===2)return cells.filter(i=>separation(i,this.charged)<=1&&!this.blocked.includes(i));
    if(this.b.intent===1||this.b.intent===6)return [];
    return [...flood(this.enemy,this.blocked,this.enemyReach+this.enemyStep).keys()];
  }
  get enemyStep(){return [2,1,0,1,2,1,0][this.b.intent]+Number(this.b.boss&&this.b.intent===0);}
  get enemyReach(){return [1,0,0,1,2,4,0][this.b.intent];}
  plan(id:number){
    if(id<0||this.range(this.hero,id).includes(this.enemy))return this.hero;
    const candidates=[...this.movement.keys()].filter(i=>this.range(i,id).includes(this.enemy));
    const costs=this.movement;
    const value=(i:number)=>costs.get(i)!*5-Number(this.cover.includes(i))*2+Number(this.danger.includes(i));
    return candidates.sort((i,j)=>value(i)-value(j))[0]??-1;
  }
  board(preview?:number,locked=false){
    let focus:number[]=[];
    if(!locked&&preview!==undefined){
      const pos=this.plan(preview);
      focus=this.range(pos<0?this.hero:pos,preview);
    }
    return {hero:this.hero,enemy:this.enemy,blocked:this.blocked,cover:this.cover,
      reachable:locked?[]:[...this.movement.keys()].slice(1),danger:locked?[]:this.danger,focus};
  }
  step(tile:number){
    const cost=this.movement.get(tile);
    if(!cost)return false;
    this.spent+=cost;this.hero=tile;
    return true;
  }
  undo(){this.hero=this.start;this.spent=0;}
  strike(id:number,rng=Math.random){
    if(id>=0&&!this.range(this.hero,id).includes(this.enemy))throw Error('超出招式範圍');
    const close=id>=0&&arts[id].kind==='fist'&&this.proximity===1;
    const protectedFoe=this.cover.includes(this.enemy)&&this.proximity>1;
    const hit=this.b.act(id,rng,close?1.34:protectedFoe?.72:1);
    if(close)hit.label+='・貼身';
    if(protectedFoe&&id>=0)hit.label+='・掩護';
    return hit;
  }
  advanceEnemy(){
    if(!this.enemyStep)return;
    const dist=flood(this.hero,this.blocked,49);
    const available=flood(this.enemy,[...this.blocked,this.hero],this.enemyStep);
    const rating=(tile:number)=>{
      const d=dist.get(tile)??99;
      const ranged=this.b.intent===5;
      return (ranged?Math.abs(d-3):Math.max(0,d-1))*5-
        (this.cover.includes(tile)?2:0)+available.get(tile)!*.1;
    };
    this.enemy=[...available.keys()].sort((a,b)=>rating(a)-rating(b))[0];
  }
  get inDanger(){
    if(this.b.intent===2)return this.danger.includes(this.hero);
    return this.enemyReach>0&&flood(this.enemy,this.blocked,this.enemyReach).has(this.hero);
  }
  counter(rng=Math.random){
    const missed=!this.inDanger&&![1,6].includes(this.b.intent);
    const protectedHero=this.shelter&&this.proximity>1;
    const hit=this.b.respond(rng,missed?0:protectedHero?.6:1);
    if(missed){hit.label+='・落空';hit.miss=true;}
    else if(protectedHero&&hit.hp)hit.label+='・掩護';
    this.charged=this.start=this.hero;this.spent=0;
    return hit;
  }
}
