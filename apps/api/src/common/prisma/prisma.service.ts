import {
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(private readonly config: ConfigService) {
    const connectionString =
      config.getOrThrow<string>('DATABASE_URL');

    if (process.env.HL_E2E_ALLOW_TEST === 'YES') {
      const target = new URL(connectionString);

      if (
        target.protocol !== 'postgresql:' ||
        target.hostname !== 'localhost' ||
        target.port !== '5432' ||
        target.pathname !== '/history_learning_test' ||
        target.username !== 'history' ||
        target.search !== '?schema=public'
      ) {
        throw new Error(
          'BLOCKED: E2E requires history_learning_test',
        );
      }
    }

    super({
      adapter: new PrismaPg({
        connectionString,
      }),
    });
  }

  async onModuleInit() {
    await this.$connect();

    if (process.env.HL_E2E_ALLOW_TEST === 'YES') {
      try {
        const rows = await this.$queryRaw<
          Array<{ database: string; username: string }>
        >`
          SELECT
            current_database()::text AS database,
            current_user::text AS username
        `;

        if (
          rows.length !== 1 ||
          rows[0].database !== 'history_learning_test' ||
          rows[0].username !== 'history'
        ) {
          throw new Error(
            'BLOCKED: Actual database identity mismatch',
          );
        }

        console.log(
          '[HL-E2E] DATABASE IDENTITY VERIFIED: history_learning_test',
        );
      } catch (error) {
        await this.$disconnect();
        throw error;
      }
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}