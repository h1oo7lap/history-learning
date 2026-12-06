
import { describe, expect, it } from 'vitest';
import pinoHttp from 'pino-http';
import { Writable } from 'node:stream';
import { PINO_REDACTION } from '../common/config/pino-redaction';

/**
 * Stage 32D-1B:
 * Isolated baseline reproduction of the CURRENT redaction
 * configuration copied from src/app.module.ts.
 *
 * No AppModule, database, SMTP, or external services.
 *
 * Expected result:
 * - Authorization/Cookie redaction: PASS
 * - Set-Cookie redaction: FAIL (intentional baseline)
 */


function captureLog(
  payload: Record<string, unknown>,
): Record<string, unknown> {
  let output = '';

  const sink = new Writable({
    write(chunk, _encoding, callback) {
      output += chunk.toString();
      callback();
    },
  });

  const httpLogger = pinoHttp(
    {
      redact: PINO_REDACTION,
      wrapSerializers: false,
      serializers: {
        req: (value: unknown) => value,
        res: (value: unknown) => value,
      },
    },
    sink,
  );

  httpLogger.logger.info(payload, 'request completed');

  const lines = output.trim().split('\n').filter(Boolean);

  if (lines.length === 0) {
    throw new Error('Pino did not produce any log output');
  }

  return JSON.parse(lines[lines.length - 1]!) as Record<
    string,
    unknown
  >;
}


describe('Stage32D-1B — current Pino redaction baseline', () => {
  it('redacts request Authorization and Cookie headers', () => {
    const result = captureLog({
      req: {
        headers: {
          authorization: 'Bearer test-secret-authorization',
          cookie: 'access_token=test-secret-cookie',
        },
      },
    });

    const serialized = JSON.stringify(result);

    expect(serialized).not.toContain(
      'test-secret-authorization',
    );

    expect(serialized).not.toContain(
      'test-secret-cookie',
    );

    expect(serialized).toContain('[Redacted]');
  });

  
  it('redacts Set-Cookie JWT in response logs', () => {
    const result = captureLog({
      res: {
        headers: {
          'set-cookie':
            'access_token=test-secret-jwt; HttpOnly; SameSite=Lax',
        },
      },
    });

    // Diagnostic: confirm the serialized log actually contains
    // the response headers we intend to test.
    console.log('BASELINE SERIALIZED RESPONSE:', result.res);

    const serialized = JSON.stringify(result);

    expect(serialized).toContain('set-cookie');
    expect(serialized).not.toContain('test-secret-jwt');
  });

});
