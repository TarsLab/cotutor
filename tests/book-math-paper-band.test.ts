/** 用接缝两侧的实际空间位置验证纸环。绕一圈沿宽度反向，绕两圈复原，沿不同剪线的连通分量不同。 */
import assert from 'node:assert/strict';
import {bandGroups,bandSteps,bandView,bandDemo,bandAnswer,crossingSeam,straightBand,surface} from '../src/schema/legacy-math/paper-band.ts';
import {paperBandProblem} from '../src/schema/legacy-math/paper-band-source.ts';
import {between} from '../src/schema/legacy-math/straight.ts';
for(const mode of bandSteps){
  const twist=!straightBand(mode);
  assert.equal(paperBandProblem({kind:'paperBand',mode},[{kind:'digits',label:'记录'}],bandDemo(mode),[[String(bandAnswer(mode))]]),undefined);
  for(const w of [-1,-1/3,0,1/3,1]){
    const [q,face]=crossingSeam(twist,w,1);
    assert.deepEqual(crossingSeam(twist,q,face),[w,1]);
    for(let i=0;i<=24;i++){
      const v=bandView(mode,1,i/24);
      const left=surface(v,0,w),right=surface(v,1,q);
      assert.ok(between(left.point,right.point)<1e-6&&Math.abs(left.depth-right.depth)<1e-6);
      for(let j=0;j<97;j++){
        const [x,y]=surface(v,j/96,w).point;
        assert.ok(x>=110&&x<=690&&y>=12&&y<=328);
      }
    }
  }
}
assert.deepEqual(bandGroups(false,2),[[0],[1]]);
assert.deepEqual(bandGroups(true,2),[[0,1]]);
assert.deepEqual(bandGroups(true,3),[[0,2],[1]]);
console.log('正反纸面、过缝的坐标和剪成的环数通过');
