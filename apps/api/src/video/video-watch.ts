import { isLocalExpansionVideoUrl, type VideoHeartbeat } from '@history-learning/shared';

const youtubeId = /^[A-Za-z0-9_-]{11}$/;
export function normalizePlayback(
  provider: string,
  value: string,
): string | null {
  if (provider === 'YOUTUBE' && youtubeId.test(value)) return value;
  if (provider === 'MP4' && isLocalExpansionVideoUrl(value)) return value;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port)
    return null;
  if (provider === 'YOUTUBE') {
    let key: string | null = null;
    if (url.hostname === 'youtu.be')
      key = /^\/([\w-]{11})\/?$/.exec(url.pathname)?.[1] ?? null;
    else if (
      [
        'youtube.com',
        'www.youtube.com',
        'm.youtube.com',
        'www.youtube-nocookie.com',
      ].includes(url.hostname)
    ) {
      key =
        url.pathname === '/watch'
          ? url.searchParams.get('v')
          : (/^\/(?:embed|shorts)\/([\w-]{11})\/?$/.exec(url.pathname)?.[1] ??
            null);
    }
    return key && youtubeId.test(key) ? key : null;
  }
  if (!/\.mp4$/i.test(url.pathname)) return null;
  if (provider === 'CLOUDINARY' && url.hostname !== 'res.cloudinary.com')
    return null;
  return provider === 'MP4' || provider === 'CLOUDINARY' ? url.href : null;
}

export type Interval = [number, number];
export function recordSample(
  previous: {
    position: number;
    lastSampleAt: Date;
    playing: boolean;
    coverage: Interval[];
    completedAt: Date | null;
  },
  sample: Pick<VideoHeartbeat, 'position' | 'state'>,
  duration: number,
  now: Date,
) {
  const position = Math.min(duration, sample.position);
  const elapsed = (now.getTime() - previous.lastSampleAt.getTime()) / 1000;
  const delta = position - previous.position;
  // Use server elapsed time and plausible continuous advancement. Seeking and stale tabs establish a new anchor.
  const continuous =
    previous.playing &&
    sample.state !== 'seek' &&
    elapsed >= 1 &&
    elapsed <= 20 &&
    delta > 0 &&
    delta <= Math.floor(elapsed + 0.75);
  const segments: Interval[] = continuous
    ? [...previous.coverage, [previous.position, position]]
    : previous.coverage;
  const coverage: Interval[] = [];
  for (const [start, end] of [...segments].sort((a, b) => a[0] - b[0])) {
    const last = coverage.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else coverage.push([start, end]);
  }
  const watchedSeconds = coverage.reduce((sum, [a, b]) => sum + b - a, 0);
  return {
    position,
    coverage,
    playing: sample.state === 'playing',
    watchedSeconds,
    lastSampleAt: now,
    completedAt:
      previous.completedAt ??
      (watchedSeconds >= Math.ceil(duration * 0.9) ? now : null),
  };
}
