'use client';
import { useState } from 'react';
import type {
  AtlasFamilyTreeDto,
  AtlasPortraitDto,
  AtlasRelationDto,
} from '@history-learning/shared';
import './atlas-relationships.css';
import { AtlasFamilyTree } from './AtlasFamilyTree';

const LABELS: Record<AtlasRelationDto['kind'], string> = {
  family: 'Gia đình',
  succession: 'Kế vị',
  service: 'Vua – tướng / mưu sĩ',
  event: 'Hoạt động lịch sử',
};

export function AtlasRelationships({
  relations,
  familyTrees,
  people,
  person,
  portraits,
  onSelect,
}: {
  relations: AtlasRelationDto[];
  familyTrees: AtlasFamilyTreeDto[];
  people: string[];
  person: string;
  portraits: Record<string, AtlasPortraitDto>;
  onSelect: (name: string) => void;
}) {
  const [view, setView] = useState<'relations' | 'tree'>('relations');
  const [filter, setFilter] = useState<AtlasRelationDto['kind'] | 'all'>('all');
  const edges = relations.filter((r) => people.includes(r.from) && people.includes(r.to));
  const visible = edges.filter((r) => filter === 'all' || r.kind === filter);
  const node = (name: string) => (
    <button
      type="button"
      className="ar-node"
      aria-pressed={person === name}
      onClick={() => onSelect(name)}
    >
      {portraits[name] ? (
        <img src={portraits[name].thumb} alt="" loading="lazy" />
      ) : (
        <span className="ar-initial">{name.slice(0, 1)}</span>
      )}
      <span>{name}</span>
    </button>
  );

  return (
    <section className="ar-panel" aria-label="Quan hệ nhân vật">
      <h5>Khám phá quan hệ nhân vật</h5>
      <div className="ar-filters">
        <button
          type="button"
          aria-pressed={view === 'relations'}
          onClick={() => setView('relations')}
        >
          Quan hệ
        </button>
        <button type="button" aria-pressed={view === 'tree'} onClick={() => setView('tree')}>
          Phả hệ
        </button>
      </div>
      {view === 'tree' ? (
        <AtlasFamilyTree
          key={people.join('|')}
          trees={familyTrees}
          people={people}
          person={person}
          portraits={portraits}
          onSelect={onSelect}
        />
      ) : (
        <>
          <p>Chọn nhân vật để xem chi tiết. Chỉ hiển thị các quan hệ đã được khai báo.</p>
          <div className="ar-filters">
            <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
              Tất cả
            </button>
            {(Object.keys(LABELS) as AtlasRelationDto['kind'][]).map((k) => (
              <button
                type="button"
                key={k}
                aria-pressed={filter === k}
                onClick={() => setFilter(k)}
              >
                {LABELS[k]} ({edges.filter((r) => r.kind === k).length})
              </button>
            ))}
          </div>
          {visible.map((r) => (
            <div className="ar-edge" key={r.id || r.from + r.to} data-kind={r.kind}>
              {node(r.from)}
              <div className="ar-link">
                <span>{r.label}</span>
                <svg viewBox="0 0 120 18" aria-hidden="true">
                  <path
                    d="M2 9 H116"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeDasharray={r.kind === 'event' ? '5 4' : undefined}
                  />
                  {r.kind === 'succession' && (
                    <path
                      d="M108 3 L116 9 L108 15"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                  )}
                </svg>
              </div>
              {node(r.to)}
            </div>
          ))}
          {!visible.length && <p>Không có quan hệ thuộc loại đang chọn trong thời kỳ này.</p>}
          {filter === 'all' && (
            <div className="ar-other">
              {people
                .filter((p) => !edges.some((r) => r.from === p || r.to === p))
                .map((p) => (
                  <div key={p}>{node(p)}</div>
                ))}
            </div>
          )}
        </>
      )}
      <small>Dữ liệu minh họa chọn lọc; cần đối chiếu nguồn sử liệu trước khi xuất bản chính thức.</small>
    </section>
  );
}
