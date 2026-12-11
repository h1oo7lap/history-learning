'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api-client';
import type { VideoContext } from '@history-learning/shared';
import { kindLabels, timestamp, type VideoDetail } from './types';
import { VideoPlayer } from './VideoPlayer';

type Answer =
  | { status: 'unavailable' }
  | {
      status: 'answered';
      answer: string;
      sourceUrl: string;
      sources: { id: number; at: number | null; text: string }[];
    };

export function VideoScreen({
  slug,
  context,
  campaignId,
  lessonSlug,
}: {
  slug: string;
  context?: VideoContext;
  campaignId?: string;
  lessonSlug?: string;
}) {
  const queryClient = useQueryClient();
  const [question, setQuestion] = useState('');
  const key = ['video', slug];
  const path = `videos/${encodeURIComponent(slug)}`;
  const data = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api.get<VideoDetail>(path, undefined, signal),
  });
  const favorite = useMutation({
    mutationFn: (saved: boolean) =>
      saved ? api.put(path + '/favorite') : api.delete(path + '/favorite'),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: key });
      await queryClient.invalidateQueries({ queryKey: ['videos'] });
    },
  });
  const ask = useMutation({ mutationFn: () => api.post<Answer>(path + '/ask', { question }) });
  const video = data.data;
  const linkedLesson = video?.lessons.find((link) => link.lesson.slug === lessonSlug);
  const back =
    context && campaignId
      ? `/campaigns/${encodeURIComponent(campaignId)}#stage-${encodeURIComponent(context.nodeId)}`
      : linkedLesson
        ? `/lessons/${encodeURIComponent(linkedLesson.lesson.slug)}`
        : '/videos';
  return (
    <section className="v15-screen mx-auto max-w-5xl space-y-6 px-4 py-8">
      <Link href={back} className="inline-flex items-center gap-2 rounded-xl border border-[#b89a60] bg-[#fffaf0] px-4 py-2.5 font-semibold text-[#173b33] no-underline shadow-sm transition-colors hover:bg-[#e9dfc5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173b33]">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 19-7-7 7-7M5 12h14" /></svg>
        {context && campaignId
          ? 'Quay lại hành trình'
          : linkedLesson
            ? 'Quay lại bài học'
            : 'Thư viện video'}
      </Link>
      {data.isPending && <p>Đang tải video…</p>}
      {data.isError && <p role="alert">{data.error.message}</p>}
      {video && (
        <>
          <header className="v15-detail-head space-y-2">
            <p>
              {video.grade.name} · {kindLabels[video.kind]}
              {video.durationSeconds ? ` · ${timestamp(video.durationSeconds)}` : ''}
            </p>
            <h1 className="text-3xl font-bold">{video.title}</h1>
            <p className="whitespace-pre-wrap">{video.description}</p>
            <p>
              {video.publisher ?? video.sourceName} ·{' '}
              <a className="underline" href={video.sourceUrl} target="_blank" rel="noreferrer">
                Mở nguồn gốc
              </a>
            </p>
            {video.rightsNote && <p className="text-sm">{video.rightsNote}</p>}
            <button
              className="border-line rounded-lg border px-4 py-2"
              disabled={favorite.isPending}
              aria-pressed={!!video.favorites.length}
              onClick={() => favorite.mutate(!video.favorites.length)}
            >
              {video.favorites.length ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'}
            </button>
            {favorite.isError && <p role="alert">{favorite.error.message}</p>}
          </header>
          <div className="v15-player"><VideoPlayer
            key={`${video.id}:${context?.activityId ?? ''}`}
            video={video}
            context={context}
          /></div>
          {video.lessons.length > 0 && (
            <section>
              <h2 className="text-xl font-semibold">Bài học liên quan</h2>
              <ul>
                {video.lessons.map(({ lesson }) => (
                  <li key={lesson.id}>
                    <Link className="underline" href={`/lessons/${lesson.slug}`}>
                      {lesson.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {video.characters.length > 0 && (
            <section>
              <h2 className="text-xl font-semibold">Nhân vật</h2>
              <ul>
                {video.characters.map(({ character }) => (
                  <li key={character.id}>{character.name}</li>
                ))}
              </ul>
            </section>
          )}
          {video.events.length > 0 && (
            <section>
              <h2 className="text-xl font-semibold">Sự kiện</h2>
              <ul>
                {video.events.map(({ event }) => (
                  <li key={event.id}>{event.name}</li>
                ))}
              </ul>
            </section>
          )}
          {video.transcript ? (
            <section className="space-y-3">
              <details>
                <summary className="cursor-pointer font-semibold">Transcript đã đối chiếu</summary>
                <a
                  className="underline"
                  href={video.transcript.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Nguồn transcript
                </a>
                <ol className="space-y-2">
                  {video.transcript.segments.map((segment, index) => (
                    <li key={index}>
                      {segment.at !== null && (
                        <strong className="mr-2">{timestamp(segment.at)}</strong>
                      )}
                      {segment.text}
                    </li>
                  ))}
                </ol>
              </details>
              <form
                className="space-y-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  ask.reset();
                  ask.mutate();
                }}
              >
                <label htmlFor="video-question" className="block font-semibold">
                  Hỏi Sử Quan AI về video
                </label>
                <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-end">
                  <textarea
                    id="video-question"
                    maxLength={500}
                    rows={3}
                    value={question}
                    onChange={(event) => {
                      setQuestion(event.target.value);
                      ask.reset();
                    }}
                    placeholder="Nhập câu hỏi của bạn về nội dung video..."
                    className="border-line bg-card min-h-[96px] w-full min-w-0 flex-1 resize-y rounded-xl border p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#48785f]"
                    required
                  />
                  <button
                    type="submit"
                    disabled={ask.isPending || !question.trim()}
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#173b33] px-4 py-3 font-semibold text-[#fff5df] transition-colors hover:bg-[#315a49] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#173b33]"
                  >
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13" /></svg>
                    Gửi câu hỏi
                  </button>
                </div>
              </form>
              {ask.isPending && <p>Đang tìm trong transcript…</p>}
              {ask.isError && <p role="alert">{ask.error.message}</p>}
              {ask.data?.status === 'unavailable' && (
                <p>Transcript hiện không đủ thông tin để trả lời câu hỏi này.</p>
              )}
              {ask.data?.status === 'answered' && (
                <div className="border-line space-y-2 rounded-lg border p-4">
                  <p className="whitespace-pre-wrap">{ask.data.answer}</p>
                  <ul>
                    {ask.data.sources.map((source) => (
                      <li key={source.id}>
                        [{source.id}]{source.at !== null ? ` · ${timestamp(source.at)}` : ''} ·{' '}
                        {source.text}
                      </li>
                    ))}
                  </ul>
                  <a
                    className="underline"
                    href={ask.data.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Nguồn trích dẫn
                  </a>
                </div>
              )}
            </section>
          ) : (
            <p className="text-sm">
              Video này chưa có transcript đã đối chiếu để Sử Quan AI trích dẫn.
            </p>
          )}
          {video.related.length > 0 && (
            <section>
              <h2 className="text-xl font-semibold">Video cùng khối lớp</h2>
              <ul>
                {video.related.map((related) => (
                  <li key={related.slug}>
                    <Link className="underline" href={`/videos/${related.slug}`}>
                      {related.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </section>
  );
}
