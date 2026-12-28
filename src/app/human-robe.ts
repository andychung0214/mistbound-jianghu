import * as T from 'three';
import {Tailor,Tile} from './human-mesh';
import {group,pi,type XYZ} from './battle-geometry';
import type {Costume} from './battle-fighter';
import type {Palette} from './human-head';

export function makeTunic(body:T.Group,mat:T.Material,look:Costume,p:Palette,boss:boolean,enemy:boolean){
  const m=new Tailor(body,mat);
  const npc=look.npc??-1;
  const armor=look.armor??-1;
  const formal=npc===3||boss;
  const female=npc===0||npc===2;
  const width=female?.201:.223;
  const beltY=.126;
  m.shape(p.robe,[
    [-.104,.207,.139],[-.04,.18,.114],[.05,.156,.12],[.157,.148,.114],
    [.227,.173,.134],[.294,.18,.12],[.347,.182,.123],[.415,.197,.131],
    [.497,.216,.143],[.549,width,.127],[.591,width-.012,.103],
    [.625,.132,.091],[.657,.075,.071]
  ],.043,44,Tile.Silk);
  m.shape(p.skin,[[.562,.068,.068],[.657,.064,.07],[.713,.06,.064],[.813,.069,.062]]);
  m.shape(p.lining,[[.585,.094,.093],[.645,.089,.092],[.667,.076,.08]],.034);
  for(const s of [-1,1]){
    const color=npc===0||formal?0xe5d9c1:p.trim;
    const z=s===1?.009:0;
    const lapel:XYZ[]=[[s*.068,.655,-.04],[s*.091,.633,.064],
      [s*.076,.573,.118+z],[s*.019,.455,.143+z],[-s*.054,.332,.131+z],
      [-s*.109,.233,.093+z],[ -s*.12,.194,.069+z]];
    m.rope(color,lapel,.061,.21,18,8,Tile.Silk);
    const pipe=lapel.map(([x,y,z]):XYZ=>[x+s*.035,y,z+.009]);
    m.rope(p.gold,pipe,.011,.37,16,7,Tile.Embroidery);
    m.rope(p.gold,lapel.map(([x,y,z])=>[x-s*.044,y,z+.008]),.003,.8,16);
    if(armor>=0||boss||npc===2||enemy){
      const pieces=boss?4:armor>5?3:2;
      for(let i=0;i<pieces;i++){
        const x=s*(.206+i*.017);
        const y=.609-i*.038;
        const w=.093-i*.005;
        const depth=.13-i*.008;
        m.oval(i===0?p.metal:p.leather,x,y,0,w,.044,depth,Tile.Silk,12);
        const line:XYZ[]=[[x-s*w*.55,y-.005,-depth*.85],[x+s*w*.65,y-.01,-depth*.79],[x+s*w,y-.02,0],[x+s*w*.69,y-.01,depth*.76],[x-s*w*.55,y-.004,depth*.86]];
        m.rope(p.gold,line,.0036,1,16,4,Tile.Plain,[0,1,0]);
        m.oval(p.gold,x+s*.018,y+.005,depth,.011,.011,.004);
      }
    }
  }
  // 袍帶、銅扣、佩玉與流蘇。
  const belt=[[-.01,.194,.139],[.044,.182,.134],[.088,.17,.137],[.171,.166,.133],[.18,.156,.124]] as [number,number,number][];
  m.shape(p.sash,belt,.035,30,Tile.Silk);
  m.shape(p.leather,[[.057,.184,.14],[.094,.181,.14],[.154,.179,.14]],.018,26,Tile.Silk);
  for(const y of [.056,.15])m.shape(p.gold,[[y,.185,.145],[y+.005,.185,.145]],0,28);
  for(let i=0;i<10;i++){
    const a=2*pi*i/10;
    m.oval(p.gold,Math.sin(a)*.18,.098,Math.cos(a)*.14,.014,.027,.013,Tile.Embroidery,8);
  }
  m.oval(p.gold,0,.104,.146,.074,.056,.018,Tile.Embroidery);
  m.oval(p.trim,0,.104,.163,.049,.039,.009);
  m.oval(0x8fb9a0,0,.104,.171,.023,.032,.009);
  m.rope(p.gold,[[.081,beltY,.123],[.131,.023,.161],[.187,.042,.137],[.182,beltY,.036]],.004);
  m.oval(0xb7d4c1,.131,.001,.164,.019,.035,.014,Tile.Embroidery,10);
  for(let i=0;i<4;i++)m.rope(p.sash,[[.131,-.026,.166],[.125+i*.005,-.091,.175],[.103+i*.009,-.163,.21]],[.008,.005,.002],1,4);
  if(npc===0){
    // 藥簍與藥草。
    m.shape(0xc19861,[[.057,.156,.112,0,-.181],[.11,.153,.111,0,-.193],[.491,.174,.133,0,-.231],[.55,.174,.139,0,-.232]],.057,30,Tile.Silk);
    for(let i=0;i<6;i++){
      const y=.09+i*.087,w=.166+i*.004,z=-.189-i*.008;
      m.shape(0x925930,[[y,w,.132,0,z],[y+.019,w,.133,0,z]],.02,22,Tile.Embroidery);
    }
    for(let i=0;i<19;i++){
      const a=i*2.4,x=.156*Math.sin(a),z=-.234+.117*Math.cos(a);
      m.rope(i%2?0x4a7543:0x8fa548,[[x,.52,z],[x*1.13,.643,z],[x*1.3,.678+Math.sin(a*2)*.089,z]],[.003,.032,.001],.4,6,4);
    }
  }
  if(npc===1){
    for(const delta of [0,.025,.05]){
      const path:XYZ[]=[[.121+delta,.42,-.11],[.132+delta,.641,-.047],[.127+delta,.615,.092],[.203,.265,.067],[.238,.25,-.083],[.121+delta,.42,-.11]];
      m.rope(0xbf9771,path,.019,.96,24,6,Tile.Silk);
    }
  }
  m.finish();
}

