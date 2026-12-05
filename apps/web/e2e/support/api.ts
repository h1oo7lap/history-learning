import type { APIResponse } from '@playwright/test';

export async function readApiData<T>(
  response: APIResponse,
  expectedStatus: number,
): Promise<T> {
  const status = response.status();

  if (status !== expectedStatus) {
    throw new Error(
      `API ${response.url()} returned ${status}; expected ${expectedStatus}`,
    );
  }

  const body = await response.json();

  if (
    !body ||
    body.success !== true ||
    !Object.prototype.hasOwnProperty.call(body, 'data')
  ) {
    throw new Error(
      `Invalid API response envelope: ${response.url()}`,
    );
  }

  return body.data as T;
}