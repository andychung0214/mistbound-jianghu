import * as T from 'three';
import {canvasMap} from './battle-geometry';
import {blocks,layout,stalls,trees,bridgeWidth,bridgeCenters,canalStart,canalEnd} from './town-layout';
import {Brush,type Finish,TAU,sin,cos} from './town-mesh';
import {canopy,house,lantern,plantTree,shop} from './town-buildings';

export {layout,type Point,type Rect} from './town-layout';

const weather=[
  // 日光、天空、環境、河水、地坪
  [0xffe5bc,0xddecff,0xdce4cc,0x30675e,0xd6d6cd],
  [0xffefba,0xdce7ef,0xbad3c0,0x225e57,0xb8c3ac],
  [0xffe6d2,0xc7daef,0xd9e2eb,0x406d84,0xf4fbff],
  [0xffd392,0xfdebd2,0xefd1a7,0x3a998f,0xf1c48b],
  [0xffbc80,0xb6c7ee,0x687995,0x213b53,0x959eb1],
  [0xf1eab7,0xb0c3cc,0x99b1b0,0x305359,0x96b2ae],
  [0xe7eefe,0xcadbee,0xb9d4de,0x14607a,0xe6eafe],
  [0xb5c8ff,0x90acdb,0x7081a2,0x16466b,0xb7abad],
  [0xffda96,0xd6cdbd,0xd9c9af,0x726143,0xb2a784],
  [0xffd595,0xe7dada,0xe6cbac,0x5c7257,0xc5ae7d],
  [0xbedaff,0xd3f0ff,0xa4c1d9,0x24546a,0xf6f7f8],
  [0xf2a45a,0xffe7d5,0xf4c28b,0x486765,0xdaab81]
];

function signboard(){
  return canvasMap(1024,ctx=>{
    const shops=['聽泉客棧','江南藥舖','玉泉酒樓','青雲茶館','白鶴書局','雲錦布莊','萬山鏢局','春水酒家'];
    for(let i=0;i<shops.length;i++){
      const x=(i%2)*512,y=Math.floor(i/2)*256;
      ctx.fillStyle='#2e1511';ctx.fillRect(x,y,512,256);
      ctx.strokeStyle='#b58b48';ctx.lineWidth=7;ctx.strokeRect(x+8,y+12,496,232);
      ctx.lineWidth=2;ctx.strokeRect(x+15,y+23,482,210);
      ctx.fillStyle='#ead1a0';ctx.font='bold 154px DFKai-SB,serif';
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(shops[i],x+256,y+135,435);
    }
  });
}

function spot(glow:boolean){
  return canvasMap(128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'rgba(255,255,255,1)');
    g.addColorStop(.47,glow?'rgba(255,255,255,.14)':'rgba(255,255,255,.66)');
    g.addColorStop(1,'rgba(255,255,255,0)');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
}

