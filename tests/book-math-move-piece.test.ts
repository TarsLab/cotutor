/** 核对三种涂色占比、阶梯周长和四种移拼前后等积的图形。厘米尺与纸版火箭重排后的两条边相符。 */
import assert from 'node:assert/strict';
import {movePieceWork,slideShapes} from '../src/schema/legacy-math/move-piece.ts';
import {movePieceProblem} from '../src/schema/legacy-math/move-piece-source.ts';
import {mathDrawing} from '../src/schema/legacy-math/model.ts';
for(const [i,shape] of slideShapes.entries()){
  const t={kind:'movePiece' as const,shape};
  const {moves,demo,keys}=movePieceWork(t);
  assert.equal(keys.join(','),['6,4,24','9,3,27','1,3','1,2','1,3','10,5,30','3,2,6','11,4,44'][i]);
  const blanks=keys.map(()=>({kind:'digits' as const,label:'填数'}));
  assert.equal(movePieceProblem(t,blanks,demo,keys.map(k=>[k])),undefined);
  assert.ok(movePieceProblem(t,blanks,demo,keys.map(()=>['0'])));
  assert.equal(mathDrawing({tool:t,prompt:'平移',blanks,lines:2}).frames.length,4+moves.length);
  for(const {by}of moves)assert.notEqual(!!by[0],!!by[1]);
}
