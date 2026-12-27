/**
 * 从不同方向辨认同一组合体。学生和讲稿都只绕轴转动，不反射。把格心平移到共同原点，
 * 既能检查物体是否全等，也能找出一个看起来接近的朝向，让孩子自己核对凸出的一块。
 */
import { cubeObjects, cubeRows } from './book-math-cube-views.ts';
import { viewAxes, type Vec, type View } from './book-math-space.ts';

export type Quarter = 1 | 2 | 3 | -1 | -2 | -3;
const turns: Quarter[] = [2, 1, 3, -2, -1, -3];
export function turnVector(v: Vec, q: Quarter, fraction = 1): Vec {
  const a = Math.abs(q) % 3, b = (a + 1) % 3;
  const angle = Math.sign(q) * fraction * Math.PI / 2;
  const cos = fraction === 1 ? 0 : Math.cos(angle), sin = Math.sin(angle);
  const next: Vec = [...v];
  next[a] = v[a] * cos - v[b] * sin;
  next[b] = v[a] * sin + v[b] * cos;
  return next;
}

function orientations() {
  const seen = new Set<string>();
  const paths: Quarter[][] = [[]];
  // 一个坐标绝对值互不相同的向量可以区分正方体的 24 个方向。
  const vectors: Vec[] = [[1, 2, 3]];
  seen.add(String(vectors[0]));
  for (const [i, path] of paths.entries()) for (const q of turns) {
    const v = turnVector(vectors[i], q);
    if (seen.has(String(v))) continue;
    paths.push([...path, q]);
    vectors.push(v);
    seen.add(String(v));
  }
  return paths;
}
export const cubeOrientations = orientations();

export const turnedCells = (model: string, path: Quarter[]) =>
  cubeObjects(cubeRows(model)).map(p => path.reduce<Vec>((v, q) => turnVector(v, q), p.at));

export function cellSet(points: Vec[]) {
  const origin = [0, 1, 2].map(i => Math.min(...points.map(v => v[i])));
  return new Set(points.map(p => p.map((n, i) => n - origin[i]).join(',')));
}

export function alignCubes(fixed: string, moving: string) {
  const target = cellSet(turnedCells(fixed, []));
  let most = -1, nearest: Quarter[] = [];
  for (const path of cubeOrientations) {
    const points = cellSet(turnedCells(moving, path));
    let overlap = 0;
    for (const p of points) if (target.has(p)) overlap++;
    if (overlap === target.size && overlap === points.size) return { path, same: true };
    if (overlap > most) { nearest = path; most = overlap; }
  }
  return { path: nearest, same: false };
}

export const slant: View = { yaw: .44, elevation: .38 };

// 方块始终共享同一旋转。给相机坐标轴施加逆变换，投影和遮挡仍由原有画面统一处理。
export function cubeCamera(path: Quarter[], fraction: number): View {
  const count = Math.max(0, Math.min(path.length, fraction * path.length));
  const axes = viewAxes(slant);
  function undo(p: Vec) {
    for (let i = Math.ceil(count) - 1; i >= 0; i--)
      p = turnVector(p, -path[i] as Quarter, Math.min(1, count - i));
    return p;
  }
  const x = undo(axes.x), y = undo(axes.y), z = undo(axes.z);
  return { yaw: Math.atan2(z[0], z[2]), elevation: Math.asin(Math.max(-1, Math.min(1, -z[1]))),
    roll: Math.atan2(-x[1], y[1]) };
}

export function addQuarter(path: Quarter[], q: Quarter) {
  const mark = (turns: Quarter[]) => turns.reduce<Vec>((v, t) => turnVector(v, t), [1, 2, 3]).join();
  const key = mark([...path, q]);
  return cubeOrientations.find(p => mark(p) === key)!;
}
