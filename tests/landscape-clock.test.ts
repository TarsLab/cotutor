/** 《古诗二首》的原页动景。点读时标随音色、合篇位置变化，朗读暂停或变速都只需看音频位置。 */
import { check, done } from './_check.ts';
import { landscapeDepth, landscapeTime } from '../src/ui/kid/landscape-clock.ts';
import { waterfallDesign } from './_landscape.ts';

const { clock } = waterfallDesign;

const poem = [[80, 1680], [4000, 7040, 10160, 12880]];
const targets = [0, 4, 7.04, 10.16, 12.88, 16.3];
const positions = [0, ...poem[1], 15840];
const combined = [[20], [2000, 3800], [5400, 7700, 10500, 13500], ...poem.map(part => part.map(ms => ms + 16000))];
check('第一首最后一句用下一首题名划定终点', landscapeTime(combined, 1, 31840, 14790, clock) === (12.88 + 16.3) / 2);
check('第二首不拉长第一首的收镜', landscapeTime(combined, 1, 31840, 16080, clock) === 16.3);
for (const [i, ms] of positions.entries()) {
  check('单首题名、诗句和结尾 ' + i, landscapeTime(poem, 0, 15840, ms, clock) === targets[i]);
  check('合篇第二首 ' + i, landscapeTime(combined, 3, 31840, ms + 16000, clock) === targets[i]);
}
const slow = [[500, 2500], [5400, 9100, 13500, 18200]];
check('换音色后按新时标读到第三句的中间', Math.abs(landscapeTime(slow, 0, 22000, 15850, clock) - 11.52) < 1e-6);
check('时标没到时停在初景', landscapeTime([], 0, 0, 1000, clock) === 0);
check('「遥看」给出全景，第三句走近，结尾再拉远', landscapeDepth(8.8, clock) < .15 && landscapeDepth(12.53, clock) > .9 && landscapeDepth(18, clock) <= .11);
check('变速或跳读后镜头不出界', Array.from({ length:181 }, (_,i) => landscapeDepth(i / 10, clock)).every(d => d >= 0 && d <= 1));
done();
