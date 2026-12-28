import {layout, type Point} from './town-layout';
import {chestSites,type Save} from './engine';

export interface Landmark extends Point {site:number; chest:boolean}
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const step=.5;
export class Streets {
  readonly map: ReturnType<typeof layout>;
  readonly places:Landmark[]=[];
  readonly pos:Point;
  readonly n:number;
  readonly cells:Point[]=[];
  private free:Uint8Array;
  route:Point[]=[];
  target?:Landmark;
  angle=0;
  moving=false;
  constructor(public player:Save) {
    const map=this.map=layout(player.region);
    map.sites.forEach((p,site)=>{
      this.places.push({...p,site,chest:false});
      if(chestSites(player.region).includes(site)&&!player.chests.includes(player.region*6+site))
        this.places.push({...p,x:p.x+2,site,chest:true});
    });
    const start=player.position;
    this.pos={...((start?.region===player.region&&this.walkable(start))?{x:start.x,z:start.z}:map.spawn)};
    this.n=Math.ceil(map.bounds.w/step)+1;
    this.free=new Uint8Array(this.n*this.n);
    for(let i=0;i<this.free.length;i++){
      const point={x:i%this.n*step-map.bounds.w/2,z:Math.floor(i/this.n)*step-map.bounds.d/2};
      this.cells.push(point);this.free[i]=+this.walkable(point);
    }
    this.remember();
  }
  remember(){this.player.position={...this.pos,region:this.player.region};}
  walkable({x,z}:Point){
    const {bounds,obstacles}=this.map;
    if(Math.abs(x)>bounds.w/2-.4||Math.abs(z)>bounds.d/2-.4)return false;
    if(obstacles.some(o=>Math.abs(x-o.x)<o.w/2+.34&&Math.abs(z-o.z)<o.d/2+.34))return false;
    return !this.places.some(o=>(o.x-x)**2+(o.z-z)**2 < (o.chest?.9:.72)**2);
  }
  clear(a:Point,b:Point,allowEnd=0){
    const len=distance(a,b);
    const n=Math.ceil(len/.13);
    for(let i=1;i<=n;i++){
      if(i/n*len>len-allowEnd)break;
      if(!this.walkable({x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n}))return false;
    }
    return true;
  }
  near(o:Landmark){return distance(this.pos,o)<=2.05&&this.clear(this.pos,o,1.01);}
  nearest(){
    return this.places.filter(p=>this.near(p)).sort((a,b)=>distance(this.pos,a)-distance(this.pos,b))[0];
  }
  cancel(){this.target=undefined;this.route=[];this.moving=false;}
  // 先在通行格上搜尋，再消除有直線通路的中繼點。
  go(dest:Point,interact?:Landmark){
    this.cancel();
    if(interact&&this.near(interact)){this.target=interact;return true;}
    if(!interact&&this.clear(this.pos,dest)){this.route=[dest];return true;}
    const start=this.cells.reduce((best,p,i)=>{
      if(!this.free[i])return best;
      const d=distance(p,this.pos);
      return d<1.2&&(best===-1||d<distance(this.cells[best],this.pos))&&this.clear(this.pos,p)?i:best;
    },-1);
    if(start<0)return false;
    const prev=new Int32Array(this.free.length).fill(-1);
    prev[start]=start;
    const frontier=[start],n=this.n;
    let best=start,closest=Infinity;
    for(let k=0;k<frontier.length;k++){
      const i=frontier[k],point=this.cells[i];
      const d=distance(point,dest);
      if(d<closest){closest=d;best=i;}
      if(interact?d<=1.5&&this.clear(point,dest,1.01):d<=.28){best=i;break;}
      for(const next of [i-1,i+1,i-n,i+n,i-n-1,i+n-1,i-n+1,i+n+1]){
        if(!this.free[next]||prev[next]!==-1)continue;
        if(Math.abs(next-i)!==1&&Math.abs(next-i)!==n&&(!this.free[i+(next>i?n:-n)]||!this.free[i+(next%this.n>i%this.n?1:-1)]))continue;
        if(!this.clear(point,this.cells[next]))continue;
        prev[next]=i;frontier.push(next);
      }
    }
    if(interact&&distance(this.cells[best],dest)>2)return false;
    let i=best;
    const waypoints=[this.cells[best]];
    while(i!==start){i=prev[i];waypoints.push(this.cells[i]);}
    let from=this.pos;
    while(waypoints.length){
      const next=waypoints.findIndex(o=>this.clear(from,o));
      if(next<0)return false;
      from=waypoints[next];this.route.push(from);waypoints.splice(next);
    }
    this.target=interact;
    return true;
  }
  update(dt:number,dx:number,dz:number,run:boolean){
    const manual=dx!==0||dz!==0;
    if(manual)this.cancel();
    const old={...this.pos};
    let budget=dt*(run?7.7:4.8);
    if(manual){
      const len=Math.hypot(dx,dz);
      const steps=Math.max(1,Math.ceil(budget/.12));
      for(let i=0;i<steps;i++){
        const x=this.pos.x+dx*budget/steps/len,z=this.pos.z+dz*budget/steps/len;
        if(this.walkable({x,z:this.pos.z}))this.pos.x=x;
        if(this.walkable({x:this.pos.x,z}))this.pos.z=z;
      }
    }else{
      while(this.route.length&&budget>0){
        const next=this.route[0],d=distance(this.pos,next);
        if(d<=budget){Object.assign(this.pos,next);this.route.shift();budget-=d;}
        else{this.pos.x+=(next.x-this.pos.x)*budget/d;this.pos.z+=(next.z-this.pos.z)*budget/d;budget=0;}
      }
    }
    this.moving=distance(this.pos,old)>.001;
    if(this.moving){
      this.angle=Math.atan2(this.pos.x-old.x,this.pos.z-old.z);
      this.remember();
    }
    if(!this.route.length&&this.target){
      const o=this.target;
      this.target=undefined;
      if(this.near(o)){
        this.angle=Math.atan2(o.x-this.pos.x,o.z-this.pos.z);
        this.moving=false;
        return o;
      }
    }
    return undefined;
  }
}
