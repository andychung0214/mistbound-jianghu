import * as T from 'three';
import {eyeCenters,markFace,sculpt} from './human-face';
import type {Costume} from './battle-fighter';

// 臉部貼圖的定位基準為兩眼中點和瞳距，配角另外矯正立繪的傾斜與角度。
const portraits=[
  [310,247,61,-.16], [291,219,62,-.09], [348,274,58,.015], [321,252,65,.094],
];
const rivals=[
  [226,179],[667,186],[1111,184],[1557,187],[231,623],[670,617],[1112,615],[1560,618]
];
const pictures=new Map<string,Promise<HTMLImageElement>>();
function load(src:string) {
  let pending=pictures.get(src);
  if(!pending){
    pending=new Promise<HTMLImageElement>((resolve,reject)=>{
      const image=new Image();
      image.onload=()=>resolve(image);
      image.onerror=()=>{pictures.delete(src);reject(new Error(src));};
      image.src=src;
    });
    pictures.set(src,pending);
  }
  return pending;
}

function canvas(size:number){
  const c=document.createElement('canvas');
  c.width=c.height=size;
  return c;
}

let fabric:HTMLCanvasElement|undefined;
function threadWork(){
  if(fabric)return fabric;
  fabric=canvas(512);
  const ctx=fabric.getContext('2d')!;
  const gradient=ctx.createLinearGradient(0,0,0,512);
  gradient.addColorStop(0,'#52525a');gradient.addColorStop(.3,'#b4a9a7');
  gradient.addColorStop(.55,'#675e64');gradient.addColorStop(.8,'#948787');gradient.addColorStop(1,'#5d555a');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,512,512);
  for(let i=0;i<690;i++){
    const x=i*.76;
    ctx.beginPath();ctx.moveTo(x,0);
    ctx.bezierCurveTo(x+8,140,x-12,312,x,512);
    ctx.strokeStyle=i%8===0?'#ffffff7c':i%7===0?'#eaba9748':'#160e18a6';
    ctx.lineWidth=.8+i%5*.3;ctx.stroke();
  }
  return fabric;
}

export function clothMaterial(look:Costume,enemy:boolean,chapter:number,elder:boolean) {
  const sheet=canvas(1024),ctx=sheet.getContext('2d')!;
  ctx.fillStyle='#fff';ctx.fillRect(0,0,1024,1024);
  ctx.fillStyle='#e0b19a';ctx.fillRect(0,0,512,512);
  ctx.drawImage(threadWork(),0,512);
  const map=new T.CanvasTexture(sheet);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  const mat=new T.MeshPhongMaterial({vertexColors:true,map,side:T.DoubleSide,shininess:28,specular:0x211b17});
  let disposed=false;
  map.addEventListener('dispose',()=>{disposed=true;});

  const npc=look.npc??-1;
  const opponent=enemy&&npc<0;
  const file=opponent?'humans/foes.webp':npc<0?'art/hero-'+look.face+'-'+look.hair+'.webp':'art/npc-'+npc+'.webp';
  void load(file).then(image=>{
    if(disposed)return;
    const index=elder?(chapter%2?7:4):[0,1,2,3,5,6][chapter%6];
    const [x,y,pitch,angle]=opponent?[...rivals[index],142,0]:npc<0?[...eyeCenters[look.face][look.hair],62,0]:portraits[npc];
    const src=canvas(Math.max(image.width,image.height));
    const painter=src.getContext('2d',{willReadFrequently:true})!;
    painter.drawImage(image,0,0);
    if(!opponent&&npc<0){
      sculpt(painter,look.face,look.hair,look.eyes??0,look.nose??0,look.jaw??0);
      if(look.gear)markFace(painter,look.face,look.hair,look.gear);
    }
    ctx.save();ctx.beginPath();ctx.rect(0,0,512,512);ctx.clip();
    ctx.translate(256,261);
    ctx.scale(133/pitch,132/pitch);
    ctx.rotate(-angle);
    ctx.drawImage(src,-x,-y);
    ctx.restore();
    map.needsUpdate=true;
  }).catch(()=>{ /* 離線情況下保留頭部材質底色。 */ });
  void load('humans/silk.webp').then(image=>{
    if(disposed)return;
    ctx.save();
    ctx.filter='brightness(225%) contrast(82%)';
    ctx.drawImage(image,512,0,512,512);
    ctx.filter='brightness(135%) contrast(102%)';
    ctx.drawImage(image,512,512,512,460);
    ctx.restore();
    map.needsUpdate=true;
  }).catch(()=>{ /* 失去紋理時仍然保留衣袍的主色與金邊。 */ });
  return mat;
}
