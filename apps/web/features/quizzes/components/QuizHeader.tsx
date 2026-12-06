'use client';

import React from 'react';
import { Send } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { QuizTimer } from './QuizTimer';

export interface QuizHeaderProps {
  answered: number;
  total: number;
  expiresAt: Date | string | null | undefined;
  serverOffsetMs: number;
  onExpire: () => void;
  onSubmitClick: () => void;
  disabled: boolean;
}

export function QuizHeader({
  answered,
  total,
  expiresAt,
  serverOffsetMs,
  onExpire,
  onSubmitClick,
  disabled,
}: QuizHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 mb-6 p-5 rounded-2xl bg-[#173b33] border border-[#315e4e] shadow-card">
      <div className="flex items-center gap-2">
        <span className="font-serif font-bold text-[#fff8e8] text-base md:text-lg">
          Đang làm bài
        </span>
        <span className="text-xs text-[#e7c47d]">
          ({answered}/{total} câu)
        </span>
      </div>

      <div className="flex items-center gap-3">
        <QuizTimer className="bg-[#fffdf7] rounded-lg px-2"
          expiresAt={expiresAt}
          serverOffsetMs={serverOffsetMs}
          onExpire={onExpire}
        />

        <Button
          type="button"
          variant="primary"
          size="sm"
          className="gap-1.5"
          disabled={disabled}
          onClick={onSubmitClick}
        >
          <Send size={14} aria-hidden="true" />
          <span>Nộp bài</span>
        </Button>
      </div>
      <div className="w-full rounded-full bg-white/15 h-2 overflow-hidden" role="progressbar" aria-label="Tiến độ trả lời" aria-valuemin={0} aria-valuemax={100} aria-valuenow={total > 0 ? Math.round(answered / total * 100) : 0}>
        <div className="h-full rounded-full bg-[#e7c47d] motion-safe:transition-all" style={{ width: `${total > 0 ? Math.min(100, answered / total * 100) : 0}%` }} />
      </div>
    </div>
  );
}
