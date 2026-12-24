import { describe, expect, it } from 'vitest';
import { parsePublicEnv } from '../env';

describe('public dashboard environment', () => {
  it('applies safe local defaults', () => {
    const parsed = parsePublicEnv({});
    expect(parsed.VITE_APP_ENV).toBe('development');
    expect(parsed.VITE_API_BASE_URL).toBe('http://localhost:3000');
  });

  it('accepts only URL values', () => {
    expect(() => parsePublicEnv({ VITE_API_BASE_URL: 'not-a-url' })).toThrow(
      /Invalid public dashboard configuration/,
    );
  });

  it('does not expose server-only keys', () => {
    const parsed = parsePublicEnv({ DATABASE_URL: 'postgresql://should-not-appear' });
    expect(Object.keys(parsed).some((key) => key.startsWith('DATABASE'))).toBe(false);
  });
});
