/** 编稿时穷举恰好满足件数的买法，限定跟学里能排下的分组，校验预算等于总价也能入选。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';
import { basketCode, basketDemo, baskets, type Basket } from './book-math-basket.ts';

const count=z.int().min(1).max(20);
export const basketsShape={kind:z.literal('baskets'),columns:z.int().min(2).max(4)};
export const basketTool=z.strictObject({kind:z.literal('basket'),
  items:z.array(z.strictObject({name:z.string().trim().min(1).max(6).regex(/^[^\r\n]+$/),price:z.int().min(1).max(999),size:count})).min(2).max(4),
  distinct:z.literal(true).optional(),unit:z.enum(['本','份','盒']),need:count,limit:z.int().min(1).max(9999).optional(),
}).refine(t=>new Set(t.items.map(p=>p.name)).size===t.items.length&&
  (!t.distinct||t.items.every(p=>p.size===1)),'检查商品名称与每种只取一件的约定');
export function basketProblem(tool:Basket,blanks:MathBlank[],demo:string[],keys:string[][]) {
  const {rows,groups,fits}=baskets(tool);
  if(rows.length>16||groups.length<2||groups.length>4||!fits.length||fits.length>3) return '检查选购数量、预算和跟学分组';
  if(!tool.limit&&groups.some(g=>g[0][0]>9)) return '请减小整箱数量';
  if(blanks.length!==1||blanks[0].kind!=='baskets'||blanks[0].columns!==tool.items.length||
    keys[0].length!==1||keys[0][0]!==basketCode(fits)) return '选购清单要收齐符合条件的方案';
  if(demo.join('|')!==basketDemo(tool).join('|')) return '请逐种列出所选商品和应付的钱数';
}
