/** 校园教具接收的任务名，供题面结构和操作笔迹共用。 */
export const campusTasks = [
  'facing', 'sunrise', 'record', 'makeCard', 'rotate', 'map', 'plan', 'host', 'research', 'clues',
  'floor',
] as const;
export type CampusTask = typeof campusTasks[number];
