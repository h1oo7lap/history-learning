import { Injectable, HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppError } from '../common/errors/app-error';
import { ErrorCodes } from '../common/errors/error-codes';

export type AiQuotaType = 'chat' | 'quiz_feedback';

@Injectable()
export class AiQuotaService {
  private dailyCounts = new Map<string, number>();

  constructor(private readonly config: ConfigService) { }

  private getTodayKey(): string {
    // YYYY-MM-DD theo múi giờ Việt Nam (Asia/Ho_Chi_Minh)
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }

  isAiEnabled(): boolean {
    const enabled = this.config.get<string | boolean>('AI_ENABLED');
    if (enabled === false || enabled === 'false') {
      return false;
    }
    const nodeEnv = this.config.get<string>('NODE_ENV') || process.env['NODE_ENV'];
    if (nodeEnv !== 'test') {
      const apiKey = this.config.get<string>('AI_API_KEY')?.trim();
      const model = this.config.get<string>('AI_MODEL')?.trim();
      if (!apiKey || !model) {
        return false;
      }
    }
    return true;
  }

  checkAiAvailable(): void {
    const enabled = this.config.get<string | boolean>('AI_ENABLED');
    if (enabled === false || enabled === 'false') {
      throw new AppError(
        ErrorCodes.AI_UNAVAILABLE,
        HttpStatus.SERVICE_UNAVAILABLE,
        'Dịch vụ trợ lý AI hiện đang tạm tắt. Vui lòng thử lại sau.',
      );
    }

    const nodeEnv = this.config.get<string>('NODE_ENV') || process.env['NODE_ENV'];
    if (nodeEnv !== 'test') {
      const apiKey = this.config.get<string>('AI_API_KEY')?.trim();
      const model = this.config.get<string>('AI_MODEL')?.trim();
      if (!apiKey || !model) {
        throw new AppError(
          ErrorCodes.AI_UNAVAILABLE,
          HttpStatus.SERVICE_UNAVAILABLE,
          'Dịch vụ trợ lý AI chưa sẵn sàng. Vui lòng thử lại sau.',
        );
      }
    }
  }

  checkQuota(type: AiQuotaType, userId?: string): void {
    this.checkAiAvailable();

    const today = this.getTodayKey();
    const systemLimit = Number(this.config.get<string | number>('AI_DAILY_SYSTEM_LIMIT')) || 300;
    const currentSystemCount = this.dailyCounts.get(today) ?? 0;

    if (currentSystemCount >= systemLimit) {
      throw new AppError(
        ErrorCodes.AI_RATE_LIMITED,
        HttpStatus.TOO_MANY_REQUESTS,
        'Hệ thống đã đạt giới hạn yêu cầu AI trong ngày. Vui lòng quay lại vào ngày mai.',
      );
    }

    if (userId) {
      const userLimit =
        type === 'chat'
          ? Number(this.config.get<string | number>('AI_CHAT_USER_LIMIT')) || 30
          : Number(this.config.get<string | number>('AI_QUIZ_FEEDBACK_USER_LIMIT')) || 5;

      const userKey = `${today}:user:${userId}:${type}`;
      const currentUserCount = this.dailyCounts.get(userKey) ?? 0;

      if (currentUserCount >= userLimit) {
        throw new AppError(
          ErrorCodes.AI_RATE_LIMITED,
          HttpStatus.TOO_MANY_REQUESTS,
          type === 'chat'
            ? 'Bạn đã dùng hết số lượt hỏi AI hôm nay. Vui lòng quay lại vào ngày mai.'
            : 'Bạn đã dùng hết số lượt nhận xét AI hôm nay. Vui lòng quay lại vào ngày mai.',
        );
      }
    }
  }

  consumeQuota(type: AiQuotaType, userId?: string): void {
    this.checkQuota(type, userId);

    const today = this.getTodayKey();
    const currentSystemCount = this.dailyCounts.get(today) ?? 0;
    this.dailyCounts.set(today, currentSystemCount + 1);

    if (userId) {
      const userKey = `${today}:user:${userId}:${type}`;
      const currentUserCount = this.dailyCounts.get(userKey) ?? 0;
      this.dailyCounts.set(userKey, currentUserCount + 1);
    }
  }

  getTodayUsage(): number {
    return this.dailyCounts.get(this.getTodayKey()) ?? 0;
  }

  getUserTodayUsage(userId: string, type: AiQuotaType): number {
    return this.dailyCounts.get(`${this.getTodayKey()}:user:${userId}:${type}`) ?? 0;
  }

  resetForTesting(): void {
    this.dailyCounts.clear();
  }
}
