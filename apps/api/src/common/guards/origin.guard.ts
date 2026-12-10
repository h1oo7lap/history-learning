
import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { AppError } from '../errors/app-error';
import { COOKIE_NAME } from '../config/constants';

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

@Injectable()
export class OriginGuard implements CanActivate {
  private readonly webOrigin: string;
  private readonly cookieName: string;
  private readonly isDevelopment: boolean;
  private readonly swaggerOrigin: string;

  constructor(config: ConfigService) {
    this.webOrigin = config.getOrThrow<string>('WEB_ORIGIN');
    this.cookieName = config.get<string>('COOKIE_NAME') ?? COOKIE_NAME;

    this.isDevelopment =
      config.get<string>('NODE_ENV') === 'development';

    this.swaggerOrigin = 'http://localhost:4000';
  }

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();

    // CSRF protection applies to cookie-authenticated mutations.
    if (
      SAFE_METHODS.includes(req.method) ||
      !req.cookies?.[this.cookieName]
    ) {
      return true;
    }

    const originHeader = req.headers.origin;
    const refererHeader = req.headers.referer;

    let requestOrigin: string | undefined;

    if (originHeader !== undefined) {
      requestOrigin = originHeader;
    } else if (refererHeader) {
      try {
        const parsed = new URL(refererHeader);

        if (
          parsed.protocol === 'http:' ||
          parsed.protocol === 'https:'
        ) {
          requestOrigin = parsed.origin;
        }
      } catch {
        requestOrigin = undefined;
      }
    }

    const allowedOrigins = new Set([this.webOrigin]);

    // Local Swagger testing only.
    if (this.isDevelopment) {
      allowedOrigins.add(this.swaggerOrigin);
    }

    if (!requestOrigin || !allowedOrigins.has(requestOrigin)) {
      throw new AppError('FORBIDDEN', 403, 'Invalid origin');
    }

    return true;
  }
}
