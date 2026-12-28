import * as T from 'three';
import {pi,v,type Section,type XYZ} from './battle-geometry';

export const enum Tile { Face, Silk, Hair, Embroidery, Plain }
type Point=[number,number,number,number?,number?,number?];

// 一個關節只繪製一次。串接橢圓切面、布料和弧線時，共用色彩與材質圖集。
export class Tailor {
  private p:number[]=[];
  private indices:number[]=[];
  private uv:number[]=[];
  private colors:number[]=[];

  constructor(private group:T.Group,private mat:T.Material){}

  surface(color:number,tile:Tile,cols:number,rows:number,fn:(u:number,t:number)=>Point) {
    const c=new T.Color(color);
    const ox=tile%2===1?.5:0,oy=tile>=2?.5:0;
    const start=this.p.length/3;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,t=j/rows;
      const [x,y,z,s=u,r=t,light=1]=fn(u,t);
      this.p.push(x,y,z);
      this.colors.push(c.r*light,c.g*light,c.b*light);
      if(tile===Tile.Plain)this.uv.push(.75,.015);
      else this.uv.push(ox+.012+T.MathUtils.clamp(s,0,1)*.476,1-oy-.012-T.MathUtils.clamp(r,0,1)*(tile===Tile.Embroidery?.434:.476));
      const k=start+j*(cols+1)+i;
      if(i&&j)this.indices.push(k-cols-2,k-cols-1,k, k-cols-2,k,k-1);
    }
  }
  shape(color:number,sections:Section[],fold=0,steps=20,tile=Tile.Plain){
    this.surface(color,tile,steps,sections.length-1,(u,t)=>{
      const [y,w,d,x=0,z=0]=sections[Math.round(t*(sections.length-1))];
      const a=(u-.5)*pi*2;
      const ripple=.62*Math.sin(7*a+2.1*t)+.26*Math.sin(13*a+1.3*t)+.12*Math.sin(3*a-3.4*t);
      const wave=1+fold*ripple;
      return [x+w*wave*Math.sin(a),y,z+d*wave*Math.cos(a),u,1-t,1+fold*ripple*2.8];
    });
  }

  oval(color:number,x:number,y:number,z:number,w:number,h:number,d:number,tile=Tile.Plain,steps=12) {
    this.surface(color,tile,steps,Math.max(5,Math.round(steps*.55)),(u,t)=>{
      const a=(u-.5)*2*pi,b=t*pi;
      return [x+w*Math.sin(b)*Math.sin(a),y-h*Math.cos(b),z+d*Math.sin(b)*Math.cos(a),u,1-t];
    });
  }

  // 橢圓截面沿曲線擠出，可用於刻紋、衣領和髮束。
  rope(color:number,points:XYZ[],width:number|number[],depth=1,steps=8,sides=5,tile=Tile.Plain,guide:XYZ=[0,0,1]){
    const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>v(x,y,z)));
    const size=(t:number)=>{
      if(typeof width==='number')return width;
      const k=t*(width.length-1),i=Math.floor(k);
      return T.MathUtils.lerp(width[i],width[i+1]??width[i],k-i);
    };
    const up=v(...guide);
    const frames=Array.from({length:steps+1},(_,i)=>{
      const t=i/steps,dir=curve.getTangent(t),x=up.clone().cross(dir);
      if(x.lengthSq()<1e-5)x.set(1,0,0);
      x.normalize();
      const y=dir.clone().cross(x).normalize();
      return {p:curve.getPoint(t),x:x.multiplyScalar(size(t)),y:y.multiplyScalar(depth*size(t))};
    });
    this.surface(color,tile,sides,steps,(u,t)=>{
      const {x,y,p}=frames[Math.round(steps*t)];
      const a=u*pi*2,cos=Math.cos(a),sin=Math.sin(a);
      return [p.x+x.x*cos+y.x*sin,p.y+x.y*cos+y.y*sin,p.z+x.z*cos+y.z*sin,u,t];
    });
  }

  finish(){
    if(!this.indices.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));
    g.setIndex(this.indices);g.computeVertexNormals();
    const obj=new T.Mesh(g,this.mat);
    this.group.add(obj);
    return obj;
  }
}
