import { parse } from 'node:path';
import * as migration_20260420_023842 from './20260420_023842';

export const migrations = [
  {
    up: migration_20260420_023842.up,
    down: migration_20260420_023842.down,
    name: '20260420_023842'
  },
];