import * as T from 'three';
import {group,v} from './battle-geometry';
import {clothMaterial} from './human-atlas';
import {makeHead,type Palette} from './human-head';
import {makeTunic,ribbon,skirt} from './human-robe';
import {sewLimbs,sword} from './human-limbs';

export interface Costume {
  face:number;
  hair:number;
  robe:number;
  gear:number;
  eyes?:number;
  jaw?:number;
  nose?:number;
  sash?:number;
  weapon?:number;
  armor?:number;
  npc?:number;
}
export type Gesture='sword'|'fist'|'guard'|'heal'|'storm'|'fire';

const up=v(0,1,0);
function segment(joint:T.Group,base:T.Vector3,end:T.Vector3){
  const line=end.clone().sub(base);
  joint.position.copy(base);
  joint.scale.y=line.length();
  joint.quaternion.setFromUnitVectors(up,line.normalize());
}

// 以髖關節及手腕位置反推膝肘，讓步伐和招式共用同一組關節。
function bend(start:T.Vector3,end:T.Vector3,pole:T.Vector3,span:number){
  const delta=end.clone().sub(start);
  const dir=delta.clone().normalize();
  pole.addScaledVector(dir,-pole.dot(dir)).normalize();
  return start.clone().addScaledVector(delta,.5).addScaledVector(pole,Math.sqrt(Math.max(.0006,span**2-delta.lengthSq()/4)));
}

export class Fighter {
  readonly root:T.Group;
  readonly body:T.Group;
  readonly head:T.Group;
  readonly blade:T.Group;
  readonly size:number;
  private readonly npc:number;
  private readonly limbs:ReturnType<typeof sewLimbs>[];
  private readonly sheath:T.Group;
  private readonly scarf:T.Group;
  private readonly cape:T.Group;
  private readonly tail:T.Group;
  constructor(parent:T.Object3D,look:Costume,enemy:boolean,boss:boolean,chapter=0){
    if(enemy&&boss&&chapter===95)look={...look,npc:3,hair:2};
    const npc=this.npc=look.npc??-1;
    const female=npc===0||npc===2;
    const armored=(look.armor??-1)>=0||enemy||npc===2;
    const ore=[0xa8c8cf,0x739e92,0x91abc6,0xb77a4c];
    const enemyColors=[0x693e44,0xedddc5,0x374f43,0x912c25,0x263748,0x9f785a,0x3b3246,0x782534];
    const p:Palette={
      robe:npc>=0?[0xabb791,0x795343,0xbc2a33,0xfff0cb][npc]:enemy?enemyColors[(chapter+Math.floor(chapter/8)*3)%8]:[0x166063,0xf0ebdb,0x9b303d,0x305f98][look.robe],
      lining:npc===3?0x825c35:0x202330,trim:npc===0?0xcdb795:npc===3?0xb88e5b:enemy?0x3f2728:0x182338,
      hair:enemy&&boss&&npc<0?0xf4eee7:npc===1?0x857875:0x403738,
      skin:npc===1?0xad7557:enemy?0xbd8668:0xe0ae8a,
      sash:npc>=0?[0x475b3e,0x6c412f,0x9e262c,0xb58440][npc]:enemy?boss?0xffb451:0xb35f42:[0xb82927,0x2b8379,0xdaad56][look.sash??0],
      metal:ore[Math.max(0,look.armor??0)%4],gold:boss?0xffdb81:0xe6b367,leather:0x482c29,
    };
    const mat=clothMaterial(look,enemy,chapter,boss);
    this.size=boss?1.06:female?.94:enemy?1+.036*Math.sin(chapter*3.9):1;
    this.root=group(parent);
    this.root.scale.set(enemy?-this.size:this.size,this.size,this.size);
    this.body=group(this.root,0,1.075);
    makeTunic(this.body,mat,look,p,boss,enemy);
    this.head=group(this.body,0,.845,.037);
    this.tail=makeHead(this.head,mat,look,p,enemy,boss,chapter);
    this.scarf=ribbon(this.body,mat,p,npc);
    this.cape=skirt(this.body,mat,p,look);
    this.limbs=[-1,1].map(side=>sewLimbs(this.root,mat,p,side,armored,female));
    const weapon=sword(this.root,mat,p,boss,look.weapon??-1);
    this.blade=weapon.blade;
    this.sheath=weapon.sheath;
    if(npc>=0)this.walk(0,false);else this.pose(0,'sword',0,0);
  }

