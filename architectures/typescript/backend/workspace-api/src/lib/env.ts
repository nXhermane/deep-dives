import * as v from 'valibot';
import { styleText } from 'node:util';

const NODE_ENV = ['development', 'production', 'test'] as const;

const PostgresUrlSchema = v.pipe(
  v.string("L'URL doit être une chaîne de caractères"),
  v.trim(),
  v.url("Format d'URL invalide"),
  v.check((input) => {
    try {
      const parsed = new URL(input);
      const validProtocol = parsed.protocol === 'postgresql:' || parsed.protocol === 'postgres:';
      const hasHost = parsed.hostname.length > 0;
      const hasDbName = parsed.pathname.length > 1;

      return validProtocol && hasHost && hasDbName;
    } catch {
      return false;
    }
  }, "L'URL PostgreSQL doit respecter le format postgresql://user:pass@host:5432/dbname"),
);

const EnvPortSchema = v.pipe(
  v.string('Le port doit être une chaîne'),
  v.trim(),
  v.nonEmpty('Le port ne peut pas être vide'),
  v.transform(Number),
  v.number('Le port doit être un nombre valide'),
  v.integer('Le port doit être un entier'),
  v.minValue(1, 'Le port doit être compris entre 1 et 65535'),
  v.maxValue(65535, 'Le port doit être compris entre 1 et 65535'),
);

export const JwtSecretSchema = v.pipe(
  v.string('JWT_SECRET doit être une chaîne de caractères'),
  v.trim(),
  v.minLength(32, 'JWT_SECRET doit contenir au moins 32 caractères'),
  v.brand('JwtSecret'),
);

export type JwtSecret = v.InferOutput<typeof JwtSecretSchema>;

const envSchema = v.object({
  DATABASE_URL: PostgresUrlSchema,
  JWT_SECRET: JwtSecretSchema,
  NODE_ENV: v.optional(v.picklist(NODE_ENV), 'development'),
  PORT: v.optional(EnvPortSchema, '3000'),
});

export type Env = v.InferOutput<typeof envSchema>;

export function parseEnv(rawEnv: Record<string, string | undefined> = process.env): Env {
  const result = v.safeParse(envSchema, rawEnv);

  if (!result.success) {
    const errors = v.flatten(result.issues).nested;
    console.error(
      `${styleText('red', '✖')}Erreur de validation des variables d'environnement :`,
      errors,
    );
    throw new Error("Configuration d'environnement invalide.");
  }

  return result.output;
}

export const env = parseEnv();
