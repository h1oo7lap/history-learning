import request from 'supertest';

/** Simulate the configured web client without bypassing OriginGuard. */
export default function webRequest(app: Parameters<typeof request>[0]) {
  const origin = process.env['WEB_ORIGIN'];
  if (!origin) throw new Error('[E2E] WEB_ORIGIN is required');
  const client = request(app);
  return {
    get: (path: string) => client.get(path).set('Origin', origin),
    post: (path: string) => client.post(path).set('Origin', origin),
    put: (path: string) => client.put(path).set('Origin', origin),
    patch: (path: string) => client.patch(path).set('Origin', origin),
    delete: (path: string) => client.delete(path).set('Origin', origin),
    head: (path: string) => client.head(path).set('Origin', origin),
    options: (path: string) => client.options(path).set('Origin', origin),
  };
}
