'use client';

import { useState } from 'react';
import {
  resolveActivityContract,
  TimedInteractionConfigSchema,
} from '@history-learning/shared';

export const CONFIG_ACTIVITY_TYPES = [
  'TIMELINE',
  'MATCHING',
  'IDENTIFICATION',
  'EXPLORATION',
  'REFLECTION',
  'MINIGAME',
  'SIMULATION',
] as const;

export type ConfigActivityType = (typeof CONFIG_ACTIVITY_TYPES)[number];

export function isConfigActivityType(type: string): type is ConfigActivityType {
  return (CONFIG_ACTIVITY_TYPES as readonly string[]).includes(type);
}

export function getDefaultActivityConfig(type: string): Record<string, unknown> {
  switch (type) {
    case 'TIMELINE':
      return {
        schemaVersion: 1,
        kind: 'ordering',
        instructions: 'Sắp xếp các sự kiện theo đúng trình tự thời gian.',
        payload: {
          items: [
            { id: 'item-1', label: 'Sự kiện 1' },
            { id: 'item-2', label: 'Sự kiện 2' },
          ],
        },
        validation: {
          correctOrder: ['item-1', 'item-2'],
          explanation: 'Giải thích thứ tự đúng của các sự kiện.',
        },
      };
    case 'MATCHING':
      return {
        schemaVersion: 1,
        kind: 'matching',
        instructions: 'Nối các cặp thông tin tương ứng.',
        payload: {
          leftItems: [
            { id: 'left-1', label: 'Mục trái 1' },
            { id: 'left-2', label: 'Mục trái 2' },
          ],
          rightItems: [
            { id: 'right-1', label: 'Mục phải 1' },
            { id: 'right-2', label: 'Mục phải 2' },
          ],
        },
        validation: {
          correctPairs: [
            { leftId: 'left-1', rightId: 'right-1' },
            { leftId: 'left-2', rightId: 'right-2' },
          ],
          explanation: 'Giải thích các cặp nối đúng.',
        },
      };
    case 'IDENTIFICATION':
      return {
        schemaVersion: 1,
        kind: 'identification',
        instructions: 'Quan sát gợi ý và chọn đáp án nhận diện chính xác.',
        payload: {
          question: 'Đây là sự kiện / nhân vật nào?',
          clue: 'Gợi ý nhận diện...',
          options: [
            { id: 'opt-1', label: 'Đáp án A' },
            { id: 'opt-2', label: 'Đáp án B' },
          ],
        },
        validation: {
          correctOptionId: 'opt-1',
          explanation: 'Giải thích đáp án đúng.',
        },
      };
    case 'EXPLORATION':
      return {
        schemaVersion: 1,
        kind: 'exploration',
        instructions: 'Khám phá lần lượt tất cả các điểm thông tin bên dưới.',
        payload: {
          points: [
            { id: 'pt-1', label: 'Điểm khám phá 1', description: 'Mô tả chi tiết điểm 1.' },
            { id: 'pt-2', label: 'Điểm khám phá 2', description: 'Mô tả chi tiết điểm 2.' },
          ],
        },
        validation: {
          completionRule: 'ALL_POINTS',
          explanation: 'Tổng kết nội dung khám phá.',
        },
      };
    case 'REFLECTION':
    case 'SIMULATION':
    case 'MINIGAME':
    default:
      return {
        schemaVersion: 1,
        kind: 'decision',
        instructions: 'Đọc tình huống và chọn phương án phù hợp nhất.',
        payload: {
          question: 'Câu hỏi tình huống?',
          options: [
            { id: 'opt-1', label: 'Phương án 1' },
            { id: 'opt-2', label: 'Phương án 2' },
          ],
        },
        validation: {
          correctOptionId: 'opt-1',
          explanation: 'Giải thích phương án đúng.',
        },
      };
  }
}

