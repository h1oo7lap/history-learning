'use client';

import React, { useRef, useEffect, useState } from 'react';
import { Send, Loader2, Mic, Square } from 'lucide-react';
import { Button } from '@/components/ui/Button';

const MAX_CHAR_COUNT = 500;

interface VoiceRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type VoiceWindow = Window & {
  SpeechRecognition?: new () => VoiceRecognition;
  webkitSpeechRecognition?: new () => VoiceRecognition;
};

interface ChatInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  isPending: boolean;
  disabled?: boolean;
}

export function ChatInput({
  value,
  onChange,
  onSubmit,
  isPending,
  disabled = false,
}: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<VoiceRecognition | null>(null);
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const changeRef = useRef(onChange);
  useEffect(() => { changeRef.current = onChange; }, [onChange]);
  useEffect(() => {
    const w = window as VoiceWindow;
    setSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    return () => {
      const r = recognitionRef.current;
      recognitionRef.current = null;
      if (r) { r.onresult = null; r.onerror = null; r.onend = null; r.abort(); }
    };
  }, []);
  useEffect(() => {
    if (!disabled && !isPending) return;
    const r = recognitionRef.current;
    if (r) {
      recognitionRef.current = null;
      r.onresult = null; r.onerror = null; r.onend = null;
      r.abort();
      setListening(false);
    }
  }, [disabled, isPending]);

  const toggleVoice = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }
    const w = window as VoiceWindow;
    const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Recognition || disabled || isPending) return;
    const base = value.trimEnd();
    if (base.length >= MAX_CHAR_COUNT) return;
    const r = new Recognition();
    r.lang = 'vi-VN';
    r.continuous = true;
    r.interimResults = true;
    recognitionRef.current = r;
    setVoiceError('');
    const finish = () => {
      if (recognitionRef.current !== r) return;
      recognitionRef.current = null;
      setListening(false);
    };
    r.onresult = (event) => {
      if (recognitionRef.current !== r) return;
      const spoken = Array.from(event.results).map(result => result[0].transcript.trim()).filter(Boolean).join(' ');
      const next = [base, spoken].filter(Boolean).join(' ');
      changeRef.current(next.slice(0, MAX_CHAR_COUNT));
      if (next.length >= MAX_CHAR_COUNT) r.stop();
    };
    r.onerror = ({ error }) => {
      if (recognitionRef.current !== r) return;
      setVoiceError(error === 'not-allowed' || error === 'service-not-allowed'
        ? 'Hãy cấp quyền micro trong trình duyệt.'
        : error === 'no-speech' ? 'Chưa nhận được giọng nói. Hãy thử lại.'
        : error === 'audio-capture' ? 'Không tìm thấy micro.'
        : 'Không thể nhận diện giọng nói. Hãy thử lại hoặc nhập bằng bàn phím.');
      finish();
    };
    r.onend = finish;
    try { r.start(); setListening(true); }
    catch { finish(); setVoiceError('Không thể bật micro. Hãy thử lại.'); }
  };
  const charCount = value.length;
  const isOverLimit = charCount > MAX_CHAR_COUNT;
  const canSubmit = value.trim().length > 0 && !isOverLimit && !isPending && !disabled && !listening;

  // Auto-resize textarea height
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [value]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (canSubmit) {
        onSubmit();
      }
    }
  };

  return (
    <div className="w-full bg-card border-t border-line p-3 sm:p-4">
      <div className="max-w-4xl mx-auto space-y-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (canSubmit) onSubmit();
          }}
          className="relative flex items-end gap-2 p-1.5 sm:p-2 rounded-2xl bg-paper border border-line focus-within:border-seal focus-within:ring-1 focus-within:ring-seal transition-all shadow-card"
        >
          <textarea
            ref={textareaRef}
            id="chat-input-textarea"
            rows={1}
            value={value}
            maxLength={MAX_CHAR_COUNT}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled || isPending || listening}
            placeholder="Hỏi về nhân vật, sự kiện hoặc bài học... (Nhấn Enter để gửi)"
            aria-label="Nội dung câu hỏi gửi tới AI"
            className="w-full resize-none bg-transparent px-2.5 py-1.5 text-sm sm:text-[15px] font-sans text-ink placeholder:text-muted focus:outline-none min-h-[38px] max-h-[160px] leading-relaxed disabled:opacity-50"
          />

          <div className="flex items-center gap-2 shrink-0 pb-0.5 pr-0.5">
            <span
              id="chat-char-counter"
              className={`text-xs font-sans tabular-nums select-none ${
                charCount >= 450
                  ? isOverLimit
                    ? 'text-danger font-semibold'
                    : 'text-bronze-ink font-medium'
                  : 'text-muted'
              }`}
              aria-live="polite"
            >
              {charCount}/{MAX_CHAR_COUNT}
            </span>

            {supported && (
              <button type="button" onClick={toggleVoice}
                disabled={disabled || isPending || (!listening && charCount >= MAX_CHAR_COUNT)}
                aria-label={listening ? 'Dừng nhận diện giọng nói' : 'Nhập bằng giọng nói'}
                aria-pressed={listening}
                title={listening ? 'Dừng nhận diện' : 'Nhập bằng giọng nói (tiếng Việt)'}
                className={`h-9 w-9 shrink-0 rounded-lg flex items-center justify-center border transition-colors disabled:opacity-50 ${listening ? 'bg-seal text-white border-seal motion-safe:animate-pulse' : 'bg-card text-ink border-line hover:border-seal'}`}>
                {listening ? <Square size={15} aria-hidden="true" /> : <Mic size={17} aria-hidden="true" />}
              </button>
            )}
            <Button
              id="chat-submit-btn"
              type="submit"
              variant="primary"
              size="sm"
              disabled={!canSubmit}
              aria-label={isPending ? 'Đang gửi câu hỏi' : 'Gửi câu hỏi'}
              className="h-9 w-9 p-0 rounded-lg shrink-0 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
            >
              {isPending ? (
                <Loader2 size={16} className="motion-safe:animate-spin" aria-hidden="true" />
              ) : (
                <Send size={15} aria-hidden="true" />
              )}
            </Button>
          </div>
        </form>

        {listening && <p role="status" className="text-xs text-seal px-1">Đang lắng nghe tiếng Việt… Bấm dừng để chỉnh sửa và gửi.</p>}
        {voiceError && <p role="alert" className="text-xs text-danger px-1">{voiceError}</p>}
        <div className="flex items-center justify-between px-1 text-[11px] sm:text-xs text-muted font-sans">
          <span>AI có thể sai, hãy đối chiếu với bài học</span>
          <span className="hidden sm:inline">Shift + Enter để xuống dòng</span>
        </div>
      </div>
    </div>
  );
}
