/** 方纸的上下剪角，展开后分别出现中间孔和边缘缺口。纸人的手要碰到相邻一层。 */
import assert from 'node:assert/strict';
import { cutView,cutPattern,paperLayers,type Cutout } from '../src/schema/legacy-math/paper-cut.ts';
import { cutoutProblem } from '../src/schema/legacy-math/paper-cut-source.ts';
import { mathDrawing } from '../src/schema/legacy-math/model.ts';

const cut=(model:Cutout['model']):Cutout=>({kind:'paperCut',model});
for (const m of ['upper','lower','pair','one','apart','ring'] as const) {
  const t=cut(m), {piece,folds}=cutPattern(t), n=folds.length;
  assert.equal(cutView(t,0).copies.length,2**n);
  assert.equal(cutView(t,n).copies.length,1);
  assert.equal(cutView(t,n+1).copies.length,1);
  assert.deepEqual(cutView(t,n+1).copies[0],piece);
  assert.equal(cutView(t,2*n+1).copies.length,2**n);
  assert.equal(mathDrawing({tool:t,lines:1,prompt:'试一试',blanks:[]}).frames.length,2*n+2);
  for(let i=0;i<=(2*n+1)*10;i++){
    const {pos,copies}=cutView(t,i/10);
    for(const [x,y] of copies.flat().map(pos)) assert.ok(x>=100 && x<=700 && y>=40 && y<=300);
  }
}
assert.equal(cutPattern(cut('pair')).cutting.length,2);
assert.equal(cutPattern(cut('ring')).cutting.length,2);
assert.equal(cutPattern(cut('apart')).cutting.length,1);
const match=(s:Cutout['model'])=>cutView(cut(s),5).copies.flat().some(([x,y])=>Math.hypot(x,y)<.1);
assert.equal(match('upper'),false);
assert.equal(match('lower'),true);
for (const m of ['pair','apart'] as const) {
  const {piece,folds}=cutPattern(cut(m));
  const hands=paperLayers(piece,folds,2).flat().filter(([x])=>Math.abs(x)<.1);
  assert.equal(hands.length,m==='pair'?4:0);
}
const choices=[{kind:'choice' as const,label:'剪口',choices:['图案1','图案2']}];
assert.equal(cutoutProblem(cut('upper'),choices,[['图案2']]),undefined);
assert.ok(cutoutProblem(cut('upper'),choices,[['图案1']]));
console.log('按纸层展开缺口、连手纸人与中心图案通过');
