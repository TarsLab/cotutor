/** 乘法教具的任务名与原笔操作。过河题每条路线独立保存三处选择。 */
export const timesTasks = [
  'park', 'rides', 'twenty', 'rods', 'cherries', 'array', 'cake', 'circles', 'houses', 'sumProduct',
  'opinions', 'purple', 'split20', 'triangles', 'repeated', 'change', 'sign', 'fives', 'relay', 'bananas',
  'fours', 'threes', 'twos', 'one', 'facts', 'objects', 'apples', 'jumps', 'reverse', 'pencils', 'river',
  'triples', 'shapes', 'horses', 'peaches', 'columns', 'sixes', 'sixFacts', 'ants', 'mixed', 'trays',
  'families', 'compare', 'table', 'signs', 'factors', 'life', 'frogs', 'desks', 'pouch', 'stationery',
  'paint', 'tiles', 'forest', 'bouquets', 'food', 'sticks', 'review', 'rhymes', 'chains', 'cars',
  'batteries', 'cats', 'journal',
] as const;
export type TimesTask = typeof timesTasks[number];

export const riverChoices = 4 * 3;
export const timesOperation = (task: TimesTask) => task === 'houses' || task === 'river' || task === 'triples' ? task : undefined;
