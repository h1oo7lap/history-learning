import { defineConfig } from 'prisma/config';

const url = process.env.DATABASE_URL;

if (!url) {
  throw new Error('Missing disposable DATABASE_URL');
}

const target = new URL(url);

if (
  target.hostname !== 'localhost' ||
  target.port !== '55427' ||
  target.pathname !== '/history_stage27_test' ||
  target.username !== 'stage27'
) {
  throw new Error('BLOCKED: Invalid disposable database');
}

export default defineConfig({
  schema: 'schema.prisma',
  migrations: {
    path: 'migrations',
  },
  datasource: {
    url,
  },
});
