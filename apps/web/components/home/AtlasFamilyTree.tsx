'use client';
import { useState, useRef } from 'react';
import type { AtlasFamilyNodeDto, AtlasFamilyTreeDto, AtlasPortraitDto } from '@history-learning/shared';
import './atlas-family-tree.css';

type Props = {
  trees: AtlasFamilyTreeDto[];
  people: string[];
  person: string;
  portraits: Record<string, AtlasPortraitDto>;
  onSelect: (name: string) => void;
};

function contains(n: AtlasFamilyNodeDto, name: string): boolean {
  return n.name === name || !!n.children?.some((c) => contains(c, name));
}

export function AtlasFamilyTree({ trees, people, person, portraits, onSelect }: Props) {
  const tree = trees.find((t) => t.match.some((n) => people.includes(n)));
  const [closed, setClosed] = useState<string[]>([]);
  const [local, setLocal] = useState('');
  const [zoom, setZoom] = useState(1);
  const scroll = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const active = local || person;

  function render(n: AtlasFamilyNodeDto) {
    const hidden = closed.includes(n.name);
    return (
      <li key={n.name} className={contains(n, active) ? 'aft-path' : ''}>
        <div className="aft-node">
          <button
            type="button"
            aria-pressed={active === n.name}
            onClick={() => {
              setLocal(n.name);
              if (people.includes(n.name)) onSelect(n.name);
            }}
          >
            {portraits[n.name] ? (
              <img src={portraits[n.name].thumb} alt="" loading="lazy" />
            ) : (
              <span className="ar-initial">{n.name.slice(0, 1)}</span>
            )}
            <strong>{n.name}</strong>
            <span>{n.title}</span>
            <small>{n.years}</small>
          </button>
          {!!n.children?.length && (
            <button
              type="button"
              className="aft-toggle"
              aria-expanded={!hidden}
              aria-label={`${hidden ? 'Mở' : 'Thu'} nhánh ${n.name}`}
              onClick={() =>
                setClosed((v) => (hidden ? v.filter((x) => x !== n.name) : [...v, n.name]))
              }
            >
              {hidden ? '+' : '−'}
            </button>
          )}
        </div>
        {!hidden && !!n.children?.length && <ul>{n.children.map(render)}</ul>}
      </li>
    );
  }

  function lookup(n: AtlasFamilyNodeDto): AtlasFamilyNodeDto | undefined {
    if (n.name === active) return n;
    for (const c of n.children ?? []) {
      const found = lookup(c);
      if (found) return found;
    }
    return undefined;
  }

  if (!tree) {
    return (
      <p>
        Chưa có phả hệ chọn lọc cho thời kỳ này. Hãy dùng chế độ Quan hệ để khám phá các liên kết
        khác.
      </p>
    );
  }

  const detail = lookup(tree.root);

  return (
    <div className="aft">
      <h5>{tree.title}</h5>
      <p>
        Đường nối biểu thị cha – con, không biểu thị thứ tự kế vị. Chỉ gồm một số nhánh minh họa.
      </p>
      <div className="ar-filters">
        <button
          type="button"
          disabled={zoom <= 0.75}
          onClick={() => setZoom((z) => Math.max(0.75, z - 0.25))}
        >
          −
        </button>
        <button
          type="button"
          onClick={() => {
            setZoom(1);
            setClosed([]);
            setLocal('');
            scroll.current?.scrollTo(0, 0);
          }}
        >
          Đặt lại · {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          disabled={zoom >= 1.5}
          onClick={() => setZoom((z) => Math.min(1.5, z + 0.25))}
        >
          +
        </button>
        <button type="button" onClick={() => setClosed([])}>
          Mở tất cả
        </button>
      </div>
      <div
        className="aft-scroll"
        ref={scroll}
        tabIndex={0}
        aria-label="Cây phả hệ cuộn hai chiều"
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse' || e.button !== 0 || (e.target as HTMLElement).closest('button'))
            return;
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            left: e.currentTarget.scrollLeft,
            top: e.currentTarget.scrollTop,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (drag.current) {
            e.currentTarget.scrollLeft = drag.current.left + drag.current.x - e.clientX;
            e.currentTarget.scrollTop = drag.current.top + drag.current.y - e.clientY;
          }
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      >
        <div className="aft-canvas" style={{ zoom }}>
          <ul>{render(tree.root)}</ul>
        </div>
      </div>
      {detail && (
        <p aria-live="polite">
          <strong>{detail.name}</strong> · {detail.title} · {detail.years}
        </p>
      )}
      <small>
        Phả hệ thử nghiệm, chưa đối chiếu đầy đủ sử liệu; dấu ? biểu thị niên đại chưa chắc chắn.
        Quan hệ hôn nhân và kế vị chưa được bổ sung vào cây này.
      </small>
    </div>
  );
}
