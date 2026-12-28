import * as T from 'three';
import { pi, v, canvasMap } from './battle-geometry';
import type { Gesture } from './battle-fighter';

export interface Board {
  hero: number;
  enemy: number;
  blocked: number[];
  reachable: number[];
  danger: number[];
  focus: number[];
  cover: number[];
}
export type Side = 'hero' | 'enemy';
export const CELL = 1.76;
export const WIDTH = CELL * 7;
export const centers = Array.from({length:49}, (_,i)=>v((i%7-3)*CELL,0,((i/7|0)-3)*CELL));
const DEFAULT:Board = {hero:29,enemy:19,blocked:[],reachable:[],danger:[],focus:[],cover:[]};
const ORBIT = Math.PI/4;
const SPRITE = 160;
const TILE = SPRITE * 7;


// Reconstruct shortest paths for the preview as well as for the animated move.
export function route(from:number,to:number,blocked:number[]) {
  const cells=[from], parent=Array(49).fill(-1);
  parent[from]=from;
  for (let k=0; k<cells.length; k++) {
    const tile=cells[k];
    if(tile===to){
      const path=[to];
      while(path[0]!==from) path.unshift(parent[path[0]]);
      return path;
    }
    for(const n of [tile-1,tile+1,tile-7,tile+7]){
      if(n<0||n>=49||Math.abs(n%7-tile%7)>1||parent[n]!==-1||blocked.includes(n))continue;
      parent[n]=tile;
      cells.push(n);
    }
  }
  return [];
}

