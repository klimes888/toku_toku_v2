import * as migration_20260503_073138 from './20260503_073138';
import * as migration_20260504_184500_drop_thumbnail_url from './20260504_184500_drop_thumbnail_url';

export const migrations = [
  {
    up: migration_20260503_073138.up,
    down: migration_20260503_073138.down,
    name: '20260503_073138'
  },
  {
    up: migration_20260504_184500_drop_thumbnail_url.up,
    down: migration_20260504_184500_drop_thumbnail_url.down,
    name: '20260504_184500_drop_thumbnail_url'
  },
];
