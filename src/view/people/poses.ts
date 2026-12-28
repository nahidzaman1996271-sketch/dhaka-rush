import { Quaternion, Vector3 } from 'three';
import type { Joints, MadeMove, Model, Pose, Reel } from './model';

/** Rocketbox has no falling, lying or getting up, so those are made here from joint angles. */
export type Angles = Partial<Record<string, [pitch: number, side?: number, twist?: number]>>;
const RAD = Math.PI / 180, X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), q = new Quaternion();
/** How thick the body is round each joint, to rest it on the ground. */
const THICK: Record<string, number> = { L_Foot: 0.095, R_Foot: 0.095, L_Toe0: 0, R_Toe0: 0, Pelvis: 0.12, Spine2: 0.13, Head: 0.09, L_Hand: 0.03, R_Hand: 0.03, L_Forearm: 0.045, R_Forearm: 0.045, L_Calf: 0.06, R_Calf: 0.06 };

const copy = (p: Pose): Pose => ({ hips: p.hips.clone(), turns: p.turns.map(t => t.clone()) });

/**
 * Bends a standing body. Every angle is in degrees and is measured from upright for the whole body, not from the joint before it:
 * a thigh at -90 points straight ahead whatever the hips do. A joint that isn't named follows its parent.
 */
export function bend(joints: Joints, standing: Pose, angles: Angles): Pose {
  const pose = copy(standing), base: Quaternion[] = [], places: Vector3[] = [], total: Quaternion[] = [];
  joints.place(standing, base, places);
  for (let i = 0; i < joints.names.length; i++) {
    const a = angles[joints.names[i].replace('Bip01_', '')], p = joints.parents[i];
    total[i] = a ? new Quaternion().setFromAxisAngle(Y, (a[2] ?? 0) * RAD).multiply(q.setFromAxisAngle(X, a[0] * RAD)).multiply(new Quaternion().setFromAxisAngle(Z, (a[1] ?? 0) * RAD)) : p < 0 ? new Quaternion() : total[p];
    const want = total[i].clone().multiply(base[i]);
    pose.turns[i].copy(p < 0 ? want : total[p].clone().multiply(base[p]).invert().multiply(want));
  }
  return pose;
}

/** Moves the body up or down until its lowest part touches the ground. */
function rest(joints: Joints, pose: Pose, feetAt?: number) {
  const turns: Quaternion[] = [], places: Vector3[] = [];
  joints.place(pose, turns, places);
  pose.hips.y -= Math.min(...Object.entries(THICK).map(([n, r]) => places[joints.index[n]].y - r));
  if (feetAt !== undefined) pose.hips.z += feetAt - Math.max(places[joints.index.L_Foot].z, places[joints.index.R_Foot].z);
  return pose;
}

const mix = (a: Angles, b: Angles, t: number): Angles => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => {
  const p = a[k] ?? [0, 0, 0], r = b[k] ?? [0, 0, 0];
  return [k, [0, 1, 2].map(n => (p[n] ?? 0) + ((r[n] ?? 0) - (p[n] ?? 0)) * t) as [number, number, number]];
}));

const LYING: Angles = {
  Pelvis: [-90], Spine: [-90], Spine1: [-90], Spine2: [-90], Neck: [-86], Head: [-80, 0, 0], L_Thigh: [-96, 9], R_Thigh: [-104, -14], L_Calf: [-84, 9], R_Calf: [-62, -14], L_Foot: [-104, 14], R_Foot: [-70, -14],
  L_UpperArm: [-90, 44], L_Forearm: [-90, 62], L_Hand: [-90, 62], R_UpperArm: [-90, -30], R_Forearm: [-90, -78], R_Hand: [-90, -78],
};
const GET_UP: [time: number, feet: number, angles: Angles][] = [
  [0, 0.86, LYING],
  [0.3, 0.6, { Pelvis: [-42], Spine: [-28], Spine1: [-12], Spine2: [0], Neck: [6], Head: [12], L_Thigh: [-128, 6], R_Thigh: [-112, -10], L_Calf: [-22, 4], R_Calf: [-48, -6], L_Foot: [-8], R_Foot: [-22], L_UpperArm: [38, 14], L_Forearm: [26, 10], L_Hand: [60, 10], R_UpperArm: [44, -14], R_Forearm: [30, -10], R_Hand: [64, -10] }],
  [0.58, 0.24, { Pelvis: [34], Spine: [40], Spine1: [44], Spine2: [46], Neck: [30], Head: [18], L_Thigh: [-104, 7], R_Thigh: [-78, -9], L_Calf: [30, 3], R_Calf: [52, -4], L_Foot: [2], R_Foot: [22], L_UpperArm: [-26, 8], L_Forearm: [-62], L_Hand: [-62], R_UpperArm: [10, -10], R_Forearm: [-14], R_Hand: [-10] }],
  [0.8, 0.08, { Pelvis: [26], Spine: [32], Spine1: [34], Spine2: [34], Neck: [22], Head: [10], L_Thigh: [-44, 3], R_Thigh: [-30, -4], L_Calf: [20], R_Calf: [22], L_Foot: [0], R_Foot: [0], L_UpperArm: [-22, 4], L_Forearm: [-48], L_Hand: [-48], R_UpperArm: [-14, -4], R_Forearm: [-40], R_Hand: [-40] }],
  [1, 0, {}],
];

