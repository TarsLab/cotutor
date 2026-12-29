/** 由两组标注重算六条路。自选必须成组核对，求最短只接收两段都最短的一条。 */
import {z} from 'zod';
import {sameActionValues} from './book-math-actions.ts';
import type {MathBlank} from './book-math-lesson.ts';
import {routeWork,type RideRoutes} from './book-math-ride-routes.ts';
const km=z.string().regex(/^[0-9]{1,2}\.\d{1,2}$/).refine(v=>Number(v)>0);
const distinct=(xs:string[])=>new Set(xs.map(Number)).size===xs.length;
export const rideRoutesTool=z.strictObject({kind:z.literal('rideRoutes'),
  first:z.tuple([km,km]).refine(distinct),second:z.tuple([km,km,km]).refine(distinct),shortest:z.literal(true).optional()});
export function rideRoutesProblem(t:RideRoutes,blanks:MathBlank[],demo:string[],keys:string[][],coupled:boolean){
  const {rows,demo:expected}=routeWork(t);
  if(coupled===!!t.shortest||blanks.length!==3||!sameActionValues(demo,expected)||blanks.some((b,i)=>
    keys[i].length!==rows.length||keys[i].some((v,j)=>v!==rows[j].keys[i])||
    (i<2?b.kind!=='choice'||b.many||!sameActionValues(b.choices,i?t.second:t.first):
      b.kind!=='decimalKeys'||b.mode!=='等值'||b.suffix!=='千米')))return '请逐条核对前后两段路与总路程';
}
