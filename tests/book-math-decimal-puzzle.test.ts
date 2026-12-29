/** 用原竖式和整分复算检验两个方向，检查看过的格子按数位揭晓，不会错标行首。 */
import assert from 'node:assert/strict';
import {decimalPuzzleWork,decimalPuzzleRevealed} from '../src/schema/legacy-math/decimal-puzzle.ts';
import {decimalPuzzleTool,decimalPuzzleProblem} from '../src/schema/legacy-math/decimal-puzzle-source.ts';
const kind='decimalPuzzle';
const add=['·8□65','·□2□□','□5643'],sub=['□6□71','·□3□□','·6714'];
for(const [sign,rows,key,order] of [['＋',add,'37781','43125'],['−',sub,'10957','54231']] as const){
  const t=decimalPuzzleTool.parse({kind,sign,rows});
  const w=decimalPuzzleWork(t)!;
  assert.equal(w.digits.join(''),key);
  const [a,b,c]=w.grid.map(row=>Number(row.join('').replaceAll('·','')));
  assert.equal(sign==='＋'?a+b:a-b,c);
  const blanks=w.digits.map((_,i)=>({kind:'decimalKeys' as const,mode:'原样' as const,label:'方格'+i}));
  assert.equal(decimalPuzzleProblem(t,blanks,[w.line],w.digits.map(d=>[d])),undefined);
  assert.ok(decimalPuzzleProblem(t,blanks,[w.line],w.digits.slice().reverse().map(d=>[d])));
  for(let i=0;i<=5;i++){
    const cells=[...'12345'];
    assert.deepEqual(decimalPuzzleRevealed(t,i,cells),[...order.slice(0,i)].sort());
  }
}
for(const rows of [['·8□65','·□□78','15643'],['·8365','·7278','15643'],['·8□65','·7278','15642'],
  ['·8□65','·7278','·5643'],['·0□65','·7278','15643']])
  assert.ok(!decimalPuzzleTool.safeParse({kind,sign:'＋',rows}).success);
