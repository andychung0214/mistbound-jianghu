import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const pi = Math.PI;
export const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export type XYZ = [number, number, number];
export type Paint = number | T.Material;
export type Section = [number, number, number, number?, number?];

export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const o = new T.Group();
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}

export const paint = (color: number, shininess = 12, specular = 0x282828) =>
  new T.MeshPhongMaterial({ color, shininess, specular, side: T.DoubleSide });

export function mesh(parent: T.Object3D, geo: T.BufferGeometry, color: Paint, x = 0, y = 0, z = 0) {
  const obj = new T.Mesh(geo, typeof color === 'number' ? paint(color) : color);
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}

export function oval(o: T.Object3D, c: Paint, x: number, y: number, z: number, w: number, h: number, d: number) {
  const shape = mesh(o, new T.SphereGeometry(1, 12, 10), c, x, y, z);
  shape.scale.set(w, h, d);
  return shape;
}

export function box(o: T.Object3D, c: Paint, x: number, y: number, z: number, w: number, h: number, d: number) {
  return mesh(o, new T.BoxGeometry(w, h, d), c, x, y, z);
}

// Elliptical cross sections. Optional wave adds radial pleats to fabric.
export function shape(o: T.Object3D, c: Paint, rows: Section[], wave = 0, count = 20) {
  const pts: number[] = [],
    indices: number[] = [];
  rows.forEach(([y, width, depth, x = 0, z = 0], j) => {
    for (let i = 0; i < count; i++) {
      const a = (2 * pi * i) / count;
      const r = 1 + wave * (0.75 * Math.sin(a * 8 + y * 2) + 0.25 * Math.sin(a * 4));
      pts.push(x + Math.cos(a) * width * r, y, z + Math.sin(a) * depth * r);
      const l = j * count + i,
        n = j * count + ((i + 1) % count);
      if (j) indices.push(l, n, l - count, n, n - count, l - count);
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return mesh(o, geo, c);
}

export function cord(o: T.Object3D, c: Paint, r: number, pts: XYZ[], segments = 10) {
  const path = new T.CatmullRomCurve3(pts.map(([x, y, z]) => v(x, y, z)));
  return mesh(o, new T.TubeGeometry(path, segments, r, 6, false), c);
}

export function cloth(o: T.Object3D, c: Paint, pts: XYZ[], widths: number[], axis: XYZ = [0, 1, 0], smooth = false) {
  const pos: number[] = [],
    index: number[] = [];
  if (smooth) {
    const spline = new T.CatmullRomCurve3(pts.map(([x, y, z]) => v(x, y, z)));
    const steps = 4;
    pts = spline.getPoints((pts.length - 1) * steps).map((pt) => [pt.x, pt.y, pt.z]);
    widths = pts.map((_, i) => {
      const k = Math.floor(i / steps);
      return T.MathUtils.lerp(widths[k]!, widths[k + 1] ?? 0, i / steps - k);
    });
  }
  pts.forEach(([x, y, z], i) => {
    const w = widths[i]!;
    for (const s of [-1, 1]) pos.push(x + s * w * axis[0], y + s * w * axis[1], z + s * w * axis[2]);
    const k = i * 2;
    if (k) index.push(k - 2, k - 1, k, k - 1, k + 1, k);
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return mesh(o, geo, c);
}

// Bake immovable surfaces together per material while keeping each joint independent.
export function batch(root: T.Group) {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const buckets = new Map<T.Material, T.BufferGeometry[]>();
  root.traverse((child) => {
    if (!(child instanceof T.Mesh)) return;
    const material = child.material;
    const geo: T.BufferGeometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, child.matrixWorld));
    geo.deleteAttribute('uv');
    child.geometry.dispose();
    if (!buckets.has(material)) buckets.set(material, []);
    buckets.get(material)!.push(geo);
  });
  root.clear();
  for (const [mat, geos] of buckets) {
    if (geos.length === 1) mesh(root, geos[0]!, mat);
    else {
      const result = mergeGeometries(geos);
      if (result) mesh(root, result, mat);
      for (const geo of geos) geo.dispose();
    }
  }
}

export function canvasMap(side: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  draw(canvas.getContext('2d', { willReadFrequently: true })!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function burn(map: T.Texture, color: number) {
  return new T.MeshBasicMaterial({
    map,
    color,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
  });
}

export function disposeScene(scene: T.Object3D) {
  const materials = new Set<T.Material>();
  const textures = new Set<T.Texture>();
  const geometries = new Set<T.BufferGeometry>();
  scene.traverse((node) => {
    if (node instanceof T.Mesh || node instanceof T.Sprite || node instanceof T.Points) {
      if (!(node instanceof T.Sprite)) geometries.add(node.geometry);
      for (const mat of [node.material].flat()) {
        if (mat.map) textures.add(mat.map);
        materials.add(mat);
      }
    }
  });
  for (const item of [...materials, ...textures, ...geometries]) item.dispose();
}
