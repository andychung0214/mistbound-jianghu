import {
  ChangeDetectionStrategy, Component, ElementRef, effect, input, viewChild,
} from '@angular/core';

// 各張主角立繪的雙眼中點，用於定位面飾。
const eyeCenters = [
  [[195, 203], [186, 202], [191, 203]],
  [[199, 195], [187, 195], [193, 195]],
  [[201, 209], [191, 209], [194, 209]],
];

/** 只替換衣袍的青色染料，保留刺繡、皮帶、頭髮與膚色。 */
function dyeSilk(ctx: CanvasRenderingContext2D, robe: number) {
  const top = 268;
  const cloth = ctx.getImageData(0, top, ctx.canvas.width, ctx.canvas.height - top);
  const p = cloth.data;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], g = p[i + 1], b = p[i + 2];
    const teal = Math.min(1, (Math.min(g, b) - r + 2) / 8, (235 - Math.max(g, b)) / 130);
    if (teal <= 0 || !p[i + 3]) continue;
    const light = (g + b) / 2;
    if (robe === 1) {
      const ivory = 238 * light / (light + 24);
      p[i] += (ivory - r) * teal;
      p[i + 1] += (ivory * .98 - g) * teal;
      p[i + 2] += (ivory * .91 - b) * teal;
    } else if (robe === 2) {
      p[i] += (light * 1.85 - r) * teal;
      p[i + 1] += (light * .56 - g) * teal;
      p[i + 2] += (light * .65 - b) * teal;
    } else {
      p[i] += (light * .75 - r) * teal;
      p[i + 1] += (light * 1.16 - g) * teal;
      p[i + 2] += (light * 1.78 - b) * teal;
    }
  }
  ctx.putImageData(cloth, 0, top);
}

function markFace(ctx: CanvasRenderingContext2D, face: number, hair: number, gear: number) {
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
function sculpt(ctx:CanvasRenderingContext2D, face:number, hair:number, eyes:number, nose:number, jaw:number){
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

@Component({
  selector: 'game-portrait',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<canvas #surface aria-hidden="true"></canvas>',
  styles: [`
    :host { display: block; aspect-ratio: 4/5; pointer-events: none; }
    canvas {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: contain;
      object-position: center bottom;
      mask-image: linear-gradient(to top, transparent, black 13%, black 99%, transparent),
                  linear-gradient(to right, transparent, black 6%, black 94%, transparent);
      mask-composite: intersect;
    }
  `],
})
export class PortraitComponent {
  readonly face = input(0);
  readonly hair = input(0);
  readonly robe = input(0);
  readonly gear = input(0);
  readonly npc = input(-1);
  readonly eyes=input(0);
  readonly nose=input(0);
  readonly jaw=input(0);
  private readonly surface = viewChild.required<ElementRef<HTMLCanvasElement>>('surface');

  constructor() {
    effect(onCleanup => {
      const canvas = this.surface().nativeElement;
      const npc = this.npc();
      const face = this.face(), hair = this.hair(), robe = this.robe(), gear = this.gear();
      const eyes=this.eyes(),nose=this.nose(),jaw=this.jaw();
      const art = new Image();
      art.onload = () => {
        canvas.width = art.naturalWidth;
        canvas.height = art.naturalHeight;
        const ctx = canvas.getContext('2d', {willReadFrequently: true});
        if (!ctx) return;
        ctx.drawImage(art, 0, 0);
        if (npc >= 0) return;
        sculpt(ctx,face,hair,eyes,nose,jaw);
        if (robe) dyeSilk(ctx, robe);
        if (gear) markFace(ctx, face, hair, gear);
      };
      art.src = npc >= 0 ? `art/npc-${npc}.webp` : `art/hero-${face}-${hair}.webp`;
      onCleanup(() => { art.onload = null; });
    });
  }
}
