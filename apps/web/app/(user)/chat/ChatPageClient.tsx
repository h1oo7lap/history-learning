'use client';

import React from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { ChatContainer } from '@/features/ai/components/ChatContainer';

export function ChatPageClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const lessonId = searchParams.get('lessonId') ?? undefined;

  const slug = searchParams.get('lessonSlug');
  const lessonTitle = searchParams.get('lessonTitle') ?? undefined;
  const campaignId = searchParams.get('campaignId');
  const campaignNodeId = searchParams.get('campaignNodeId');
  const validSegment = (value: string | null): value is string => Boolean(value && /^[a-zA-Z0-9_-]+$/.test(value));
  const context = validSegment(campaignId) && validSegment(campaignNodeId)
    ? `?${new URLSearchParams({ campaignId, campaignNodeId }).toString()}` : '';
  const lessonHref = validSegment(slug) ? `/lessons/${encodeURIComponent(slug)}${context}` : undefined;

  const handleClearLessonScope = () => {
    const next = new URLSearchParams(searchParams.toString());
    next.delete('lessonId');
    router.replace(next.size ? `/chat?${next.toString()}` : '/chat');
  };

  return (
    <ChatContainer
      lessonId={lessonId}
      lessonHref={lessonHref}
      lessonTitle={lessonTitle}
      onClearLessonScope={handleClearLessonScope}
    />
  );
}
