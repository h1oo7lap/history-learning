'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bot, User, BookOpen, AlertCircle, RotateCcw, Copy, Pencil, Check } from 'lucide-react';
import type { AiSource, AiChatResponseDto } from '../api';
import { safeWebUrl } from '../web-search';
import { Button } from '@/components/ui/Button';
import { SafeMarkdown } from '@/lib/safe-markdown';

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'model';
  content: string;
  sources?: AiSource[];
  answerMode?: AiChatResponseDto['answerMode'];
  webSources?: AiChatResponseDto['webSources'];
  isError?: boolean;
  errorMessage?: string;
}

interface ChatMessageBubbleProps {
  message: ChatMessageItem;
  onRetry?: () => void;
  onEdit?: (value: string) => void;
  isRetrying?: boolean;
}

export function ChatMessageBubble({
  message,
  onRetry,
  onEdit,
  isRetrying = false,
}: ChatMessageBubbleProps) {
  const isUser = message.role === 'user';
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'ok' | 'error'>('idle');
  useEffect(() => {
    if (copyStatus === 'idle') return;

    const timer = window.setTimeout(() => {
      setCopyStatus('idle');
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [copyStatus]);

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopyStatus('ok');
    } catch {
      setCopyStatus('error');
    }
  };
  const actionClass = 'inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs text-ink-soft hover:bg-bronze/10 hover:text-seal focus-visible:outline focus-visible:outline-2 focus-visible:outline-seal disabled:opacity-50';
  const copyAction = (
    <button type="button" className={actionClass} onClick={copyMessage} title="Sao chép nội dung" aria-label="Sao chép nội dung">
      {copyStatus === 'ok' ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      <span aria-live="polite">{copyStatus === 'ok' ? 'Đã sao chép' : copyStatus === 'error' ? 'Thử sao chép lại' : 'Sao chép'}</span>
    </button>
  );

  if (isUser) {
    return (
      <div className="heritage-chat-message flex justify-end gap-3 max-w-3xl ml-auto">
        <div className="flex flex-col items-end max-w-[85%] sm:max-w-[75%]">
          {editing ? (
            <div className="w-full min-w-0 rounded-xl border border-line bg-card p-3 space-y-2">
              <textarea autoFocus aria-label="Chỉnh sửa câu hỏi" value={draft} maxLength={500} rows={3} onChange={(e) => setDraft(e.target.value)} className="w-full rounded-lg border border-line bg-paper p-2 text-sm text-ink resize-y" />
              <p className="text-xs text-muted">{draft.length}/500 · Các câu trả lời và tin nhắn sau câu hỏi này sẽ được thay thế.</p>
              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => setEditing(false)}>Hủy</Button>
                <Button type="button" size="sm" disabled={isRetrying || !draft.trim() || draft.trim() === message.content || draft.length > 500} onClick={() => { if (isRetrying || !onEdit) return; onEdit(draft); setEditing(false); setCopyStatus('idle'); }}>Lưu và gửi lại</Button>
              </div>
            </div>
          ) : <div className="bg-[#192d29] border border-[#c6a15b]/40 text-[#fffdf7] whitespace-pre-wrap rounded-2xl rounded-tr-sm px-4 py-3 shadow-card text-[15px] leading-relaxed break-words">
            {message.content}
          </div>}
          <div className="flex flex-wrap items-center justify-end gap-1 mt-1">
            {!editing && copyAction}
            {!editing && onEdit && <button type="button" className={actionClass} disabled={isRetrying} title="Sửa câu hỏi" onClick={() => { setDraft(message.content); setEditing(true); }}><Pencil size={14} aria-hidden="true" /> Sửa</button>}
            <span className="text-[11px] text-muted px-1">Bạn</span>
          </div>
        </div>
        <div className="w-8 h-8 rounded-full bg-paper border border-line flex items-center justify-center text-ink-soft shrink-0 mt-0.5">
          <User size={16} aria-hidden="true" />
        </div>
      </div>
    );
  }

  // AI message
  return (
    <div className="heritage-chat-message flex justify-start gap-3 max-w-3xl mr-auto">
      <div className="w-8 h-8 rounded-full bg-seal text-paper flex items-center justify-center shrink-0 mt-0.5 shadow-card">
        <Bot size={16} aria-hidden="true" />
      </div>

      <div className="flex flex-col items-start min-w-0 max-w-[85%] sm:max-w-[85%]">
        <div
          className={`w-full rounded-2xl rounded-tl-sm px-4 py-3.5 shadow-card ${
            message.isError
              ? 'bg-danger/5 border border-danger/20 text-ink'
              : 'bg-card border border-line text-ink'
          }`}
        >
          {message.isError ? (
            <div className="space-y-2.5">
              <div className="flex items-start gap-2 text-danger">
                <AlertCircle size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-sm font-sans font-medium leading-relaxed">
                  {message.errorMessage || 'Đã có lỗi xảy ra. Vui lòng thử lại.'}
                </p>
              </div>

              {onRetry && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={onRetry}
                  disabled={isRetrying}
                  className="mt-1 text-xs"
                >
                  <RotateCcw
                    size={13}
                    className={isRetrying ? 'motion-safe:animate-spin' : ''}
                    aria-hidden="true"
                  />
                  <span>Thử lại</span>
                </Button>
              )}
            </div>
          ) : (
            <>
              {message.answerMode === 'WEB' && (
                <p className="mb-2 text-xs font-semibold text-ink-soft">Kiến thức từ Internet</p>
              )}
              {/* Main serif answer text rendered with safe markdown */}
              <div className="font-sans text-[15px] sm:text-base leading-relaxed text-ink break-words">
                <SafeMarkdown content={message.content} />
              </div>

              {message.answerMode === 'WEB' && !!message.webSources?.length && (
                <div className="mt-3 pt-3 border-t border-line">
                  <p className="text-xs font-semibold mb-2">Nguồn tham khảo từ Internet</p>
                  <ul className="space-y-2 text-xs break-words">
                    {message.webSources.map((source, i) => {
                      const href = safeWebUrl(source.uri);
                      return href ? <li key={i}><a href={href} target="_blank" rel="noopener noreferrer" className="text-seal underline">{source.title}</a></li> : null;
                    })}
                  </ul>
                </div>
              )}
              {/* Server-verified sources */}
              {message.sources && message.sources.length > 0 && (
                <div className="mt-3.5 pt-3 border-t border-line/70">
                  <div className="flex items-center gap-1.5 text-xs font-sans font-semibold text-ink-soft mb-2">
                    <BookOpen size={13} className="text-seal" aria-hidden="true" />
                    <span>Bài học tham khảo</span>
                  </div>

                  <p className="text-xs text-muted mb-2">Các bài học được hệ thống truy xuất để hỗ trợ câu trả lời.</p>
                  <ul className="grid gap-2 list-none p-0 m-0">
                    {message.sources.map((source) => (
                      <li key={source.lessonId}>
                        <Link
                          href={`/lessons/${source.slug}`}
                          className="flex items-center gap-1 px-3 py-2 rounded-lg bg-paper hover:bg-card border border-line text-xs font-sans text-seal hover:text-seal-dark hover:border-seal transition-colors"
                        >
                          <span className="underline-offset-2 hover:underline">{source.title}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1 mt-1">
          {!message.isError && copyAction}
          <span className="text-[11px] text-muted px-1">Sử Quan AI</span>
        </div>
      </div>
    </div>
  );
}
