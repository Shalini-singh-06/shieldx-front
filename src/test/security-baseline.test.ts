import { describe, expect, it } from 'vitest';

// Load every source file as raw text at build time. Test files are filtered out
// so the forbidden strings in this assertion do not match themselves.
const sources = import.meta.glob(['./**/*.{ts,tsx}', '!./**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

describe('frontend security baseline', () => {
  it('does not reference server-only env keys in source', () => {
    const forbidden = ['DATABASE_URL', 'REDIS_URL', 'AI_MODEL_API_KEY', 'POSTGRES_PASSWORD'];
    const entries = Object.entries(sources);

    expect(entries.length).toBeGreaterThan(0);

    for (const [file, source] of entries) {
      for (const key of forbidden) {
        expect(source, `${file} must not use ${key}`).not.toContain(key);
      }
    }
  });
});
