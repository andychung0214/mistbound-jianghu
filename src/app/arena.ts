import * as T from 'three';
import { Court, hazeMap } from './battle-court';
import { Effects } from './battle-effects';
import { Fighter, type Costume, type Gesture } from './battle-fighter';
import { disposeScene, mesh, pi } from './battle-geometry';

interface ArenaConfig extends Costume {
  chapter?: number;
  region: number;
  boss: boolean;
  quality: number;
}
type Side = 'hero' | 'enemy';
const defensive = (kind: Gesture) => kind === 'guard' || kind === 'heal';

class Stage {
  private readonly scene = new T.Scene();
  private readonly camera = new T.PerspectiveCamera(36, 1, 0.1, 50);
  private readonly court: Court;
  private readonly effects: Effects;
  private readonly players: Fighter[] = [];
  private readonly shadows: T.Mesh[] = [];
  private readonly haze = hazeMap();

  constructor(
    private renderer: T.WebGLRenderer,
    config: ArenaConfig,
  ) {
    const scene = this.scene;
    const climate = config.region % 4;
    const mist = [0x8ab9bb, 0x98b6a8, 0xbacadb, 0xdaad89][climate];
    scene.fog = new T.Fog(mist, 8.3, 21);
    scene.add(new T.HemisphereLight(climate === 3 ? 0xffe2bd : 0xe7f4ff, 0x988171, 1.224));
    const key = new T.DirectionalLight(0xffecd2, 2.075);
    key.position.set(-3, 6, 4);
    const rim = new T.DirectionalLight(climate === 2 ? 0xcfeeff : 0xffd8a0, 3.568);
    rim.position.set(3, 4, -6);
    const fill = new T.DirectionalLight(0x9cdfff, 0.65);
    fill.position.set(2, 1, 1);
    scene.add(key, rim, fill);
    this.court = new Court(scene, config.region, this.haze);
    const foeIndex = config.chapter ?? config.region * 8;
    const foe = { face: (foeIndex + 2) % 3, hair: config.boss ? 0 : (foeIndex + 2) % 3, gear: (foeIndex + 1) % 3, robe: 2 };
    this.players = [new Fighter(scene, config, false, false), new Fighter(scene, foe, true, config.boss, foeIndex)];
    const shadow = new T.MeshBasicMaterial({
      map: this.haze,
      color: 0x06060c,
      transparent: true,
      opacity: 0.958,
      depthWrite: false,
    });
    for (const player of this.players) {
      const shade = mesh(scene, new T.PlaneGeometry(3.1, 1.915), shadow);
      shade.rotation.x = -pi / 2;
      this.shadows.push(shade);
      for (const side of [-1, 1]) {
        const contact = mesh(player.root, new T.PlaneGeometry(0.835, 0.625), shadow, 0.58 * side, 0.007, 0.13 * side);
        contact.rotation.x = -pi / 2;
      }
    }
    this.effects = new Effects(scene, this.haze);
  }

  resize(w: number, h: number, quality: number) {
    const ratio = Math.min(window.devicePixelRatio || 1, quality / h, (quality * 16) / 9 / w);
    this.renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
    this.camera.aspect = w / h;
    const halfWidth = T.MathUtils.clamp(this.camera.aspect * 1.13, 1.656, 2.217) + 1.507;
    const fovScale = Math.max(1, halfWidth / (2.336 * this.camera.aspect));
    this.camera.fov = (360 / pi) * Math.atan(Math.tan(pi / 10) * fovScale);
    this.camera.updateProjectionMatrix();
  }

