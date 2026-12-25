import * as T from 'three';
import { batch, box, canvasMap, cord, group, mesh, oval, paint, pi } from './battle-geometry';

export function hazeMap() {
  return canvasMap(128, (ctx) => {
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, '#fff');
    grad.addColorStop(0.25, 'rgba(255,255,255,.61)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  });
}

function ornament(ctx: CanvasRenderingContext2D, r: number, lit: boolean) {
  const circle = (radius: number, w: number) => {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, 2 * pi);
    ctx.stroke();
  };
  ctx.strokeStyle = lit ? '#fff' : 'rgba(202,163,101,.84)';
  ctx.fillStyle = lit ? '#fff' : '#a08a60';
  circle(r, 0.006 * r);
  circle(0.97 * r, 0.004 * r);
  circle(0.88 * r, 0.009 * r);
  circle(0.64 * r, 0.003 * r);
  circle(0.6 * r, 0.01 * r);
  ctx.save();
  ctx.scale(r, r);
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 3; j++) {
      const broken = i & (1 << j);
      const d = 0.676 + j * 0.061;
      if (broken) {
        ctx.fillRect(-0.134, d, 0.114, 0.036);
        ctx.fillRect(0.021, d, 0.114, 0.036);
      } else ctx.fillRect(-0.134, d, 0.268, 0.036);
    }
    ctx.rotate(pi / 8);
    ctx.lineWidth = 0.006;
    ctx.beginPath();
    ctx.moveTo(0, 0.43);
    ctx.lineTo(0.065, 0.73);
    ctx.lineTo(0, 0.935);
    ctx.lineTo(-0.065, 0.73);
    ctx.closePath();
    ctx.stroke();
    ctx.rotate(pi / 8);
  }
  ctx.restore();
  for (let i = 0; i < 96; i++) {
    ctx.fillRect(0.9 * r, 0, (i % 3 ? 0.029 : 0.057) * r, r * 0.005);
    ctx.rotate(pi / 48);
  }
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, 0.47 * r, 0, pi);
    ctx.arc(-0.235 * r, 0, 0.235 * r, pi, pi * 2);
    ctx.arc(0.235 * r, 0, 0.235 * r, pi, 0, true);
    ctx.lineWidth = 0.007 * r;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0.235 * r, 0, r * 0.052, 0, 2 * pi);
    ctx.fill();
    ctx.rotate(pi);
  }
}

export function sealMap() {
  return canvasMap(512, (ctx) => {
    ctx.translate(256, 256);
    ornament(ctx, 247, true);
  });
}

let lastFloor: { palette: number; texture: T.CanvasTexture } | undefined;

function pavement(region: number) {
  const palette = region % 4;
  if (lastFloor?.palette === palette) return lastFloor.texture.clone();
  const map = canvasMap(1536, (ctx) => {
    let seed = 893;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const palettes = ['#6a7472', '#66746b', '#888f9b', '#98856e'];
    ctx.fillStyle = palettes[palette]!;
    ctx.fillRect(0, 0, 1536, 1536);
    for (let i = 0; i < 3400; i++) {
      const x = rand() * 1536,
        y = rand() * 1536,
        s = 0.025 + 0.075 * rand();
      ctx.fillStyle = rand() > 0.45 ? '#101321' : '#bce5e2';
      ctx.globalAlpha = s;
      ctx.beginPath();
      ctx.ellipse(x, y, rand() * 62, rand() * 18, rand() - 0.5, 0, 2 * pi);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let y = 0; y < 1536; y += 96) {
      for (let x = -(y % 192 ? 96 : 0); x < 1536; x += 192) {
        ctx.fillStyle = 'rgba(3,14,19,' + rand() * 0.28 + ')';
        ctx.fillRect(x, y, 192, 96);
        ctx.strokeStyle = 'rgba(21,25,28,.84)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x, y, 192, 96);
        ctx.strokeStyle = 'rgba(228,232,217,.4)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + 2, y + 94);
        ctx.lineTo(x + 2, y + 2);
        ctx.lineTo(x + 189, y + 2);
        ctx.stroke();
        if (rand() < 0.5) {
          const dx = rand() * 117;
          ctx.strokeStyle = '#2b3634aa';
          ctx.beginPath();
          ctx.moveTo(x + dx, y);
          for (let k = 1; k < 6; k++) ctx.lineTo(x + dx + rand() * 12 + k * 7, y + rand() * 12 + k * 8);
          ctx.stroke();
        }
      }
    }
    ctx.translate(768, 768);
    const weather = ctx.createRadialGradient(0, 0, 36, 0, 0, 630);
    weather.addColorStop(0, '#18242920');
    weather.addColorStop(0.67, '#0b21314f');
    weather.addColorStop(1, '#081522b8');
    ctx.fillStyle = weather;
    ctx.fillRect(-768, -768, 1536, 1536);
    ctx.globalAlpha = 0.89;
    ornament(ctx, 348, false);
    ctx.globalAlpha = 1;
    const film = ctx.getImageData(0, 0, 1536, 1536);
    const pixels = film.data;
    for (let k = 0; k < pixels.length; k += 4) {
      const delta = (rand() - 0.5) * 38;
      pixels[k] = pixels[k]! + delta;
      pixels[k + 1] = pixels[k + 1]! + delta;
      pixels[k + 2] = pixels[k + 2]! + delta;
    }
    ctx.putImageData(film, 0, 0);
  });
  // Retain only the most recent CPU canvas. Each renderer owns its texture.
  lastFloor = { palette, texture: map };
  return map.clone();
}

