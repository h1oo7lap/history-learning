import { randomUUID } from 'node:crypto';

export interface E2eUserFixture {
  email: string;
  password: string;
  fullName: string;
}

export function createUserFixture(): E2eUserFixture {
  const id = randomUUID().replace(/-/g, '');

  return {
    email: `hl-e2e-${id}@example.com`,
    password: `E2ePass1-${randomUUID()}`,
    fullName: 'HL E2E Test User',
  };
}