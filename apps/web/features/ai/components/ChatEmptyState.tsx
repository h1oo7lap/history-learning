'use client';

import React from 'react';
import { Sparkles, MessageCircleQuestion } from 'lucide-react';

export const SUGGESTED_PROMPTS = [
  'Trận Bạch Đằng năm 938 diễn ra như thế nào và có ý nghĩa gì đối với lịch sử nước ta?',
  'Vì sao vua Lý Thái Tổ quyết định dời đô từ Hoa Lư về Đại La (Thăng Long) năm 1010?',
  'Nêu những chiến công hiển hách của người anh hùng áo vải Quang Trung - Nguyễn Huệ?',
] as const;

interface ChatEmptyStateProps {
  onSelectPrompt: (prompt: string) => void;
  disabled?: boolean;
  scoped?: boolean;
}

export function ChatEmptyState({ onSelectPrompt, disabled = false, scoped = false }: ChatEmptyStateProps) {
  return (
    <div className="heritage-chat-welcome py-6 sm:py-10 px-1 max-w-3xl mx-auto text-center flex flex-col items-center">
      <div className="heritage-chat-emblem w-16 h-16 rounded-2xl bg-[#192d29] text-[#e4cf9e] flex items-center justify-center mb-4 border border-seal/20">
        <Sparkles size={24} aria-hidden="true" />
      </div>

      <h2 className="font-serif font-bold text-2xl sm:text-3xl text-ink tracking-tight mb-2">
        Cùng Sử Quan khám phá lịch sử
      </h2>

      <p className="font-sans text-sm sm:text-base text-muted max-w-lg mb-8 leading-relaxed">
        Đặt câu hỏi về các sự kiện, nhân vật, triều đại hoặc kiến thức lịch sử.
        Trợ lý AI sẽ tra cứu dữ liệu bài học để giải đáp cho bạn.
      </p>

      <div className="w-full space-y-2.5 text-left">
        <div className="text-xs font-semibold uppercase tracking-wider text-muted px-1 flex items-center gap-1.5">
          <MessageCircleQuestion size={14} className="text-bronze-ink" aria-hidden="true" />
          <span>Chọn câu hỏi để soạn tin nhắn:</span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {(scoped ? ["Tóm tắt nội dung chính của bài học này.", "Những nhân vật và sự kiện quan trọng trong bài là gì?", "Ý nghĩa lịch sử của nội dung bài học là gì?"] : SUGGESTED_PROMPTS).map((prompt, index) => (
            <button
              key={index}
              type="button"
              disabled={disabled}
              onClick={() => onSelectPrompt(prompt)}
              className="heritage-chat-prompt w-full text-left p-4 sm:p-5 rounded-xl bg-card hover:bg-paper border border-line hover:border-seal text-ink-soft hover:text-ink text-sm sm:text-[15px] font-sans leading-relaxed transition-all shadow-card hover:shadow cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed group flex items-start justify-between gap-3"
            >
              <span className="group-hover:text-seal transition-colors">{prompt}</span>
              <span className="text-muted group-hover:text-seal font-semibold text-xs shrink-0 mt-0.5">
                →
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