/** 將擋住主角的前景局部淡出，維持街道與屋簷之間的立體感。 */
function cutaway(mat:T.Material,focus:T.Vector4){
  mat.onBeforeCompile=shader=>{
    shader.uniforms['uTownFocus']={value:focus};
    shader.vertexShader='varying vec3 townWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\ntownWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader='varying vec3 townWorld;uniform vec4 uTownFocus;\n'+shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
      vec2 townDelta=townWorld.xz-uTownFocus.xy;
      float townDist=dot(townDelta,uTownFocus.zw);
      float townAlong=dot(townDelta,uTownFocus.wz*vec2(1.,-1.));
      if(townDist>.23&&townWorld.y>0.12){
        float townEdge=length(vec2(townAlong*.74,(townWorld.y-1.19-townDist*.765)*.55));
        float townNoise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
        if(townNoise>smoothstep(.72,1.7,townEdge))discard;
      }`);
  };
}

export class TownArt {
  private group=new T.Group();
  private focus=new T.Vector4();
  private materials={} as Record<Finish,T.Material>;
  private sun=new T.DirectionalLight();
  private chests=new Map<number,T.Group>();
  private particles!:T.Points<T.BufferGeometry,T.PointsMaterial>;
  private waterTime={value:0};
  private sky=new T.HemisphereLight();
  private snow:boolean;
  private night:boolean;
  private lightPool:T.PointLight[]=[];
  private dropped=false;
  constructor(private scene:T.Scene,private region:number){
    const [sun,sky,haze]=weather[region];
    this.snow=region%4===2;
    this.night=region===4||region===7;
    scene.background=new T.Color(haze);
    scene.fog=new T.Fog(haze,42,67);
    scene.add(this.group);
    this.sun.color.set(sun);
    this.sun.intensity=this.night?1.26:region===5?1.65:2.23;
    this.sun.position.set(-17,26,14);
    this.sun.castShadow=true;
    const s=this.sun.shadow;
    Object.assign(s.camera,{left:-34,right:34,bottom:-34,top:34,near:.1,far:89});
    s.camera.updateProjectionMatrix();
    s.mapSize.set(2048,2048);s.radius=2.2;s.bias=-.0003;s.normalBias=.023;s.intensity=.84;
    s.autoUpdate=false;s.needsUpdate=true;
    this.sky.color.set(sky);
    this.sky.groundColor.set(this.night?0x524846:0x967b69);
    this.sky.intensity=this.night?1.28:1.92;
    this.group.add(this.sky,this.sun);
    this.setup();
    const b=new Brush(this.materials,region*133+223);
    this.terrain(b);
    this.environment(b);
    b.flush(this.group);
    for(const [i,r] of blocks(region).entries()){
      house(b,r,i,region);
      if(i%2||i===blocks(region).length-1)b.flush(this.group);
    }
    for(const [i,r] of stalls.entries())shop(b,r,i,region);
    for(const [i,p] of trees.entries())plantTree(b,p,i,region);
    b.flush(this.group);
    this.drift(b);
    this.river();
  }
  private setup(){
    const loader=new T.TextureLoader();
    const entries:Finish[]=['solid','glow','stone','slate','plaster','timber','door','window','paving','grass','cherry','leaf','bamboo','shop','signs','halo','shade'];
    for(const k of entries){
      const leaves=k==='leaf'||k==='grass'||k==='bamboo'||k==='cherry';
      const blended=k==='shade'||k==='halo';
      const map=k==='signs'?signboard():blended?spot(k==='halo'):k==='solid'||k==='glow'?null:loader.load('town/'+k+'.webp',()=>{
        if(!this.dropped)this.sun.shadow.needsUpdate=true;
      });
      if(map){
        map.colorSpace=T.SRGBColorSpace;
        map.wrapS=map.wrapT=T.RepeatWrapping;
        map.anisotropy=k==='paving'||k==='slate'?4:2;
      }
      const props={map,vertexColors:true,side:T.DoubleSide,alphaTest:leaves?.42:0};
      let mat:T.Material;
      if(k==='glow'||blended){
        mat=new T.MeshBasicMaterial({...props,transparent:blended,depthWrite:!blended,opacity:k==='shade'?.68:k==='halo'?.4:1,blending:k==='halo'?T.AdditiveBlending:T.NormalBlending});
      }else{
        const emissive=k==='window'||k==='shop'||k==='signs';
        mat=new T.MeshLambertMaterial({...props,emissive:emissive?0xffad63:0,emissiveMap:emissive?map:null,emissiveIntensity:this.night?1.42:.27});
      }
      if(k!=='paving'&&k!=='shade')cutaway(mat,this.focus);
      this.materials[k]=mat;
    }
  }

  private terrain(b:Brush){
    const tint=weather[this.region][4],desert=this.region%4===3;
    for(const [from,to] of [[-33,canalStart],[canalEnd,33]]){
      const depth=to-from,z=(from+to)/2;
      b.flat(0,0,z,68,depth,tint,this.snow||desert?'plaster':'paving',11,depth/6);
      if(this.snow||desert){
        for(const x of [-11,0,11])b.flat(x,.003,z,3.4,depth,desert?0xf7c489:0xb2b9bc,'paving',.61,depth/6);
        for(const h of [-10.95,1.4,12.43])if(h>from&&h<to)b.flat(0,.004,h,45,2.32,tint,'paving',8,.43);
      }
      const edge=from<0?canalStart:canalEnd;
      b.box(0,-.47,edge,.01+68,.91,.34,0xd0bca6,'stone',.35);
      b.box(0,.017,edge,68,.065,.383,0xacaa91,'stone',.21);
    }
    for(const x of bridgeCenters){
      b.origin(x,(canalStart+canalEnd)/2);
      b.box(0,-.132,0,bridgeWidth+.24,.334,5.18,0xc6b398,'timber',.45);
      for(const side of [-1,1]){
        const left=side*bridgeWidth*.5;
        for(let i=-2;i<=2;i++){
          const z=i*1.15;
          b.box(left,.22,z,.17,1.74,.175,0x562918);
          b.box(left,1.1,z,.195,.07,.193,0xbe9455);
          b.bulb(left,1.19,z,.078,.11,.078,0xf1ca74);
        }
        for(const y of [.39,.937])b.box(left,y,0,.112,.113,4.73,0x99452f);
        for(let i=-7;i<=7;i++)b.box(left,.653,i*.307,.066,.502,.066,0x752f23);
        if(x!==0||side===-1){
          const z=side*2.35;
          b.box(left,1.69,z,.084,2.66,.084,0x462511);
          b.box(left+side*.32,2.93,z,.944,.093,.096,0x331914);
          lantern(b,left+.53*side,2.16,z);
        }
      }
    }
    b.origin();
    // 碼頭兩端廊橋之外以低矮石墩圍出水岸。
    for(const edge of [canalStart,canalEnd]){
      for(let x=-24;x<=24;x+=2){
        if(bridgeCenters.some(mid=>Math.abs(mid-x)<2.4))continue;
        b.box(x,.183,edge,.16,.45,.16,0x696254);
        b.box(x,.44,edge,.206,.1,.206,0x938572);
      }
    }
  }

  private environment(b:Brush){
    const region=this.region;
    for(let i=0;i<185;i++){
      const z=i%2===0?canalStart-.39:canalEnd+.39,x=b.rnd()*46-23;
      if(bridgeCenters.some(center=>Math.abs(center-x)<2.54)||region%4===3)continue;
      b.panel(x,.135,z,.62,.36,0x9b9254,'grass',b.rnd()*Math.PI);
    }
    for(const r of blocks(region)){
      for(let i=0;i<13;i++){
        const x=r.x+(b.rnd()-.5)*(r.w+.35),z=r.z+(r.d*.5+.13)*(i%2===0?-1:1);
        if(Math.abs(x-r.x)<1.24)continue;
        b.panel(x,.19,z,.6,.44,0x8c863f,'grass',b.rnd()*Math.PI);
      }
    }
    for(const side of [-1,1]){
      b.box(0,1.05,22.82*side,47,2.1,.58,0xbdb6a9,'stone',.27);
      b.box(22.82*side,1.05,0,.58,2.1,47,0xbdb6a9,'stone',.27);
      b.box(22.82*side,2.17,0,.92,.19,47,0x353436);
      b.box(0,2.17,22.82*side,47,.19,.92,0x353436);
      for(let i=0;i<13;i++){
        const x=-22+i*3.83;
        b.box(x,1.14,side*22.82,.63,2.28,.69,0xb4a694,'stone');
        b.box(x,2.34,side*22.82,.78,.15,.84,0x453837);
      }
    }
    for(let j=0;j<44;j++){
      const a=j*TAU/44;
      const radial=25.1/Math.max(Math.abs(cos(a)),Math.abs(sin(a)));
      const x=radial*cos(a),z=radial*sin(a);
      if(region%4===3||j%4===1){
        b.origin();
        b.bulb(x,1.2,z,2.25,3.16+b.rnd()*3.4,2.9,region%4===3?0xb68760:0x798174,'stone',9,6);
      }else plantTree(b,{x,z},j,region,1.4);
    }
    b.origin();
    for(const [x,z] of [[-9.95,-1.312],[9.41,-1.29],[18.86,-11.34],[-8.7,13.54]]){
      canopy(b,x,2.43,z,1.326,b.rnd()>.42?0xb53325:0xc2914d);
      b.box(x,.446,z,.97,.9,.94,0xbda895,'timber');
    }
    for(let i=0;i<136;i++){
      const x=b.rnd()*43-22,z=b.rnd()*43-22;
      if(z>canalStart&&z<canalEnd)continue;
      for(let j=0;j<7;j++){
        const n=b.rnd()*.12;
        b.flat(x+b.rnd()*1.7,.019,z+b.rnd()*1.7,n*.6,n,b.rnd()>.75?0x9b4222:0xbb8b52,'solid');
      }
    }
    if(this.night){
      for(const x of [-3,3,15,-15]){
        const l=new T.PointLight(0xff9136,6.8,7.5,2);
        l.position.set(x,2.5,.5);
        this.group.add(l);this.lightPool.push(l);
      }
    }
  }

  private river(){
    const tint=new T.Color(weather[this.region][3]);
    const material=new T.ShaderMaterial({
      uniforms:{t:this.waterTime,tint:{value:tint}},
      vertexShader:`varying vec2 xy;
      void main(){xy=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform float t;uniform vec3 tint;varying vec2 xy;
      float rand(vec2 p){return fract(sin(dot(p,vec2(73.27,84.4)))*46233.23);}
      float noise(vec2 p){
        vec2 f=fract(p),q=floor(p);
        f=f*f*(3.-2.*f);
        return mix(mix(rand(q),rand(q+vec2(1.,0.)),f.x),mix(rand(q+vec2(0.,1.)),rand(q+vec2(1.)),f.x),f.y);
      }
      void main(){
        vec2 p=xy*vec2(1.5,6.);
        float n=noise(p+vec2(.25*t,-.58*t))+.43*noise(p*3.-vec2(.93*t,.35*t))+.18*noise(p*7.+t);
        float edge=smoothstep(1.3,2.323,abs(xy.y)+.13*n);
        vec3 color=mix(tint*.28,tint*1.83,n*.81)*(1.-.64*edge);
        color+=vec3(.57,.76,.88)*smoothstep(1.05,1.39,n);
        color+=smoothstep(1.97,2.43,abs(xy.y)+.21*n)*vec3(.18,.24,.24);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
    });
    const river=new T.Mesh(new T.PlaneGeometry(70,canalEnd-canalStart),material);
    river.rotation.x=-Math.PI/2;
    river.position.set(0,-.427,(canalEnd+canalStart)/2);
    this.group.add(river);
  }
  private drift(b:Brush){
    const geometry=new T.BufferGeometry(),points:number[]=[];
    for(let i=0;i<(this.snow||this.region===5?570:250);i++)points.push(b.rnd()*48-24,b.rnd()*9,b.rnd()*48-24);
    geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
    const mat=new T.PointsMaterial({size:this.region===5?1.45:2.8,color:this.snow?0xf3f7fc:this.night?0xffd489:0xfde0ba,opacity:.68,transparent:true,depthWrite:false});
    this.particles=new T.Points(geometry,mat);this.particles.frustumCulled=false;
    this.group.add(this.particles);
  }
  addChest(site:number){
    if(this.chests.has(site))return;
    const p=layout(this.region).sites[site];
    const chest=new T.Group();this.group.add(chest);
    chest.position.set(p.x+2,0,p.z);chest.rotation.y=.52;
    const b=new Brush(this.materials);
    b.flat(0,.024,0,2.1,1.73,0x15161a,'shade');
    b.box(0,.36,0,1.27,.691,.874,0xce7146,'timber',.96);
    b.box(0,.69,0,1.29,.072,.896,0x3c231d);
    b.box(0,.787,0,1.27,.155,.854,0xc17747,'timber');
    for(const x of [-.512,0,.512]){
      b.box(x,.47,0,.099,.83,.909,0xbb7a23);
      for(const z of [-.47,.47])for(const y of [.17,.79])b.bulb(x,y,z,.031,.031,.023,0xffd456);
    }
    for(const y of [.081,.707,.862])b.box(0,y,0,1.31,.059,.906,0xf6c659);
    b.box(0,.59,.48,.25,.262,.069,0xffcb49);
    b.box(0,.59,.515,.062,.134,.021,0x41200b);
    b.panel(0,.848,.47,1.81,.57,0xff9c38,'halo');
    b.flush(chest);
    this.chests.set(site,chest);
  }
  removeChest(site:number){
    const chest=this.chests.get(site);
    if(!chest)return;
    this.group.remove(chest);
    chest.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});
    this.chests.delete(site);
  }
  private last=0;
  update(t:number,x:number,z:number,angle=Math.PI/4){
    this.focus.set(x,z,sin(angle),cos(angle));
    const dt=Math.max(0,Math.min(.083,t-this.last));this.last=t;
    this.waterTime.value=t;
    const p=this.particles.geometry.getAttribute('position') as T.BufferAttribute;
    const fall=this.snow?1.33:this.region===5?8.9:.82;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i)-dt*(fall+sin(i)*.32);
      const a=p.getX(i)+dt*(.32+.5*sin(t*.71+i));
      p.setXY(i,a>24?a-48:a< -24?a+48:a,y<0?9+y:y);
    }
    p.needsUpdate=true;
    for(const [i,l] of this.lightPool.entries())l.intensity=6.8+sin(t*8+i)*.46;
  }
  dispose(){
    this.dropped=true;
    this.sun.shadow.dispose();
    this.group.traverse(o=>{
      if(o instanceof T.Mesh||o instanceof T.Points){
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    for(const mat of Object.values(this.materials)){
      if('map' in mat&&mat.map instanceof T.Texture)mat.map.dispose();
      mat.dispose();
    }
    this.scene.remove(this.group);
  }
}
