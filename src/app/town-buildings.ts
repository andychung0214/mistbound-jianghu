import { Brush,TAU,cos,sin,type XYZ } from './town-mesh';
import type {Rect,Point} from './town-layout';

const post=0x532618, red=0xa32f24, gold=0xe4b861, blue=0x27343d;
const banners=[0xac3020,0x29635e,0xb08941,0x542e41,0x2d435d,0x984120];

/** 當鋪、茶館與客棧使用不同的門牌與攤位。 */
export function lantern(b:Brush,x:number,y:number,z:number,size=1,lit=true) {
  b.beam([x,y+.32*size,z],[x,y+.81*size,z],.019,post);
  b.bulb(x,y,z,.249*size,.38*size,.249*size,lit?0xff8b37:0xd23f28,'glow',11,8);
  for(let j=0;j<8;j++){
    const a=TAU*j/8,dx=.234*size*cos(a),dz=.234*size*sin(a);
    const mid:XYZ=[x+dx,y,z+dz];
    for(const s of [-1,1])b.beam(mid,[x+dx*.565,y+.321*size*s,z+dz*.565],.015,0x9b1f13,.009,3);
  }
  for(const s of [-1,1]){
    const h=y+.32*size*s;
    b.beam([x,h-.035,z],[x,h+.035,z],.146*size,gold,.146*size,10);
    b.beam([x,h+.02*s,z],[x,h+.109*s,z],.11*size,0x301917,.11*size,10);
  }
  b.beam([x,y-.39*size,z],[x,y-.71*size,z],.017,red,.052*size,6);
  if(lit)b.panel(x,y,z,1.9*size,1.9*size,0xff7836,'halo',-Math.PI/4);
}

export function canopy(b:Brush,x:number,y:number,z:number,size:number,col:number){
  const n=24;
  b.beam([x,0,z],[x,y+.08,z],.046,0x553527);
  for(let i=0;i<n;i++){
    const tip=(j:number,r:number,h:number):XYZ=>[x+size*cos(j*TAU/n)*r,y+h,z+size*sin(j*TAU/n)*r];
    const a=tip(i,1,-.56),d=tip(i+1,1,-.56),c=tip(i+1,.38,-.13),f=tip(i,.38,-.13);
    const color=i%4===0?0xdab27c:col;
    b.quad(a,f,c,d,color);
    b.quad(f,tip(i,0,0),tip(i+1,0,0),c,col);
    b.beam([x,y+.01,z],a,.012,0x6d451e,.01,3);
    b.beam(a,d,.015,0x553525,.015,4);
  }
  b.bulb(x,y+.1,z,.08,.13,.08,gold);
}

function roof(b:Brush,w:number,d:number,y:number,tall:number,climate:number,tier=false){
  const snow=climate===2;
  const tile=snow?0xc7d9e3:climate===3?0xe0b58a:0xadc3ca;
  const lip=snow?0xa8bac7:climate===3?0x543029:blue;
  // 自簷口向脊線逐步收窄，四角翹起，臨近屋脊處坡度較大。
  const half=w/2+.79,depth=d/2+.79;
  const ridge=Math.max(.4,half-depth*.69);
  const point=(x:number,t:number,f:number):XYZ=>[
    x*(half+(ridge-half)*t),
    y+tall*(t*.33+t*t*.67)+(.62*(1-t)**3+.25*t)*x**6,
    f*(1-t)*depth
  ];
  const n=18,m=6;
  for(const f of [-1,1]){
    for(let j=0;j<m;j++){
      const t=j/m,q=(j+1)/m;
      for(let i=0;i<n;i++){
        const a=2*i/n-1,c=2*(i+1)/n-1;
        const one=point(a,t,f),two=point(c,t,f),three=point(c,q,f),four=point(a,q,f);
        const tone=snow?(b.rnd()>.6?0xe3e9e5:tile):tile;
        b.quad(one,two,three,four,tone,snow?'plaster':'slate',2/n,1/m,2*i/n,t);
        if(!j){
          b.beam(one,two,.086,lip,.086,6);
          b.beam([one[0],one[1]-.128,one[2]],[two[0],two[1]-.128,two[2]],.09,post,.09,5);
          b.bulb(one[0],one[1],one[2]+.04*f,.08,.08,.08,0x606669,'solid',6,3);
        }
      }
    }
  }
  // 山牆兩側的歇山斜面及瓦當。
  for(const s of [-1,1]){
    const sidePoint=(u:number,t:number):XYZ=>{
      const p=point(s,t,u);
      p[1]-=.62*(1-t)**3*(1-u**6);
      return p;
    };
    for(let j=0;j<m;j++){
      const t=j/m,q=(j+1)/m;
      for(let i=0;i<n;i++){
        const a=2*i/n-1,c=2*(i+1)/n-1;
        const one=sidePoint(a,t),two=sidePoint(c,t);
        b.quad(one,two,sidePoint(c,q),sidePoint(a,q),tile,snow?'plaster':'slate',2/n,1/m,2*i/n,t);
        if(!j){
          b.beam(one,two,.1,lip,.1,6);
          b.beam([one[0],one[1]-.13,one[2]],[two[0],two[1]-.13,two[2]],.09,post,.09,5);
        }
      }
      for(const f of [-1,1]){
        b.beam(point(s,t,f),point(s,q,f),.126,lip,.126,8);
        if(!j){
          const edge=point(s,0,f);
          const apex:XYZ=[edge[0]+.19*s,edge[1]+.43,edge[2]+.19*f];
          b.beam(edge,apex,.156,lip,.042,8);
          b.bulb(...apex,.074,.074,.074,gold);
        }
      }
    }
  }
  b.box(0,y+tall+.072,0,2*ridge+.19,.19,.21,lip);
  for(const s of [-1,1]){
    b.beam([ridge*s*.65,y+tall+.1,0],[ridge*s,y+tall+.32,0],.13,lip);
    b.beam([ridge*s,y+tall+.3,0],[(ridge+.18)*s,y+tall+.69,0],.15,lip,.036);
  }
  if(tier)b.bulb(0,y+tall+.36,0,.13,.32,.13,gold);
}