export function validateActivityConfig(
  type: string,
  config: unknown,
): string | null {
  if (!config || typeof config !== 'object') {
    return 'Cấu hình hoạt động không hợp lệ.';
  }
  const timed = TimedInteractionConfigSchema.safeParse(config);
  if (timed.success) {
    if (type !== 'MINIGAME') {
      return 'Loại timed_interaction chỉ dùng cho MINIGAME.';
    }
    return null;
  }
  const contract = resolveActivityContract(config);
  if (!contract) {
    return 'Thiếu hoặc sai trường kind / schemaVersion trong cấu hình.';
  }
  const parsed = contract.configSchema.safeParse(config);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return issue ? `${issue.path.join('.') || 'config'}: ${issue.message}` : 'Cấu hình không hợp lệ.';
  }
  const kind = parsed.data.kind;
  if (type === 'TIMELINE' && kind !== 'ordering') return 'TIMELINE bắt buộc dùng kind = ordering.';
  if (type === 'MATCHING' && kind !== 'matching') return 'MATCHING bắt buộc dùng kind = matching.';
  if (type === 'IDENTIFICATION' && kind !== 'identification') {
    return 'IDENTIFICATION bắt buộc dùng kind = identification.';
  }
  if (type === 'EXPLORATION' && kind !== 'exploration') {
    return 'EXPLORATION bắt buộc dùng kind = exploration.';
  }
  return null;
}

const inputCls = 'w-full rounded-lg border border-line bg-card px-2.5 py-1.5 text-sm';
const btnCls =
  'rounded-lg border border-line bg-card px-2.5 py-1 text-xs font-medium hover:bg-muted/20 disabled:opacity-50';

type Item = { id: string; label: string };

