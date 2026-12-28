import * as T from 'three';
import { burn, canvasMap, pi } from './battle-geometry';
import type { Gesture } from './battle-fighter';

function bladeMap(){
  return canvasMap(384,c=>{
    c.fillStyle='#fff';
    c.shadowColor='#b5efff';
    c.shadowBlur=17;
    c.fill(new Path2D('M 8 192 L 56 189 L 84 184 L 334 185 L 377 192 L 334 199 L 84 200 L 56 196 Z'));
    c.fill(new Path2D('M80 192 Q85 173 67 141 Q90 156 96 192 Q88 226 67 245 Q85 215 80 192'));
    c.fillRect(16,186,9,12);
    c.fillRect(42,188,3,8);
    c.strokeStyle='#e4ffff';c.lineWidth=1.7;
    c.beginPath();c.moveTo(0,181);c.lineTo(285,180);c.moveTo(0,203);c.lineTo(285,204);c.stroke();
  });
}

function plumeMap(){
  return canvasMap(256,c=>{
    c.translate(128,128);
    c.fillStyle='white';
    c.shadowColor='#fff';c.shadowBlur=28;
    c.globalAlpha=.64;
    const feather=new Path2D('M-91 -3 Q-28 -53 80 0 Q-28 53 -91 -3');
    c.fill(feather);c.globalAlpha=1;
    c.scale(.92,.6);c.fill(feather);
  });
}

function waveMap(){
  return canvasMap(512,c=>{
    c.translate(256,256);
    c.strokeStyle='#fff';c.shadowColor='#fff9d5';c.shadowBlur=14;
    for(let i=0;i<4;i++){
      c.globalAlpha=i===0?1:.55;c.lineWidth=i===0?3.4:1.12;
      c.beginPath();c.arc(0,0,207+i*8,0,2*pi);c.stroke();
    }
    c.shadowBlur=1;c.globalAlpha=.7;
    for(let i=0;i<90;i++){
      c.lineWidth=1+(i%3)*.62;
      c.rotate(pi/45);
      c.beginPath();c.moveTo(0,214);c.lineTo(Math.sin(i)*6,189);c.lineTo(-4,168+(i*17%25));c.lineTo(12,131+(i*31%37));c.stroke();
    }
  });
}

// Independent local-space meshes give every technique a different silhouette.
// Reuse the same material/geometry pool for all attacks in the duel.
export class Aura {
  private blades:T.InstancedMesh<T.PlaneGeometry,T.MeshBasicMaterial>;
  private petals:T.InstancedMesh<T.PlaneGeometry,T.MeshBasicMaterial>;
  private flares:T.InstancedMesh<T.PlaneGeometry,T.MeshBasicMaterial>;
  private shock:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>[];
  private transform=new T.Object3D();

  constructor(anchor:T.Group,haze:T.Texture){
    const plane=new T.PlaneGeometry(1,1);
    this.blades=new T.InstancedMesh(plane,burn(bladeMap(),0x85efff),9);
    this.petals=new T.InstancedMesh(plane,burn(plumeMap(),0xffcc6c),90);
    this.flares=new T.InstancedMesh(plane,burn(haze,0xffaa66),44);
    this.blades.frustumCulled=this.petals.frustumCulled=this.flares.frustumCulled=false;
    const wave=waveMap();
    this.shock=[0,1,2].map(()=>new T.Mesh(plane,burn(wave,0xffffff)));
    anchor.add(this.blades,this.petals,this.flares,...this.shock);
  }