export function house(b:Brush,r:Rect,index:number,region:number) {
  const {w,d,x,z}=r;
  const climate=region%4,night=region===4||region===7;
  const tall=(index+region)%4===0||index===5||index===9;
  const levels=tall?2:1;
  const floor=3.5;
  const beam=climate===3?0x873628:climate===1?0x66442e:post;
  b.origin(x,z);
  b.flat(0,.008,0,w+4,d+4,0x151c1d,'shade');
  b.box(0,.35,0,w,.72,d,0xcccccc,'stone',.31);
  b.box(0,.75,0,w-.02,.17,d-.02,0x56504b);
  b.box(0,.8+(floor*levels-.8)*.5,0,w-.16,floor*levels-.8,d-.16,climate===3?0xd8a977:climate===1?0xbdb395:0xe5d7bb,'plaster',.32);
  for(let side=0;side<4;side++){
    b.origin(x,z,side*TAU/4);
    const width=side%2===0?w:d,front=(side%2===0?d:w)/2;
    const facing=side===0||side===1;
    for(let tier=0;tier<levels;tier++){
      const y=floor*tier;
      const visible=side===(z===17?2:0)&&!tier;
      for(const j of [-3,-1,1,3]){
        b.box(j*(width-.17)/6,y+1.76,front-.035,.17,3.54,.18,beam);
        b.box(j*(width-.17)/6,y+3.22,front+.16,.19,.2,.67,0x4c281a);
        b.box(j*(width-.17)/6,y+3.04,front+.061,.24,.207,.438,0x894021);
        if(!tier)b.box(j*(width-.17)/6,.27,front-.048,.31,.54,.29,0x7d7569);
      }
      for(const h of [.79,2.78,3.18,3.46])b.box(0,y+h,front-.04,width,h===3.18?.26:.126,.159,beam);
      for(let k=-1;k<=1;k++){
        const center=k*width/3;
        if(!k&&visible){
          b.panel(0,1.41,front+.016,2.05,2.62,0xffffff,index%3===0?'door':'shop');
          b.box(0,.084,front+.242,2.39,.172,.61,0x9e9581,'stone');
          b.box(0,3.01,front+.106,1.66,.59,.094,0x231816);
          b.panel(0,3.02,front+.16,1.56,.51,0xffffff,'signs',0,.5,.25,(index%2)*.5,.75-(Math.floor(index/2)%4)*.25);
          continue;
        }
        const opening=width/3-.28;
        b.panel(center,y+1.787,front+.014,opening,1.714,night?0xffde9e:0xd6cbb5,'window');
        b.box(center,y+.926,front+.04,opening+.085,.119,.204,beam);
        if(!tier&&facing&&k){
          for(let j=-2;j<=2;j++)b.box(center+j*.337,.442,front+.024,.286,.539,.075,0xc2aea1,'timber');
        }
      }
      if(tier){
        b.box(0,y+.06,front+.25,width+.25,.185,.73,0x69301d);
        b.box(0,y+.82,front+.54,width+.2,.092,.096,beam);
        b.box(0,y+.31,front+.54,width+.2,.052,.067,beam);
        for(let i=0;i<=16;i++)b.box((i/16-.5)*width,y+.497,front+.54,i%4===0?.12:.056,.747,.084,beam);
      }
    }
    if(side===(z===17?2:0)||side===1){
      for(const j of [-1,1]){
        const offset=j*(width*.37);
        lantern(b,offset,2.659,front+.527,.91,night||index%3===0||index===5);
      }
      if(side===1||index%2===0){
        const sign=index%2===0?-1:1;
        const left=sign*(width*.33);
        b.beam([left,2.95,front],[left,2.95,front+1.27],.049,beam);
        b.box(left,2.053,front+.861,.048,1.7,.692,banners[(index+region+2)%6]);
        b.box(left,1.304,front+.861,.051,.042,.69,gold);
      }
    }
    if(!side&&z!==17&&index%2===0){
      b.box(1.5,.47,front+.45,.66,.98,.71,0xc6b38e,'timber');
      b.box(1.5,.97,front+.45,.72,.039,.74,beam);
    }
  }
  b.origin(x,z);
  roof(b,w,d,floor*levels,1.92,climate,tall);
}

