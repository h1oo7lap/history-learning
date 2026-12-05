export function assertE2eEnvironment(): void {
  if (process.env.HL_E2E_ALLOW_TEST !== 'YES') {
    throw new Error(
      'BLOCKED: HL_E2E_ALLOW_TEST must be YES',
    );
  }

  const rawUrl = process.env.DATABASE_URL;

  if (!rawUrl) {
    throw new Error('BLOCKED: DATABASE_URL is missing');
  }

  const url = new URL(rawUrl);

  if (
    url.protocol !== 'postgresql:' ||
    url.hostname !== 'localhost' ||
    url.port !== '5432' ||
    url.pathname !== '/history_learning_test' ||
    url.username !== 'history' ||
    url.search !== '?schema=public'
  ) {
    throw new Error(
      'BLOCKED: E2E requires history_learning_test',
    );
  }
}