const flail = (t: number): Angles => {
  const s = (n: number) => Math.sin(t * Math.PI * 2 + n * 2.1);
  return {
    Spine: [-8 + s(0) * 8], Spine2: [-12 + s(0) * 14, s(3) * 8], Head: [-10 + s(1) * 20], L_UpperArm: [-60 + s(1) * 45, 55 + s(2) * 25], L_Forearm: [-85 + s(1.4) * 45, 50], R_UpperArm: [-45 + s(3) * 50, -60 + s(4) * 22], R_Forearm: [-75 + s(3.4) * 45, -55],
    L_Thigh: [-38 + s(2) * 32, 12], L_Calf: [18 + s(2.5) * 30, 10], R_Thigh: [-22 - s(2) * 34, -14], R_Calf: [34 - s(2.5) * 28, -12],
  };
};

export function madeMoves(model: Omit<Model, 'strips' | 'table'>): Record<MadeMove, Reel> {
  const { joints } = model, stand = model.move('idle', 0);
  stand.hips.x = stand.hips.z = 0;
  const FRAMES = 32, rise = Array.from({ length: FRAMES + 1 }, (_, f) => {
    const t = f / FRAMES, k = Math.max(0, GET_UP.findIndex(g => g[0] >= t) - 1), [t0, z0, a] = GET_UP[k], [t1, z1, b] = GET_UP[k + 1], u = (t - t0) / (t1 - t0), s = u * u * (3 - 2 * u);
    const pose = rest(joints, bend(joints, stand, mix(a, b, s)), z0 + (z1 - z0) * s);
    // The very end is the person standing as they always do.
    if (t > 0.8) { const e = ((t - 0.8) / 0.2) ** 2; pose.turns.forEach((q, i) => q.slerp(stand.turns[i], e)); pose.hips.lerp(stand.hips, e); }
    return pose;
  });
  // The rules tip a fallen body over by themselves, so lying down is stored as if it stood upright.
  const lying = rise[0], upright = new Quaternion().setFromAxisAngle(X, Math.PI / 2), flat: Pose = { hips: new Vector3(0, stand.hips.y, 0), turns: lying.turns.map((q, i) => (joints.parents[i] < 0 ? upright.clone().multiply(q) : q.clone())) };
  const duck = Array.from({ length: 9 }, (_, f) => {
    const s = Math.sin((f / 8) * Math.PI * 2) * 5;
    return rest(joints, bend(joints, stand, { Pelvis: [12], Spine: [18], Spine2: [24], Head: [2 + s], L_Thigh: [-48, 9], R_Thigh: [-26, -11], L_Calf: [26, 5], R_Calf: [34, -6], L_Foot: [0, 4], R_Foot: [6, -4], L_UpperArm: [-52 + s, 16], L_Forearm: [-138 - s, -6], L_Hand: [-150], R_UpperArm: [-60 - s, -16], R_Forearm: [-146 + s, 6], R_Hand: [-158] }), 0);
  });
  // Mixing with one hand while the other holds the tin.
  const serve = Array.from({ length: 25 }, (_, f) => {
    const a = (f / 24) * Math.PI * 2, s = Math.sin(a * 3), c = Math.cos(a * 3), slow = Math.sin(a);
    return rest(joints, bend(joints, stand, { Spine: [5], Spine1: [9 + slow * 2], Spine2: [13 + slow * 2, 0, s * 3], Neck: [16], Head: [20 + slow * 5, 0, slow * 14], L_UpperArm: [-14, 9], L_Forearm: [-74, -14], L_Hand: [-80, -14], R_UpperArm: [-22 + c * 7, -10 + s * 5], R_Forearm: [-66 + c * 9, 14 + s * 12], R_Hand: [-58, 14] }), 0);
  });
  // A plate in the left hand; the right hand goes up to the mouth and down again.
  const eat = Array.from({ length: 33 }, (_, f) => {
    const t = f / 32, up = Math.max(0, Math.sin(t * Math.PI * 2)) ** 0.7, chew = Math.sin(t * Math.PI * 14) * (t > 0.4 ? 1.6 : 0);
    return rest(joints, bend(joints, stand, { Spine2: [5 + up * 3], Neck: [10 - up * 4], Head: [18 - up * 14 + chew], L_UpperArm: [-20, 7], L_Forearm: [-84, -20], L_Hand: [-88, -20], R_UpperArm: [-24 - up * 28, -8 - up * 6], R_Forearm: [-78 - up * 66, 18 + up * 6], R_Hand: [-82 - up * 70, 20] }), 0);
  });
  // Passengers: upright, knees bent, hands in the lap, looking round a little.
  const sit = Array.from({ length: 25 }, (_, f) => {
    const s = Math.sin((f / 24) * Math.PI * 2), c = Math.cos((f / 24) * Math.PI * 4);
    return rest(joints, bend(joints, stand, { Pelvis: [-8], Spine: [-4], Spine2: [2 + c], Neck: [4], Head: [2, 0, s * 26], L_Thigh: [-84, 6], R_Thigh: [-84, -6], L_Calf: [-4, 2], R_Calf: [2, -2], L_Foot: [0, 0, 6], R_Foot: [0, 0, -6], L_UpperArm: [-22, 8], L_Forearm: [-66, -18], L_Hand: [-72, -18], R_UpperArm: [-20, -8], R_Forearm: [-62, 18], R_Hand: [-70, 18] }));
  });
  /** Turns a foot's place, seen from the hip, into the angles of thigh and shin. */
  const leg = (ahead: number, down: number): [number, number] => { const far = Math.min(0.83, Math.hypot(ahead, down)), to = Math.atan2(ahead, down), open = Math.acos(far / 0.84); return [-(to + open) / RAD, -(to - open) / RAD]; };
  const pedal = Array.from({ length: 25 }, (_, f) => {
    const a = (f / 24) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), [lt, lc] = leg(0.24 + c * 0.13, 0.62 - s * 0.13), [rt, rc] = leg(0.24 - c * 0.13, 0.62 + s * 0.13);
    return bend(joints, stand, { Pelvis: [8, s * 3], Spine: [16], Spine1: [22, -s * 2], Spine2: [27, -s * 3], Neck: [16], Head: [6], L_Thigh: [lt, 5], L_Calf: [lc, 2], L_Foot: [10 - s * 12], R_Thigh: [rt, -5], R_Calf: [rc, -2], R_Foot: [10 + s * 12], L_UpperArm: [-34, 11], L_Forearm: [-56, 2], L_Hand: [-62], R_UpperArm: [-34, -11], R_Forearm: [-56, -2], R_Hand: [-62] });
  });
  // Traffic police: one arm holds back the side road, the other waves drivers on.
  const signal = Array.from({ length: 33 }, (_, f) => {
    const t = f / 32, wave = Math.sin(t * Math.PI * 8), near = 0.5 - 0.5 * Math.cos(t * Math.PI * 2);
    return rest(joints, bend(joints, stand, { Spine2: [2, 0, wave * 2], Head: [0, 0, 18 * Math.sin(t * Math.PI * 2)], L_UpperArm: [-8, 84], L_Forearm: [-14, 84], L_Hand: [-70, 78], R_UpperArm: [-62 - near * 14, -18], R_Forearm: [-112 - wave * 28, -6], R_Hand: [-126 - wave * 38, 0] }), 0);
  });
  return {
    fly: { poses: Array.from({ length: 17 }, (_, f) => bend(joints, stand, flail(f / 16))), seconds: 0.62, travel: 0 },
    lie: { poses: [flat, flat], seconds: 1, travel: 0 },
    rise: { poses: rise, seconds: 1.7, travel: 0 },
    dodge: { poses: duck, seconds: 0.4, travel: 0 },
    serve: { poses: serve, seconds: 4.2, travel: 0 },
    eat: { poses: eat, seconds: 3.4, travel: 0 },
    sit: { poses: sit, seconds: 7, travel: 0 },
    pedal: { poses: pedal, seconds: 1.1, travel: 0 },
    signal: { poses: signal, seconds: 4, travel: 0 },
  };
}
