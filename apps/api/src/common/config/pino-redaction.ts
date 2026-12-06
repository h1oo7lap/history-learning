
/**
 * Shared Pino redaction configuration.
 *
 * Prevent authentication credentials and Set-Cookie
 * values from appearing in structured HTTP logs.
 */
export const PINO_REDACTION: {
  paths: string[];
  censor: string;
} = {
  paths: [
    'req.headers.authorization',
    'req.headers.cookie',
    'res.headers["set-cookie"]',
  ],
  censor: '[Redacted]',
};
