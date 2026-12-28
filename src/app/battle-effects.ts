import * as T from 'three';
import { burn, canvasMap, cord, group, pi, type XYZ } from './battle-geometry';
import { sealMap } from './battle-court';
import { Aura } from './battle-aura';
import type { Gesture } from './battle-fighter';

const colors: Record<Gesture, number> = {
  sword: 0x48e6ff,
  fist: 0xffbb44,
  fire: 0xff4c11,
  storm: 0x936aff,
  heal: 0x4aff96,
  guard: 0xffdc66,
};

function arcMap() {
  return canvasMap(512, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    for (const [p, a] of [
      [0, 0],
      [0.6, 0.03],
      [0.82, 0.33],
      [0.865, 1],
      [0.905, 0.36],
      [1, 0],
    ]) {
      g.addColorStop(p, 'rgba(255,255,255,' + a + ')');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    ctx.globalCompositeOperation = 'destination-in';
    const end = ctx.createLinearGradient(0, 0, 512, 0);
    end.addColorStop(0, 'rgba(255,255,255,0)');
    end.addColorStop(0.63, 'white');
    end.addColorStop(0.933, 'white');
    end.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = end;
    ctx.fillRect(0, 0, 512, 512);
  });
}

function arc() {
  const geo = new T.BufferGeometry();
  const pts: number[] = [],
    uvs: number[] = [],
    indexes: number[] = [];
  for (let k = 0; k <= 60; k++) {
    const p = k / 60,
      a = 1.939 - p * 3.28;
    const span = 0.14 + 0.26 * p;
    for (const j of [0, 1]) {
      const radius = 1 - (1 - j) * span;
      pts.push(radius * Math.cos(a), radius * Math.sin(a), -0.26 + p * 0.43);
      uvs.push(p, 1 - j);
    }
    const i = k * 2;
    if (k) indexes.push(i - 2, i - 1, i, i - 1, i + 1, i);
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indexes);
  return geo;
}

export class Effects {
  readonly anchor: T.Group;
  private readonly aura:Aura;
  private readonly blades: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[] = [];
  private readonly sigil: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  private readonly halo: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  private readonly impact: T.Sprite;
  private readonly bloom: T.Sprite;
  private readonly thunder: T.Group;
  private readonly bolt: T.MeshBasicMaterial;
  private readonly light: T.PointLight;
  private readonly sparks: T.InstancedMesh<T.BufferGeometry, T.MeshBasicMaterial>;
  private readonly comet: T.InstancedMesh<T.BufferGeometry, T.MeshBasicMaterial>;
  private readonly dummy = new T.Object3D();