export function ActivityConfigEditor({
  activityType,
  value,
  onChange,
}: {
  activityType: string;
  value: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}) {
  const [jsonMode, setJsonMode] = useState(false);
  const [jsonText, setJsonText] = useState(() => JSON.stringify(value, null, 2));
  const [jsonError, setJsonError] = useState<string | null>(null);

  const kind = typeof value.kind === 'string' ? value.kind : '';
  const validationError = validateActivityConfig(activityType, value);

  const switchToJson = () => {
    setJsonText(JSON.stringify(value, null, 2));
    setJsonError(null);
    setJsonMode(true);
  };

  const applyJsonAndSwitchToForm = () => {
    try {
      const parsed = JSON.parse(jsonText) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setJsonError('JSON phải là một object.');
        return;
      }
      onChange(parsed as Record<string, unknown>);
      setJsonError(null);
      setJsonMode(false);
    } catch {
      setJsonError('JSON không đúng cú pháp.');
    }
  };

  const instructions = typeof value.instructions === 'string' ? value.instructions : '';
  const payload = (value.payload && typeof value.payload === 'object' ? value.payload : {}) as Record<
    string,
    unknown
  >;
  const validation = (
    value.validation && typeof value.validation === 'object' ? value.validation : {}
  ) as Record<string, unknown>;
  const explanation = typeof validation.explanation === 'string' ? validation.explanation : '';

  const updateInstructions = (next: string) => onChange({ ...value, instructions: next });
  const updateExplanation = (next: string) =>
    onChange({ ...value, validation: { ...validation, explanation: next } });

  return (
    <div className="space-y-3 rounded-lg border border-line bg-card/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold">
          Cấu hình hoạt động ({activityType} · {kind || 'chưa rõ'})
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className={btnCls}
            onClick={() => onChange(getDefaultActivityConfig(activityType))}
          >
            Khôi phục mẫu
          </button>
          <button
            type="button"
            className={btnCls}
            onClick={() => (jsonMode ? applyJsonAndSwitchToForm() : switchToJson())}
          >
            {jsonMode ? 'Chế độ biểu mẫu' : 'Chỉnh sửa JSON'}
          </button>
        </div>
      </div>

      {validationError && !jsonMode && (
        <div className="rounded border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
          {validationError}
        </div>
      )}

      {jsonMode ? (
        <div className="space-y-2">
          <textarea
            className={`${inputCls} min-h-[220px] font-mono text-xs`}
            value={jsonText}
            onChange={(e) => {
              setJsonText(e.target.value);
              try {
                const parsed = JSON.parse(e.target.value) as unknown;
                if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                  onChange(parsed as Record<string, unknown>);
                  setJsonError(null);
                } else {
                  setJsonError('JSON phải là một object.');
                }
              } catch {
                setJsonError('JSON không đúng cú pháp.');
              }
            }}
          />
          {jsonError && <div className="text-xs text-red-600">{jsonError}</div>}
          {!jsonError && validationError && (
            <div className="text-xs text-amber-700">{validationError}</div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-medium">Hướng dẫn cho học sinh *</span>
            <input
              className={inputCls}
              value={instructions}
              onChange={(e) => updateInstructions(e.target.value)}
              placeholder="Nhập hướng dẫn thực hiện..."
            />
          </label>

          {/* ORDERING (TIMELINE / MINIGAME) */}
          {kind === 'ordering' && (() => {
            const items = Array.isArray(payload.items) ? (payload.items as Item[]) : [];
            const correctOrder = Array.isArray(validation.correctOrder)
              ? (validation.correctOrder as string[])
              : [];

            const setItemsAndOrder = (nextItems: Item[], nextOrder: string[]) => {
              onChange({
                ...value,
                payload: { ...payload, items: nextItems },
                validation: { ...validation, correctOrder: nextOrder },
              });
            };

            const moveOrder = (idx: number, dir: -1 | 1) => {
              const target = idx + dir;
              if (target < 0 || target >= correctOrder.length) return;
              const next = [...correctOrder];
              const tmp = next[idx]!;
              next[idx] = next[target]!;
              next[target] = tmp;
              setItemsAndOrder(items, next);
            };

            return (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">
                    Các mốc / sự kiện (sắp xếp theo thứ tự đúng từ trên xuống)
                  </span>
                  {items.length < 8 && (
                    <button
                      type="button"
                      className={btnCls}
                      onClick={() => {
                        const id = `item-${Date.now().toString(36).slice(-4)}`;
                        setItemsAndOrder(
                          [...items, { id, label: `Sự kiện ${items.length + 1}` }],
                          [...correctOrder, id],
                        );
                      }}
                    >
                      + Thêm mốc
                    </button>
                  )}
                </div>
                <div className="space-y-1.5">
                  {correctOrder.map((id, idx) => {
                    const item = items.find((x) => x.id === id) ?? { id, label: '' };
                    return (
                      <div key={id} className="flex items-center gap-1.5">
                        <span className="w-5 text-center text-xs text-muted">{idx + 1}.</span>
                        <input
                          className={inputCls}
                          value={item.label}
                          onChange={(e) => {
                            const nextItems = items.map((x) =>
                              x.id === id ? { ...x, label: e.target.value } : x,
                            );
                            setItemsAndOrder(nextItems, correctOrder);
                          }}
                          placeholder="Nội dung mốc thời gian..."
                        />
                        <button
                          type="button"
                          className={btnCls}
                          disabled={idx === 0}
                          onClick={() => moveOrder(idx, -1)}
                          title="Lên"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className={btnCls}
                          disabled={idx === correctOrder.length - 1}
                          onClick={() => moveOrder(idx, 1)}
                          title="Xuống"
                        >
                          ↓
                        </button>
                        {items.length > 2 && (
                          <button
                            type="button"
                            className={`${btnCls} text-red-600`}
                            onClick={() =>
                              setItemsAndOrder(
                                items.filter((x) => x.id !== id),
                                correctOrder.filter((x) => x !== id),
                              )
                            }
                          >
                            Xóa
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* MATCHING */}
          {kind === 'matching' && (() => {
            const leftItems = Array.isArray(payload.leftItems) ? (payload.leftItems as Item[]) : [];
            const rightItems = Array.isArray(payload.rightItems)
              ? (payload.rightItems as Item[])
              : [];
            const correctPairs = Array.isArray(validation.correctPairs)
              ? (validation.correctPairs as { leftId: string; rightId: string }[])
              : [];

            const updateMatching = (
              nextLeft: Item[],
              nextRight: Item[],
              nextPairs: { leftId: string; rightId: string }[],
            ) => {
              onChange({
                ...value,
                payload: { ...payload, leftItems: nextLeft, rightItems: nextRight },
                validation: { ...validation, correctPairs: nextPairs },
              });
            };

            return (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">Các cặp nối đúng (2–8 cặp)</span>
                  {leftItems.length < 8 && (
                    <button
                      type="button"
                      className={btnCls}
                      onClick={() => {
                        const suffix = Date.now().toString(36).slice(-4);
                        const lId = `left-${suffix}`;
                        const rId = `right-${suffix}`;
                        updateMatching(
                          [...leftItems, { id: lId, label: `Mục trái ${leftItems.length + 1}` }],
                          [...rightItems, { id: rId, label: `Mục phải ${rightItems.length + 1}` }],
                          [...correctPairs, { leftId: lId, rightId: rId }],
                        );
                      }}
                    >
                      + Thêm cặp
                    </button>
                  )}
                </div>
                <div className="space-y-1.5">
                  {leftItems.map((left, idx) => {
                    const pair = correctPairs.find((p) => p.leftId === left.id);
                    const right =
                      rightItems.find((r) => r.id === pair?.rightId) ?? rightItems[idx];
                    return (
                      <div key={left.id} className="grid grid-cols-[1fr_1fr_auto] items-center gap-1.5">
                        <input
                          className={inputCls}
                          value={left.label}
                          onChange={(e) =>
                            updateMatching(
                              leftItems.map((x) =>
                                x.id === left.id ? { ...x, label: e.target.value } : x,
                              ),
                              rightItems,
                              correctPairs,
                            )
                          }
                          placeholder="Vế trái..."
                        />
                        <input
                          className={inputCls}
                          value={right?.label ?? ''}
                          onChange={(e) => {
                            if (!right) return;
                            updateMatching(
                              leftItems,
                              rightItems.map((x) =>
                                x.id === right.id ? { ...x, label: e.target.value } : x,
                              ),
                              correctPairs,
                            );
                          }}
                          placeholder="Vế phải tương ứng..."
                        />
                        {leftItems.length > 2 && (
                          <button
                            type="button"
                            className={`${btnCls} text-red-600`}
                            onClick={() =>
                              updateMatching(
                                leftItems.filter((x) => x.id !== left.id),
                                rightItems.filter((x) => x.id !== right?.id),
                                correctPairs.filter((p) => p.leftId !== left.id),
                              )
                            }
                          >
                            Xóa
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* EXPLORATION */}
          {kind === 'exploration' && (() => {
            type Point = {
              id: string;
              label: string;
              description: string;
              hotspot?: { x: number; y: number };
            };
            const points = Array.isArray(payload.points) ? (payload.points as Point[]) : [];
            const imageUrl = typeof payload.imageUrl === 'string' ? payload.imageUrl : '';
            const imageAlt = typeof payload.imageAlt === 'string' ? payload.imageAlt : '';

            const updatePoints = (nextPoints: Point[]) =>
              onChange({ ...value, payload: { ...payload, points: nextPoints } });

            return (
              <div className="space-y-2">
                <div className="grid gap-2 md:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium">URL ảnh minh họa (tùy chọn)</span>
                    <input
                      className={inputCls}
                      value={imageUrl}
                      onChange={(e) => {
                        const nextUrl = e.target.value.trim();
                        const nextPayload = { ...payload };
                        if (nextUrl) {
                          nextPayload.imageUrl = nextUrl;
                          if (!nextPayload.imageAlt) nextPayload.imageAlt = 'Ảnh khám phá';
                        } else {
                          delete nextPayload.imageUrl;
                          delete nextPayload.imageAlt;
                        }
                        onChange({ ...value, payload: nextPayload });
                      }}
                      placeholder="https://... hoặc /images/..."
                    />
                  </label>
                  {imageUrl && (
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">Mô tả ảnh (alt) *</span>
                      <input
                        className={inputCls}
                        value={imageAlt}
                        onChange={(e) =>
                          onChange({
                            ...value,
                            payload: { ...payload, imageAlt: e.target.value },
                          })
                        }
                        placeholder="Mô tả ngắn cho ảnh..."
                      />
                    </label>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">Các điểm khám phá (2–12 điểm)</span>
                  {points.length < 12 && (
                    <button
                      type="button"
                      className={btnCls}
                      onClick={() =>
                        updatePoints([
                          ...points,
                          {
                            id: `pt-${Date.now().toString(36).slice(-4)}`,
                            label: `Điểm khám phá ${points.length + 1}`,
                            description: 'Mô tả chi tiết...',
                          },
                        ])
                      }
                    >
                      + Thêm điểm
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {points.map((pt, idx) => (
                    <div key={pt.id} className="space-y-1.5 rounded border border-line p-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-muted">{idx + 1}.</span>
                        <input
                          className={inputCls}
                          value={pt.label}
                          onChange={(e) =>
                            updatePoints(
                              points.map((x) =>
                                x.id === pt.id ? { ...x, label: e.target.value } : x,
                              ),
                            )
                          }
                          placeholder="Tiêu đề điểm khám phá..."
                        />
                        {points.length > 2 && (
                          <button
                            type="button"
                            className={`${btnCls} text-red-600`}
                            onClick={() => updatePoints(points.filter((x) => x.id !== pt.id))}
                          >
                            Xóa
                          </button>
                        )}
                      </div>
                      <textarea
                        className={`${inputCls} min-h-[56px]`}
                        value={pt.description}
                        onChange={(e) =>
                          updatePoints(
                            points.map((x) =>
                              x.id === pt.id ? { ...x, description: e.target.value } : x,
                            ),
                          )
                        }
                        placeholder="Nội dung chi tiết của điểm khám phá..."
                      />
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* IDENTIFICATION & DECISION */}
          {(kind === 'identification' || kind === 'decision') && (() => {
            const question = typeof payload.question === 'string' ? payload.question : '';
            const clue = typeof payload.clue === 'string' ? payload.clue : '';
            const imageUrl = typeof payload.imageUrl === 'string' ? payload.imageUrl : '';
            const options = Array.isArray(payload.options) ? (payload.options as Item[]) : [];
            const correctOptionId =
              typeof validation.correctOptionId === 'string' ? validation.correctOptionId : '';

            const updateOptions = (nextOptions: Item[], nextCorrectId = correctOptionId) => {
              onChange({
                ...value,
                payload: { ...payload, options: nextOptions },
                validation: { ...validation, correctOptionId: nextCorrectId },
              });
            };

            return (
              <div className="space-y-2">
                <label className="block space-y-1">
                  <span className="text-xs font-medium">Câu hỏi *</span>
                  <input
                    className={inputCls}
                    value={question}
                    onChange={(e) =>
                      onChange({ ...value, payload: { ...payload, question: e.target.value } })
                    }
                    placeholder="Nhập câu hỏi..."
                  />
                </label>

                {kind === 'identification' && (
                  <div className="grid gap-2 md:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">Gợi ý (tùy chọn)</span>
                      <input
                        className={inputCls}
                        value={clue}
                        onChange={(e) => {
                          const nextPayload = { ...payload };
                          if (e.target.value) nextPayload.clue = e.target.value;
                          else delete nextPayload.clue;
                          onChange({ ...value, payload: nextPayload });
                        }}
                        placeholder="Gợi ý nhận diện..."
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">URL ảnh (tùy chọn)</span>
                      <input
                        className={inputCls}
                        value={imageUrl}
                        onChange={(e) => {
                          const nextPayload = { ...payload };
                          if (e.target.value.trim()) nextPayload.imageUrl = e.target.value.trim();
                          else delete nextPayload.imageUrl;
                          onChange({ ...value, payload: nextPayload });
                        }}
                        placeholder="https://... hoặc /images/..."
                      />
                    </label>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">Các lựa chọn (chọn 1 đáp án đúng)</span>
                  {options.length < 8 && (
                    <button
                      type="button"
                      className={btnCls}
                      onClick={() =>
                        updateOptions([
                          ...options,
                          {
                            id: `opt-${Date.now().toString(36).slice(-4)}`,
                            label: `Lựa chọn ${options.length + 1}`,
                          },
                        ])
                      }
                    >
                      + Thêm lựa chọn
                    </button>
                  )}
                </div>

                <div className="space-y-1.5">
                  {options.map((opt) => (
                    <div key={opt.id} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`correct-${kind}`}
                        checked={correctOptionId === opt.id}
                        onChange={() => updateOptions(options, opt.id)}
                        title="Đáp án đúng"
                      />
                      <input
                        className={inputCls}
                        value={opt.label}
                        onChange={(e) =>
                          updateOptions(
                            options.map((x) =>
                              x.id === opt.id ? { ...x, label: e.target.value } : x,
                            ),
                          )
                        }
                        placeholder="Nội dung lựa chọn..."
                      />
                      {options.length > 2 && (
                        <button
                          type="button"
                          className={`${btnCls} text-red-600`}
                          onClick={() => {
                            const next = options.filter((x) => x.id !== opt.id);
                            const nextCorrect =
                              correctOptionId === opt.id ? (next[0]?.id ?? '') : correctOptionId;
                            updateOptions(next, nextCorrect);
                          }}
                        >
                          Xóa
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* OTHER KINDS FALLBACK */}
          {!['ordering', 'matching', 'exploration', 'identification', 'decision'].includes(kind) && (
            <div className="rounded border border-line bg-muted/10 p-2 text-xs text-muted">
              Loại cấu hình <code>{kind || 'không xác định'}</code> chưa có biểu mẫu rút gọn. Vui
              lòng bấm <strong>Chỉnh sửa JSON</strong> ở góc trên để tùy chỉnh chi tiết.
            </div>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-medium">Giải thích sau khi hoàn thành *</span>
            <input
              className={inputCls}
              value={explanation}
              onChange={(e) => updateExplanation(e.target.value)}
              placeholder="Nhập giải thích hiển thị cho học sinh..."
            />
          </label>
        </div>
      )}
    </div>
  );
}
