import * as T from 'three';
import { Court, hazeMap } from './battle-court';
import { Effects } from './battle-effects';
import { Fighter, type Costume, type Gesture } from './battle-fighter';
import { disposeScene, mesh, pi, group, box, paint, batch, v } from './battle-geometry';
import { BoardView, centers, WIDTH, type Board, type Side } from './tactical-board';

export type {Board} from './tactical-board';

interface ArenaConfig extends Costume {
  chapter?: number;
  region: number;
  boss: boolean;
  quality: number;
}
const defensive = (kind:Gesture)=>kind==='guard'||kind==='heal';

function stoneBollard() {
  const post=new T.Group();
  const basalt=paint(0x283438), granite=paint(0x696c64), brass=paint(0xc29a58);
  const iron=paint(0x15262a);
  box(post,basalt,0,.065,0,1.28,.13,1.28);
  box(post,granite,0,.19,0,1.16,.15,1.16);
  box(post,brass,0,.273,0,1.11,.026,1.11);
  for(let s=0;s<4;s++){
    const piece=group(post);
    piece.rotation.y=s*pi/2;
    box(piece,granite,0,.482,.444,.941,.409,.092);
    box(piece,iron,0,.482,.499,.695,.282,.024);
    for(const sign of [-1,1]){
      const strut=box(piece,brass,.16*sign,.48,.515,.043,.196,.024);
      strut.rotation.z=.62*sign;
    }
  }
  box(post,brass,0,.696,0,1.069,.026,1.069);
  box(post,basalt,0,.75,0,1.142,.104,1.142);
  box(post,granite,0,.831,0,.951,.068,.951);
  const diamond=box(post,brass,0,.876,0,.485,.032,.485);
  diamond.rotation.y=pi/4;
  const inner=box(post,basalt,0,.902,0,.376,.026,.376);
  inner.rotation.y=pi/4;
  for(const s of [-1,1])box(post,brass,0,.923,0,.34,.018,.048).rotation.y=(pi/4)*s;
  batch(post);
  return post;
}

class Stage {
  private readonly scene = new T.Scene();
  private readonly court: Court;
  private readonly effects: Effects;
  private readonly players: Fighter[]=[];
  private readonly shadows:T.Mesh[]=[];
  private readonly haze=hazeMap();
  private readonly floor:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>;
  private readonly posts:T.Group[]=[];
  private readonly shade:T.MeshBasicMaterial;
  private readonly footLights:T.Mesh[]=[];

  private readonly focusRings:T.Mesh[]=[];
  private readonly floorGlow:T.MeshBasicMaterial;
  private readonly key:T.DirectionalLight;
  private readonly rim:T.DirectionalLight;
  private readonly fill:T.DirectionalLight;

