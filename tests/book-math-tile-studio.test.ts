
/** 所有剪口的面积不变。检查旋转四片和对边平移的实际边界，相邻剪口要逐点重合。 */
import assert from 'node:assert/strict';
import {outlineArea} from '../src/schema/legacy-math/area-parts.ts';
import {pointPlace} from '../src/schema/legacy-math/lattice-area.ts';
import {firstSketch,repeatedTiles,sketchEdge,sketchParts,tileDraftInk,tileDraftMark,readDraft,
  type TileSketch} from '../src/schema/legacy-math/tile-studio.ts';
for(const turn of [false,true])for(let style=0;style<3;style++)for(let depth=1;depth<=4;depth++)for(let bias=4;bias<=6;bias++){
  const s:TileSketch={turn,style,depth,bias,color:2,step:3};
  const ink=tileDraftInk(s),mode=turn?'旋转':'平移';
  assert.deepEqual(readDraft({mode},ink),s);
  assert.equal(tileDraftMark({mode:'自选'},ink),'完成密铺');
  assert.equal(tileDraftMark({mode:turn?'平移':'旋转'},ink),undefined);
  assert.ok(Math.abs(outlineArea(sketchEdge(s))-1)<1e-7);
  const placed=repeatedTiles(s);
  assert.equal(placed.length,turn?4:9);
  for(const p of [0,.35,1]){
    const {body,flaps}=sketchParts(s,p);
    assert.ok(Math.abs(outlineArea(body)+flaps.reduce((sum,ps)=>sum+outlineArea(ps),0)-1)<1e-7);
  }
  for(let i=-9;i<10;i++)for(let j=-9;j<10;j++){
    const count=placed.filter(p=>pointPlace(p.ps,[.1043*i+.023,.1037*j+.056])==='内部').length;
    assert.equal(count,1,[turn,style,depth,bias,i,j].join('/'));
  }
}
for(let step=0;step<3;step++)assert.equal(tileDraftMark({mode:'自选'},tileDraftInk({...firstSketch('平移'),step})),undefined);
assert.equal(readDraft({mode:'自选'},[[[1,1],[9,4],[2,4]]]),undefined);
