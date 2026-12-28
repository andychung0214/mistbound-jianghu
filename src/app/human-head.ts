import * as T from 'three';
import {Tailor,Tile} from './human-mesh';
import {group,pi,type XYZ} from './battle-geometry';
import type {Costume} from './battle-fighter';

export interface Palette {
  robe:number; lining:number; trim:number; hair:number; skin:number; sash:number;
  metal:number; gold:number; leather:number;
}
const bump=(x:number,y:number)=>Math.exp(-x*x-y*y);

// 額頭、眼窩、頰骨、下顎的水平截面。眼睛高度定為 0，面向 +Z。
function skull(mesh:Tailor,look:Costume,female:boolean,npc:number){
  const jaw=(look.jaw??0)*.0001+(look.face===0?-.004:.002);
  const nose=1+(look.nose??0)*.002;
  const eyes=1+(look.eyes??0)*.002;
  const cheek=female?.089:look.face===2?.099:.095;
  const rings=[
    [-.128,.008,.011,.075],[-.122,.027,.025,.065],[-.111,.042+jaw,.043,.049],
    [-.09,.062+jaw,.061,.029],[-.066,.076+jaw,.078,.011],[-.032,.087,.097,-.004],
    [0,cheek,.105,-.016],[.03,.093,.111,-.017],[.071,.09,.108,-.019],
    [.116,.07,.086,-.019],[.145,.021,.025,-.023],[.15,.001,.001,-.024],
  ];
  const steps=npc<0?54:34;
  mesh.surface(0xffffff,Tile.Face,steps,steps,(u,t)=>{
    const h=t*(rings.length-1);
    const a=(u-.5)*pi*2;
    const row=(k:number)=>{
      const r=Math.floor(h),f=h-r;
      const y=(j:number)=>rings[T.MathUtils.clamp(j,0,rings.length-1)][k];
      const q=y(r),z=y(r+1),d=(z-y(r-1))*.5,e=(y(r+2)-q)*.5;
      return q+f*(d+f*(3*(z-q)-2*d-e+f*(2*(q-z)+d+e)));
    };
    const x=row(1)*Math.sin(a),y=row(0),z=row(2)*Math.cos(a)+row(3);
    const lateral=Math.abs(x);
    const front=T.MathUtils.smoothstep(Math.cos(a),0,.6);
    const cheekBone=.008*bump((lateral-.05)/.031,(y+.027)/.024);
    const socket=.009*bump((lateral-.037)/(.027*eyes),y/(.013*eyes));
    const brow=.005*bump((lateral-.034)/.038,(y-.015)/.009);
    const noseBridge=.015*bump(x/(.014*nose),(y+.018)/.041);
    const tip=.023*bump(x/(.015*nose),(y+.046)/.012);
    const wing=.014*bump((lateral-.013*nose)/.009,(y+.052)/.009);
    const mouth=.005*bump(x/.025,(y+.08)/.014)+.003*bump(x/.021,(y+.091)/.005);
    const fz=z+front*(cheekBone+brow-socket+noseBridge+tip+wing+mouth);
    // 將側臉投影到太陽穴附近，避免耳後映出第二組五官。
    const ux=Math.sin(T.MathUtils.clamp(a,-1.33,1.33))*Math.max(row(1),.073);
    const warp=npc>=0?Math.max(.77,1-.27*Math.sign(ux)*Math.sin(a)**2):1;
    const hFactor=npc===1?.84:npc>=0?.94:1;
    return [x,y,fz,.5+ux*(npc>=0?3.22:3.46)*warp,.51-y*3.4*hFactor,.85+.18*front];
  });
}
export function makeHead(head:T.Group,mat:T.Material,look:Costume,p:Palette,enemy:boolean,boss:boolean,chapter:number) {
  const npc=look.npc??-1;
  const woman=npc===0||npc===2;
  const hat=npc===1||(enemy&&!boss&&chapter%3===0);
  const hair=npc>=0?[2,2,0,2][npc]:look.hair;
  const loose=hair===1;
  const m=new Tailor(head,mat);
  skull(m,look,woman,npc);
  const black=0x191819;
  const hairShade=enemy&&boss?0x847a76:0x615753;
  for(const s of [-1,1]){
    m.oval(p.skin,.092*s,-.011,-.017,.015,.038,.023);
    m.oval(0xa7684d,.098*s,-.012,-.004,.008,.021,.013);
    if(npc===2){
      m.rope(0xe8d5be,[[.096*s,-.045,-.01],[.115*s,-.093,.006],[.105*s,-.127,.018]],.003);
      m.oval(0xdac29d,.112*s,-.105,.009,.009,.018,.008);
    }
  }
  // 髮際線自眉心向兩鬢、後頸降低。
  m.surface(p.hair,Tile.Hair,48,11,(u,t)=>{
    const a=(u-.5)*2*pi;
    const fall=(1-Math.cos(a))*.5;
    const b=.54-1.88*fall-.071*Math.exp(-a*a*16)+.024*Math.sin(a*9);
    const theta=T.MathUtils.lerp(b,pi/2,t);
    const r=Math.cos(theta)*(1+.074*Math.sin(pi*t)+.019*Math.cos(a*12));
    const x=.111*Math.sin(a)*r,z=.136*Math.cos(a)*r-.022-.053*t,y=.156*Math.sin(theta)+.022;
    return [x,y,z,u,t];
  });
  m.oval(p.hair,0,.006,-.092,.102,.146,.081,Tile.Hair,22);
  for(const s of [-1,1]){
    for(let j=0;j<8;j++){
      const a=j/8;
      const path:XYZ[]=[
        [s*(.003+a*.091),.078-.063*a*a,.09-.071*a*a],
        [s*(.037+a*.074),.122-.085*a*a,.056-.064*a*a],
        [s*(.048+a*.054),.156-.062*a,-.039-.038*a],
        [s*(.021+a*.025),.135,-.133],
      ];
      m.rope(j%2?hairShade:p.hair,path,[.001,.008,.014,.003],.53,8,5,Tile.Hair,[0,1,0]);
    }
    const len=loose?.34:woman?.238:.177;
    for(let j=0;j<(loose?5:2);j++){
      const drift=j*.006;
      const path:XYZ[]=[
        [s*(.049+drift),.111,.077],[s*(.076+drift),.048,.071-drift],
        [s*(.079+drift),-.003,.057-drift],[s*(.094+drift),-.084,.061-drift],
        [s*(.071+j*.014),-len,.029+drift]
      ];
      m.rope(p.hair,path,[.012,.009,.003+j*.001,.002+j*.001,.0003],.69,10,5,Tile.Hair);
    }
  }
  if(hair!==1&&!hat){
    m.oval(p.hair,0,.151,-.104,.074,.082,.069,Tile.Hair,18);
    const color=hair===2?p.gold:p.sash;
    m.shape(color,[[.147,.076,.067,0,-.104],[.16,.074,.072,0,-.104],[.171,.077,.071,0,-.104]],.045,26,Tile.Embroidery);
    if(hair===2){
      m.rope(p.gold,[[-.141,.16,-.084],[0,.183,-.092],[.156,.206,-.097]],.005);
      m.oval(0x82b8ac,.137,.204,-.096,.016,.012,.01);
    }
  }
  if(hat){
    m.shape(0xd2a46c,[[.038,.32,.323,0,-.005],[.067,.267,.272],[.177,.066,.07],[.198,.001,.001]],.015,44,Tile.Embroidery);
    for(const y of [.033,.044,.062])m.shape(0x755035,[[y,.323-(y-.033)*1.7,.327-(y-.033)*1.7],[y+.005,.323-(y-.033)*1.7,.327-(y-.033)*1.7]],.01,34);
  }else if(enemy&&!boss&&chapter%3===1){
    m.shape(p.sash,[[.04,.102,.126,0,-.004],[.079,.104,.126,0,-.005]],.025,24,Tile.Silk);
  }else if(enemy&&!boss&&chapter%3===2){
    m.shape(p.lining,[[-.143,.072,.071,0,.037],[-.073,.09,.112,0,.013],[-.023,.103,.117,0,.01]],.029,28,Tile.Silk);
    m.rope(p.gold,[[-.094,-.023,.051],[0,-.021,.13],[.094,-.023,.051]],.0025);
  }
  if(npc===3||boss){
    m.shape(0x3b3538,[[.122,.107,.092,0,-.073],[.258,.09,.077,0,-.073],[.264,.001,.001,0,-.073]],.083,28,Tile.Silk);
    m.rope(p.gold,[[-.052,.241,.003],[0,.133,.027],[.052,.241,.003]],.005);
    m.oval(p.gold,0,.151,.022,.031,.028,.009);
    m.oval(0x83bbb6,0,.151,.03,.022,.019,.007);
  }
  if(npc===1||npc===3||enemy&&boss){
    const w=npc===3?.025:.055;
    const len=npc===3?.179:.212;
    const beard=npc===3?0x4d3b33:npc===1?0x857573:0xdfd7cc;
    for(let i=-4;i<=4;i++){
      const a=i/4;
      m.rope(beard,[[a*w,-.096,.094-.016*a*a],[a*w,-.125,.087-.01*a*a],[a*w*.7,-len+.024*a*a,.069]],[.006,.014,.0007],1,6,5,Tile.Hair);
    }
  }
  m.finish();

  const tail=group(head,0,loose?.079:.162,-.115);
  const locks=new Tailor(tail,mat);
  if(hair!==2&&!hat){
    for(let i=0;i<12;i++){
      const f=i/11-.5;
      const len=(loose?.843:.742)+.055*Math.sin(i*3);
      const off=.024*Math.sin(i*13);
      const x=f*(loose?.207:.135);
      const pts:XYZ[]=[
        [x*(loose?.8:.28),0,0],
        [x*.81,-.058,-.09-off],
        [x,-.302,-.124-off],
        [x*1.2,-len*.77,-.214+off],
        [x*1.39,-len,-.29+off],
      ];
      locks.rope(i%4===0?hairShade:p.hair,pts,[.023,.033,.023,.016,.001],.69,14,6,Tile.Hair);
    }
    if(!loose){
      for(const s of [-1,1])
        locks.rope(p.sash,[[0,.012,0],[s*.075,-.012,-.12],[s*.136,-.159,-.182],[s*.19,-.31,-.327],[s*.23,-.45,-.37]],[.016,.025,.021,.018,.001],.23,12,5,Tile.Silk);
    }
  }
  locks.finish();
  return tail;
}