export function skirt(body:T.Group,mat:T.Material,p:Palette,look:Costume){
  const o=group(body,0,.025,0);
  const m=new Tailor(o,mat);
  const npc=look.npc??-1;
  const female=npc===0||npc===2;
  const length=npc===1?.57:female?.963:.897;
  const arc=2*pi/8;
  // 每片衣襬都有獨立布褶，外緣包繡金織帶。
  for(let panel=0;panel<8;panel++){
    const a0=-pi+panel*arc;
    const len=length+.032*Math.sin(panel*5);
    const point=(s:number,t:number):XYZ=>{
      const split=(panel===3?-.19:panel===4?.19:0);
      const a=a0+arc*(s-.05+.04*Math.sin(t*4+panel))+t*split;
      const flare=t**1.31;
      const wave=1+(.027+.035*t)*Math.sin(a*19+t*4)+.072*Math.sin(a*8+t*2);
      return [Math.sin(a)*wave*(.18+flare*.226),-len*t+.012*Math.sin(5*s+panel)*flare,
        Math.cos(a)*wave*(.127+flare*.269)-flare*(.157+.074*Math.cos(a*3))];
    };
    m.surface(panel===2||panel===5?p.trim:p.robe,Tile.Silk,7,13,(u,v)=>{
      const t=1-v;
      return [...point(u*1.19,t),u,t,.87+.105*Math.cos(10*u+1.93*t)];
    });
    if(panel%2===1||panel===4){
      const edge:XYZ[]=Array.from({length:7},(_,i)=>point(.033,i/6));
      m.rope(p.gold,edge,.004,.81,10,5,Tile.Embroidery);
    }
  }
  // 外裳下方的長腰帶。
  for(const s of [-1,1]){
    const strip:XYZ[]=[[0,.032,.147],[s*.073,-.146,.166],[s*.117,-.376,.229],[s*.064,-.562,.281],[s*.029,-.677,.301]];
    m.rope(s<0?p.trim:p.sash,strip,[.041,.054,.049,.045,.035],.127,14,6,Tile.Silk);
  }
  m.finish();
  return o;
}

export function ribbon(body:T.Group,mat:T.Material,p:Palette,npc:number){
  const o=group(body,0,.639,-.065),m=new Tailor(o,mat);
  if(npc===0||npc===1)return o;
  for(const s of [-1,1]){
    const path:XYZ[]=[[s*.023,0,0],[s*.103,-.061,-.143],[s*.109,-.172,-.291],[s*.159,-.253,-.452],[s*.209,-.397,-.617],[s*.217,-.414+s*.072,-.747]];
    m.rope(p.sash,path,[.028,.043,.036,.026,.021,.001],.127,18,6,Tile.Silk,[0,1,0]);
  }
  m.finish();
  return o;
}