  render(t: number, side: Side, kind: Gesture, p: number) {
    const sign = side === 'hero' ? 1 : -1;
    const ease = (a: number, b: number) => T.MathUtils.smoothstep(p, a, b);
    const close = kind === 'sword' || kind === 'fist';
    const dash = ease(0.18, 0.452) * (1 - ease(0.617, 0.974));
    const hit = defensive(kind) ? 0 : ease(0.405, 0.497) * (1 - ease(0.541, 0.876));
    const pull = ease(0, 0.181) * (1 - ease(0.187, 0.39));
    const cam = this.camera;
    const distance = T.MathUtils.clamp(cam.aspect * 1.13, 1.656, 2.217);
    const depth = 7.805;
    const lunge = close ? (distance * 2 - (kind === 'fist' ? 1.224 : 1.865)) * dash : 0.17 * dash;
    const sx = -distance + lunge - 0.17 * pull,
      tx = distance + hit * 0.226;
    const shake = hit * (kind === 'storm' ? 0.079 : 0.047);
    cam.position.set(
      0.237 * Math.sin(t * 0.304) + shake * Math.sin(t * 69) - sign * 0.644 * dash,
      2.643 + 0.041 * Math.sin(t * 0.471) + shake * Math.cos(t * 85) - 0.37 * dash,
      depth - 0.594 * dash,
    );
    cam.lookAt(sign * (0.406 * dash - 0.143 * pull), 1.17, 0);
    this.court.animate(t);
    this.players.forEach((player, i) => {
      const current = i === (side === 'hero' ? 0 : 1);
      const x = sign * (current ? sx : tx);
      const jump = (close && current ? dash * 0.26 : 0) + (current ? 0 : hit * 0.098);
      player.root.position.set(x, jump, current && close ? dash * 0.219 : 0);
      player.pose(t + i * 1.624, kind, current ? p : 0, current ? 0 : hit);
      this.shadows[i].position.set(x - 0.104, 0.004, 0.138);
      this.shadows[i].scale.setScalar(1 - jump * 0.381);
    });
    this.effects.draw(sign, kind, p, sx, tx);
    this.renderer.render(this.scene, cam);
  }

  dispose() {
    disposeScene(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

export class Arena {
  private readonly canvas = document.createElement('canvas');
  private readonly observer: ResizeObserver;
  private readonly stage: Stage | PaperStage;
  private animation = 0;
  private start = -Infinity;
  private durationMs = 850;
  private current: Side = 'hero';
  private kind: Gesture = 'sword';

  constructor(host: HTMLElement, config: ArenaConfig) {
    const canvas = this.canvas;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
    this.stage = context
      ? new Stage(new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true }), config)
      : new PaperStage(canvas, config);
    host.append(canvas);
    let last = -Infinity;
    const render = (now: number) => {
      const phase = Math.min(1, Math.max(0, (now - this.start) / this.durationMs));
      if (phase < 1 || now - last >= 1000 / 30 - 1) {
        this.stage.render(now / 1000, this.current, this.kind, phase);
        last = now;
      }
      this.animation = requestAnimationFrame(render);
    };
    const resize = () => this.stage.resize(Math.max(host.clientWidth, 1), Math.max(host.clientHeight, 1), config.quality);
    this.observer = new ResizeObserver(resize);
    this.observer.observe(host);
    resize();
    this.animation = requestAnimationFrame(render);
  }

  strike(side: Side, kind: Gesture, durationMs = 850) {
    this.current = side;
    this.kind = kind;
    this.durationMs = Math.max(1, durationMs);
    this.start = performance.now();
  }

  dispose() {
    cancelAnimationFrame(this.animation);
    this.observer.disconnect();
    this.stage.dispose();
    this.canvas.remove();
  }
}

// Layered ink silhouettes keep combat readable on devices without WebGL 2.
class PaperStage {
  private ctx: CanvasRenderingContext2D;
  private terrace = document.createElement('canvas');

