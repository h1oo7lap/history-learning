import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { ResponseEnvelopeInterceptor } from './common/interceptors/response-envelope.interceptor';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { AI_PROVIDER, type AiProvider } from './ai/ai.provider';
import { EMBEDDING_PROVIDER, type EmbeddingProvider } from './ai/embedding.provider';
import { RETRIEVER, type Retriever } from './ai/retriever.interface';
import type { Request, Response } from 'express';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  // Logging
  app.useLogger(app.get(Logger));

  // Security
  app.use(helmet());
  app.use(cookieParser());

  // Global prefix
  app.setGlobalPrefix('api');

  // Temporary endpoint to inspect Render outbound IP (remove after debugging)
  app.getHttpAdapter().get('/debug/ip', async (_req: Request, res: Response) => {
    const r = await fetch('https://ipinfo.io/json');
    res.status(r.status).json(await r.json());
  });

  // Temporary endpoint to test AI capabilities (remove after debugging)
  app.getHttpAdapter().get('/debug/ai', async (_req: Request, res: Response) => {
    const aiProvider = app.get<AiProvider>(AI_PROVIDER);
    const embeddingProvider = app.get<EmbeddingProvider>(EMBEDDING_PROVIDER);
    const retriever = app.get<Retriever>(RETRIEVER);

    const out: Record<string, { status: 'ok' | 'error'; ms: number; message?: string }> = {};
    const run = async (name: string, fn: () => Promise<unknown>) => {
      const t = Date.now();
      try {
        await fn();
        out[name] = { status: 'ok', ms: Date.now() - t };
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : String(e);
        out[name] = { status: 'error', ms: Date.now() - t, message: message.slice(0, 200) };
      }
    };

    await run('embedding', () => embeddingProvider.embedQuery('test'));
    await run('generate', () =>
      aiProvider.chat({ systemPrompt: 'Trả lời ngắn.', userMessage: '1+1=?' }),
    );
    await run('searchHistory', async () => {
      if (!aiProvider.searchHistory) {
        throw new Error('searchHistory is not implemented');
      }
      return aiProvider.searchHistory('Chiến thắng Điện Biên Phủ năm nào?');
    });
    await run('retriever', () => retriever.retrieve({ question: 'Chiến thắng Bạch Đằng năm 938' }));

    let ip: Record<string, unknown> = {};
    try {
      const r = (await (await fetch('https://ipinfo.io/json')).json()) as {
        country?: string;
        city?: string;
        org?: string;
      };
      ip = { country: r.country, city: r.city, org: r.org };
    } catch {
      ip = { error: 'ipinfo failed' };
    }

    res.json({
      models: {
        chat: process.env['AI_MODEL'],
        embedding: process.env['AI_EMBEDDING_MODEL'],
      },
      out,
      ip,
    });
  });

  // Global interceptor and filter
  app.useGlobalInterceptors(new ResponseEnvelopeInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());

  // CORS
  const webOrigin = process.env['WEB_ORIGIN'] ?? 'http://localhost:3000';
  app.enableCors({
    origin: webOrigin,
    credentials: true,
  });

  // Swagger
  if (process.env['NODE_ENV'] !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('History Learning API')
      .setDescription('REST API for the History Learning Platform')
      .setVersion('1.0')
      .addCookieAuth('access_token')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = parseInt(process.env['PORT'] ?? '4000', 10);
  await app.listen(port);
  console.log(`🚀 API running on http://localhost:${port}/api`);
  if (process.env['NODE_ENV'] !== 'production') {
    console.log(`📚 Swagger docs: http://localhost:${port}/api/docs`);
  }
}

bootstrap();
