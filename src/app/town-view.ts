import * as T from 'three';
import {TownArt} from './town-art';
import {Fighter} from './battle-fighter';
import {disposeScene,canvasMap,mesh,v} from './battle-geometry';
import {Streets,distance} from './roads';
import type {Point} from './town-layout';
import {resident} from './wander';

const lift=(p:Point,h=0)=>v(p.x,h,p.z);
const up=v(0,1,0);
export class TownView {
  private scene=new T.Scene();
  private camera=new T.OrthographicCamera(-12,12,7,-7,.1,110);
  private art:TownArt;
  private hero:Fighter;
  private equipped:string;
  private cast:Fighter[]=[];
  private renderer:T.WebGLRenderer;
  private dots:T.InstancedMesh;
  private destination:T.Mesh;
  private aspect=1;
  private cull=new T.Vector3();
  private shadow:T.MeshBasicMaterial;
  private guide:T.Group;
  constructor(private canvas:HTMLCanvasElement, private roads:Streets,context:WebGL2RenderingContext){
    this.renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:false});
    this.renderer.shadowMap.enabled=true;
    this.renderer.shadowMap.type=T.PCFShadowMap;
    const p=roads.player;
    this.art=new TownArt(this.scene,p.region);
    this.shadow=new T.MeshBasicMaterial({
      map:canvasMap(64,ctx=>{
        const g=ctx.createRadialGradient(32,32,0,32,32,32);
        g.addColorStop(0,'rgba(15,6,5,.84)');g.addColorStop(1,'rgba(18,8,1,0)');
        ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
      }),transparent:true,depthWrite:false
    });
    this.equipped=p.weapon+'/'+p.armor;
    this.hero=this.makeActor(-1);
    this.cast=roads.map.sites.map((pos,i)=>{
      const npc=this.makeActor(i);
      npc.root.position.copy(lift(pos));
      npc.root.rotation.y=i===5?Math.PI:i===0?.8:-.3;
      return npc;
    });
    for(const obj of roads.places)if(obj.chest)this.art.addChest(obj.site);
    const mat=new T.MeshBasicMaterial({color:0xffce77,transparent:true,opacity:.88,side:T.DoubleSide,depthWrite:false});
    this.dots=new T.InstancedMesh(new T.CircleGeometry(.072,9).rotateX(-Math.PI/2),mat,160);
    this.dots.frustumCulled=false;this.dots.count=0;
    this.scene.add(this.dots);
    this.destination=mesh(this.scene,new T.RingGeometry(.29,.36,40),mat);
    this.destination.rotation.x=-Math.PI/2;
    this.guide=new T.Group();this.scene.add(this.guide);
    const ring=mesh(this.guide,new T.RingGeometry(.59,.625,48),mat);
    ring.rotation.x=-Math.PI/2;
    const mark=mesh(this.guide,new T.RingGeometry(.54,.55,48),mat);
    mark.rotation.x=-Math.PI/2;
  }
  private makeActor(site:number){
    const p=this.roads.player;
    const npc=site<0?-1:resident(p.region,site,p.chapter).npc;
    const actor=new Fighter(this.scene,site<0?p:{face:0,hair:site%3,gear:0,robe:(site+1)%4,npc},false,false,p.chapter);
    const shade=mesh(actor.root,new T.PlaneGeometry(1.86,1.31),this.shadow,0,.045,.02);
    shade.rotation.x=-Math.PI/2;
    // The town bakes static shadows. Moving characters use their own contact shadows.
    actor.root.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=false;});
    return actor;
  }
  removeChest(site:number){this.art.removeChest(site);}
  resize(width:number,height:number,quality:number){
    const factor=Math.min(window.devicePixelRatio||1,quality/height,quality*16/9/width);
    this.renderer.setSize(Math.round(width*factor),Math.round(height*factor),false);
    this.aspect=width/height;
  }
  project(p:Point,h:number){
    const screen=lift(p,h).project(this.camera);
    return {x:(screen.x+1)/2,y:(1-screen.y)/2};
  }
  at(u:number,v:number){
    const ray=new T.Raycaster();
    ray.setFromCamera(new T.Vector2(u*2-1,1-2*v),this.camera);
    const point=ray.ray.intersectPlane(new T.Plane(up,0),new T.Vector3());
    return point?{x:point.x,z:point.z}:undefined;
  }
  render(t:number,azimuth:number,zoom:number){
    const road=this.roads,pos=road.pos,cam=this.camera;
    const height=Math.max(12.8,12/this.aspect)*zoom;
    const hw=height*this.aspect*.5;
    cam.left=-hw;cam.right=hw;cam.top=height*.5;cam.bottom=-cam.top;
    cam.position.set(pos.x+31*Math.sin(azimuth),24.35,pos.z+31*Math.cos(azimuth));
    cam.lookAt(pos.x,.65,pos.z);cam.updateProjectionMatrix();cam.updateMatrixWorld();
    this.art.update(t,pos.x,pos.z,azimuth);
    const gear=road.player.weapon+'/'+road.player.armor;
    if(gear!==this.equipped){
      this.equipped=gear;
      const old=this.hero.root;
      this.hero=this.makeActor(-1);
      this.hero.root.rotation.y=old.rotation.y;
      old.removeFromParent();
      for(const child of [...old.children])if(child instanceof T.Mesh&&child.material===this.shadow){
        child.removeFromParent();child.geometry.dispose();
      }
      disposeScene(old);
    }
    this.hero.root.position.set(pos.x,.025,pos.z);
    const yaw=this.hero.root.rotation.y;
    this.hero.root.rotation.y=yaw+Math.atan2(Math.sin(road.angle-yaw),Math.cos(road.angle-yaw))*.42;
    this.hero.walk(t,road.moving);
    this.guide.position.set(pos.x,.065,pos.z);
    for(const [i,npc] of this.cast.entries()){
      const point=road.map.sites[i];
      this.cull.copy(npc.root.position);this.cull.y=1;this.cull.project(cam);
      npc.root.visible=Math.abs(this.cull.x)<1.18&&Math.abs(this.cull.y)<1.28;
      if(!npc.root.visible)continue;
      if(distance(pos,point)<4)npc.root.rotation.y=Math.atan2(pos.x-point.x,pos.z-point.z);
      npc.walk(t+i*1.617,false);
    }
    let last=pos,count=0;
    const matrix=new T.Matrix4();
    for(const next of road.route){
      const len=distance(last,next);
      for(let n=.44;n<len&&count<160;n+=.54){
        matrix.makeTranslation(last.x+(next.x-last.x)*n/len,.108,last.z+(next.z-last.z)*n/len);
        this.dots.setMatrixAt(count++,matrix);
      }
      last=next;
    }
    this.dots.count=count;this.dots.instanceMatrix.needsUpdate=true;
    this.destination.visible=!!road.route.length;
    this.destination.position.set(last.x,.11,last.z);
    this.destination.scale.setScalar(1+.17*Math.sin(t*6));
    this.renderer.render(this.scene,cam);
  }
  dispose(){
    this.art.dispose();
    this.dots.dispose();
    disposeScene(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
