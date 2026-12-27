import { env } from './lib/env.ts';

import { Pool } from 'pg';
import { bootstrap } from './server.ts';

const pool = new Pool({
  connectionString: env.DATABASE_URL,
});

bootstrap(pool, env.PORT, env.JWT_SECRET).catch((err) => {
  console.error('Échec critique au démarrage du serveur :', err);
  process.exit(1);
});
