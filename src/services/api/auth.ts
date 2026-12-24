import { apiRequest } from './client';

export interface LiveOrganization {
  id: string;
  slug: string;
  name: string;
  role: string;
}

export interface LiveUser {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  mfaEnabled: boolean;
  platformRole: string | null;
}

export interface LoginResponse {
  user?: LiveUser;
  activeOrganization?: LiveOrganization | null;
  mfaRequired?: boolean;
  challengeExpiresAt?: string;
  mfaSetupRequired?: boolean;
  csrfToken?: string;
  expiresAt?: string;
}

export interface MeResponse {
  user: LiveUser;
  activeOrganization: LiveOrganization | null;
  organizations: LiveOrganization[];
  mfaSetupRequired: boolean;
  session: { id: string; expiresAt: string; mfaVerified: boolean };
}

export function login(email: string, password: string): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function mfaVerify(code: string): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/auth/mfa/verify', {
    method: 'POST',
    body: { code },
  });
}

export function me(): Promise<MeResponse> {
  return apiRequest<MeResponse>('/auth/me');
}

export function logout(): Promise<{ loggedOut: boolean }> {
  return apiRequest<{ loggedOut: boolean }>('/auth/logout', { method: 'POST' });
}
