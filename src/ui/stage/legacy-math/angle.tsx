/**
 * 从同一顶点展开两条边。比角时移动整把三角尺，让直角的一条边和图中射线重合。
 * 图中的角只标弧或直角记号，大小由张口判断，三上还不需要读度数。
 */
import type { Point } from '../../../schema/book-lesson-story.ts';
import { angleDiagram, polar } from '../../../schema/legacy-math/angle.ts';
import { along } from '../../../schema/legacy-math/straight.ts';

export const arc=(c:Point,r:number,start:number,turn:number)=>
  'M'+polar(c,r,start).join(' ')+'A'+[r,r,0,0,turn>0?0:1,...polar(c,r,start+turn)].join(' ');

/** 随题程序用这些几何函数定位角、射线和尺边，答卷和量角器继续共用上面的圆弧。 */

export const AnglePicture = { polar, angleDiagram, along };
