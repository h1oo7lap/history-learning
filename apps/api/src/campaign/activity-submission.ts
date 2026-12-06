import { BadRequestException, ConflictException } from '@nestjs/common';
import { resolveActivityContract, publicTimedInteractionConfig, InvalidMatchingAnswerError, InvalidOrderingAnswerError, InvalidClassificationAnswerError, InvalidExplorationAnswerError, InvalidPlacementAnswerError, InvalidSequenceActionAnswerError, InvalidGridNavigationAnswerError } from '@history-learning/shared';
import type { resolveActivityConfig } from './activity-config';

type Resolved = NonNullable<ReturnType<typeof resolveActivityConfig>>;
function contractFor(resolved: Resolved) {
  const contract = resolveActivityContract(resolved.config);
  if (!contract) throw new ConflictException('Activity chưa được hỗ trợ');
  return contract;
}
export function activityPublicConfig(resolved: Resolved) {
  if (resolved.config.kind === 'timed_interaction') return publicTimedInteractionConfig(resolved.config);
  return contractFor(resolved).publicConfig(resolved.config);
}
export function parseActivitySubmission(resolved: Resolved, body: unknown) {
  const parsed = contractFor(resolved).submissionSchema.safeParse(body);
  if (!parsed.success) throw new BadRequestException('Submission không hợp lệ');
  return parsed.data;
}
export function sameActivitySubmission(resolved: Resolved, saved: unknown, incoming: unknown) {
  const schema = contractFor(resolved).submissionSchema;
  const a = schema.safeParse(saved);
  const b = schema.safeParse(incoming);
  // Contract schemas canonicalize submissions; Matching sorts by left ID.
  return a.success && b.success && JSON.stringify(a.data) === JSON.stringify(b.data);
}
export function gradeActivitySubmission(resolved: Resolved, submission: unknown) {
  const contract = contractFor(resolved);
  const parsed = parseActivitySubmission(resolved, submission);
  try {
    return contract.grade(resolved.config, parsed);
  } catch (error) {
    if (error instanceof InvalidGridNavigationAnswerError) {
      throw new BadRequestException('Đường đi không hợp lệ');
    }
    if (error instanceof InvalidSequenceActionAnswerError) {
      throw new BadRequestException('Chuỗi hành động không hợp lệ');
    }
    if (error instanceof InvalidPlacementAnswerError) {
      throw new BadRequestException('Vị trí đặt không hợp lệ hoặc chưa đầy đủ');
    }
    if (error instanceof InvalidExplorationAnswerError) {
      throw new BadRequestException('Điểm khám phá không tồn tại');
    }
    if (error instanceof InvalidClassificationAnswerError) {
      throw new BadRequestException('Phân loại không hợp lệ hoặc chưa đầy đủ');
    }
    if (error instanceof InvalidOrderingAnswerError) {
      throw new BadRequestException('Thứ tự không hợp lệ hoặc chưa đầy đủ');
    }
    if (error instanceof InvalidMatchingAnswerError) {
      throw new BadRequestException('Cặp ghép không hợp lệ hoặc chưa đầy đủ');
    }
    if (error instanceof Error && error.message === 'Unknown option') {
      throw new BadRequestException('Option không tồn tại');
    }
    throw error;
  }
}
