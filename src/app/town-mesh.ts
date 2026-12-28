import * as T from 'three';

export type XYZ = [number, number, number];
export type Finish = 'solid'|'glow'|'plaster'|'timber'|'stone'|'slate'|'paving'|'window'|'shop'|'door'|'leaf'|'cherry'|'grass'|'bamboo'|'shade'|'halo'|'signs';
export const TAU = Math.PI * 2;
export const {sin,cos} = Math;

class Batch {
  p:number[]=[];
  uv:number[]=[];
  color:number[]=[];
  idx:number[]=[];
  push(p:XYZ, c:T.Color,u:number,v:number){
    this.p.push(...p);this.uv.push(u,v);this.color.push(c.r,c.g,c.b);
  }
  toMesh(mat:T.Material) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(this.color,3));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    const obj=new T.Mesh(g,mat);
    obj.castShadow=obj.receiveShadow=mat instanceof T.MeshLambertMaterial;
    return obj;
  }
}

/** 以材質分批合併固定幾何，保留每個面獨立的紋理座標與頂點色。 */
export class Brush {
  private x=0;
  private z=0;
  private s=0;
  private c=1;
  private batches=new Map<Finish,Batch>();
  private colors=new Map<number,T.Color>();
  private randomSeed:number;

  constructor(private materials:Record<Finish,T.Material>, seed=433){
    this.randomSeed=seed;
  }
  rnd=()=>((this.randomSeed=Math.imul(this.randomSeed,1664525)+1013904223)>>>0)/4294967296;
  private batch(name:Finish){
    let batch=this.batches.get(name);
    if(!batch){batch=new Batch();this.batches.set(name,batch);}
    return batch;
  }
  private tint(hex:number){
    let c=this.colors.get(hex);
    if(!c){c=new T.Color(hex);this.colors.set(hex,c);}
    return c;
  }
  flush(parent:T.Object3D){
    for(const [name,b] of this.batches){
      const obj=b.toMesh(this.materials[name]);
      obj.name='town-'+name;
      parent.add(obj);
    }
    this.batches.clear();
  }
  origin(x=0,z=0,angle=0){
    this.x=x;this.z=z;this.c=cos(angle);this.s=sin(angle);
  }
  at(x:number,y:number,z:number):XYZ{
    return [this.x+this.c*x+this.s*z,y,this.z+this.c*z-this.s*x];
  }
  quad(a:XYZ,b:XYZ,c:XYZ,d:XYZ,hex:number,kind:Finish='solid',u=1,v=1,dx=0,dy=0) {
    const m=this.batch(kind), tint=this.tint(hex);
    const index=m.p.length/3;
    m.push(this.at(...a),tint,dx,dy);
    m.push(this.at(...b),tint,dx+u,dy);
    m.push(this.at(...c),tint,dx+u,dy+v);
    m.push(this.at(...d),tint,dx,dy+v);
    m.idx.push(index,index+1,index+2,index,index+2,index+3);
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,hex:number,kind:Finish='solid',scale=0) {
    const a=x-w/2,b=x+w/2,c=y-h/2,e=y+h/2,f=z-d/2,g=z+d/2;
    const u=scale*w||1,v=scale*h||1,t=scale*d||1;
    this.quad([a,c,g],[b,c,g],[b,e,g],[a,e,g],hex,kind,u,v);
    this.quad([b,c,f],[a,c,f],[a,e,f],[b,e,f],hex,kind,u,v);
    this.quad([b,c,g],[b,c,f],[b,e,f],[b,e,g],hex,kind,t,v);
    this.quad([a,c,f],[a,c,g],[a,e,g],[a,e,f],hex,kind,t,v);
    this.quad([a,e,g],[b,e,g],[b,e,f],[a,e,f],hex,kind,u,t);
    this.quad([a,c,f],[b,c,f],[b,c,g],[a,c,g],hex,kind,u,t);
  }
  flat(x:number,y:number,z:number,w:number,d:number,hex:number,kind:Finish,u=1,v=1) {
    this.quad([x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2],hex,kind,u,v);
  }
  panel(x:number,y:number,z:number,w:number,h:number,hex:number,kind:Finish,angle=0,u=1,v=1,dx=0,dy=0) {
    const a=cos(angle)*w/2,b=sin(angle)*w/2;
    this.quad([x-a,y-h/2,z-b],[x+a,y-h/2,z+b],[x+a,y+h/2,z+b],[x-a,y+h/2,z-b],hex,kind,u,v,dx,dy);
  }
  beam(a:XYZ,b:XYZ,r:number,hex:number,tip=r,sides=6,finish:Finish='solid') {
    const start=new T.Vector3(...a),axis=new T.Vector3(...b).sub(start).normalize();
    const x=new T.Vector3(0,1,0);
    if(Math.abs(axis.y)>.97)x.set(0,0,1);
    x.cross(axis).normalize();
    const y=axis.clone().cross(x);
    const m=this.batch(finish),tint=this.tint(hex),mark=m.p.length/3;
    for(let i=0;i<=sides;i++){
      const u=i/sides,co=cos(u*TAU),si=sin(u*TAU);
      const vx=x.x*co+y.x*si,vy=x.y*co+y.y*si,vz=x.z*co+y.z*si;
      m.push(this.at(a[0]+r*vx,a[1]+r*vy,a[2]+r*vz),tint,u,0);
      m.push(this.at(b[0]+tip*vx,b[1]+tip*vy,b[2]+tip*vz),tint,u,1);
      if(i){const l=mark+i*2;m.idx.push(l-2,l,l+1,l-2,l+1,l-1);}
    }
  }
  bulb(x:number,y:number,z:number,rx:number,ry:number,rz:number,hex:number,kind:Finish='solid',n=8,rings=5) {
    const m=this.batch(kind),tint=this.tint(hex);
    for(let i=0;i<=rings;i++){
      const f=i/rings, r=sin(Math.PI*f),h=y-ry*cos(f*Math.PI);
      for(let j=0;j<=n;j++){
        const l=m.p.length/3,phi=j/n*TAU;
        m.push(this.at(x+rx*r*cos(phi),h,z-rz*r*sin(phi)),tint,j/n,f);
        if(i&&j)m.idx.push(l-n-2,l-n-1,l,l-n-2,l,l-1);
      }
    }
  }
}