export class BoardView {
  readonly camera=new T.OrthographicCamera(-1,1,1,-1,.1,120);
  readonly texture=canvasMap(TILE,()=>{});
  readonly pieces=[v(),v()];
  readonly moving=[false,false];
  readonly walkingAngles=[0,0];
  readonly positions=[v(),v()];
  readonly context=(this.texture.image as HTMLCanvasElement).getContext('2d')!;
  readonly ray=new T.Raycaster();
  readonly plane=new T.Plane(v(0,1,0),0);
  readonly world=v();
  readonly reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  readonly pointer=new T.Vector2();
  private routes:number[][]=[[],[]];
  private animationStart=-Infinity;
  private boardKey='';
  private width=1;
  private height=1;
  private aspect=1;
  private hover=-1;
  board=DEFAULT;
  angle=0;
  mirror=1;
  near=0;
  far=0;
  hit=0;
  dash=0;
  zoom=0;
  unit=0;
  walking=false;
  constructor(){
    this.texture.generateMipmaps=true;
    this.texture.minFilter=T.LinearMipmapLinearFilter;
    this.texture.anisotropy=4;
    this.setBoard(DEFAULT);
    this.view(0,'hero','sword',1);
  }
  resize(width:number,height:number) {
    this.width=width;
    this.height=height;
    this.aspect=width/height;
    this.view(performance.now()/1000,'hero','sword',1);
  }
  setBoard(state:Board,animate=false) {
    const before=this.board;
    const b=this.board={...state,blocked:[...state.blocked],cover:[...state.cover],reachable:[...state.reachable],danger:[...state.danger],focus:[...state.focus]};
    if(b.hero!==before.hero||b.enemy!==before.enemy){
      this.routes=[route(before.hero,b.hero,[...b.blocked,b.enemy]),route(before.enemy,b.enemy,[...b.blocked,b.hero])];
      this.animationStart=animate&&!this.reduce?performance.now()/1000:-Infinity;
      this.walking=animate&&!this.reduce;
      this.hover=-1;
    }
    const key=JSON.stringify(b);
    if(this.boardKey!==key){
      this.boardKey=key;
      this.paint();
    }
  }
  highlight(tile:number) {
    if(tile===this.hover)return;
    this.hover=tile;
    this.paint();
  }
  pick(x:number,y:number){
    if(this.zoom>.01)return -1;
    this.pointer.set(x*2-1,1-y*2);
    this.ray.setFromCamera(this.pointer,this.camera);
    if(!this.ray.ray.intersectPlane(this.plane,this.world))return -1;
    const col=Math.floor((this.world.x+WIDTH/2)/CELL);
    const row=Math.floor((this.world.z+WIDTH/2)/CELL);
    return col>=0&&col<7&&row>=0&&row<7?row*7+col:-1;
  }
  private paint(){
    const c=this.context, b=this.board;
    c.clearRect(0,0,TILE,TILE);
    const hovered=b.reachable.includes(this.hover);
    const path=hovered?route(b.hero,this.hover,[...b.blocked,b.enemy]):[];
    // Draw once on selection changes, keeping the entire tactical overlay to one draw call.
    for(let i=0;i<49;i++){
      const mobile=b.reachable.includes(i),aim=b.focus.includes(i),red=b.danger.includes(i);
      const hero=i===b.hero, enemy=i===b.enemy;
      const over=this.hover===i;
      const color=aim?'#ffcb66':mobile?'#77fff0':red?'#ff8760':'#eee4bb';
      c.save();
      c.translate((i%7)*SPRITE+SPRITE/2,(i/7|0)*SPRITE+SPRITE/2);
      c.fillStyle=over?'#ffedab7a':path.includes(i)?'#4be7c076':hero?'#108b8559':enemy?'#c5312599':aim?'#ffa42255':mobile?'#0cc2af56':red?'#cd402335':'#0a172017';
      c.fillRect(-77,-77,154,154);
      c.strokeStyle=over?'#ffebb5':aim?'#ffcf74ae':mobile?'#90ffefa3':red?'#ff94669e':'#efe8cb62';
      c.lineWidth=over?6:mobile||aim?3:2;
      c.strokeRect(-77,-77,154,154);
      if(red&&mobile){
        c.strokeStyle='#ff8058af';
        c.lineWidth=8;
        for(let j=0;j<10;j++){
          const x=15*j-70;
          c.beginPath();
          c.moveTo(x,70);c.lineTo(x+7,50);c.stroke();
        }
      }
      if(b.cover.includes(i)){
        c.strokeStyle='#fbf2bfda';c.fillStyle='#172729c4';c.lineWidth=4;
        c.beginPath();c.moveTo(0,32);c.quadraticCurveTo(28,18,27,-16);
        c.lineTo(0,-28);c.lineTo(-27,-16);c.quadraticCurveTo(-28,18,0,32);c.closePath();
        c.fill();c.stroke();
        c.fillStyle='#f2e7b9';
        c.beginPath();c.moveTo(0,-20);c.lineTo(19,-12);c.quadraticCurveTo(17,11,0,20);c.fill();
      }
      if(hero||enemy){
        c.strokeStyle=hero?'#96ffef':'#ff714d';c.lineWidth=5;
        c.shadowColor=c.strokeStyle;c.shadowBlur=12;
        c.beginPath();c.arc(0,0,69,0,pi*2);c.stroke();
        c.lineWidth=2;
        for(let j=0;j<4;j++){
          c.rotate(pi/2);
          c.beginPath();c.arc(0,0,61,.21,pi/2-.21);c.stroke();
        }
      }else if(over||aim||mobile||red){
        c.strokeStyle=over?'#fff8ce':color;c.lineWidth=over?6:4;
        const d=over?32:19;
        for(let j=0;j<4;j++){
          c.rotate(pi/2);c.beginPath();c.moveTo(-72+d,-72);c.lineTo(-72,-72);c.lineTo(-72,-72+d);c.stroke();
        }
      }
      c.restore();
    }
    if(path.length>1){
      c.save();
      c.beginPath();
      for(const i of path)c.lineTo((i%7+.5)*SPRITE,((i/7|0)+.5)*SPRITE);
      c.setLineDash([6,16]);c.lineWidth=7;c.lineCap='round';c.strokeStyle='#fffcce';
      c.shadowColor='#25503c';c.shadowBlur=6;c.stroke();
      c.restore();
    }
    this.texture.needsUpdate=true;
  }
  project(position:T.Vector3){
    const p=position.clone().project(this.camera);
    return {x:(p.x+1)*this.width*.5,y:(1-p.y)*this.height*.5};
  }
  point(tile:number){
    const i=this.board.hero===tile?0:this.board.enemy===tile?1:-1;
    const p=i>=0?this.positions[i]:centers[tile]||centers[24];
    const q=this.project(v(p.x,p.y+1.64,p.z));
    return {x:T.MathUtils.clamp(100*q.x/this.width,8,92),y:T.MathUtils.clamp(100*q.y/this.height,23,69)};
  }
  view(t:number,side:Side,kind:Gesture,p:number){
    const {camera:cam,positions,aspect,pieces}=this;
    const progress=p<1?1:T.MathUtils.smoothstep(t-this.animationStart,0,.345);
    this.walking=progress<1;
    [this.board.hero,this.board.enemy].forEach((tile,i)=>{
      const path=this.routes[i];
      this.moving[i]=progress<1&&path.length>1;
      if(this.moving[i]){
        const k=progress*(path.length-1), j=Math.min(path.length-2,k|0);
        const a=centers[path[j]],b=centers[path[j+1]];
        pieces[i].lerpVectors(a,b,k-j);
        this.walkingAngles[i]=Math.atan2(b.x-a.x,b.z-a.z);
      }else pieces[i].copy(centers[tile]);
    });
    const attacker=side==='hero'?0:1,target=1-attacker;
    const dx=pieces[1].x-pieces[0].x,dz=pieces[1].z-pieces[0].z;
    const distance=Math.max(.01,Math.hypot(dx,dz));
    // Orient local +X from hero toward opponent, reflecting around the fight axis
    // to keep both performers facing the camera from either side of the board.
    this.angle=-Math.atan2(dz,dx);
    this.mirror=dx>=dz?1:-1;
    const passive=kind==='guard'||kind==='heal';
    const close=kind==='sword'||kind==='fist';
    const ease=(a:number,b:number)=>T.MathUtils.smoothstep(p,a,b);
    const dash=this.dash=ease(.18,.455)*(1-ease(.63,.98));
    const hit=this.hit=passive?0:ease(.4,.49)*(1-ease(.564,.874));
    const pull=ease(0,.178)*(1-ease(.181,.39));
    const lunge=close?Math.max(0,distance-(kind==='fist'?1.24:1.82))*dash:passive?0:.1*dash;
    this.near=lunge-.17*pull;
    this.far=distance+.22*hit;
    const dir=side==='hero'?1:-1;
    const sx=dx/distance*dir,sz=dz/distance*dir;
    positions[attacker].set(pieces[attacker].x+this.near*sx,(close?.24:0)*dash,pieces[attacker].z+this.near*sz);
    positions[target].set(pieces[target].x+.22*hit*sx,.11*hit,pieces[target].z+.22*hit*sz);

    // Orthographic planning view with a short, axis-aligned action close-up.
    const frame=WIDTH*Math.SQRT2;
    const sine=T.MathUtils.clamp(.88-.24*aspect,.505,.77);
    const span=Math.max(frame/(.958*aspect),frame*sine/.58);
    const zoom=this.zoom=this.reduce?0:ease(.015,.212)*(1-ease(.72,.995));
    const roll=ease(.255,.448);
    const approach=passive?0:(close?.43:.53)*roll;
    const framing=Math.max(3.6, (distance+3.5)/aspect);
    const closeHeight=Math.max(3.65,3.9/aspect);
    const shot=passive||close?T.MathUtils.lerp(closeHeight,Math.max(4,4.18/aspect),roll):T.MathUtils.lerp(closeHeight,framing,roll);
    const scale=T.MathUtils.lerp(span,shot,zoom);
    this.unit=this.height/scale;
    const tilt=T.MathUtils.lerp(Math.asin(sine),.156+.118*roll,zoom);
    const ideal=this.angle+(this.mirror===1?0:pi)+dir*this.mirror*(.83-.75*roll);
    const yaw=ORBIT+Math.atan2(Math.sin(ideal-ORBIT),Math.cos(ideal-ORBIT))*zoom;
    const jolt=hit*zoom*(kind==='storm'?.063:.038);
    const centerX=zoom*T.MathUtils.lerp(positions[attacker].x,positions[target].x,approach)+jolt*Math.sin(t*84);
    const centerZ=zoom*T.MathUtils.lerp(positions[attacker].z,positions[target].z,approach);
    const centerY=T.MathUtils.lerp(-.016*span,1.04+.18*(1-roll),zoom)+jolt*Math.sin(t*107);
    cam.left=-scale*aspect*.5;cam.right=-cam.left;cam.bottom=-scale*.5;cam.top=-cam.bottom;
    cam.position.set(centerX+Math.sin(yaw)*Math.cos(tilt)*32,centerY+Math.sin(tilt)*32,centerZ+Math.cos(yaw)*Math.cos(tilt)*32);
    cam.lookAt(centerX,centerY,centerZ);
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
  }
}
