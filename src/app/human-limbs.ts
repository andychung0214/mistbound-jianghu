import * as T from 'three';
import {Tailor,Tile} from './human-mesh';
import {group,type XYZ} from './battle-geometry';
import type {Palette} from './human-head';

export function sewLimbs(root:T.Group,mat:T.Material,p:Palette,side:number,armored:boolean,female:boolean) {
  const thigh=group(root),shin=group(root),foot=group(root);
  const shoulder=group(root),forearm=group(root);
  const a=new Tailor(thigh,mat);
  a.shape(p.lining,[[-.08,.077,.091],[.12,.112,.118],[.54,.111,.094],[.86,.094,.094],[1.09,.077,.081]],.08,19,Tile.Silk);
  a.oval(p.trim,0,.97,0,.08,.153,.087,Tile.Silk);
  a.finish();
  const b=new Tailor(shin,mat);
  b.shape(p.leather,[[-.064,.053,.071],[.17,.056,.068],[.286,.068,.072],[.566,.074,.076],[.777,.079,.081],[1,.074,.079]],.036,16,Tile.Silk);
  for(let j=0;j<4;j++){
    const h=.207+j*.186,w=.067+j*.0053;
    b.shape(j===3?p.gold:p.trim,[[h,w,w+.005],[h+.051,w+.004,w+.009]],.021,14,Tile.Embroidery);
  }
  b.finish();
  const c=new Tailor(foot,mat);
  c.oval(p.leather,0,.014,.048,.065,.084,.14,Tile.Silk);
  c.oval(p.trim,0,-.028,.12,.07,.048,.103,Tile.Silk);
  c.oval(0x151720,0,-.065,.061,.072,.025,.164,Tile.Silk);
  c.rope(p.gold,[[-.066,-.049,.102],[0,-.038,.22],[.066,-.049,.102]],.0033,.62,7,5);
  c.finish();

  const d=new Tailor(shoulder,mat);
  d.oval(p.robe,0,.047,0,.106,.276,.1,Tile.Silk,14);
  d.shape(p.robe,[[-.071,.085,.089],[.176,.104,.098],[.39,.114,.11],[.61,.118,.128],[.82,.126,.14],[1.08,.105,.107],[1.19,.065,.062]],.091,27,Tile.Silk);
  d.shape(p.trim,[[.807,.126,.143],[.863,.127,.144],[.89,.122,.14]],.091,27,Tile.Embroidery);
  if(armored){
    d.shape(p.metal,[[.107,.106,.101],[.19,.122,.112],[.34,.121,.109]],.036,21,Tile.Silk);
    d.shape(p.gold,[[.28,.121,.114],[.302,.123,.114]],.036,19,Tile.Embroidery);
  }
  d.finish();
  const e=new Tailor(forearm,mat);
  e.shape(p.trim,[[-.121,.073,.081],[.016,.091,.085],[.18,.088,.085],[.431,.065,.078],[.71,.05,.052],[.805,.045,.05]],.054,18,Tile.Silk);
  e.shape(p.leather,[[.235,.084,.092],[.48,.067,.075],[.795,.054,.061]],.032,17,Tile.Embroidery);
  for(let i=0;i<3;i++){
    const t=.239+i*.246,w=.089-i*.016;
    e.shape(i===1?p.metal:p.gold,[[t,w,w+.004],[t+.04,w,w+.004]],.056,16,Tile.Embroidery);
  }
  // 腕、掌及握拳的指節。
  const r=female?.86:1;
  e.oval(p.skin,0,.916,0,.046*r,.192,.052*r);
  e.oval(p.skin,0,1,0,.053*r,.116,.054*r);
  e.oval(p.skin,.032*side,.979,.028,.027*r,.083,.032*r);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.022*r;
    e.oval(p.skin,x,1.047-Math.abs(x)*.37,.027*r,.013*r,.08,.031*r,Tile.Plain,7);
  }
  e.finish();
  return {thigh,shin,foot,shoulder,forearm};
}

export function sword(root:T.Group,mat:T.Material,p:Palette,boss:boolean,level:number){
  const blade=group(root),m=new Tailor(blade,mat);
  const w=boss?.065:.032+Math.floor(Math.max(0,level)/4)*.004;
  m.shape(0x93b4be,[[.17,w,.014],[.914,w*.84,.012],[1.13,w*.6,.008],[1.288,.0004,.0007]],0,4);
  for(const s of [-1,1]){
    m.rope(0xf4fffe,[[w*s,.161,0],[w*.854*s,.908,0],[w*.601*s,1.13,0],[0,1.288,0]],.0034,.96,8,4);
    const branch:XYZ[]=[[0,.135,.011],[.061*s,.177,.002],[.126*s,.153,0],[.147*s,.137,0]];
    m.rope(p.gold,branch,[.021,.018,.009,.003],.94,8,6,Tile.Embroidery);
  }
  m.shape(p.leather,[[-.19,.024,.025],[.174,.023,.025]],.028,12,Tile.Silk);
  for(let j=0;j<7;j++){
    const y=j*.046-.151;
    m.shape(p.gold,[[y,.025,.026],[y+.011,.025,.026]],0,10,Tile.Embroidery);
  }
  m.oval(p.gold,0,-.19,0,.036,.041,.035);
  m.oval(p.gold,0,.147,0,.073,.057,.037,Tile.Embroidery);
  m.oval(0x387468,0,.147,.036,.022,.026,.009);
  m.rope(p.sash,[[0,-.185,.026],[.036,-.248,.037],[.084,-.281,.043],[.083,-.37,.056]],[.006,.008,.016,.019],1,8,6,Tile.Silk);
  m.finish();
  const sheath=group(blade);
  const cover=new Tailor(sheath,mat);
  cover.shape(p.leather,[[.177,w+.007,.025],[1.275,w,.022],[1.304,.004,.002]],.012,10,Tile.Silk);
  for(const y of [.187,.422,.861,1.231])cover.shape(p.gold,[[y,w+.008,.028],[y+.022,w+.008,.028]],.02,12,Tile.Embroidery);
  cover.finish();
  return {blade,sheath};
}