  // 探索時預設面向 +Z，外部控制角色世界座標及方向。
  walk(t:number,moving:boolean){
    const step=moving?Math.sin(t*9.8):0;
    const bounce=moving?Math.cos(t*19.6):0;
    const breath=Math.sin(t*2.72);
    this.body.position.set(.021*step,1.072+.007*breath-.018*bounce,.018);
    this.body.rotation.set(moving?.063:.005*breath,-.138*step,.018*step+.008*breath);
    this.head.rotation.set(-this.body.rotation.x*.8,.089*step+.051*Math.sin(t*1.6),-.018*step);
    this.scarf.rotation.set(.09*Math.cos(t*5)-(moving?.265:0),.11*breath+.089*step,0);
    this.tail.rotation.set(.065*breath+(moving?.112:0),.16*step,.078*step);
    this.cape.rotation.set(.033*breath+(moving?.131:0),.133*step,.061*step);
    this.body.updateMatrix();
    for(let i=0;i<2;i++){
      const s=i?1:-1;
      const reach=-step*s;
      const lift=moving?Math.max(0,-Math.cos(t*9.8)*s):0;
      const limb=this.limbs[i];
      limb.foot.position.set(s*(moving?.116:.139),.088+.119*lift,.373*reach);
      limb.foot.rotation.set(.237*lift,s*.127,0);
      const hip=v(s*.102,0,0).add(this.body.position);
      const knee=bend(hip,limb.foot.position,v(.064*s,0,1),.505);
      segment(limb.thigh,hip,knee);
      segment(limb.shin,limb.foot.position,knee);
      const hand=v(s*(.298+.014*breath),.913+.132*step*step,.078-.314*reach);
      this.arm(i,hand,v(.41*s,-.03,-.87));
    }
    this.blade.visible=this.npc<0||this.npc===2;
    this.blade.scale.setScalar(.92);
    this.sheath.visible=true;
    this.blade.position.set(.267,1.77+.021*step,-.216);
    this.blade.rotation.set(-.086,.054,2.614+.04*step,'ZYX');
  }

  private arm(i:number,hand:T.Vector3,pole:T.Vector3){
    const limb=this.limbs[i],side=i?1:-1;
    const shoulder=v(side*.229,.545,0).applyMatrix4(this.body.matrix);
    const elbow=bend(shoulder,hand,pole,.381);
    segment(limb.shoulder,shoulder,elbow);
    segment(limb.forearm,elbow,hand);
  }

  pose(t:number,gesture:Gesture,phase:number,recoil:number){
    const ease=(start:number,end:number)=>T.MathUtils.smoothstep(phase,start,end);
    const gather=ease(0,.25)*(1-ease(.25,.47));
    const strike=ease(.24,.50)*(1-ease(.61,.99));
    const cast=ease(0,.25)*(1-ease(.75,1));
    const ranged=gesture==='storm'||gesture==='fire';
    const passive=gesture==='guard'||gesture==='heal';
    const brace=passive?cast:0;
    const charge=ranged?cast:0;
    const release=ranged?strike:0;
    const swing=passive||ranged?0:strike;
    const idle=Math.sin(t*2.87),flick=Math.sin(t*5.7);
    this.body.rotation.set(.03,-.091+.064*idle+.675*gather+.362*swing+.164*recoil,-.081+.078*gather-.213*swing+.313*recoil+.017*idle);
    this.body.position.set(.144*swing-recoil*.068,.991+idle*.014-gather*.116-swing*.066-recoil*.069,0);
    this.head.rotation.set(-.041,.88-.81*this.body.rotation.y+.061*Math.sin(t*1.86),-this.body.rotation.z*.56-.028*idle);
    this.scarf.rotation.set(.149*flick-.172*swing,1.02+.092*idle,.093*flick-.285*swing);
    this.cape.rotation.set(.031*idle,.066*idle-.31*swing,-.082+.034*idle-.207*swing);
    this.tail.rotation.set(.106*flick+.383*swing-.29*recoil,.113*idle,.044*idle);
    this.body.updateMatrix();
    this.blade.visible=true;this.sheath.visible=false;
    for(let i=0;i<2;i++){
      const s=i?1:-1;
      const limb=this.limbs[i];
      const hip=v(s*.115,0,s*.083).add(this.body.position);
      limb.foot.position.set(s*.475,.089,s*.103);
      limb.foot.rotation.set(0,s>0?1.078:-.579,0);
      const knee=bend(hip,limb.foot.position,v(s>0?1:.178,0,s>0?.466:.965),.504);
      segment(limb.thigh,hip,knee);
      segment(limb.shin,limb.foot.position,knee);
      const hand=i?v(
        .704+.023*idle-.393*gather+.425*swing+.187*release-.133*brace-.071*recoil,
        1.118+.028*idle+.756*gather+.269*swing+.394*brace+.46*charge+.078*recoil,
        .146+.111*swing-.126*recoil,
      ):v(-.161+.026*idle-.381*swing+.532*brace+.39*gather,
        1.107+.025*flick+.245*swing+.437*brace+.285*gather,.493+.062*swing);
      this.arm(i,hand,i?v(-.23,-1,.275):v(-.641,-.591,.82));
      if(i){
        this.blade.position.copy(hand);
        this.blade.rotation.set(.04,.049+.091*flick+.185*swing,
          -.81+.027*flick+1.308*gather-.951*swing+1.11*brace+.33*charge-.573*recoil,'ZYX');
        this.blade.scale.setScalar(gesture==='fist'?1-.996*cast:1);
      }
    }
  }
}
