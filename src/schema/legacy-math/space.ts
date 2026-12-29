/**
 * 从观察者的位置把物体正投影到纸面，跟学和试折共用。物体的右、下、前为三个正方向，
 * 角度以弧度表示。固定朝前时，右和下正好是纸面坐标，不用再镜像一次。
 */
export type Vec = [number, number, number];
export type View = { yaw:number; elevation:number; roll?:number };
export const dot = (a:Vec,b:Vec) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const mix = (a:Vec,b:Vec,x:number,y:number):Vec => [0,1,2].map(i=>a[i]*x+b[i]*y) as Vec;
export const shift = (a:Vec,v:Vec,t:number) => mix(a,v,1,t);
export const lerp = (a:number,b:number,t:number) => a+(b-a)*t;
export const front:Vec = [0,0,1], right:Vec = [1,0,0], down:Vec = [0,1,0];

export function viewAxes({ yaw, elevation, roll=0 }:View) {
  const x:Vec = [Math.cos(yaw),0,-Math.sin(yaw)];
  const flat:Vec = [Math.sin(yaw),0,Math.cos(yaw)];
  const y = mix(down,flat,Math.cos(elevation),Math.sin(elevation));
  const z = mix(flat,down,Math.cos(elevation),-Math.sin(elevation));
  return { x:mix(x,y,Math.cos(roll),-Math.sin(roll)), y:mix(x,y,Math.sin(roll),Math.cos(roll)), z };
}

/** 统一缩放，保留长宽比。第三分量只供排序，越大越靠近观察者。 */
export function projection(points:Vec[], view:View, frame:[number,number,number,number], limit=Infinity) {
  const {x,y,z} = viewAxes(view);
  function span(axis:Vec) {
    const values = points.map(p=>dot(p,axis));
    const a=Math.min(...values), b=Math.max(...values);
    return {center:(a+b)/2,length:b-a};
  }
  const a=span(x), b=span(y), [cx,cy,w,h]=frame;
  const scale=Math.min(w/a.length,h/b.length,limit);
  const project=(p:Vec):Vec=>[cx+(dot(p,x)-a.center)*scale,cy+(dot(p,y)-b.center)*scale,dot(p,z)];
  return {project,scale,x,y,z};
}
