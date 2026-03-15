import * as migration_20260315_070302 from './20260315_070302';

export const migrations = [
  {
    up: migration_20260315_070302.up,
    down: migration_20260315_070302.down,
    name: '20260315_070302'
  },
];
