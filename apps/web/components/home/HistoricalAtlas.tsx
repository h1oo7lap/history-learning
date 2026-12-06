'use client';
import { useState, useRef, type PointerEvent, type CSSProperties } from 'react';
import type { AtlasEntryDto } from '@history-learning/shared';
import { useAtlasOverview } from '@/features/atlas/hooks';
import './historical-atlas.css';
import { AtlasKnowledge } from './AtlasKnowledge';
import { AtlasRelationships } from './AtlasRelationships';

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();

const yearLabel = (n: number) => (n < 0 ? `${-n} TCN` : String(n));

export function HistoricalTimeline() {
  const { data: overview, isLoading, isError, refetch } = useAtlasOverview();
  const [mode, setMode] = useState<'ancient' | 'modern' | 'events'>('ancient');
  const [query, setQuery] = useState('');
  const [year, setYear] = useState('');
  const [role, setRole] = useState('');
  const [zoom, setZoom] = useState(1);
  const [selectedOverride, setSelectedOverride] = useState<AtlasEntryDto | null>(null);
  const [person, setPerson] = useState('');
  const scroll = useRef<HTMLDivElement>(null);
  const [centerYear, setCenterYear] = useState(-700);
  const [expanded, setExpanded] = useState(false);
  const drag = useRef<{ x: number; left: number } | null>(null);

  if (isLoading) {
    return (
      <section className="ha4" aria-busy="true">
        <header>
          <small>KHÔNG GIAN BIÊN NIÊN SỬ</small>
          <h3>Việt Nam qua các thời đại</h3>
          <p>Đang tải dữ liệu Atlas lịch sử từ hệ thống...</p>
        </header>
      </section>
    );
  }

  if (isError || !overview) {
    return (
      <section className="ha4">
        <header>
          <small>KHÔNG GIAN BIÊN NIÊN SỬ</small>
          <h3>Việt Nam qua các thời đại</h3>
          <p>
            Không thể tải dữ liệu Atlas lịch sử.{' '}
            <button type="button" onClick={() => void refetch()}>
              Thử lại
            </button>
          </p>
        </header>
      </section>
    );
  }

  const data =
    mode === 'ancient'
      ? overview.ancient
      : mode === 'modern'
        ? overview.modern
        : overview.events;
  const scenes = overview.scenes;
  const portraits = overview.portraits;

  if (!data.length) {
    return (
      <section className="ha4">
        <header>
          <small>KHÔNG GIAN BIÊN NIÊN SỬ</small>
          <h3>Việt Nam qua các thời đại</h3>
          <p>Chưa có dữ liệu niên biểu trong cơ sở dữ liệu.</p>
        </header>
      </section>
    );
  }

  const selected =
    selectedOverride && data.some((x) => x.id === selectedOverride.id)
      ? selectedOverride
      : data[0]!;

  const points = Array.from(new Set(data.flatMap((x) => [x.start, x.end]))).sort((a, b) => a - b);
  const longestName = Math.max(0, ...data.flatMap((x) => (x.people ?? []).map((p) => p.length)));
  const unit = Math.max(150, Math.max(160, 65 + longestName * 6) * zoom);
  const pos = (n: number) => points.indexOf(n) * unit + 20;
  const width = (points.length + 1) * unit + 40;
  const laneHeight = 190;
  const canvasHeight = (Math.max(0, ...data.map((x) => x.lane)) + 1) * laneHeight + 70;
  const scene = scenes.find((x) => centerYear < x.endYear) ?? scenes[scenes.length - 1];

  const updateScene = () => {
    const el = scroll.current;
    if (!el || !points.length) return;
    const i = Math.max(
      0,
      Math.min(points.length - 1, Math.round((el.scrollLeft + el.clientWidth / 2 - 20) / unit)),
    );
    setCenterYear(points[i]!);
  };

  const pointerDown = (ev: PointerEvent<HTMLDivElement>) => {
    if (ev.pointerType !== 'mouse' || ev.button !== 0 || (ev.target as HTMLElement).closest('button'))
      return;
    drag.current = { x: ev.clientX, left: ev.currentTarget.scrollLeft };
    ev.currentTarget.setPointerCapture(ev.pointerId);
  };

  const pointerMove = (ev: PointerEvent<HTMLDivElement>) => {
    const el = ev.currentTarget;
    const r = el.getBoundingClientRect();
    el.parentElement?.style.setProperty('--mx', `${(ev.clientX - r.left - r.width / 2) * 0.025}px`);
    el.parentElement?.style.setProperty('--my', `${(ev.clientY - r.top - r.height / 2) * 0.025}px`);
    if (drag.current) el.scrollLeft = drag.current.left + drag.current.x - ev.clientX;
  };

  const stopDrag = () => {
    drag.current = null;
  };

  const detailImage = person
    ? portraits[person]?.full
    : selected.image ?? scenes.find((x) => selected.start < x.endYear)?.image ?? undefined;

  const match = (x: AtlasEntryDto) =>
    norm([x.name, x.role, ...(x.people ?? [])].join(' ')).includes(norm(query.trim())) &&
    (!role || x.role === role) &&
    (!year || (Number(year) >= x.start && Number(year) <= x.end));

  const choose = (x: AtlasEntryDto, p = '') => {
    setSelectedOverride(x);
    setPerson(p);
  };

  const change = (m: typeof mode) => {
    const nextList =
      m === 'ancient' ? overview.ancient : m === 'modern' ? overview.modern : overview.events;
    setMode(m);
    if (nextList[0]) {
      setCenterYear(nextList[0].start);
      choose(nextList[0]);
    } else {
      setSelectedOverride(null);
      setPerson('');
    }
    setQuery('');
    setYear('');
    setRole('');
    setZoom(1);
    if (scroll.current) scroll.current.scrollLeft = 0;
  };

  const find = () => {
    const x = data.find(match);
    if (x) {
      choose(x);
      scroll.current?.scrollTo({ left: Math.max(0, pos(x.start) - 30), behavior: 'auto' });
    }
  };

  return (
    <section
      className={`ha4 ${expanded ? 'ha4-expanded' : ''}`}
      onKeyDown={(ev) => {
        if (ev.key === 'Escape') setExpanded(false);
      }}
    >
      <header>
        <small>KHÔNG GIAN BIÊN NIÊN SỬ</small>
        <h3>Việt Nam qua các thời đại</h3>
        <p>Khám phá những dòng lịch sử song song, nhân vật và dấu mốc.</p>
      </header>
      <nav aria-label="Chế độ sơ đồ">
        {(['ancient', 'modern', 'events'] as const).map((m, i) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => change(m)}>
            {['Sơ đồ triều đại', 'Lịch sử hiện đại', 'Sự kiện lịch sử'][i]}
          </button>
        ))}
      </nav>
      <div className="ha4-layout">
        <aside>
          <strong>Khám phá</strong>
          <label>
            Nhân vật / tên
            <input value={query} onChange={(x) => setQuery(x.target.value)} placeholder="Ví dụ: Lê Lợi" />
          </label>
          <label>
            Năm (âm là TCN)
            <input type="number" value={year} onChange={(x) => setYear(x.target.value)} />
          </label>
          <label>
            Phân loại
            <select value={role} onChange={(x) => setRole(x.target.value)}>
              <option value="">Tất cả</option>
              {Array.from(new Set(data.map((x) => x.role))).map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <button type="button" onClick={find}>
            Đến kết quả
          </button>
          <small>{data.filter(match).length} mục phù hợp</small>
          <div className="ha4-legend">
            {Array.from(new Set(data.map((x) => x.role))).map((r) => (
              <span key={r} data-role={r}>
                {r}
              </span>
            ))}
          </div>
        </aside>
        <main>
          <div className="ha4-tools">
            <span>Trục niên đại · kéo nền để di chuyển</span>
            <button type="button" onClick={() => setExpanded((v) => !v)}>
              {expanded ? 'Thu gọn' : 'Mở rộng'}
            </button>
            <button
              type="button"
              onClick={() => scroll.current?.scrollBy({ left: -500 })}
              aria-label="Cuộn trái"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => scroll.current?.scrollBy({ left: 500 })}
              aria-label="Cuộn phải"
            >
              →
            </button>
            <button
              type="button"
              disabled={zoom <= 0.75}
              onClick={() => setZoom((z) => Math.max(0.75, z - 0.25))}
              aria-label="Thu nhỏ"
            >
              −
            </button>
            <button type="button" onClick={() => setZoom(1)}>
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              disabled={zoom >= 2}
              onClick={() => setZoom((z) => Math.min(2, z + 0.25))}
              aria-label="Phóng to"
            >
              +
            </button>
          </div>
          <div
            className="ha4-stage"
            style={{ '--scene-color': scene?.color ?? '#718b67' } as CSSProperties}
          >
            <div className="ha4-scenery" aria-hidden="true">
              {scenes.map((x) => (
                <div
                  key={x.id || x.title}
                  className={`ha4-scene ${x === scene ? 'ha4-scene-active' : ''}`}
                  style={{
                    backgroundColor: x.color,
                    backgroundImage: x.image
                      ? `linear-gradient(110deg,${x.color}aa,#fff5df55),url("${x.image}")`
                      : undefined,
                  }}
                />
              ))}
              <div className="ha4-landscape" />
            </div>
            <div className="ha4-scene-label">
              {scene?.title ?? 'Lịch sử Việt Nam'} · {yearLabel(centerYear)}
            </div>
            <div
              ref={scroll}
              onScroll={updateScene}
              onPointerDown={pointerDown}
              onPointerMove={pointerMove}
              onPointerUp={stopDrag}
              onPointerCancel={stopDrag}
              onLostPointerCapture={stopDrag}
              className="ha4-scroll"
              tabIndex={0}
              aria-label="Sơ đồ niên đại cuộn ngang"
            >
              <div className="ha4-canvas" style={{ width, height: canvasHeight }}>
                {points.map((n) => (
                  <div key={n} className="ha4-tick" style={{ left: pos(n) }}>
                    <span>{yearLabel(n)}</span>
                  </div>
                ))}
                {data.map((x) => (
                  <div
                    key={x.id || x.name + x.start}
                    className={`ha4-entry ${match(x) ? '' : 'ha4-dim'}`}
                    data-role={x.role}
                    style={{
                      left: pos(x.start),
                      top: 55 + x.lane * laneHeight,
                      width: Math.max(unit - 8, pos(x.end) - pos(x.start) - 8),
                    }}
                  >
                    <button
                      type="button"
                      aria-pressed={selected.id === x.id && !person}
                      onClick={() => choose(x)}
                    >
                      {x.name}
                      <small>
                        {yearLabel(x.start)}
                        {x.end !== x.start ? ` – ${yearLabel(x.end)}` : ''}
                      </small>
                    </button>
                    {x.people && (
                      <div className="ha4-people">
                        {x.people.map((p) => (
                          <button
                            type="button"
                            key={p}
                            aria-pressed={selected.id === x.id && person === p}
                            onClick={() => choose(x, p)}
                          >
                            {portraits[p] ? (
                              <img src={portraits[p].thumb} alt="" loading="lazy" />
                            ) : (
                              <span className="ha4-initial" aria-hidden="true">
                                {p.slice(p.lastIndexOf(' ') + 1, p.lastIndexOf(' ') + 2)}
                              </span>
                            )}
                            <span>{p}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </main>
      </div>
      <article className="ha4-detail">
        <small>
          {selected.role} · {yearLabel(selected.start)}
          {selected.end !== selected.start ? ` – ${yearLabel(selected.end)}` : ''}
        </small>
        <h4>{person || selected.name}</h4>
        {detailImage && (
          <figure className="ha4-detail-art">
            <img src={detailImage} alt={person || selected.name} />
            <figcaption>Ảnh minh họa từ kho nội bộ · nguồn và quyền sử dụng chưa xác minh</figcaption>
          </figure>
        )}
        <p>
          {person
            ? `Nhân vật liên quan đến ${selected.name}. Khoảng năm trên là của thời kỳ, không phải năm sinh và mất.`
            : selected.description}
        </p>
        {selected.people && <p>Nhân vật liên quan: {selected.people.join(' · ')}</p>}
        {selected.people && (
          <AtlasRelationships
            key={`relationships-${selected.name}-${selected.start}`}
            relations={overview.relations}
            familyTrees={overview.familyTrees}
            people={selected.people}
            person={person}
            portraits={portraits}
            onSelect={(p) => choose(selected, p)}
          />
        )}
        <AtlasKnowledge
          key={`knowledge-${selected.name}-${selected.start}-${person || 'overview'}`}
          name={person || selected.name}
          kind={person ? 'character' : selected.role === 'Sự kiện' ? 'event' : 'period'}
          image={detailImage}
        />
      </article>
      <footer>
        Niên biểu minh họa chọn lọc, khoảng cách giữa các mốc không theo tỷ lệ năm. Mốc cổ đại còn
        tranh luận; các thanh biểu thị chính quyền hoặc thời kỳ, không phải quan hệ huyết thống.
      </footer>
    </section>
  );
}
