import {
  ChangeDetectionStrategy, Component, ElementRef, effect, input, viewChild,
} from '@angular/core';

import {markFace,sculpt} from './human-face';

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
