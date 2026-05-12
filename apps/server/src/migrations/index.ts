import * as migration_20260512_084511 from './20260512_084511';

export const migrations = [
  {
    up: migration_20260512_084511.up,
    down: migration_20260512_084511.down,
    name: '20260512_084511'
  },
];
