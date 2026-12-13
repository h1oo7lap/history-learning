import { describe, expect, it } from 'vitest';
import { normalizePlayback, recordSample, type Interval } from './video-watch';

function state(position = 0, coverage: Interval[] = [], playing = true) {
  return {
    position,
    lastSampleAt: new Date(0),
    playing,
    coverage,
    completedAt: null,
  };
}

describe('video provider inputs', () => {
  it('accepts only scoped local expansion MP4 URLs', () => {
    for (const port of [3000, 3002]) {
      const url = `http://localhost:${port}/hl-test-media/hl-expansion01-g05-van-mieu-va-viec-hoc.mp4`;
      expect(normalizePlayback('MP4', url)).toBe(url);
      expect(normalizePlayback('YOUTUBE', url)).toBeNull();
      expect(normalizePlayback('MP4', url + '?x=1')).toBeNull();
    }
    expect(normalizePlayback('MP4', 'http://localhost:3000/other.mp4')).toBeNull();
  });
  it('normalizes trusted YouTube URL variants', () => {
    const id = 'N0BIcOTSD9k';
    for (const url of [
      id,
      `https://www.youtube.com/watch?v=${id}`,
      `https://youtu.be/${id}?t=15`,
      `https://www.youtube-nocookie.com/embed/${id}`,
    ]) {
      expect(normalizePlayback('YOUTUBE', url)).toBe(id);
    }
  });
  it('rejects HTTP, lookalike hosts, credentials and unrelated playback paths', () => {
    for (const url of [
      'http://youtu.be/N0BIcOTSD9k',
      'https://youtube.com.example/watch?v=N0BIcOTSD9k',
      'https://name@youtu.be/N0BIcOTSD9k',
      'https://youtube.com/playlist?v=N0BIcOTSD9k',
    ]) {
      expect(normalizePlayback('YOUTUBE', url)).toBeNull();
    }
    expect(
      normalizePlayback('MP4', 'https://example.org/player?video=clip.mp4'),
    ).toBeNull();
    expect(
      normalizePlayback('CLOUDINARY', 'https://example.org/video.mp4'),
    ).toBeNull();
    expect(
      normalizePlayback(
        'CLOUDINARY',
        'https://res.cloudinary.com/test/video/upload/foo.mp4',
      ),
    ).toContain('foo.mp4');
  });
});

describe('server playback evidence', () => {
  it('requires elapsed wall time and established play state', () => {
    expect(
      recordSample(
        state(),
        { position: 90, state: 'playing' },
        100,
        new Date(5000),
      ).watchedSeconds,
    ).toBe(0);
    expect(
      recordSample(
        state(),
        { position: 10, state: 'playing' },
        100,
        new Date(60000),
      ).watchedSeconds,
    ).toBe(0);
    expect(
      recordSample(
        state(0, [], false),
        { position: 5, state: 'playing' },
        100,
        new Date(5000),
      ).watchedSeconds,
    ).toBe(0);
    expect(
      recordSample(state(), { position: 1, state: 'playing' }, 100, new Date(0))
        .watchedSeconds,
    ).toBe(0);
  });
  it('never credits seeks and backward jumps', () => {
    expect(
      recordSample(state(), { position: 5, state: 'seek' }, 100, new Date(5000))
        .watchedSeconds,
    ).toBe(0);
    expect(
      recordSample(
        state(20),
        { position: 5, state: 'playing' },
        100,
        new Date(5000),
      ).watchedSeconds,
    ).toBe(0);
  });
  it('unions overlaid portions and excludes gaps', () => {
    expect(
      recordSample(
        state(4, [
          [0, 6],
          [10, 12],
        ]),
        { position: 9, state: 'paused' },
        100,
        new Date(5000),
      ),
    ).toMatchObject({
      coverage: [
        [0, 9],
        [10, 12],
      ],
      watchedSeconds: 11,
      completedAt: null,
    });
    expect(
      recordSample(
        state(4, [[0, 6]]),
        { position: 6, state: 'playing' },
        100,
        new Date(2000),
      ).watchedSeconds,
    ).toBe(6);
  });
  it('completes at 90 percent and retains completion on repeated visits', () => {
    const now = new Date(5000);
    const completed = recordSample(
      state(85, [[0, 85]]),
      { position: 90, state: 'playing' },
      100,
      now,
    );
    expect(completed.completedAt).toEqual(now);
    expect(
      recordSample(
        completed,
        { position: 40, state: 'seek' },
        100,
        new Date(9000),
      ).completedAt,
    ).toEqual(now);
  });
});
