// 各張主角立繪的雙眼中點，用於定位面飾。
export const eyeCenters = [
  [[195, 203], [186, 202], [191, 203]],
  [[199, 195], [187, 195], [193, 195]],
  [[201, 209], [191, 209], [194, 209]],
];

export function markFace(ctx: CanvasRenderingContext2D, face: number, hair: number, gear: number) {
  const [x, y] = eyeCenters[face][hair];
  ctx.save();
  ctx.translate(x, y);
  if (gear === 1) {
    const cut = new Path2D('M48 9 Q43 16 38 23 L38 24 Q31 34 21 42 L36 23 L36 22 Z');
    ctx.translate(1, .6);
    ctx.fillStyle = 'rgba(255,216,174,.5)';
    ctx.fill(cut);
    ctx.translate(-1, -.6);
    ctx.fillStyle = 'rgba(93,28,23,.73)';
    ctx.fill(cut);
  } else if (gear === 2) {
    ctx.fillStyle = 'rgba(155,19,12,.93)';
    ctx.fill(new Path2D('M0 -46 Q1 -42 4 -38 Q6 -34 0 -30 Q-6 -34 -4 -38 Z M-9 -39 Q-8 -34 -4 -31 Q-10 -32 -9 -39 M9 -39 Q8 -34 4 -31 Q10 -32 9 -39'));
    ctx.fillStyle = '#ecb567';
    ctx.fill(new Path2D('M0 -40 L1.4 -36 L0 -33 L-1.4 -36 Z'));
  }
  ctx.restore();
}

// 使用局部雙線性取樣，調整眼型、鼻翼與下顎時保留其餘立繪。
export function sculpt(ctx:CanvasRenderingContext2D, face:number, hair:number, eyes:number, nose:number, jaw:number){
  if(!eyes&&!nose&&!jaw)return;
  const [cx,cy]=eyeCenters[face][hair];
  const w=224,h=190,ox=112,oy=55;
  const pixels=ctx.getImageData(cx-ox,cy-oy,w,h);
  const src=pixels.data.slice();
  const falloff=(x:number,y:number)=>Math.max(0,1-x*x-y*y)**2;
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const u=x-ox,v=y-oy;
    const eye=u-Math.sign(u)*32;
    const k=falloff(eye/32,v/23)*eyes/100;
    const shift=falloff(u/42,(v-36)/31)*nose/100;
    const contour=falloff(u/111,(v-65)/63)*jaw/100;
    const a=x-eye*k*.24-u*shift*.29-u*contour*.24;
    const b=y-v*k*.42-(v-36)*shift*.12;
    if(a===x&&b===y)continue;
    const sx=Math.floor(a),sy=Math.floor(b),dx=a-sx,dy=b-sy;
    for(let c=0;c<4;c++){
      const i=(sy*w+sx)*4+c,j=i+w*4;
      pixels.data[(y*w+x)*4+c]=(src[i]*(1-dx)+src[i+4]*dx)*(1-dy)+(src[j]*(1-dx)+src[j+4]*dx)*dy;
    }
  }
  ctx.putImageData(pixels,cx-ox,cy-oy);
}
