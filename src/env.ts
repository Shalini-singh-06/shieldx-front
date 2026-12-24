import { z } from 'zod';

const publicEnvSchema = z.object({
  VITE_APP_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  VITE_API_BASE_URL: z.string().url().default('http://localhost:3000'),
  VITE_GATEWAY_URL: z.string().url().default('http://localhost:8080'),
  VITE_AI_SERVICE_URL: z.string().url().default('http://localhost:8000'),
  VITE_CSRF_COOKIE_NAME: z.string().min(1).default('shieldx_csrf'),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

export function parsePublicEnv(source: Record<string, string | undefined>): PublicEnv {
  const result = publicEnvSchema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid public dashboard configuration: ${details}`);
  }
  return result.data;
}

export const env = parsePublicEnv({
  VITE_APP_ENV: import.meta.env.VITE_APP_ENV,
  VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL,
  VITE_GATEWAY_URL: import.meta.env.VITE_GATEWAY_URL,
  VITE_AI_SERVICE_URL: import.meta.env.VITE_AI_SERVICE_URL,
  VITE_CSRF_COOKIE_NAME: import.meta.env.VITE_CSRF_COOKIE_NAME,
});
