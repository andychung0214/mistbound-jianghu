import * as T from 'three';
import { batch, box, cloth, cord, group, oval, paint, pi, shape, v, type XYZ } from './battle-geometry';

export interface Costume {
  face: number;
  hair: number;
  robe: number;
  gear: number;
  eyes?:number;
  jaw?:number;
  nose?:number;
  sash?:number;
  weapon?: number;
  armor?: number;
}
export type Gesture = 'sword' | 'fist' | 'guard' | 'heal' | 'storm' | 'fire';

const up = v(0, 1, 0);
function segment(joint: T.Group, base: T.Vector3, end: T.Vector3) {
  const line = end.clone().sub(base);
  joint.position.copy(base);
  joint.scale.y = line.length();
  joint.quaternion.setFromUnitVectors(up, line.normalize());
}

export class Fighter {
  readonly root: T.Group;
  readonly body: T.Group;
  readonly head: T.Group;
  readonly blade: T.Group;
  readonly scarf: T.Group;
  readonly tail: T.Group;
  readonly limbs: T.Group[] = [];
  readonly cape: T.Group;
  readonly glow: T.MeshBasicMaterial;
  readonly size: number;

  constructor(parent: T.Object3D, look: Costume, enemy: boolean, boss: boolean, chapter = 0) {
    const { face, hair, robe, gear, armor = -1, weapon = -1 } = look;
    const ink = paint(0x10121d);
    const dark = paint(0x272733);
    const skin = paint(enemy ? 0xb57759 : 0xdfa57c);
    const bronze = paint(0x9f6d39, 30, 0x98714d);
    const gold = paint(boss ? 0xffc759 : 0xe1b572, 58, 0xc09566);
    const ore = [0x6babc7, 0x68b8a6, 0xafcbdc, 0xda9b47];
    const steel = paint(weapon < 0 ? 0x879baf : ore[weapon % 4], 56, 0x8ca7bf);
    const plate = armor < 0 ? bronze : paint(ore[armor % 4], 48, 0x725a3e);
    const silver = paint(0xd7edf2, 78, 0xf1f8ff);
    const foes = [0x4b363e, 0xbab6ac, 0x3e483c, 0x844834, 0x202c42, 0x795c4b, 0x32323c, 0x581729];
    const clothColor = enemy
      ? foes[(chapter + (boss ? 1 : 3) * Math.floor(chapter / 8)) % 8]!
      : [0x165e61, 0xe2dfce, 0x862938, 0x355689][robe]!;
    const silk = paint(clothColor, 8, 0x383431);
    const sash = paint(enemy ? (boss ? 0xe48f38 : 0xb36445) : [0xb2292b,0x2a696b,0xd8b667][look.sash??0]);
    const trim = paint(enemy ? 0x201823 : 0x132235);
    const hairColor = enemy && (boss || chapter % 8 === 2) ? paint(0xc5c0ba) : ink;
    this.size = boss ? 1.095 : enemy ? 1 + 0.04 * Math.sin(chapter * 3.87) : 1;
    this.root = group(parent);
    this.root.scale.set(enemy ? -this.size : this.size, this.size, this.size);
    this.body = group(this.root, 0, 1);
    const fixed = group(this.body);
    // Tunic, crossing lapels, throat and layered sash.
    shape(
      fixed,
      silk,
      [
        [-0.24, 0.35, 0.225],
        [-0.11, 0.265, 0.185],
        [0.16, 0.212, 0.142],
        [0.32, 0.24, 0.162],
        [0.57, 0.326, 0.184],
        [0.701, 0.293, 0.16],
        [0.765, 0.115, 0.112],
      ],
      0.052,
      40,
    );
    shape(fixed, skin, [
      [0.672, 0.104, 0.096],
      [0.92, 0.094, 0.087],
    ]);
    for (const s of [-1, 1]) {
      const points: XYZ[] = [
        [s * 0.13, 0.76, -0.05],
        [s * 0.15, 0.735, 0.115],
        [s * 0.094, 0.597, 0.19],
        [-s * 0.069, 0.395, 0.184],
        [-s * 0.182, 0.22, 0.108],
      ];
      if (s === -1) points.splice(-2, 2, [0, 0.496, 0.19]);
      cloth(fixed, trim, points, [0.04, 0.053, 0.067, 0.055, 0.047], [0.94, -0.38 * s, 0.03]);
      cord(fixed, gold, 0.009, points);
      for (let layer = 0; layer < (enemy ? 3 : armor < 0 ? 1 : 2 + Math.floor(armor / 4)); layer++) {
        const a = oval(
          fixed,
          layer % 2 ? plate : trim,
          s * (0.291 + 0.02 * layer),
          0.659 - 0.056 * layer,
          0,
          0.155,
          0.087,
          0.193,
        );
        a.rotation.z = -s * 0.29;
      }
      if (armor >= 0 || boss) {
        const y = 0.666;
        for (let k = 0; k < 3; k++) {
          const h = y - k * 0.087;
          const x = 0.14 - k * 0.022;
          const scale = oval(fixed, k === 1 ? trim : plate, s * x, h, 0.163, 0.114, 0.064, 0.033);
          scale.rotation.z = s * 0.276;
          oval(fixed, gold, s * x, h, 0.202, 0.014, 0.014, 0.011);
        }
      }
      cord(fixed, bronze, 0.018, [
        [s * 0.205, 0.748, 0.1],
        [s * 0.335, 0.692, 0.18],
        [s * 0.403, 0.59, 0.079],
      ]);
    }
    shape(
      fixed,
      sash,
      [
        [0.028, 0.266, 0.187],
        [0.21, 0.24, 0.16],
      ],
      0.024,
      40,
    );
    shape(fixed, ink, [
      [0.06, 0.276, 0.194],
      [0.163, 0.261, 0.187],
    ]);
    for (const y of [0.066, 0.155])
      shape(fixed, bronze, [
        [y, 0.287, 0.198],
        [y + 0.012, 0.285, 0.197],
      ]);
    box(fixed, gold, 0, 0.115, 0.2, 0.148, 0.104, 0.033);
    oval(fixed, silk, 0, 0.115, 0.223, 0.044, 0.037, 0.018);
    cord(fixed, bronze, 0.012, [
      [0.06, 0.085, 0.2],
      [0.21, -0.059, 0.16],
      [0.268, -0.094, 0.035],
      [0.245, 0.102, -0.084],
    ]);
    shape(
      fixed,
      sash,
      [
        [0.675, 0.18, 0.16],
        [0.725, 0.164, 0.163],
        [0.788, 0.141, 0.126],
      ],
      0.051,
    );
    batch(fixed);

    this.head = group(this.body, 0, 0.795);
    const chin = (face === 0 ? 0.073 : 0.101) + (look.jaw??0)*.00018;
    const noseWidth = .03 + (look.nose??0)*.00008;
    const eyeHeight = .009 + (look.eyes??0)*.000035;
    const cheek = face === 2 ? 0.162 : 0.146;
    shape(this.head, skin, [
      [-0.015, 0.006, 0.022, 0, 0.098],
      [0.022, chin, 0.103, 0, 0.062],
      [0.077, cheek * 0.89, 0.139, 0, 0.027],
      [0.174, cheek, 0.17],
      [0.274, 0.136, 0.163],
      [0.349, 0.076, 0.079],
      [0.36, 0.009, 0.009],
    ]);
    const lip = paint(0x7a4134);
    cord(this.head, lip, 0.007, [
      [-0.047, 0.063, 0.158],
      [0.002, 0.061, 0.169],
      [0.045, 0.067, 0.157],
    ]);
    shape(this.head, skin, [
      [0.093, 0.016, 0.016, 0, 0.171],
      [0.115, noseWidth, 0.028, 0, 0.176],
      [0.207, 0.017, 0.014, 0, 0.158],
    ]);
    for (const s of [-1, 1]) {
      oval(this.head, skin, s * 0.142, 0.128, -0.025, 0.027, 0.049, 0.031);
      oval(this.head, ink, s * 0.066, 0.154, 0.154, 0.036, eyeHeight, 0.008).rotation.y = 0.37 * s;
      oval(this.head, silver, s * 0.065, 0.154, 0.162, 0.006, 0.005, 0.005);
      cord(this.head, ink, 0.011, [
        [s * 0.022, 0.181, 0.171],
        [s * 0.078, 0.193, 0.15],
        [s * 0.117, 0.209, 0.116],
      ]);
      oval(this.head, hairColor, s * 0.131, 0.197, 0.039, 0.033, 0.1, 0.068);
      cloth(
        this.head,
        hairColor,
        [
          [s * 0.038, 0.324, 0.122],
          [s * 0.115, 0.263, 0.132],
          [s * 0.112, 0.17, 0.142],
          [s * 0.147, 0.032, 0.114],
          [s * 0.124, -0.065, 0.151],
        ],
        [0.038, 0.022, 0.016, 0.008, 0.001],
        [1, 0, 0.2],
      );
    }
    if (gear === 1)
      cord(this.head, lip, 0.005, [
        [-0.128, 0.144, 0.082],
        [-0.103, 0.106, 0.132],
        [-0.074, 0.081, 0.159],
      ]);
    if (gear === 2) oval(this.head, sash, 0, 0.223, 0.167, 0.01, 0.02, 0.009);
    if (face === 2)
      cord(this.head, dark, 0.014, [
        [-0.108, 0.051, 0.101],
        [-0.061, 0.019, 0.151],
        [0, 0.014, 0.169],
        [0.061, 0.019, 0.151],
        [0.108, 0.051, 0.101],
      ]);
    oval(this.head, hairColor, 0, 0.272, -0.034, 0.171, 0.13, 0.194);
    oval(this.head, hairColor, 0, 0.18, -0.096, 0.166, 0.205, 0.136);
    const top = hair === 1 ? 0.28 : 0.4;
    oval(this.head, hairColor, 0, top, -0.104, 0.105, 0.121, 0.113);
    if (hair !== 1) {
      shape(this.head, hair === 0 ? sash : gold, [
        [0.362, 0.115, 0.129, 0, -0.095],
        [0.421, 0.111, 0.127, 0, -0.095],
      ]);
      cord(this.head, gold, 0.012, [
        [-0.178, 0.41, -0.087],
        [0, 0.435, -0.113],
        [0.178, 0.46, -0.099],
      ]);
    }
    if (enemy && !boss && chapter % 3 === 0) {
      shape(
        this.head,
        bronze,
        [
          [0.233, 0.392, 0.408],
          [0.279, 0.287, 0.299],
          [0.446, 0.054, 0.06],
          [0.504, 0.01, 0.01],
        ],
        0.017,
        48,
      );
      shape(
        this.head,
        ink,
        [
          [0.226, 0.401, 0.419],
          [0.247, 0.411, 0.428],
        ],
        0.008,
        48,
      );
      shape(
        this.head,
        gold,
        [
          [0.241, 0.414, 0.432],
          [0.247, 0.413, 0.431],
        ],
        0,
        48,
      );
      shape(this.head, trim, [
        [0, 0.108, 0.112, 0, 0.043],
        [0.13, 0.158, 0.183],
      ]);
    }
    if (enemy && !boss && chapter % 3 === 1) {
      shape(this.head, sash, [
        [0.193, 0.172, 0.206],
        [0.261, 0.177, 0.192],
      ]);
    }
    if (enemy && !boss && chapter % 3 === 2) {
      shape(this.head, ink, [
        [0.016, 0.136, 0.155],
        [0.142, 0.166, 0.197],
      ]);
      cord(this.head, bronze, 0.008, [
        [-0.155, 0.083, 0.041],
        [0, 0.129, 0.191],
        [0.155, 0.083, 0.041],
      ]);
    }
    if (boss) {
      for (const s of [-1, 1])
        cord(this.head, gold, 0.021, [
          [0, 0.392, 0.048],
          [s * 0.139, 0.482, -0.057],
          [s * 0.165, 0.592, -0.143],
        ]);
      shape(this.head, ink, [
        [0.104, 0.158, 0.164, 0, 0.042],
        [0.193, 0.171, 0.192, 0, 0.019],
      ]);
      for (const s of [-1, 1]) {
        oval(this.head, gold, 0.054 * s, 0.148, 0.201, 0.031, 0.0055, 0.004).rotation.z = s * 0.25;
        cord(this.head, bronze, 0.006, [
          [s * 0.122, 0.182, 0.152],
          [s * 0.06, 0.19, 0.197],
          [0, 0.183, 0.212],
        ]);
      }
    }
    batch(this.head);
    this.tail = group(this.head, 0, top, -0.157);
    for (let i = 0; i < (hair === 2 ? 2 : 8); i++) {
      const x = (i - 3) * 0.016,
        len = 0.54 + 0.114 * Math.sin(i * 5);
      const loose = hair === 1;
      const path: XYZ[] = [
        [0, 0, 0],
        [x, -0.032, -0.112],
        [x * 1.5, -0.289, loose ? -0.17 : -0.29],
        [x * 2.2, -len, loose ? -0.27 : -0.487],
        [x * 2.7, -len - 0.16, loose ? -0.28 : -0.628],
      ];
      cloth(this.tail, hairColor, path, [0.028, 0.044, 0.049, 0.03, 0.001], [0.7, -0.64, 0.72], true);
    }
    batch(this.tail);

    this.scarf = group(this.body, -0.102, 0.747, -0.081);
    for (const i of [-1, 1]) {
      cloth(
        this.scarf,
        sash,
        [
          [0, 0, 0],
          [-0.344, -0.045, 0.018],
          [-0.58, 0.044 * i, -0.047],
          [-0.865, -0.113 + i * 0.067, 0.047],
          [-1.161, 0.141 * i, -0.12],
          [-1.27 - i * 0.12, 0.074 * i, -0.15],
        ],
        [0.061, 0.056, 0.05, 0.042, 0.034, 0.001],
        [0, 1, -0.45],
        true,
      );
    }
    batch(this.scarf);
    this.cape = group(this.body, 0, 0.025, -0.026);
    for (let i = 0; i < 10; i++) {
      const a = (i * 2 * pi) / 10,
        x = Math.cos(a),
        z = Math.sin(a),
        len = 0.795 + 0.118 * Math.cos(a * 3);
      const pts: XYZ[] = [
        [x * 0.26, 0, z * 0.178],
        [x * 0.318 - 0.015, -0.226, z * 0.218],
        [x * 0.46 - 0.182, -0.464, z * 0.289],
        [x * 0.605 - 0.3, -len + 0.084, z * 0.335],
        [x * 0.676 - 0.338, -len, z * 0.325],
      ];
      const axis: XYZ = [-0.99 * z, -0.085, 0.81 * x];
      cloth(this.cape, i % 3 === 2 ? trim : silk, pts, [0.114, 0.143, 0.18, 0.243, 0.211], axis, true);
      if (i % 2 === 0) {
        const edge = pts.map(
          ([px, py, pz], j): XYZ => [
            px + axis[0] * (0.094 + j * 0.028),
            py + axis[1] * 0.14,
            pz + axis[2] * (0.095 + j * 0.028),
          ],
        );
        cord(this.cape, bronze, 0.009, edge);
      }
    }
    cloth(
      this.cape,
      sash,
      [
        [0.095, 0, 0.221],
        [0.069, -0.204, 0.313],
        [0.006, -0.393, 0.338],
        [-0.194, -0.67, 0.448],
        [-0.305, -0.72, 0.469],
      ],
      [0.06, 0.055, 0.049, 0.044, 0.008],
      [1, 0, 0],
    );
    batch(this.cape);

    for (const side of [-1, 1]) {
      const thigh = group(this.root),
        boot = group(this.root),
        upper = group(this.root),
        fore = group(this.root);
      this.limbs.push(thigh, boot, upper, fore);
      shape(
        thigh,
        trim,
        [
          [-0.06, 0.095, 0.11],
          [0.35, 0.149, 0.153],
          [0.86, 0.131, 0.128],
          [1.13, 0.096, 0.096],
        ],
        0.071,
      );
      if (side === 1) {
        shape(
          thigh,
          silk,
          [
            [0, 0.142, 0.128],
            [0.27, 0.174, 0.183],
            [0.62, 0.185, 0.214],
            [0.794, 0.184, 0.214],
          ],
          0.076,
          32,
        );
        shape(
          thigh,
          bronze,
          [
            [0.688, 0.187, 0.215],
            [0.71, 0.187, 0.215],
          ],
          0.076,
          32,
        );
        shape(
          thigh,
          trim,
          [
            [0.724, 0.19, 0.224],
            [0.808, 0.19, 0.222],
          ],
          0.076,
          32,
        );
      }
      oval(boot, ink, 0, 0.054, 0, 0.101, 0.187, 0.101);
      shape(boot, dark, [
        [0, 0.083, 0.077],
        [0.63, 0.114, 0.11],
        [0.89, 0.128, 0.121],
        [1, 0.106, 0.107],
      ]);
      for (let i = 0; i < 4; i++) {
        const w = 0.09 + i * 0.009;
        shape(boot, i === 3 ? bronze : trim, [
          [0.1 + i * 0.187, w, w],
          [0.137 + i * 0.187, w, w],
        ]);
      }
      const foot = group(this.root, side * 0.58, 0.082, side * 0.116);
      foot.rotation.y = side * 1.05;
      oval(foot, ink, 0, 0.019, 0.052, 0.103, 0.1, 0.209);
      oval(foot, trim, 0, -0.041, 0.062, 0.109, 0.041, 0.223);
      oval(foot, ink, 0, 0.041, 0.182, 0.083, 0.043, 0.075);
      shape(
        upper,
        silk,
        [
          [-0.15, 0.089, 0.093],
          [0, 0.15, 0.15],
          [0.49, 0.148, 0.157],
          [0.85, 0.16, 0.17],
          [1.21, 0.112, 0.118],
        ],
        0.066,
        36,
      );
      oval(upper, silk, 0, 0, 0, 0.14, 0.29, 0.142);
      shape(fore, trim, [
        [-0.12, 0.117, 0.123],
        [0.21, 0.135, 0.139],
        [0.76, 0.076, 0.076],
        [0.94, 0.075, 0.074],
      ]);
      for (let i = 0; i < 4; i++) {
        const w = 0.104 + i * 0.009;
        shape(fore, i % 2 ? bronze : ink, [
          [0.84 - i * 0.173, w, w],
          [0.909 - i * 0.173, w, w],
        ]);
      }
      oval(fore, skin, 0, 1, 0, 0.076, 0.198, 0.079);
      oval(fore, skin, 0.057, 0.975, 0, 0.032, 0.138, 0.045);
      for (const o of [thigh, boot, upper, fore, foot]) batch(o);
    }

    this.blade = group(this.root);
    const w = boss ? 0.102 : weapon < 0 ? 0.05 : 0.058 + Math.floor(weapon / 4) * 0.012;
    this.glow = new T.MeshBasicMaterial({ color: boss ? 0xff9a42 : 0xd2ffff, side: T.DoubleSide });
    shape(
      this.blade,
      steel,
      [
        [0.18, w, 0.021],
        [1.127, w * 0.66, 0.015],
        [1.329, 0.001, 0.001],
      ],
      0,
      4,
    );
    cloth(
      this.blade,
      silver,
      [
        [w * 0.47, 0.21, 0.009],
        [w * 0.404, 0.96, 0.011],
        [w * 0.32, 1.126, 0.01],
        [0, 1.322, 0.001],
      ],
      [w * 0.51, w * 0.351, w * 0.31, 0.001],
      [1, 0, 0],
    );
    cord(this.blade, this.glow, 0.006, [
      [w, 0.193, 0],
      [w * 0.68, 1.115, 0],
      [0, 1.335, 0],
    ]);
    shape(this.blade, ink, [
      [-0.241, 0.034, 0.03],
      [0.207, 0.034, 0.03],
    ]);
    for (let i = -4; i < 5; i++)
      shape(this.blade, bronze, [
        [i * 0.047, 0.036, 0.036],
        [i * 0.047 + 0.014, 0.036, 0.036],
      ]);
    oval(this.blade, gold, 0, -0.219, 0, 0.054, 0.047, 0.052);
    oval(this.blade, gold, 0, 0.192, 0, 0.107, 0.054, 0.059);
    if (weapon >= 0 || boss) {
      oval(this.blade, steel, 0, 0.19, 0.059, 0.045, 0.039, 0.02);
      for (let i = 0; i < 1 + Math.floor(weapon / 4); i++) {
        const y = 0.284 + i * 0.12;
        cord(this.blade, gold, 0.008, [
          [-w * 0.78, y, 0.009],
          [0, y + 0.059, 0.023],
          [w * 0.78, y, 0.009],
        ]);
      }
      for (const s of [-1, 1]) {
        cord(this.blade, bronze, 0.013, [
          [s * 0.054, 0.166, 0],
          [s * 0.107, 0.204, 0],
          [s * 0.085, 0.318, 0],
        ]);
      }
    }
    cord(this.blade, gold, 0.021, [
      [-0.167, 0.201, 0],
      [-0.118, 0.153, 0],
      [0, 0.18, 0],
      [0.118, 0.153, 0],
      [0.167, 0.201, 0],
    ]);
    batch(this.blade);
  }