export function shop(b:Brush,r:Rect,index:number,region:number){
  b.origin(r.x,r.z,r.z>10?Math.PI:0);
  const color=banners[(region+index)%banners.length];
  b.flat(0,.012,0,r.w+2,r.d+2,0x15100c,'shade');
  b.box(0,.452,0,r.w,.91,1.18,0xffe7cf,'timber',.48);
  b.box(0,.932,0,r.w+.1,.088,1.27,post);
  for(const s of [-1,1]){
    const x=s*(r.w/2-.05);
    b.box(x,1.252,.62,.093,2.5,.096,post);
    b.beam([x,2.5,.72],[x,3.04,-.65],.05,post);
    b.box(x,1.492,-.62,.1,2.983,.1,post);
  }
  for(let j=0;j<7;j++){
    const l=(j/7-.5)*(r.w+.4),q=l+(r.w+.4)/7;
    const dye=(j===1||j===5)?0xd3b78b:color;
    b.quad([l,2.48,.85],[q,2.48,.85],[q,3.12,-.84],[l,3.12,-.84],dye);
    b.quad([l,2.21,.86],[q,2.21,.86],[q,2.48,.85],[l,2.48,.85],dye);
    b.box((l+q)*.5,2.24,.86,q-l,.053,.016,0xc5a467);
  }
  for(let k=-1;k<=1;k++){
    const x=k*.97;
    const crop=[0x7ba52b,0xb93022,0xf6ab3d,0xddc48d,0x8e3954][(k+index+region+1)%5];
    b.box(x,1.08,0,.88,.24,.89,0x98602f);
    for(let n=0;n<15;n++){
      const h=n<9?1.234:1.395;
      const a=x+(n%3-1)*.232+b.rnd()*.055,z=(Math.floor((n%9)/3)-1)*.242+b.rnd()*.049;
      b.bulb(a,h,z,.118,.152,.119,crop,'solid',5,3);
    }
  }
  lantern(b,1.31,1.963,.741,.61);
}

export function plantTree(b:Brush,p:Point,index:number,region:number,scale=1){
  b.origin(p.x,p.z);
  const cherry=region%4===0&&(index===0||index===1||index%4===0);
  const tint=cherry?0xffded5:region%4===2?0xc1c9d5:region%4===3?0xcabb78:0x92b071;
  b.flat(0,.02,0,3.2*scale,3.2*scale,0x23190f,'shade');
  if(region%4===1){
    for(let j=0;j<9;j++){
      const x=b.rnd()-.5,z=b.rnd()-.5,h=(3+b.rnd()*3.5)*scale;
      b.beam([x*.35,0,z*.35],[x*2,h,z*2],.058,0x515932,.034,5);
      for(let k=0;k<3;k++)b.panel(x*1.9,h-k*.862,z*1.9,2.4*scale,1.9*scale,tint,'bamboo',b.rnd()*Math.PI);
    }
    return;
  }
  const trunk=0x493429;
  b.beam([0,0,0],[.16,2.8*scale,0],.212*scale,trunk,.113,9);
  for(let j=0;j<11;j++){
    const t=j*2.4,dist=(.23+b.rnd()*1.97)*scale;
    const x=cos(t)*dist,z=sin(t)*dist,h=(3.7+b.rnd()*1.72)*scale-dist*.5;
    const pivot:XYZ=[x*.51,h-.71*scale,z*.51];
    b.beam([.146,(1.6+b.rnd()*.85)*scale,0],pivot,.091,trunk,.056);
    b.beam(pivot,[x,h,z],.061,trunk,.014);
    for(let k=0;k<3;k++){
      b.panel(x,h,z,(1.7+b.rnd()*.89)*scale,(1.1+b.rnd()*.9)*scale,tint,cherry?'cherry':'leaf',k*Math.PI/3+t);
    }
    b.flat(x,h+.21*scale,z,2.48*scale,2.48*scale,tint,cherry?'cherry':'leaf');
  }
}
