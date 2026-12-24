import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthProvider } from '../auth/AuthProvider';
import App from '../App';

function renderApp() {
  return render(
    <AuthProvider>
      <App />
    </AuthProvider>,
  );
}

const SESSION_KEY = 'shieldx.session';

function storeSession() {
  window.localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      name: 'Local Admin',
      email: 'admin@example.test',
      role: 'Owner',
      signedInAt: new Date().toISOString(),
      mode: 'live',
      organizationId: '11111111-1111-4111-8111-111111111111',
      organizationSlug: 'local',
      organizationName: 'Local Workspace',
    }),
  );
}

beforeEach(() => {
  window.localStorage.clear();
  window.history.pushState({}, '', '/login');
});

afterEach(() => {
  window.localStorage.clear();
});

describe('authentication', () => {
  it('redirects unauthenticated visitors to the login page', async () => {
    window.history.pushState({}, '', '/overview');
    renderApp();

    expect(await screen.findByRole('heading', { name: 'Sign in to ShieldX' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/login');
    expect(screen.queryByRole('button', { name: 'Enter local workspace' })).not.toBeInTheDocument();
  });

  it('ignores legacy demo sessions instead of restoring them', async () => {
    window.localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        name: 'Priya Raman',
        email: 'priya.raman@shieldx.demo',
        role: 'Security Analyst',
        signedInAt: new Date().toISOString(),
      }),
    );
    window.history.pushState({}, '', '/overview');
    renderApp();

    expect(await screen.findByRole('heading', { name: 'Sign in to ShieldX' })).toBeInTheDocument();
  });
});

describe('authenticated workspace', () => {
  beforeEach(() => {
    storeSession();
  });

  it('navigates between pages using the sidebar', async () => {
    window.history.pushState({}, '', '/websites');
    renderApp();

    // The demo data provider simulates a 620ms load, so allow headroom beyond
    // Testing Library's 1s default during cold module transforms.
    expect(
      await screen.findByRole('heading', { name: 'Websites and Domains' }, { timeout: 3000 }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /Integrations/ }));

    expect(
      await screen.findByRole('heading', { name: 'Integrations' }, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe('/integrations');
  });
});
