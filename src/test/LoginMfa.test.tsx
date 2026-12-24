import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../auth/AuthProvider';
import { LoginPage } from '../pages/auth/LoginPage';

const SESSION_KEY = 'shieldx.session';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function renderLogin() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/overview" element={<div>Overview stub</div>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('login MFA challenge', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('asks for an authenticator code and completes the session after verification', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/auth/login')) {
        return jsonResponse({ mfaRequired: true, challengeExpiresAt: new Date().toISOString() });
      }
      if (url.endsWith('/api/auth/mfa/verify')) {
        return jsonResponse({
          user: {
            id: '11111111-1111-4111-8111-111111111111',
            email: 'owner@example.test',
            displayName: 'Aarav Mehta',
            emailVerified: true,
            mfaEnabled: true,
            platformRole: null,
          },
          activeOrganization: {
            id: '22222222-2222-4222-8222-222222222222',
            slug: 'demo',
            name: 'Demo Org',
            role: 'Owner',
          },
          mfaSetupRequired: false,
        });
      }
      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({
          user: {
            id: '11111111-1111-4111-8111-111111111111',
            email: 'owner@example.test',
            displayName: 'Aarav Mehta',
            emailVerified: true,
            mfaEnabled: true,
            platformRole: null,
          },
          activeOrganization: {
            id: '22222222-2222-4222-8222-222222222222',
            slug: 'demo',
            name: 'Demo Org',
            role: 'Owner',
          },
          organizations: [],
          mfaSetupRequired: false,
          session: { id: 's1', expiresAt: new Date().toISOString(), mfaVerified: true },
        });
      }
      return jsonResponse({ message: 'not found' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderLogin();

    fireEvent.change(screen.getByLabelText('Work email'), {
      target: { value: 'owner@example.test' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'ShieldX-Demo-2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Sign in$/ }));

    expect(
      await screen.findByRole('heading', { name: 'Two-factor verification' }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Authentication code'), {
      target: { value: '123456' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Verify and continue/ }));

    await waitFor(() => {
      const raw = window.localStorage.getItem(SESSION_KEY);
      expect(raw).not.toBeNull();
      expect(JSON.parse(raw as string).email).toBe('owner@example.test');
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/auth/mfa/verify'),
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('rejects a malformed code without calling the API', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/auth/login')) {
        return jsonResponse({ mfaRequired: true });
      }
      return jsonResponse({ message: 'not found' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderLogin();

    fireEvent.change(screen.getByLabelText('Work email'), {
      target: { value: 'owner@example.test' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'ShieldX-Demo-2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Sign in$/ }));

    expect(
      await screen.findByRole('heading', { name: 'Two-factor verification' }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Authentication code'), {
      target: { value: '12' },
    });

    // Verification stays disabled until the full six digits are present, so an
    // incomplete code never reaches the API.
    expect(screen.getByRole('button', { name: /Verify and continue/ })).toBeDisabled();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/mfa/verify'))).toBe(false);
  });
});
