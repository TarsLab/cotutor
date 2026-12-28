/**
 * 这两种教具共用跟学、试做和示范后的入口。代码与本代画面并行取，旧稿才读兼容参数。
 * 钟面按钮样式也用于数轴、竖式和数卡，须随公共入口生效。
 */
import { useEffect, useState } from 'react';
import type { BookInstrument } from '../../schema/book-instrument.ts';
import { useBookResource } from './book-resources.tsx';
import './book-explore-clock.css';

function moduleLoader<T>(load: () => Promise<T>) {
  let cached: T | undefined;
  return function useModule(enabled = true) {
    const [module, setModule] = useState(cached);
    useEffect(() => {
      if (!enabled || module) return;
      if (cached) { setModule(cached); return; }
      let active = true;
      load().then(value => { cached = value; if (active) setModule(value); }, error => console.warn('教具组件加载失败', error));
      return () => { active = false; };
    }, [enabled, module]);
    return module;
  };
}

type Art<K> = Extract<BookInstrument, { kind: K }>;
function instrument<M, K extends BookInstrument['kind']>(kind: K, draw: () => Promise<M>, legacy: () => Promise<{ default: Art<K> }>) {
  const useRenderer = moduleLoader(draw), useFallback = moduleLoader(legacy);
  return function useInstrument() {
    const module = useRenderer(), current = useBookResource<Art<K>>(kind);
    const previous = useFallback(current === null);
    const art = current === null ? previous?.default : current;
    return { module, art };
  };
}

const useClock = instrument('clock', () => import('./book-explore-clock.tsx'), () => import('./book-explore-clock-legacy.ts'));
const useAbacus = instrument('abacus', () => import('./book-explore-abacus.tsx'), () => import('./book-explore-abacus-legacy.ts'));

// 各分支分别去掉 art，保留试做和示范属性互斥的约束。
type WithoutArt<Props> = Props extends object ? Omit<Props, 'art'> : never;
type ClockModule = typeof import('./book-explore-clock.tsx');
type AbacusModule = typeof import('./book-explore-abacus.tsx');

export function Clock(props: WithoutArt<Parameters<ClockModule['Clock']>[0]>) {
  const { module, art } = useClock();
  return module && art ? <module.Clock {...props} art={art}/> : null;
}
export function Dial(props: WithoutArt<Parameters<ClockModule['Dial']>[0]>) {
  const { module, art } = useClock();
  return module && art ? <module.Dial {...props} art={art}/> : null;
}
export function ClockPlay(props: WithoutArt<Parameters<ClockModule['ClockPlay']>[0]>) {
  const { module, art } = useClock();
  return module && art ? <module.ClockPlay {...props} art={art}/> : null;
}
export function Abacus(props: WithoutArt<Parameters<AbacusModule['Abacus']>[0]>) {
  const { module, art } = useAbacus();
  return module && art ? <module.Abacus {...props} art={art}/> : null;
}
export function AbacusPlay(props: WithoutArt<Parameters<AbacusModule['AbacusPlay']>[0]>) {
  const { module, art } = useAbacus();
  return module && art ? <module.AbacusPlay {...props} art={art}/> : null;
}
