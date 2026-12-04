import { ExecutionContext, Injectable, HttpException } from '@nestjs/common';
import { UserThrottlerGuard } from '../common/guards/user-throttler.guard';

@Injectable()
export class VideoThrottlerGuard extends UserThrottlerGuard {
  protected generateKey(
    context: ExecutionContext,
    tracker: string,
    name: string,
  ) {
    return `video:${context.getHandler().name}:${name}:${tracker}`;
  }

  protected async throwThrottlingException(): Promise<void> {
    throw new HttpException(
      'Quá nhiều yêu cầu video. Vui lòng thử lại sau ít phút.',
      429,
    );
  }
}
