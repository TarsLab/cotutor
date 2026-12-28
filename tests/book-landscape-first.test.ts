/**
 * 一年级原页动景的观察题。同时约束正放、倒拖时的空间关系，和屏幕比例、画笔帧率无关。
 * 端点取自本册讲稿，孩子反复来回滑到同一位置时应能看到同一件事。
 */
import './_check.ts';
import assert from 'node:assert/strict';
import { tipView } from '../src/ui/stage/budtip-background.ts';

const bud = { width: 718, height: 672,
  pool: .086, spring: .234, ripple: .312, shade: .451, tube: .587, tip: .703,
  hover: .773, feet: .871, rest: .946 } as const;
assert.equal(tipView(bud,bud.tip).touch,0);
assert.equal(tipView(bud,bud.feet).touch,1);
assert.equal(tipView(bud,bud.feet).near,1);
