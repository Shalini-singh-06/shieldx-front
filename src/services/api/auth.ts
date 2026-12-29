import { apiRequest } from './client';

export interface LiveOrganization {
  id: string;
  slug: string;
  name: string;
  role: string;
  onboardingCompleted: boolean;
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

export interface RegisterInput {
  displayName: string;
  email: string;
  password: string;
}

export interface RegisterResponse {
  // Registration is anti-enumeration: the API returns only the submitted email,
  // whether or not that address was already registered.
  user: { email: string };
  verificationRequired: true;
  devToken?: string;
}

export function register(input: RegisterInput): Promise<RegisterResponse> {
  return apiRequest<RegisterResponse>('/auth/register', {
    method: 'POST',
    body: input,
  });
}

export function verifyEmail(token: string): Promise<{ verified: boolean }> {
  return apiRequest<{ verified: boolean }>('/auth/email/verify', {
    method: 'POST',
    body: { token },
  });
}

export function resendVerification(email: string): Promise<{ requested: boolean; devToken?: string }> {
  return apiRequest<{ requested: boolean; devToken?: string }>('/auth/email/resend', {
    method: 'POST',
    body: { email },
  });
}

export interface MfaSetupResponse {
  secret: string;
  otpauthUrl: string;
  issuer: string;
  accountName: string;
}

export function setupMfa(): Promise<MfaSetupResponse> {
  return apiRequest<MfaSetupResponse>('/auth/mfa/setup', { method: 'POST' });
}

export interface MfaEnableResponse {
  recoveryCodes: string[];
  csrfToken: string;
  expiresAt: string;
}

export function enableMfa(code: string): Promise<MfaEnableResponse> {
  return apiRequest<MfaEnableResponse>('/auth/mfa/enable', {
    method: 'POST',
    body: { code },
  });
}
