import * as migration_20260508_074351 from './20260508_074351';
import * as migration_20260509_105343 from './20260509_105343';

export const migrations = [
  {
    up: migration_20260508_074351.up,
    down: migration_20260508_074351.down,
    name: '20260508_074351',
  },
  {
    up: migration_20260509_105343.up,
    down: migration_20260509_105343.down,
    name: '20260509_105343'
  },
];
