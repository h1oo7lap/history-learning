import {
  expect,
  type BrowserContext,
} from '@playwright/test';

import { readApiData } from './api';
import { assertE2eEnvironment } from './environment';
import type { E2eUserFixture } from './fixtures';

export interface E2eUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  gradeId: string | null;
}

export async function registerAndLogin(
  context: BrowserContext,
  fixture: E2eUserFixture,
): Promise<E2eUser> {
  assertE2eEnvironment();

  const registration = await context.request.post(
    '/api/auth/register',
    {
      data: fixture,
    },
  );

  const created = await readApiData<E2eUser>(
    registration,
    201,
  );

  expect(created.id).toBeTruthy();
  expect(created.email).toBe(fixture.email);
  expect(created.role).toBe('USER');
  expect(created).not.toHaveProperty('passwordHash');

  const login = await context.request.post(
    '/api/auth/login',
    {
      data: {
        email: fixture.email,
        password: fixture.password,
      },
    },
  );

  expect(login.status()).toBe(200);
  expect((await login.json()).success).toBe(true);

  const cookies = await context.cookies();

  const sessionCookie = cookies.find(
    (cookie) => cookie.name === 'access_token',
  );

  expect(sessionCookie).toBeDefined();
  expect(sessionCookie?.httpOnly).toBe(true);

  const user = await getCurrentUser(context);

  expect(user.id).toBe(created.id);
  expect(user.email).toBe(fixture.email);

  return user;
}

export async function getCurrentUser(
  context: BrowserContext,
): Promise<E2eUser> {
  const response = await context.request.get(
    '/api/auth/me',
  );

  return readApiData<E2eUser>(response, 200);
}

export async function logout(
  context: BrowserContext,
): Promise<void> {
  assertE2eEnvironment();

  // Verify CSRF protection remains active.
  const blocked = await context.request.post(
    '/api/auth/logout',
  );

  expect(blocked.status()).toBe(403);

  // Rejected logout must preserve the session.
  const stillAuthenticated = await context.request.get(
    '/api/auth/me',
  );

  expect(stillAuthenticated.status()).toBe(200);

  // Valid same-origin logout.
  const response = await context.request.post(
    '/api/auth/logout',
    {
      headers: {
        Origin: 'http://localhost:3002',
      },
    },
  );

  expect(response.status()).toBe(200);
  expect((await response.json()).success).toBe(true);

  const cookies = await context.cookies();

  expect(
    cookies.some(
      (cookie) => cookie.name === 'access_token',
    ),
  ).toBe(false);

  const me = await context.request.get(
    '/api/auth/me',
  );

  expect(me.status()).toBe(401);
}