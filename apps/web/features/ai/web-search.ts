export function canSearchWeb(authenticated: boolean, lessonId?: string): boolean {
  return authenticated && !lessonId;
}

export function safeWebUrl(value: string): string | undefined {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return undefined;
    return url.href;
  } catch { return undefined; }
}