  draw(kind:Gesture,p:number,sx:number,tx:number,tone:T.Color,ice:T.Color){
    const {blades,petals,shock,flares,transform:o}=this;
    const smooth=(x:number,a:number,b:number)=>T.MathUtils.smoothstep(x,a,b);
    const gate=(a:number,b:number,c:number,d:number)=>smooth(p,a,b)*(1-smooth(p,c,d));
    const burst=gate(.365,.49,.54,.965),rise=gate(.055,.227,.62,.95);
    const casting=gate(.036,.172,.27,.578);
    const earth=kind==='fist',steel=kind==='sword',fire=kind==='fire',storm=kind==='storm',heal=kind==='heal',guard=kind==='guard';
    const center=heal||guard?sx:tx;
    const travel=smooth(p,.196,.455);
    const fireX=T.MathUtils.lerp(sx,center,travel);

    blades.visible=steel&&p<.81;
    if(blades.visible){
      blades.material.opacity=rise*.91;
      for(let i=0;i<9;i++){
        const slot=i-4,fly=smooth(p,.286+Math.abs(slot)*.041,.5+Math.abs(slot)*.042);
        o.position.set(
          T.MathUtils.lerp(sx-.37-Math.abs(slot)*.18,tx+.65,fly),
          T.MathUtils.lerp(2.78-.126*slot*slot,1.12+slot*.12,fly),
          T.MathUtils.lerp(-.96+slot*.228,slot*.093,fly)
        );
        const scale=gate(.045+i*.006,.243,.44+Math.abs(slot)*.043,.59+Math.abs(slot)*.042);
        o.rotation.set(.22+slot*.18,slot*.031,.243*slot+.75-.99*fly);
        o.scale.set(1.72*scale,.995*scale,.92);
        o.updateMatrix();blades.setMatrixAt(i,o.matrix);
      }
      blades.instanceMatrix.needsUpdate=true;
    }

    shock.forEach((ring,j)=>{
      const f=smooth(p,.276+.072*j,.777+.067*j);
      const shield=guard||earth;
      const size=heal?1+3*f:shield?1.9+f*1.37:.3+f*(6.7-.46*j);
      ring.position.set(guard?sx+1.13-j*.125:earth?tx-.142-j*.072:center,shield?1.12:.047+j*.014,0);
      ring.rotation.set(shield?0:-pi*.5,shield?(j%2?.79:1.18):0,p*(j%2?1:-1));
      ring.material.color.copy(j===0?ice:tone);
      ring.material.opacity=(guard?rise:burst)*(.84-.16*j)*(1-f*.79);
      ring.scale.setScalar(size);
    });

    petals.visible=(fire||heal||guard||storm||earth);
    if(petals.visible){
      petals.material.opacity=fire?.94*rise:heal?.87*rise:.6*burst;
      petals.material.color.copy(fire?new T.Color(0xff7425):tone);
      petals.count=fire?90:heal?52:32;
      for(let i=0;i<petals.count;i++){
        const n=(i*.6180339887)%1,angle=n*2*pi+p*(fire?5.3:1.87);
        if(fire){
          const q=(n+p*1.48)%1;
          const r=.21+.56*q+1.11*burst;
          const height=.96+.79*Math.sin(i*2.57);
          o.position.set(
            fireX+Math.cos(angle)*r-(1-burst)*q*1.91,
            (1-burst)*(1.29+Math.sin(angle)*r)+burst*(.4+q*height),
            Math.sin(angle)*r
          );
          o.rotation.set(angle*.3,angle*.45,burst*(1.5+Math.sin(i)*.32)+(1-burst)*Math.sin(i)*.34);
          o.scale.set((1.9-.74*q)*height,.205+.32*(1-q),.6);
        }else if(heal){
          const strata=i%2;
          const r=(.914+.17*strata)*(1+.17*Math.sin(p*5+i));
          const rotation=angle+strata*.39;
          o.position.set(sx+Math.cos(rotation)*r,.15+strata*.26+.4*Math.sin(pi*p),Math.sin(rotation)*r);
          o.rotation.set(0,-rotation,.61+.56*strata+.21*Math.sin(p*6.3),'YXZ');
          o.scale.set(1.84*rise,.49*rise,1);
        }else{
          const q=(p*1.065+n)%1;
          const r=.78+q*.65;
          if(guard||earth){
            o.position.set(guard?sx+1.04:tx-.115,1.08+r*.87*Math.sin(angle),r*Math.cos(angle));
            o.rotation.set(angle-.62,-.41,1.57);
          }else{
            o.position.set(tx+Math.cos(angle)*r,.27+q*2.58,Math.sin(angle)*r);
            o.rotation.set(0,angle,pi*.46);
          }
          o.scale.set(storm?2.1:.75,storm?.22:.1,1);
        }
        o.updateMatrix();petals.setMatrixAt(i,o.matrix);
      }
      petals.instanceMatrix.needsUpdate=true;
    }

    flares.material.color.copy(fire?new T.Color(0xffb142):ice);
    flares.material.opacity=burst*.76+casting*.28;
    for(let i=0;i<flares.count;i++){
      const n=i/flares.count;
      const length=(i%3===0?1.59:.65)+Math.sin(i*2.782)*.43;
      const theta=2*pi*n;
      const radius=(.356+.842*burst)*length;
      const x=T.MathUtils.lerp(sx,center,travel);
      o.position.set(x+Math.cos(theta)*radius,1.16+Math.sin(theta)*radius,Math.sin(i*2.981)*.63);
      o.rotation.set(0,Math.sin(i)*.94,theta);
      o.scale.set((.44+.98*burst)*length,.047+.056*n,.02);
      o.updateMatrix();
      flares.setMatrixAt(i,o.matrix);
    }
    flares.instanceMatrix.needsUpdate=true;
  }
}
