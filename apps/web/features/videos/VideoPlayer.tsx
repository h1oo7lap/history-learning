'use client';

import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';
import { api, ApiClientError } from '@/lib/api-client';
import type { VideoContext, VideoHeartbeat } from '@history-learning/shared';
import { timestamp, type Progress, type Video } from './types';

type YouTubePlayer = {
  getCurrentTime(): number;
  seekTo(seconds: number, seekAhead: boolean): void;
  pauseVideo(): void;
  destroy(): void;
};
type YouTubeWindow = Window & {
  YT?: {
    Player: new (
      target: HTMLIFrameElement,
      options: {
        events: {
          onReady: (event: { target: YouTubePlayer }) => void;
          onStateChange: (event: { data: number }) => void;
          onError: (event: { data: number }) => void;
        };
      },
    ) => YouTubePlayer;
  };
};
type State = VideoHeartbeat['state'];

export function VideoPlayer({ video, context }: { video: Video; context?: VideoContext }) {
  const [progress, setProgress] = useState<Progress>();
  const [playerError, setPlayerError] = useState('');
  const [progressError, setProgressError] = useState('');
  const [syncNeeded, setSyncNeeded] = useState(false);
  const [retry, setRetry] = useState(0);
  const [boot, setBoot] = useState<{ sessionId: string; position: number; origin: string }>();
  const iframe = useRef<HTMLIFrameElement>(null);
  const native = useRef<HTMLVideoElement>(null);
  const youtube = useRef<YouTubePlayer | null>(null);
  const signal = useRef<(state: State) => void>(() => {});
  const playing = useRef(false);
  const path = `videos/${encodeURIComponent(video.slug)}`;
  const nodeId = context?.nodeId;
  const activityId = context?.activityId;

  useEffect(() => {
    let active = true;
    let sequence = 0;
    let last: { position: number; at: number } | undefined;
    let sessionId: string | undefined;
    let queue = Promise.resolve();
    let synced = false;
    let syncInFlight = false;
    let invalid = false;
    const watchContext = nodeId && activityId ? { nodeId, activityId } : undefined;

    async function syncIfComplete(current: Progress) {
      if (!watchContext || !current.completedAt || synced || syncInFlight) return;
      syncInFlight = true;
      try {
        await api.post(`campaigns/nodes/${encodeURIComponent(watchContext.nodeId)}/sync`);
        synced = true;
        if (active) setSyncNeeded(false);
      } catch {
        if (active) setSyncNeeded(true);
      } finally {
        syncInFlight = false;
      }
    }

    void api
      .post<Progress & { sessionId: string }>(`${path}/start`, { context: watchContext })
      .then((result) => {
        if (!active) return;
        sessionId = result.sessionId;
        setProgressError('');
        setProgress(result);
        setBoot({
          sessionId,
          position:
            result.position >= (video.durationSeconds ?? Infinity) - 2 ? 0 : result.position,
          origin: window.location.origin,
        });
        void syncIfComplete(result);
      })
      .catch((error) => {
        if (active)
          setProgressError(error instanceof Error ? error.message : 'Không mở được phiên xem');
      });

    function sample(state: State) {
      if (!sessionId || invalid) return null;
      const raw = youtube.current?.getCurrentTime() ?? native.current?.currentTime;
      if (raw === undefined || !Number.isFinite(raw) || raw < 0) return null;
      const position = Math.min(14400, Math.floor(raw));
      const at = performance.now();
      const jump =
        last &&
        (position < last.position || position - last.position > (at - last.at) / 1000 + 1.25);
      last = { position, at };
      return {
        sessionId,
        sequence: ++sequence,
        position,
        state: jump ? ('seek' as const) : state,
        context: watchContext,
      };
    }

    signal.current = (state) => {
      playing.current = state === 'playing';
      const request = sample(state);
      if (!request) return;
      queue = queue.then(async () => {
        if (!active || invalid) return;
        try {
          const current = await api.post<Progress>(`${path}/heartbeat`, request);
          if (!active) return;
          setProgress(current);
          setProgressError('');
          void syncIfComplete(current);
        } catch (error) {
          invalid = error instanceof ApiClientError && [401, 404, 409].includes(error.status);
          if (active)
            setProgressError(error instanceof Error ? error.message : 'Không lưu được tiến độ');
        }
      });
    };

    function pauseWhenHidden() {
      if (!document.hidden || !playing.current) return;
      signal.current('paused');
      youtube.current?.pauseVideo();
      native.current?.pause();
    }

    function flush() {
      const request = sample('paused');
      if (!request) return;
      void fetch(`/api/${path}/heartbeat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        keepalive: true,
        body: JSON.stringify(request),
      }).catch(() => {});
    }

    const timer = window.setInterval(() => {
      if (playing.current && !document.hidden) signal.current('playing');
    }, 5000);
    document.addEventListener('visibilitychange', pauseWhenHidden);
    window.addEventListener('pagehide', flush);
    return () => {
      if (playing.current) flush();
      active = false;
      playing.current = false;
      signal.current = () => {};
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', pauseWhenHidden);
      window.removeEventListener('pagehide', flush);
    };
  }, [path, nodeId, activityId, video.durationSeconds, retry]);

  useEffect(() => {
    if (!boot || video.provider !== 'YOUTUBE') return;
    let initialized = false;
    const timeout = window.setTimeout(
      () => setPlayerError('Không kết nối được trình phát YouTube. Bạn có thể mở nguồn gốc.'),
      15000,
    );
    function connect() {
      const player = (window as YouTubeWindow).YT?.Player;
      if (initialized || !player || !iframe.current) return;
      initialized = true;
      youtube.current = new player(iframe.current, {
        events: {
          onReady: () => {
            window.clearTimeout(timeout);
            setPlayerError('');
          },
          onStateChange: ({ data }) => {
            if (data === 1) signal.current('playing');
            else if ([0, 2, 3].includes(data) && playing.current) signal.current('paused');
          },
          onError: ({ data }) => {
            window.clearTimeout(timeout);
            signal.current('paused');
            setPlayerError(
              `Không phát được video nhúng (YouTube ${data}). Bạn có thể mở nguồn gốc.`,
            );
          },
        },
      });
    }
    connect();
    const timer = window.setInterval(connect, 250);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(timeout);
      const player = youtube.current;
      youtube.current = null;
      player?.destroy();
    };
  }, [boot, video.provider]);

  const percent = Math.min(
    100,
    Math.round(((progress?.watchedSeconds ?? 0) * 100) / (video.durationSeconds || 1)),
  );
  async function sync() {
    if (!nodeId) return;
    try {
      await api.post(`campaigns/nodes/${encodeURIComponent(nodeId)}/sync`);
      setSyncNeeded(false);
    } catch {
      setSyncNeeded(true);
    }
  }

  return (
    <section aria-label="Trình phát video" className="space-y-3">
      {boot && video.provider === 'YOUTUBE' ? (
        <>
          <Script src="https://www.youtube.com/iframe_api" strategy="afterInteractive" />
          <div className="aspect-video overflow-hidden rounded-xl bg-black">
            <iframe
              key={boot.sessionId}
              ref={iframe}
              title={video.title}
              className="h-full w-full"
              src={`https://www.youtube-nocookie.com/embed/${video.playbackKey}?${new URLSearchParams({ enablejsapi: '1', origin: boot.origin, playsinline: '1', start: String(boot.position), cc_lang_pref: 'vi' })}`}
              allow="encrypted-media; picture-in-picture; fullscreen"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        </>
      ) : boot ? (
        <video
          key={boot.sessionId}
          ref={native}
          src={video.provider === 'MP4' && /^http:\/\/localhost:(?:3000|3002)\/hl-test-media\/hl-expansion01-g(?:05|08|12)-[a-z0-9-]+\.mp4$/.test(video.playbackKey) ? new URL(video.playbackKey).pathname : video.playbackKey}
          controls
          playsInline
          preload="metadata"
          poster={video.thumbnailUrl ?? undefined}
          className="w-full rounded-xl bg-black"
          onLoadedMetadata={(event) => {
            event.currentTarget.currentTime = boot.position;
          }}
          onPlaying={() => signal.current('playing')}
          onWaiting={() => signal.current('paused')}
          onSeeking={() => signal.current('seek')}
          onSeeked={(event) => signal.current(event.currentTarget.paused ? 'paused' : 'playing')}
          onPause={(event) => {
            if (!event.currentTarget.seeking && playing.current) signal.current('paused');
          }}
          onEnded={() => signal.current('paused')}
          onError={() => setPlayerError('Không phát được tệp video. Bạn có thể mở nguồn gốc.')}
        />
      ) : (
        <p className="border-line rounded-xl border p-4">
          {progressError ? 'Phiên xem chưa sẵn sàng.' : 'Đang mở phiên xem…'}
        </p>
      )}
      {playerError && <p role="alert">{playerError}</p>}
      {progressError && (
        <p role="alert">
          {progressError}{' '}
          <button
            type="button"
            className="underline"
            onClick={() => {
              setBoot(undefined);
              setRetry((value) => value + 1);
            }}
          >
            Mở lại phiên xem
          </button>
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <progress aria-label="Phần video đã xem hợp lệ" value={percent} max={100} />
        {progress?.completedAt ? 'Đã hoàn thành' : `Đã xem ${percent}% · cần 90% để hoàn thành`}
        {progress && progress.position > 0 && <span>Mốc lưu {timestamp(progress.position)}</span>}
      </div>
      {syncNeeded && (
        <button type="button" className="underline" onClick={() => void sync()}>
          Đồng bộ tiến độ hành trình
        </button>
      )}
    </section>
  );
}