export class Court {
  private readonly motes: T.InstancedMesh;
  private readonly lamps: T.Sprite[] = [];
  private readonly flaps: T.Group[] = [];
  private readonly snow: boolean;
  private readonly dummy = new T.Object3D();

  constructor(scene: T.Scene, region: number, haze: T.Texture) {
    this.snow = region % 4 === 2;
    const ground = new T.MeshPhongMaterial({ map: pavement(region), shininess: 15, specular: 0x474f58 });
    const stage = mesh(scene, new T.CircleGeometry(8, 100), ground);
    stage.rotation.x = -pi / 2;
    const fixed = group(scene);
    const timber = paint(region % 4 === 3 ? 0x60312a : 0x35252a);
    const stone = paint(0x616366);
    const bronze = paint(0xab7544, 36, 0x998770);
    const black = paint(0x17171e);
    const fire = new T.MeshBasicMaterial({ color: 0xffb45a });
    const red = new T.MeshPhongMaterial({ color: 0xed6231, emissive: 0xae1b0d });
    const flag = paint(0x8f2424);
    const railing = (x: number, z: number, a: number, i: number) => {
      const pole = group(fixed, x, 0, z);
      pole.rotation.y = -a;
      box(pole, stone, 0, 0.068, 0, 0.394, 0.136, 0.396);
      box(pole, timber, 0, 0.42, 0, 0.244, 0.8, 0.244);
      box(pole, bronze, 0, 0.797, 0, 0.269, 0.062, 0.269);
      box(pole, black, 0, 0.849, 0, 0.329, 0.081, 0.329);
      if (i !== 3) {
        oval(pole, bronze, 0, 0.944, 0, 0.106, 0.108, 0.106);
        return;
      }
      box(pole, timber, 0, 1.89, 0, 0.118, 2.149, 0.145);
      for (const y of [1, 1.103, 2.44, 2.613, 2.959]) box(pole, bronze, 0, y, 0, 0.157, 0.061, 0.183);
      cord(pole, timber, 0.062, [
        [-0.76, 2.83, 0],
        [-0.592, 2.769, 0],
        [0, 2.708, 0],
        [0.608, 2.761, 0],
        [0.753, 2.83, 0],
      ]);
      cord(pole, black, 0.047, [
        [-0.477, 2.797, 0],
        [0, 2.463, 0],
        [0.469, 2.786, 0],
      ]);
      for (const side of [-1, 1]) {
        const x = side * 0.545;
        const lamp = group(pole, x, 2.077, 0);
        box(lamp, black, 0, 0.416, 0, 0.016, 0.593, 0.016);
        oval(lamp, red, 0, 0, 0, 0.214, 0.329, 0.214);
        oval(lamp, fire, 0, -0.014, 0, 0.218, 0.244, 0.218);
        for (let j = 0; j < 8; j++) {
          const a = j * pi * 0.25;
          cord(lamp, bronze, 0.009, [
            [0.114 * Math.cos(a), -0.296, 0.114 * Math.sin(a)],
            [0.219 * Math.cos(a), 0, 0.219 * Math.sin(a)],
            [0.113 * Math.cos(a), 0.296, 0.113 * Math.sin(a)],
          ]);
        }
        for (const y of [-0.297, 0.297]) {
          box(lamp, bronze, 0, y, 0, 0.289, 0.076, 0.287);
          box(lamp, black, 0, y * 1.16, 0, 0.256, 0.038, 0.253);
        }
        cord(lamp, red, 0.024, [
          [0, -0.326, 0],
          [0, -0.589, 0],
          [-0.077, -0.874, 0],
        ]);
        const sprite = new T.Sprite(
          new T.SpriteMaterial({
            map: haze,
            color: 0xff6e21,
            transparent: true,
            opacity: 0.5,
            depthWrite: false,
            blending: T.AdditiveBlending,
          }),
        );
        sprite.position.copy(lamp.localToWorld(new T.Vector3())).z += 0.231;
        scene.add(sprite);
        this.lamps.push(sprite);
      }
      const cloth = group(scene, x, 2.789, z);
      cloth.rotation.y = -a;
      const flap = mesh(cloth, new T.PlaneGeometry(0.136, 1.294), flag, 0, -0.647, 0.194);
      flap.rotation.z = 0.043;
      this.flaps.push(cloth);
    };
    const step = 0.247;
    for (let i = -6; i <= 6; i++) {
      const a = step * i;
      railing(Math.sin(a) * 6.32, -Math.cos(a) * 6.32, a, Math.abs(i));
      const bar = group(fixed, Math.sin(a + step / 2) * 6.27, 0, -Math.cos(a + step / 2) * 6.27);
      bar.rotation.y = -a - step / 2;
      for (const y of [0.184, 0.644]) box(bar, timber, 0, y, 0, 1.56, 0.082, 0.099);
      for (let j = -2; j <= 2; j++) box(bar, timber, 0.234 * j, 0.39, 0, 0.05, 0.432, 0.055);
      box(bar, bronze, 0, 0.714, 0, 1.56, 0.015, 0.105);
    }
    batch(fixed);
    const leaves = new T.MeshBasicMaterial({
      color: [0xf08b47, 0xced77f, 0xffffff, 0xffc265][region % 4]!,
      side: T.DoubleSide,
    });
    this.motes = new T.InstancedMesh(new T.OctahedronGeometry(1), leaves, 86);
    this.motes.frustumCulled = false;
    scene.add(this.motes);
  }

  animate(t: number) {
    const dummy = this.dummy,
      snow = this.snow;
    for (let i = 0; i < this.motes.count; i++) {
      const s = 0.7 + 0.45 * Math.sin(i * 67.856);
      dummy.position.set(
        ((i * 1.267 + t * 0.976) % 17) - 8 + 0.334 * Math.cos(i + t * 2.13),
        6 - ((i * 2.967 + t * (snow ? 0.71 : 0.47)) % 6) + 0.084 * Math.sin(i + t * 2.67),
        ((i * 3.413) % 11) - 8.3,
      );
      dummy.rotation.set(i + t * 1.4, i * 2 + t * 1.9, i + t * 2.6);
      dummy.scale.set((snow ? 0.016 : 0.048) * s, 0.012 * s, 0.007 * s);
      dummy.updateMatrix();
      this.motes.setMatrixAt(i, dummy.matrix);
    }
    this.motes.instanceMatrix.needsUpdate = true;
    this.lamps.forEach((lamp, i) => lamp.scale.setScalar(1.675 + 0.168 * Math.sin(t * 6.6 + i)));
    this.flaps.forEach((flap, i) => (flap.rotation.z = 0.28 + 0.156 * Math.sin(t * 4 + i)));
  }
}