  constructor(scene: T.Scene, haze: T.Texture) {
    this.anchor = group(scene);
    this.aura = new Aura(this.anchor,haze);
    const disk = sealMap(),
      trace = arcMap(),
      slash = arc();
    this.sigil = new T.Mesh(new T.PlaneGeometry(2, 2), burn(disk, 0xffffff));
    this.halo = new T.Mesh(new T.PlaneGeometry(2, 2), burn(disk, 0xffffff));
    this.anchor.add(this.sigil, this.halo);
    for (let i = 0; i < 5; i++) {
      const trail = new T.Mesh(slash, burn(trace, 0xffffff));
      this.blades.push(trail);
      this.anchor.add(trail);
    }
    this.impact = new T.Sprite(
      new T.SpriteMaterial({ map: haze, transparent: true, depthWrite: false, blending: T.AdditiveBlending }),
    );
    this.bloom = new T.Sprite(this.impact.material.clone());
    this.thunder = group(this.anchor);
    this.bolt = new T.MeshBasicMaterial({
      color: 0xfaf2ff,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    for (let j = 0; j < 6; j++) {
      const path: XYZ[] = [[0, 0, 0]];
      for (let k = 1; k < 13; k++) {
        path.push([Math.sin(j * 17 + k * 33) * 0.317 + (j - 2.5) * k * 0.097, k * 0.361, 0.38 * Math.cos(j + k * 7)]);
      }
      cord(this.thunder, this.bolt, j % 3 ? 0.012 : 0.035, path, 18);
    }
    const hot = new T.MeshBasicMaterial({
      color: 0xffe5a0,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    this.sparks = new T.InstancedMesh(new T.OctahedronGeometry(1), hot, 117);
    this.comet = new T.InstancedMesh(new T.OctahedronGeometry(1), hot.clone(), 70);
    this.sparks.frustumCulled = this.comet.frustumCulled = false;
    this.light = new T.PointLight(0xffffff, 0, 5);
    // Keep the light count fixed so the first attack does not recompile materials.
    scene.add(this.light);
    this.anchor.add(this.sparks, this.comet, this.impact, this.bloom);
    this.anchor.visible = false;
  }

  draw(sign: number, kind: Gesture, p: number, sx: number, tx: number) {
    const active = p > 0 && p < 1;
    this.anchor.visible = active;
    if (!active) {
      this.light.intensity = 0;
      return;
    }
    this.anchor.scale.x = sign;
    const defense = kind === 'guard' || kind === 'heal';
    const storm = kind === 'storm',
      fire = kind === 'fire';
    const normal = kind === 'sword' || kind === 'fist';
    const x = defense ? sx : tx;
    const ease = (a: number, b: number) => T.MathUtils.smoothstep(p, a, b);
    const flare = ease(0.31, 0.47) * (1 - ease(0.47, 0.86));
    const gather = ease(0, 0.223) * (1 - ease(0.25, 0.635));
    const cast = ease(0, 0.265) * (1 - ease(0.67, 1));
    const hit = ease(0.398, 0.468) * (1 - ease(0.52, 0.937));
    const distance = ease(0.211, 0.481);
    const tone = new T.Color(colors[kind]);
    const ice = tone.clone().lerp(new T.Color(0xffffff), 0.552);

    this.aura.draw(kind,p,sx,tx,tone,ice);
    this.sigil.material.color.copy(tone);
    this.sigil.material.opacity = cast * (defense ? 0.94 : 0.656);
    this.sigil.rotation.set(-pi / 2, 0, p * 1.612);
    this.sigil.position.set(storm ? tx : sx, 0.025, 0);
    this.sigil.scale.setScalar(0.39 + ease(0, 0.412) * (defense ? 1.132 : 1));
    this.halo.material.color.copy(ice);
    this.halo.material.opacity = defense ? cast * 0.9 : fire || storm ? gather * 0.86 : 0;
    this.halo.position.set(sx + (kind === 'heal' ? 0 : 0.774), 1.309, kind === 'heal' ? -0.42 : 0.152);
    this.halo.rotation.set(0, kind === 'heal' ? 0 : 1.015, -p * 1.514);
    this.halo.scale.setScalar(0.552 + ease(0, 0.265) * 0.681);

    this.light.intensity = defense ? cast * 5 : flare * 8 + gather * 2;
    this.light.position.set(sx+(x-sx)*distance,1.31,.961);
    this.anchor.localToWorld(this.light.position);
    this.light.color.copy(tone);
    this.bloom.position.set(sx + (x - sx) * distance, 1.19, 0.23);
    this.bloom.scale.setScalar((fire ? 2.27 : 1.56) * cast);
    this.bloom.material.color.copy(tone);
    this.bloom.material.opacity = defense ? 0.37 * cast : .62*(gather + flare);
    this.impact.position.set(x, 1.346, 0.452);
    this.impact.scale.set(4.757 * flare, 0.621 * flare, 1);
    this.impact.material.color.copy(ice);
    this.impact.material.opacity = defense ? 0 : flare;
    this.thunder.visible = storm && hit > 0;
    if (storm) {
      this.thunder.position.set(tx, 0.382, 0.094);
      this.thunder.rotation.y = Math.floor(p * 24) * 1.42;
      this.bolt.opacity = hit * (0.796 + 0.192 * Math.sin(p * 69));
    }

    this.blades.forEach((blade, i) => {
      const direction = i % 2 ? 1 : -1;
      blade.material.color.copy(i === 0 ? ice : tone);
      const peak =
        T.MathUtils.smoothstep(p, 0.162 + i * 0.024, 0.429 + i * 0.024) * (1 - ease(0.45 + i * 0.03, 0.815 + i * 0.02));
      blade.material.opacity = normal ? peak : cast * 0.781;
      if (normal) {
        blade.position.set(sx + 0.114 + i * 0.083, 1.346 - i * 0.047, 0.427);
        blade.rotation.set((kind === 'fist' ? 1.248 : 0.423) + i * 0.225, -0.192 + i * 0.063, 0.952 - p * 1.81);
        blade.scale.setScalar((kind === 'sword' ? 2.348 : 1.74) * (0.621 + 0.529 * ease(0.17, 0.47)) - i * 0.098);
      } else if (defense) {
        blade.position.set(x, 0.138 + ((i * 0.185 + p * 0.93) % 1) * 1.96, 0.037);
        blade.rotation.set(pi / 2 + 0.082 * i, 0, p * 4 * direction + i * 2);
        blade.scale.setScalar(1.214 - i * 0.082);
        blade.material.opacity *= 0.57;
      } else {
        blade.position.set(fire ? sx + (tx - sx) * distance : tx, 0.753 + i * 0.17, 0.133);
        blade.rotation.set(0.585 + i * 0.068, 0, p * 5 * direction + i * 0.416);
        blade.scale.setScalar(0.485 + hit * 1.288 + i * 0.094);
        blade.material.opacity = storm ? flare : peak;
      }
    });
    this.sparks.visible = defense || hit > 0;
    this.sparks.material.color.copy(ice);
    this.sparks.material.opacity = defense ? cast : hit;
    const fly = Math.max(0, p - 0.406);
    const o = this.dummy;
    for (let i = 0; i < this.sparks.count; i++) {
      const a = i * 2.399963;
      const speed = 1.382 + ((i * 13.124) % 5);
      const drift = fly * speed;
      if (defense) {
        o.position.set(x + Math.cos(a + p) * 0.791, (i * 0.312 + p * 2.416) % 2.756, Math.sin(a + p) * 0.791);
        o.scale.set(0.014, 0.048, 0.014);
        o.rotation.set(0, a, 0.03);
      } else {
        o.position.set(
          x + drift * Math.cos(a),
          1.276 + drift * Math.sin(a) - 1.917 * fly * fly,
          0.441 + drift * Math.cos(a * 0.49) * 0.43,
        );
        o.scale.set(0.128 * hit + 0.028, 0.014, 0.01);
        o.rotation.set(0, 0, a);
      }
      o.updateMatrix();
      this.sparks.setMatrixAt(i, o.matrix);
    }
    this.sparks.instanceMatrix.needsUpdate = true;
    this.comet.material.opacity = defense ? 0 : gather;
    this.comet.material.color.copy(tone);
    for (let i = 0; i < this.comet.count; i++) {
      const k = (i * 0.382) % 1;
      const a = i * 4.71 + p * 7.19;
      o.position.set(sx + (x - sx) * distance * k, 1.205 + 0.519 * Math.sin(a), 0.271 + 0.34 * Math.cos(a));
      o.scale.set(0.147 + k * 0.15, 0.019, 0.019);
      o.rotation.set(0, 0, (k - 0.51) * 0.361);
      o.updateMatrix();
      this.comet.setMatrixAt(i, o.matrix);
    }
    this.comet.instanceMatrix.needsUpdate = true;
  }
}
