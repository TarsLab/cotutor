/** 用同一组行列数和一块的边长核对各个量。自由解释、公式格和其他问法单独标出。 */
import { z } from 'zod';
import { rectAsks,rectMeasures,type Rectangle } from './book-math-rectangle.ts';
import type { MathBlank } from './book-math-lesson.ts';

const side=z.int().min(1).max(1000);
export const rectangleTool=z.strictObject({
  kind:z.literal('rectangle'),mode:z.enum(['周长','面积','面积和周长','靠墙','剪方形','拼摆']),
  cols:side,rows:side,side:side.optional(),turn:z.int().min(-25).max(25).optional(),
  unit:z.enum(['毫米','厘米','分米','米','千米']),asks:z.array(z.enum(rectAsks)).max(9),
  lab:z.enum(['试排','铺面','选长宽']).optional(),
}).refine(t=>t.cols>=t.rows && t.cols/t.rows<=36 && (t.mode!=='剪方形'||t.cols>t.rows) &&
  (!t.lab || t.lab==='试排'&&t.mode==='拼摆'&&t.cols*t.rows<=60 ||
    t.lab==='铺面'&&['面积','面积和周长'].includes(t.mode)&&t.cols*t.rows<=150 ||
    t.lab==='选长宽'&&t.mode==='面积') &&
  (t.mode!=='拼摆'||t.cols*t.rows<=144),'画图请按长宽顺序给出尺寸，试排和铺面使用能逐格操作的网格');
export function rectangleProblem(t:Rectangle,blanks:MathBlank[],keys:string[][]){
  const values=rectMeasures(t);
  if(t.asks.length!==blanks.length)return '长方形答格与要量的项目不符';
  for(const [i,role]of t.asks.entries()){
    const v=values[role],field=blanks[i];
    if(v===undefined)continue;
    if(field.kind!=='digits'||keys[i].length!==1||keys[i][0]!==String(v))
      return '第'+(i+1)+'格与行列、边长或面积不符';
    const unit=role.endsWith('面积')?'平方'+t.unit:role==='列数'||role==='行数'||role==='块数'?undefined:t.unit;
    if(unit&&field.suffix&&unit!==field.suffix)return '长度和面积请分别使用相应的单位';
  }
}
