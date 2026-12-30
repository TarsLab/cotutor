/** 长度教具从原笔还原操作时只需题型和交互方式。书上的观察记录不占交卷格。 */
const modes = {
  spans: 'select', centimeter: 'digits', pace: 'observe', pencil: 'digits', align: 'select',
  fingers: 'tick', board: 'select', meter: 'digits', height: 'observe', bench: 'check',
  footprints: 'digits', longest: 'digits', compare: 'sign', crayon: 'digits', rope: 'observe',
  readings: 'check', estimate: 'observe', cut: 'digits', tools: 'select', tilt: 'select', draw: 'line',
  straight: 'select', sides: 'digits', boat: 'join', copy: 'line', flag: 'tick', pole: 'select',
  units: 'unit', edges: 'observe', blocks: 'digits', objects: 'unit', crossing: 'digits',
  recall: 'digits', organize: 'observe', strips: 'digits', clip: 'digits', rectangle: 'digits',
  practice: 'observe', count: 'digits', chooseUnit: 'unit', chain: 'observe', half: 'digits',
  golomb: 'line', reflection: 'observe', clothing: 'select', bodyRecord: 'observe', stride: 'select',
  bodyUnits: 'select', partners: 'observe', fit: 'match', objectRecord: 'observe', heads: 'digits',
  ancient: 'select',
} as const;
export type DistanceTask = keyof typeof modes;
export type DistanceMode = typeof modes[DistanceTask];
export const distanceTasks = Object.keys(modes) as DistanceTask[];

export function distanceOperation(task: DistanceTask) {
  const mode = modes[task];
  if (mode === 'select' || mode === 'check' || mode === 'tick' || mode === 'line' || mode === 'join' || mode === 'match') return mode;
}