  constructor(
    private canvas: HTMLCanvasElement,
    private config: ArenaConfig,
  ) {
    this.ctx = canvas.getContext('2d')!;
  }
  resize(w: number, h: number, quality: number) {
    const ratio = Math.min(window.devicePixelRatio || 1, quality / h, (quality * 16) / 9 / w);
    const width = (this.terrace.width = this.canvas.width = Math.round(w * ratio));
    const height = (this.terrace.height = this.canvas.height = Math.round(h * ratio));
    const c = this.terrace.getContext('2d')!;
    const r = Math.min(width / 92, height / 60);
    c.translate(width / 2, height / 2);
    c.scale(r, r);
    const water = c.createLinearGradient(0, -7, 0, 28);
    water.addColorStop(0, 'rgba(6,17,22,0)');
    water.addColorStop(0.3, '#14293191');
    water.addColorStop(0.32, '#58616a');
    water.addColorStop(1, '#0c1c21');
    c.fillStyle = water;
    c.fillRect(-width / r, -7, (width * 2) / r, height / r);
    c.fillStyle = '#162331';
    c.fillRect(-width / r, -1, (width * 2) / r, 0.29);
    c.fillRect(-width / r, 1.48, (width * 2) / r, 0.51);
    for (let i = -20; i <= 20; i++) {
      c.fillStyle = '#172332';
      c.fillRect(i * 9 - 0.42, -1.72, 0.84, 4.07);
      c.fillStyle = '#dfa853';
      c.fillRect(i * 9 - 0.5, -1.61, 1, 0.22);
      c.fillStyle = '#172332';
      for (let j = 1; j <= 5; j++) c.fillRect(i * 9 + j * 1.5, -0.964, 0.2, 2.71);
      if (Math.abs(i) === 4) {
        c.fillRect(i * 9 - 0.31, -16, 0.62, 15);
        c.fillRect(i * 9 - 3, -15.68, 6, 0.44);
        for (const dx of [-2, 2]) {
          c.fillStyle = '#172332';
          c.fillRect(i * 9 + dx, -15.54, 0.12, 1.63);
          c.fillStyle = '#ff9349';
          c.shadowBlur = 25;
          c.shadowColor = '#ffa244';
          c.beginPath();
          c.ellipse(i * 9 + dx, -12.02, 1.24, 2.1, 0, 0, pi * 2);
          c.fill();
          c.shadowBlur = 0;
          c.fillStyle = '#182730';
        }
      }
    }
    c.translate(0, 13);
    c.scale(1, 0.237);
    c.lineWidth = 0.217;
    c.strokeStyle = '#f4c98a';
    for (const radius of [14, 15, 17, 25, 28, 40, 41]) {
      c.beginPath();
      c.arc(0, 0, radius, 0, pi * 2);
      c.stroke();
    }
    for (let i = 0; i < 96; i++) {
      c.fillStyle = '#ffdc9e';
      c.fillRect(25.5, 0, i % 3 ? 1 : 2, 0.34);
      if (i % 12 === 0) c.stroke(new Path2D('M14 0L21 -1.4L26 0L21 1.4Z'));
      c.rotate(pi / 48);
    }
  }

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

  render(t: number, side: Side, kind: Gesture, p: number) {
    const { width: w, height: h } = this.canvas,
      c = this.ctx;
    const r = Math.min(w / 92, h / 60);
    c.clearRect(0, 0, w, h);
    c.drawImage(this.terrace, 0, 0);
    c.save();
    c.translate(w / 2, h / 2);
    c.scale(r, r);
    const motion = Math.sin(pi * p) ** 3;
    for (const sign of [1, -1]) {
      const active = sign === (side === 'hero' ? 1 : -1);
      c.save();
      c.scale(sign, 1);
      c.translate(-23 + (!defensive(kind) && active ? motion * 27 : 0), 13);
      c.scale(1, sign === -1 && this.config.boss ? 1.1 : 1);
      this.fighter(sign === 1, t + sign, active ? motion : 0, kind);
      c.restore();
    }
    c.restore();
  }
  dispose() {
    this.terrace.width = this.canvas.width = 0;
  }
}
