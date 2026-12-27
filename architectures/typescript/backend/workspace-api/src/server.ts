import type { Pool } from 'pg';
import { createApp } from './app.ts';
import type { JwtSecret } from './lib/env.ts';

export async function bootstrap(pool: Pool, port: number, jwtSecret: JwtSecret) {
  const client = await pool.connect();
  client.release();
  console.log('Connexion PostgreSQL établie');

  const app = createApp(pool, { jwtSecret });

  const server = app.listen(port, () => {
    console.log(`Serveur démarré sur le port ${port}`);
  });

  let isShuttingDown = false;

  const shutdown = async (signal: string) => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    console.log(`\nSignal ${signal} reçu. Arrêt propre en cours...`);

    const forceExitTimer = setTimeout(() => {
      console.error('Arrêt forcé après expiration du délai');
      process.exit(1);
    }, 10_000);
    forceExitTimer.unref();

    server.close(async (err) => {
      if (err) {
        console.error('Erreur lors de la fermeture du serveur HTTP :', err);
      }

      try {
        await pool.end();
        console.log('Pool PostgreSQL fermé. Arrêt terminé.');
        process.exit(err ? 1 : 0);
      } catch (poolErr) {
        console.error('Erreur lors de la fermeture du pool :', poolErr);
        process.exit(1);
      }
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  return server;
}
