import { DecisionSubmissionSchema } from '@history-learning/shared';
import type { ActivitySubmission } from './types';

export type KeyedSubmission = { requestKey: string };
export type SubmissionParser<T extends KeyedSubmission> = { parse(input: unknown): T };

// Parsers must normalize equivalent answers consistently, including array order
// when order is not meaningful. Parsing also returns a detached payload.
export class GenericSubmissionGuard<T extends KeyedSubmission, Answer> {
  private pending: T | null;
  private busy = false;
  private completed = false;
  constructor(private readonly parser: SubmissionParser<T>,
    private readonly build: (answer: Answer, key: string) => unknown,
    private readonly makeKey = () => globalThis.crypto.randomUUID(), restored: T | null = null) {
    this.pending = restored === null ? null : parser.parse(restored);
  }
  begin(answer: Answer): T {
    if (this.completed || this.busy) throw new Error('Không thể nộp bài lúc này');
    const candidate = this.parser.parse(this.build(answer, this.pending?.requestKey ?? this.makeKey()));
    if (this.pending && JSON.stringify(this.pending) !== JSON.stringify(candidate)) throw new Error('Cần thử lại lựa chọn đang chờ xác nhận');
    this.pending ??= candidate;
    const body = this.parser.parse(this.pending);
    this.busy = true;
    return body;
  }
  uncertain(): void { this.busy = false; }
  confirm(passed: boolean): void {
    if (!this.busy) throw new Error('Không có lượt nộp đang xử lý');
    this.completed = passed;
    this.pending = null;
    this.busy = false;
  }
  get pendingSubmission(): T | null { return this.pending === null ? null : this.parser.parse(this.pending); }
  get isBusy(): boolean { return this.busy; }
  get isCompleted(): boolean { return this.completed; }
}

// Compatibility adapter: existing Decision renderer and callers stay unchanged.
export class SubmissionGuard extends GenericSubmissionGuard<ActivitySubmission, string> {
  constructor(makeKey = () => globalThis.crypto.randomUUID(), restored: ActivitySubmission | null = null) {
    super(DecisionSubmissionSchema, (optionId, requestKey) => ({requestKey, optionId}), makeKey, restored);
  }
  get pendingOptionId(): string | null { return this.pendingSubmission?.optionId ?? null; }
}
