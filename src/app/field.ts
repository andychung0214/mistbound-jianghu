import {AfterViewInit,ChangeDetectorRef,Component,ElementRef,EventEmitter,Input,OnDestroy,Output,ViewChild,inject} from '@angular/core';
import {Icon} from './icon';
import type {Save} from './engine';
import {regions} from './story';
import {resident} from './wander';
import {distance,Streets,type Landmark} from './roads';
import type {Point} from './town-layout';
import type {TownView} from './town-view';

@Component({
  selector:'game-field',
  imports:[Icon],
  templateUrl:'./field.html',
  styleUrl:'./field.scss',
})
export class FieldComponent implements AfterViewInit, OnDestroy {
  @Input({required:true}) player!:Save;
  @Input() paused=false;
  @Input() quality=1080;
  @Input() main=-1;
  @Input() side=-1;
  @Input() errands:number[]=[];
  @Output() meet=new EventEmitter<Landmark>();
  @Output() loaded=new EventEmitter<void>();
  @Output() local=new EventEmitter<void>();
  @Output() message=new EventEmitter<string>();
  @Output() save=new EventEmitter<void>();
  @Output() travel=new EventEmitter<number>();
  @ViewChild('land') land!:ElementRef<HTMLCanvasElement>;
  @ViewChild('mini') mini!:ElementRef<HTMLCanvasElement>;
  private host:ElementRef<HTMLElement>=inject(ElementRef);
  private cd=inject(ChangeDetectorRef);
  private renderer?:TownView;
  private resize?:ResizeObserver;
  private events=new AbortController();
  private frame=0;
  private keys=new Set<string>();
  private drag?:{x:number;y:number;pointer:number};
  private stick={x:0,y:0};
  private angle=Math.PI/4;
  private targetAngle=this.angle;
  private zoom=1;
  private targetZoom=1;
  private width=1;
  private height=1;
  private scale=0;
  private dirty=true;
  private lastDraw=0;
  private wasMoving=false;
  private prev=0;
  private lastMini=0;
  private locked=false;
  readonly regions=regions;
  ready=false;
  flat=false;
  roads!:Streets;
  nearby?:Landmark;
  exit=-1;
  destination='';
  names:string[]=[];
  async ngAfterViewInit(){
    const p=this.player;
    this.roads=new Streets(p);
    this.names=this.roads.map.sites.map((_,i)=>resident(p.region,i,p.chapter).name);
    const canvas=this.land.nativeElement;
    const parent=this.host.nativeElement;
    try{
      const {TownView}=await import('./town-view');
      if(this.events.signal.aborted)return;
      const context=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
      if(context)this.renderer=new TownView(canvas,this.roads,context);
      else this.flat=true;
    }catch(error){
      console.error('城鎮無法載入',error);
      this.flat=true;
    }
    if(this.events.signal.aborted)return;
    this.resize=new ResizeObserver(()=>this.fit());
    this.resize.observe(parent);this.fit();
    const {signal}=this.events;
    window.addEventListener('keydown',event=>{
      if(this.paused||event.ctrlKey||event.altKey||event.metaKey||event.target instanceof HTMLInputElement)return;
      if(['KeyA','KeyS','KeyD','KeyW','ArrowLeft','ArrowRight','ArrowDown','ArrowUp','ShiftLeft','ShiftRight'].includes(event.code)){
        this.keys.add(event.code);event.preventDefault();
      }
      if(event.repeat)return;
      if(event.code==='KeyE')this.action();
      if(event.code==='KeyQ')this.rotate(-1);
      if(event.code==='KeyR')this.rotate(1);
    },{signal});
    window.addEventListener('keyup',ev=>this.keys.delete(ev.code),{signal});
    window.addEventListener('blur',()=>this.reset(),{signal});
    window.addEventListener('pagehide',()=>this.save.emit(),{signal});
    canvas.addEventListener('wheel',ev=>{ev.preventDefault();this.magnify(Math.sign(ev.deltaY));},{passive:false,signal});
    canvas.addEventListener('pointerdown',ev=>{
      if(this.paused||ev.button!==0)return;
      this.drag={x:ev.clientX,y:ev.clientY,pointer:ev.pointerId};
      canvas.setPointerCapture(ev.pointerId);
    },{signal});
    canvas.addEventListener('pointermove',ev=>{
      if(!this.drag||ev.pointerId!==this.drag.pointer)return;
      const dx=ev.clientX-this.drag.x,dy=ev.clientY-this.drag.y;
      if(Math.hypot(dx,dy)>9)this.stick={x:dx,y:dy};
      const pad=parent.querySelector<HTMLElement>('.pad')!;
      if(this.stick.x||this.stick.y){
        pad.style.cssText='display:grid;left:'+this.drag.x+'px;top:'+this.drag.y+'px';
        const scale=Math.min(1,34/Math.hypot(dx,dy));
        pad.firstElementChild!.setAttribute('style','translate:'+dx*scale+'px '+dy*scale+'px');
      }
    },{signal});
    canvas.addEventListener('pointerup',ev=>{
      if(!this.drag||ev.pointerId!==this.drag.pointer)return;
      if(!this.paused&&!this.stick.x&&!this.stick.y)this.tap(ev.offsetX/this.width,ev.offsetY/this.height);
      this.release();
    },{signal});
    canvas.addEventListener('pointercancel',()=>this.release(),{signal});
    this.ready=true;
    this.cd.detectChanges();this.loaded.emit();
    this.frame=requestAnimationFrame(this.loop);
  }
  private release(){
    this.drag=undefined;this.stick={x:0,y:0};
    this.host.nativeElement.querySelector<HTMLElement>('.pad')!.style.display='none';
  }
  private reset(){
    this.keys.clear();this.release();this.roads.cancel();this.destination='';
    this.dirty=true;this.cd.markForCheck();
  }
  private fit(){
    const el=this.host.nativeElement;
    this.width=el.clientWidth||1;this.height=el.clientHeight||1;
    this.scale=this.quality;
    this.renderer?.resize(this.width,this.height,this.scale);
    if(this.flat){this.land.nativeElement.width=this.width;this.land.nativeElement.height=this.height;}
    this.dirty=true;
  }
  private project(p:Point,h:number){
    if(this.renderer)return this.renderer.project(p,h);
    return {x:(p.x+23)/46,y:(p.z+23)/46-h*14/this.height};
  }
  private tap(u:number,v:number){
    const landmark=this.roads.places.find(o=>{
      const head=this.project(o,o.chest?.95:2.13),feet=this.project(o,0);
      return Math.abs(u-head.x)*this.width<Math.max(19,(feet.y-head.y)*this.height*.32)&&v>head.y-.02&&v<feet.y+.02;
    });
    if(landmark){this.to(landmark.site,landmark.chest);return;}
    const pos=this.renderer?.at(u,v)??{x:u*46-23,z:v*46-23};
    this.roads.go(pos);this.destination='';this.dirty=true;this.cd.markForCheck();
  }
  openChest(site:number){
    this.renderer?.removeChest(site);
    const objs=this.roads.places;
    const index=objs.findIndex(o=>o.chest&&o.site===site);
    if(index!==-1)objs.splice(index,1);
    this.nearby=undefined;this.dirty=true;
  }
  rotate(dir:number){this.targetAngle+=dir*Math.PI/2;}
  magnify(dir:number){this.targetZoom=Math.max(.58,Math.min(1.6,this.targetZoom+dir*.16));}
  stop(){this.reset();this.save.emit();}
  action(){
    if(this.nearby)this.interact(this.nearby);
    else if(this.exit!==-1)this.travel.emit(this.exit);
    else this.message.emit('靠近人物或寶箱後再互動');
  }
  to(site:number,chest=false){
    const o=this.roads.places.find(p=>p.site===site&&p.chest===chest);
    if(!o)return;
    if(this.roads.near(o)){this.interact(o);return;}
    if(!this.roads.go(o,o)){this.message.emit('此處無法通行');return;}
    this.destination=regions[this.player.region].sites[site]+(chest?' · 寶箱':'');
    this.cd.markForCheck();
  }
  private interact(o:Landmark){
    if(!this.roads.near(o))return;
    this.reset();this.meet.emit(o);
  }
  private loop=(now:number)=>{
    this.frame=requestAnimationFrame(this.loop);
    const dt=Math.min(.35,(now-this.prev)/1000);
    this.prev=now;
    if(this.paused||document.hidden){
      if(!this.locked){this.reset();this.locked=true;}
      return;
    }
    if(this.locked){this.locked=false;this.dirty=true;}
    if(this.quality!==this.scale)this.fit();
    const roads=this.roads;
    const held=(a:string,b:string)=>+(this.keys.has(a)||this.keys.has(b));
    const dx=this.stick.x||held('KeyD','ArrowRight')-held('KeyA','ArrowLeft');
    const dy=this.stick.y||held('KeyS','ArrowDown')-held('KeyW','ArrowUp');
    if((dx||dy)&&this.destination){this.destination='';this.cd.markForCheck();}
    const animating=Math.abs(this.angle-this.targetAngle)>.001||Math.abs(this.zoom-this.targetZoom)>.001;
    const lerp=Math.min(1,dt*10);
    this.angle+=(this.targetAngle-this.angle)*lerp;this.zoom+=(this.targetZoom-this.zoom)*lerp;
    const cos=Math.cos(this.flat?0:this.angle),sin=Math.sin(this.flat?0:this.angle);
    const hit=roads.update(dt,dx*cos+dy*sin,-dx*sin+dy*cos,!!roads.route.length||!!held('ShiftLeft','ShiftRight')||Math.hypot(dx,dy)>55);
    const near=roads.nearest();
    const nextRegion=roads.pos.z<-20.2?1:roads.pos.z>20.2?-1:0;
    const exit=nextRegion?(this.player.region+nextRegion+12)%12:-1;
    if(this.nearby!==near||exit!==this.exit){
      this.nearby=near;this.exit=exit;
      this.cd.markForCheck();
    }
    if(this.wasMoving&&!roads.moving)this.save.emit();
    this.wasMoving=roads.moving;
    if(hit){this.interact(hit);return;}
    if(!this.dirty&&!animating&&!roads.moving&&now-this.lastDraw<65)return;
    this.lastDraw=now;
    this.renderer?.render(now/1000,this.angle,this.zoom);
    if(this.flat)this.chart(this.land.nativeElement,true);
    if(this.dirty||now-this.lastMini>70){this.chart(this.mini.nativeElement,false);this.lastMini=now;}
    this.positionLabels();
    this.dirty=false;
  };
  private positionLabels(){
    const placed:{x:number;y:number}[]=[];
    const nodes=Array.from(this.host.nativeElement.querySelectorAll<HTMLButtonElement>('.pin'));
    const score=(o:Landmark)=>!o.chest&&o.site===this.main?-1:distance(this.roads.pos,o);
    for(const o of [...this.roads.places].sort((a,b)=>score(a)-score(b))){
      const node=nodes[this.roads.places.indexOf(o)];
      if(!node)continue;
      const point=this.project(o,o.chest?1.25:2.32);
      let x=point.x*this.width,y=point.y*this.height;
      const visible=point.x>.035&&point.x<.965&&point.y>.067&&point.y<.88;
      node.hidden=!visible;
      if(!visible)continue;
      const half=node.offsetWidth/2;
      x=Math.min(this.width-half-5,Math.max(half+5,x));
      if(this.width<620&&y<115)y=115;
      for(const p of placed){
        if(Math.abs(x-p.x)<half+46&&Math.abs(y-p.y)<38)y+=42;
      }
      node.style.left=x+'px';node.style.top=y+'px';
      placed.push({x,y});
    }
  }
  private chart(canvas:HTMLCanvasElement,large:boolean){
    const ctx=canvas.getContext('2d');
    if(!ctx)return;
    const road=this.roads,pos=road.pos;
    const w=canvas.width,h=canvas.height;
    ctx.save();ctx.setTransform(w/46,0,0,h/46,w/2,h/2);
    ctx.fillStyle=large?'#76664b':'#9a8564';ctx.fillRect(-23,-23,46,46);
    ctx.fillStyle='#e1cca4';ctx.fillRect(-22,-22,44,44);
    for(const o of road.map.obstacles){
      ctx.fillStyle=o.z===8.1?'#3e767a':o.w>5?'#7c6049':'#967859';
      ctx.fillRect(o.x-o.w/2,o.z-o.d/2,o.w,o.d);
    }
    const dot=(p:Point,color:string,r:number)=>{
      ctx.beginPath();ctx.arc(p.x,p.z,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
      ctx.lineWidth=.2;ctx.strokeStyle='#20190f';ctx.stroke();
    };
    for(const o of road.places)dot(o,o.chest?'#e58b1d':o.site===this.main?'#ab2019':this.errands.includes(o.site)?'#4d459a':'#285347',o.chest?.74:1.2);
    if(road.route.length){
      ctx.beginPath();ctx.moveTo(pos.x,pos.z);
      road.route.forEach(p=>ctx.lineTo(p.x,p.z));
      ctx.strokeStyle='#a94821';ctx.lineWidth=.57;ctx.stroke();
    }
    ctx.translate(pos.x,pos.z);
    ctx.rotate(-road.angle);ctx.beginPath();ctx.moveTo(0,2.25);ctx.lineTo(-1.55,-1.48);ctx.lineTo(0,-.95);ctx.lineTo(1.55,-1.48);ctx.closePath();
    ctx.fillStyle='#ffffff';ctx.strokeStyle='#082e30';ctx.lineWidth=.55;ctx.fill();ctx.stroke();
    ctx.restore();
  }
  ngOnDestroy(){
    this.events.abort();cancelAnimationFrame(this.frame);this.resize?.disconnect();
    this.renderer?.dispose();
  }
}
