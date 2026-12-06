import dotenv from 'dotenv';

dotenv.config();

const testUrl = process.env['TEST_DATABASE_URL'];

if (!testUrl) {
  throw new Error(
    '[E2E Safety] TEST_DATABASE_URL is required.',
  );
}

const parsed = new URL(testUrl);

if (
  !['postgresql:', 'postgres:'].includes(parsed.protocol) ||
  parsed.pathname !== '/history_learning_test'
) {
  throw new Error(
    '[E2E Safety] Only history_learning_test is allowed.',
  );
}

process.env['DATABASE_URL'] = testUrl;

console.log(
  '[E2E Safety] Target database: history_learning_test',
);
