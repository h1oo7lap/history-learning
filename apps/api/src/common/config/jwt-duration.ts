const UNIT_TO_MS = {
  s: 1000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
} as const;

export function jwtDurationToMs(value: string): number {
  const match = /^([1-9]\d*)(s|m|h|d)$/.exec(value);

  if (!match) {
    throw new Error(
      'JWT_EXPIRES_IN must be a positive duration such as 30m, 12h, or 7d',
    );
  }

  const amount = Number(match[1]);
  const unit = match[2] as keyof typeof UNIT_TO_MS;
  const milliseconds = amount * UNIT_TO_MS[unit];

  if (!Number.isSafeInteger(milliseconds)) {
    throw new Error('JWT_EXPIRES_IN exceeds the supported duration range');
  }

  return milliseconds;
}