  pose(t: number, gesture: Gesture, phase: number, recoil: number) {
    const ease = (start: number, end: number) => T.MathUtils.smoothstep(phase, start, end);
    const gather = ease(0, 0.25) * (1 - ease(0.25, 0.47));
    const strike = ease(0.24, 0.5) * (1 - ease(0.61, 0.99));
    const cast = ease(0, 0.25) * (1 - ease(0.75, 1));
    const ranged = gesture === 'storm' || gesture === 'fire';
    const passive = gesture === 'guard' || gesture === 'heal';
    const sword = gesture === 'sword';
    const brace = passive ? cast : 0;
    const charge = ranged ? cast : 0;
    const release = ranged ? strike : 0;
    const swing = passive || ranged ? 0 : strike;
    const idle = Math.sin(t * 2.87),
      flick = Math.sin(t * 5.7);
    this.body.rotation.z = -0.077 + 0.078 * gather - 0.226 * swing + 0.313 * recoil + 0.017 * idle;
    this.body.rotation.y = 0.419 + 0.096 * idle + 0.615 * gather - 0.432 * swing + 0.164 * recoil;
    this.body.position.set(
      0.166 * swing - recoil * 0.068,
      1.014 + idle * 0.015 - gather * 0.119 - swing * 0.067 - recoil * 0.079,
      0,
    );
    this.head.rotation.y = 0.825 - 0.76 * this.body.rotation.y + 0.063 * Math.sin(t * 1.86);
    this.head.rotation.z = -this.body.rotation.z * 0.52 - 0.032 * idle;
    this.scarf.rotation.set(0.19 * flick, -0.449 + 0.111 * idle, -0.112 * flick + 0.131 * idle - 0.305 * swing);
    this.cape.rotation.z = -0.128 + 0.042 * idle - 0.329 * swing;
    this.tail.rotation.x = 0.112 * flick + 0.393 * swing - 0.3 * recoil;
    this.tail.rotation.y = 0.134 * idle;
    this.body.updateMatrix();
    const hips = this.body.position.clone();
    let index = 0;
    for (const side of [-1, 1]) {
      const hip = v(side * 0.12, 0, side * 0.092).add(hips);
      const foot = v(side * 0.58, 0.096, side * 0.116);
      const knee = v(side * 0.371 + 0.199 + 0.12 * gather + 0.085 * swing, 0.474 - 0.043 * swing, 0.134 + side * 0.105);
      segment(this.limbs[index++]!, hip, knee);
      segment(this.limbs[index++]!, foot, knee);
      const shoulder = v(side * 0.279, 0.595, 0).applyMatrix4(this.body.matrix);
      const hand =
        side === 1
          ? v(
              0.751 + 0.024 * idle - 0.43 * gather + 0.435 * swing + 0.167 * release - 0.174 * brace - 0.082 * recoil,
              1.163 + 0.032 * idle + 0.679 * gather + 0.299 * swing + 0.383 * brace + 0.451 * charge + 0.078 * recoil,
              0.128 + 0.114 * swing - 0.128 * recoil,
            )
          : v(
              -0.157 + 0.031 * idle - 0.397 * swing + 0.53 * brace + 0.398 * gather,
              1.036 + 0.035 * flick + 0.276 * swing + 0.45 * brace + 0.29 * gather,
              0.549 + 0.074 * swing,
            );
      // Keep the elbow on the outside of the arm's reach sphere.
      const line = hand.clone().sub(shoulder),
        axis = line.clone().normalize();
      const pole = side === 1 ? v(-0.232, -1, 0.287) : v(-0.663, -0.578, 0.866);
      pole.addScaledVector(axis, -pole.dot(axis)).normalize();
      const elbow = shoulder
        .clone()
        .addScaledVector(line, 0.5)
        .addScaledVector(pole, Math.sqrt(Math.max(0.002, 0.421 ** 2 - line.lengthSq() / 4)));
      segment(this.limbs[index++]!, shoulder, elbow);
      segment(this.limbs[index++]!, elbow, hand);
      if (side === 1) {
        this.blade.position.copy(hand);
        this.blade.rotation.set(
          0.04,
          0.049 + 0.091 * flick + 0.185 * swing,
          -0.81 + 0.027 * flick + 1.308 * gather - 0.951 * swing + 1.11 * brace + 0.33 * charge - 0.573 * recoil,
          'ZYX',
        );
        const retract = gesture === 'fist' ? 1 - 0.996 * cast : 1;
        this.blade.scale.set(retract, retract, retract);
        this.glow.color.set(sword && swing > 0.1 ? 0x70fbff : 0xe5f9fc);
      }
    }
  }
}