  constructor(private renderer:T.WebGLRenderer, config:ArenaConfig, private view:BoardView) {
    const scene=this.scene;
    // Cool shaded scrim separates the playing surface from each region's illustrated horizon.
    const backdrop=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      transparent:true, depthWrite:false, depthTest:false,
      vertexShader:'varying vec2 uv0; void main(){uv0=uv; gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`varying vec2 uv0;
        void main(){
          float edge=smoothstep(.27,.72,length(uv0-.5));
          float haze=1.-smoothstep(.0,.66,uv0.y);
          gl_FragColor=vec4(mix(vec3(.05,.13,.14),vec3(.016,.053,.07),edge),.16+.29*edge+.32*haze);
        }`
    }));
    backdrop.frustumCulled=false;
    backdrop.renderOrder=-12;
    scene.add(backdrop);
    const climate=config.region%4;
    const mist=[0x8ab9bb,0x98b6a8,0xbacadb,0xdaad89][climate];
    scene.fog=new T.Fog(mist,35.8,52);
    scene.add(new T.HemisphereLight(climate===3?0xffe2bd:0xe7f4ff,0x988171,1.22));
    this.key=new T.DirectionalLight(0xffedd5,2.1);
    this.rim=new T.DirectionalLight(climate===2?0xcfeeff:0xffd8a0,3.36);
    this.fill=new T.DirectionalLight(0x9cdfff,.67);
    scene.add(this.key,this.rim,this.fill);
    this.court=new Court(scene,config.region,this.haze);
    const floor=new T.MeshBasicMaterial({map:view.texture,transparent:true,depthWrite:false});
    this.floor=new T.Mesh(new T.PlaneGeometry(WIDTH,WIDTH),floor);
    this.floor.rotation.x=-pi/2;
    this.floor.position.y=.018;
    this.floor.renderOrder=-3;
    scene.add(this.floor);

    const foeIndex=config.chapter??config.region*8;
    const foe={face:(foeIndex+2)%3,hair:config.boss?0:(foeIndex+2)%3,gear:(foeIndex+1)%3,robe:2};
    this.players=[new Fighter(scene,config,false,false),new Fighter(scene,foe,true,config.boss,foeIndex)];
    this.shade=new T.MeshBasicMaterial({map:this.haze,color:0x051018,transparent:true,opacity:.89,depthWrite:false});
    this.floorGlow=new T.MeshBasicMaterial({map:this.haze,color:0xff8335,transparent:true,opacity:.33,depthWrite:false,blending:T.AdditiveBlending});
    for(let j=0;j<4;j++) {
      const light=mesh(scene,new T.PlaneGeometry(5.45,4.5),this.floorGlow);
      light.position.set((j%2?1:-1)*5.21,.029,(j<2?1:-1)*5.2);
      light.rotation.x=-pi/2;light.renderOrder=-2;
    }
    for(const [i,player] of this.players.entries()){
      const shadow=mesh(scene,new T.PlaneGeometry(2.91,1.635),this.shade);
      shadow.rotation.x=-pi/2;shadow.renderOrder=-1;
      this.shadows.push(shadow);
      for(const s of [-1,1]){
        const contact=mesh(player.root,new T.PlaneGeometry(.76,.642),this.shade,.475*s,.036,.103*s);
        contact.rotation.x=-pi/2;
      }
      const aura=new T.MeshBasicMaterial({map:this.haze,color:i?0xe75632:0x47f6d0,transparent:true,opacity:.57,depthWrite:false,blending:T.AdditiveBlending});
      const light=mesh(scene,new T.PlaneGeometry(2.16,2.16),aura);
      light.rotation.x=-pi/2;
      this.footLights.push(light);
      const disc=mesh(scene,new T.RingGeometry(.714,.753,56),new T.MeshBasicMaterial({color:i?0xff8361:0x9cffe6,transparent:true,depthWrite:false,opacity:.87}));
      disc.rotation.x=-pi/2;
      this.focusRings.push(disc);
    }
    this.effects=new Effects(scene,this.haze);
  }

  update(){
    const blocked=this.view.board.blocked;
    while(this.posts.length<blocked.length){
      const post=this.posts.length?this.posts[0].clone():stoneBollard();
      this.scene.add(post);this.posts.push(post);
    }
    this.posts.forEach((post,i)=>{
      post.visible=i<blocked.length;
      if(post.visible)post.position.copy(centers[blocked[i]]);
    });
  }
  resize(w:number,h:number){
    this.renderer.setSize(w,h,false);
  }
  render(t:number,side:Side,kind:Gesture,p:number) {
    const view=this.view,cam=view.camera;
    const frontAngle=Math.atan2(cam.position.x,cam.position.z);
    this.key.position.set(-3,6,4).applyAxisAngle(T.Object3D.DEFAULT_UP,frontAngle);
    this.rim.position.set(3,4,-6).applyAxisAngle(T.Object3D.DEFAULT_UP,frontAngle);
    this.fill.position.set(2,1,2).applyAxisAngle(T.Object3D.DEFAULT_UP,frontAngle);
    this.court.animate(t,cam,view.zoom);
    this.floor.material.opacity=1-view.zoom*.95;
    const sign=side==='hero'?1:-1;
    this.players.forEach((player,i)=>{
      const current=i===(side==='hero'?0:1);
      const where=view.positions[i];
      player.root.position.copy(where);
      if(view.moving[i]){
        player.root.rotation.y=view.walkingAngles[i];
        player.root.scale.x=player.size;
        player.walk(t,true);
      }else{
        player.root.rotation.y=view.angle+(view.mirror===1?0:pi);
        player.root.scale.x=player.size*view.mirror*(i?-1:1);
        player.pose(t+i*1.624,kind,current?p:0,current?0:view.hit);
      }
      this.shadows[i].position.set(where.x-.091,.031,where.z+.099);
      this.shadows[i].scale.setScalar(1-where.y*.35);
      this.shadows[i].rotation.z=player.root.rotation.y;
      this.footLights[i].position.set(where.x,.03,where.z);
      this.footLights[i].scale.setScalar(1+.12*Math.sin(4*t+i*pi));
      this.footLights[i].visible=p>=1;
      this.focusRings[i].visible=p>=1;
      this.focusRings[i].position.set(where.x,.041,where.z);
    });
    const root=this.effects.anchor;
    root.position.copy(view.pieces[side==='hero'?0:1]);
    root.rotation.y=view.angle;
    root.scale.z=view.mirror;
    this.effects.draw(sign,kind,p,view.near,view.far);
    this.posts.forEach((post,i)=>post.visible=i<view.board.blocked.length&&view.zoom<.56);
    this.renderer.render(this.scene,cam);
  }
  dispose(){
    disposeScene(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

export class Arena {
  private readonly canvas=document.createElement('canvas');
  private readonly observer:ResizeObserver;
  private readonly stage:Stage|PaperStage;
  private readonly view=new BoardView();
  private readonly listeners=new AbortController();
  private animation=0;
  private start=-Infinity;
  private durationMs=850;
  private current:Side='hero';
  private kind:Gesture='sword';
  private pending=true;
  private active=false;
  constructor(host:HTMLElement, config:ArenaConfig, click?:(tile:number)=>void) {
    const canvas=this.canvas;
    canvas.setAttribute('aria-label','戰棋演武場');
    canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:auto;touch-action:manipulation';
    const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});
    this.stage=context?new Stage(new T.WebGLRenderer({canvas,context,alpha:true,antialias:true}),config,this.view):new PaperStage(canvas,config,this.view);
    host.append(canvas);
    const at=(event:MouseEvent)=>{
      const bounds=canvas.getBoundingClientRect();
      return this.view.pick((event.clientX-bounds.left)/bounds.width,(event.clientY-bounds.top)/bounds.height);
    };
    const signal=this.listeners.signal;
    canvas.addEventListener('pointermove',event=>{
      if(this.active||event.pointerType==='touch')return;
      const tile=at(event);
      canvas.style.cursor=tile>=0&&this.view.board.reachable.includes(tile)?'pointer':tile>=0?'crosshair':'default';
      this.view.highlight(tile);
      this.pending=true;
    },{signal});
    canvas.addEventListener('pointerleave',()=>{this.view.highlight(-1);this.pending=true;},{signal});
    canvas.addEventListener('click',event=>{
      if(this.active)return;
      const tile=at(event);
      if(tile>=0)click?.(tile);
    },{signal});
    let last=-Infinity;
    const render=(now:number)=>{
      const phase=Math.min(1,Math.max(0,(now-this.start)/this.durationMs));
      const animate=phase<1||this.active||this.view.walking;
      if(!document.hidden&&(this.pending||animate||now-last>=1000/24-1)){
        this.view.view(now/1000,this.current,this.kind,phase);
        this.stage.render(now/1000,this.current,this.kind,phase);
        this.active=phase<1;
        this.pending=false;
        last=now;
      }
      this.animation=requestAnimationFrame(render);
    };
    const resize=()=>{
      const w=Math.max(host.clientWidth,1),h=Math.max(host.clientHeight,1);
      const ratio=Math.min(devicePixelRatio||1,config.quality/h,(config.quality*16)/9/w);
      const width=Math.max(1,Math.round(w*ratio)),height=Math.max(1,Math.round(h*ratio));
      this.view.resize(width,height);
      this.stage.resize(width,height);
      this.pending=true;
    };
    this.observer=new ResizeObserver(resize);
    this.observer.observe(host);
    resize();
    this.animation=requestAnimationFrame(render);
  }
  setBoard(board:Board,animate=false) {
    this.view.setBoard(board,animate);
    this.stage.update();
    this.pending=true;
  }
  point(tile:number){return this.view.point(tile);}
  strike(side:Side,kind:Gesture,durationMs=850){
    this.current=side;this.kind=kind;this.active=true;
    this.durationMs=Math.max(1,durationMs);
    this.start=performance.now();
    this.view.highlight(-1);
  }
  dispose(){
    cancelAnimationFrame(this.animation);
    this.listeners.abort();
    this.observer.disconnect();
    this.stage.dispose();
    this.canvas.remove();
  }
}

// Canvas fallback uses the same camera, picking and tile painter as WebGL.
class PaperStage {
  private readonly ctx:CanvasRenderingContext2D;
  constructor(private canvas:HTMLCanvasElement,private config:ArenaConfig,private view:BoardView){
    this.ctx=canvas.getContext('2d')!;
  }
  update(){}
  resize(w:number,h:number){this.canvas.width=w;this.canvas.height=h;}
  private fighter(hero: boolean, t: number, action: number, kind: Gesture) {
    const c = this.ctx;
    const black = '#101620',
      rust = hero ? '#af2423' : '#8f512d',
      gold = '#dfb679';
    const colors = ['#195656', '#e0ddc9', '#792f38', '#254269'];
    const shade = hero ? colors[this.config.robe] : '#672633';
    const fill = (color: string, path: string) => {
      c.fillStyle = color;
      c.fill(new Path2D(path));
    };
    const pen = (color: string, width: number, path: string) => {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke(new Path2D(path));
    };
    c.fillStyle = '#04132388';
    c.beginPath();
    c.ellipse(0, 0, 13, 1.47, 0, 0, pi * 2);
    c.fill();
    pen(black, 2.12, 'M-7 0L-4 -5L0 -12L6 -7L7 0M-3 -19L-6 -14L-3 -11');
    fill(black, 'M-8 -.21L-7 -1.61L-5.43 -.77L-4.8 -.36L-4.78 .39L-8 .4ZM5.7 -.68L6.6 -1.42L9.64 -.24L9.78 .31L6 .31Z');
    pen(gold, 0.14, 'M5.31 -5.8L7.34 -6.16M5.45 -5.21L7.43 -5.6M-4.32 -6.64L-6.88 -5.22');
    c.translate(0, 0.19 * Math.sin(t * 3));
    c.rotate(action * 0.124);
    fill(shade, 'M-20 0Q-6 -4 -3 -13L-5 -18Q-3 -21 2 -20L4 -16L2 -12L6 -5L1 -7L-6 -2L-4 -5Z');
    fill('#0008', 'M-15 -1Q-6 -4 -2 -12L0 -12Q-2 -5 -9 -1L-8 -3ZM-6 -16L-3 -18L-2 -13Z');
    fill(shade, 'M-4 -13Q-6 -5 -19 -4 Q-9 -2 -1 -12L.7 -9L-8 -1L-1 -5Z');
    pen(gold, 0.136, 'M-17 -1.34Q-8 -4 -2 -12M.3 -19L-3.7 -13L-3 -13M3 -18L-1 -13');
    fill(black, 'M-2.2 -19Q-1 -16 -1 -15L3 -19L3.8 -18.3L-.42 -13L-4.19 -19Z');
    c.fillStyle = rust;
    c.fillRect(-3, -13, 6, 1.4);
    c.fillStyle = gold;
    c.fillRect(0, -12.93, 1.14, 1.06);
    c.fillStyle = black;
    c.beginPath();
    c.arc(0.18, -21.55, 2.23, 0, pi * 2);
    c.fill();
    fill('#d99873', 'M.1 -22L1 -23L2 -22L2.7 -21L2.4 -20.77L2.27 -20L1 -19.77L-.32 -20.4Z');
    pen(black, 0.18, 'M.65 -21.91L2.25 -21.58M1.57 -20.25L2.4 -20.31M1.04 -21.51L1.88 -21.44');
    fill(black, 'M-1.4 -23L.8 -23.31Q-.42 -21.4 .22 -19.5L-.78 -21.24Z');
    if (hero) {
      fill(black, 'M0 -22C-3 -30 -5 -23 -6 -20Q-7 -17 -12 -17C-6 -13 -3 -24 0 -22');
      c.fillStyle = black;
      c.beginPath();
      c.arc(-0.85, -24.16, 1.07, 0, pi * 2);
      c.fill();
      c.fillStyle = gold;
      c.fillRect(-2, -23.64, 2.02, 0.24);
    } else {
      fill(black, 'M-6 -22L0 -26L7 -22Z');
      pen(gold, 0.15, 'M-5.32 -22.22L6.48 -22.22');
    }
    c.save();
    c.translate(0, -19.47);
    c.rotate(0.102 * Math.sin(t * 4));
    fill(rust, 'M1 0Q-2 -1 -6 0C-10 2 -12 -5 -17 -2C-12 -3 -10 4 -6 1L1 1Z');
    c.restore();
    pen(black, 2.17, 'M2 -18L4 -15L8 -14');
    pen(shade, 2.59, 'M2 -18L4 -15L5 -14.81');
    pen(gold, 0.19, 'M5.1 -13.5L5.5 -16.05M5.73 -13.45L6 -15.67M6.22 -13.31L6.76 -15.48');
    c.translate(8, -14);
    c.rotate(action * 1.068 + 0.015 * Math.sin(t * 2));
    pen(gold, 0.39, 'M-2 2L12 -10M0 -3L3 1');
    fill('#edf9ff', 'M.56 -1.19L12 -10L1.24 -.34Z');
    if (action > 0.01) {
      const tones: Record<Gesture, string> = {
        guard: '#ffd273',
        heal: '#84ffae',
        storm: '#b290ff',
        fire: '#ff7618',
        fist: '#ffbe56',
        sword: '#83fbef',
      };
      c.shadowBlur = 19;
      c.shadowColor = c.strokeStyle = tones[kind];
      c.rotate(-action * 1.068);
      for (let i = 0; i < 4; i++) {
        c.lineWidth = 1 / (i + 0.7);
        c.globalAlpha = action;
        c.beginPath();
        c.ellipse(-7, 0, 16 - i, 14 - i, action * 0.58, defensive(kind) ? 0 : -1.819, defensive(kind) ? 2 * pi : 1.746);
        c.stroke();
        c.fillStyle = tones[kind];
        for (let j = 0; j < 6; j++) {
          const a = i + j * 1.6;
          c.fillRect(7 + Math.cos(a) * j * action * 2, Math.sin(a) * j * action * 2, 0.59, 0.29);
        }
      }
    }
  }


  render(t:number,side:Side,kind:Gesture,p:number) {
    const c=this.ctx,view=this.view;
    c.clearRect(0,0,this.canvas.width,this.canvas.height);
    const project=(x:number,z:number)=>view.project(v(x,0,z));
    const a=project(-WIDTH/2,-WIDTH/2),b=project(WIDTH/2,-WIDTH/2),d=project(-WIDTH/2,WIDTH/2);
    c.save();
    c.setTransform((b.x-a.x)/700,(b.y-a.y)/700,(d.x-a.x)/700,(d.y-a.y)/700,a.x,a.y);
    c.fillStyle='#14292c';c.fillRect(-29,-29,758,758);
    c.lineWidth=3;c.strokeStyle='#bfa578';c.strokeRect(-19,-19,738,738);
    c.fillStyle='#334145';c.fillRect(0,0,700,700);
    c.save();c.translate(350,350);
    for(const radius of [97,110,162,224,232]){
      c.beginPath();c.arc(0,0,radius,0,2*pi);c.lineWidth=1;c.stroke();
    }
    c.restore();
    c.drawImage(view.texture.image,0,0,700,700);
    for(const tile of view.board.blocked) {
      const x=(tile%7)*100,y=(tile/7|0)*100;
      c.fillStyle='#0b1b25';c.fillRect(x+12,y+12,76,76);
      c.strokeStyle='#c9b68f';c.lineWidth=5;
      c.stroke(new Path2D('M'+(x+30)+' '+(y+30)+'l40 40m0 -40l-40 40'));
    }
    c.restore();
    const motion=Math.sin(pi*p)**3;
    const body=view.positions.map(pos=>view.project(pos));
    for(const i of body[0].y<body[1].y?[0,1]:[1,0]){
      const active=i===(side==='hero'?0:1);
      c.save();
      c.translate(body[i].x,body[i].y);
      const scale=view.unit*.083;
      c.scale(scale*(i?-1:1)*view.mirror,scale*(i&&this.config.boss?1.1:1));
      this.fighter(i===0,t+i,active?motion:0,kind);
      c.restore();
    }
  }
  dispose(){this.canvas.width=0;this.view.texture.dispose();}
}
