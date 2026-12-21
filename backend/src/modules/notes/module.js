import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { router } from './routes.js';
import { purgerCorbeille } from './service.js';

const moduleDir = path.dirname(fileURLToPath(import.meta.url));

export default {
  name: 'notes',
  basePath: '/api/notes',
  requiresAuth: true,
  router,
  migrationsDir: path.join(moduleDir, 'migrations'),
  init: purgerCorbeille,
};
