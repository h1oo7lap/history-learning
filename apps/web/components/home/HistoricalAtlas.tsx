'use client';
import { useState, useRef, type PointerEvent, type CSSProperties } from 'react';
import type { AtlasEntryDto } from '@history-learning/shared';
import { useAtlasOverview } from '@/features/atlas/hooks';
import './historical-atlas.css';
import { AtlasKnowledge } from './AtlasKnowledge';
import { AtlasRelationships } from './AtlasRelationships';

const fallbackPortraits: Record<string, { thumb: string; full: string }> = {
  "Phan Bội Châu": {
    "thumb": "/history/card-candidates/phan-boi-chau-13aa916c3cb0-thumb.webp",
    "full": "/history/card-candidates/phan-boi-chau-13aa916c3cb0-full.webp"
  },
  "Trịnh Kiểm": {
    "thumb": "/history/card-candidates/trinh-kiem-3b1e681f3634-thumb.webp",
    "full": "/history/card-candidates/trinh-kiem-3b1e681f3634-full.webp"
  },
  "Lý Bí": {
    "thumb": "/history/card-candidates/ly-bi-18d76f3bf4b2-thumb.webp",
    "full": "/history/card-candidates/ly-bi-18d76f3bf4b2-full.webp"
  },
  "Đinh Bộ Lĩnh": {
    "thumb": "/history/card-candidates/dinh-bo-linh-59d86e0a4376-thumb.webp",
    "full": "/history/card-candidates/dinh-bo-linh-59d86e0a4376-full.webp"
  },
  "Gia Long": {
    "thumb": "/history/card-candidates/gia-long-8c20b89002ec-thumb.webp",
    "full": "/history/card-candidates/gia-long-8c20b89002ec-full.webp"
  },
  "Hồ Chí Minh": {
    "thumb": "/history/card-candidates/ho-chi-minh-96611d55efa7-thumb.webp",
    "full": "/history/card-candidates/ho-chi-minh-96611d55efa7-full.webp"
  },
  "An Dương Vương": {
    "thumb": "/history/card-candidates/an-duong-vuong-afb7630a298b-thumb.webp",
    "full": "/history/card-candidates/an-duong-vuong-afb7630a298b-full.webp"
  },
  "Chu Văn An": {
    "thumb": "/history/card-candidates/chu-van-an-469af7017b98-thumb.webp",
    "full": "/history/card-candidates/chu-van-an-469af7017b98-full.webp"
  },
  "Lý Công Uẩn": {
    "thumb": "/history/card-candidates/ly-cong-uan-dd5db27939f0-thumb.webp",
    "full": "/history/card-candidates/ly-cong-uan-dd5db27939f0-full.webp"
  },
  "Nguyễn Trãi": {
    "thumb": "/history/card-candidates/nguyen-trai-a583f6565707-thumb.webp",
    "full": "/history/card-candidates/nguyen-trai-a583f6565707-full.webp"
  },
  "Các vua Hùng": {
    "thumb": "/history/card-candidates/vua-hung-6ed0153429ca-thumb.webp",
    "full": "/history/card-candidates/vua-hung-6ed0153429ca-full.webp"
  },
  "Trưng Trắc": {
    "thumb": "/history/card-candidates/trung-trac-2ffe423cb5e4-thumb.webp",
    "full": "/history/card-candidates/trung-trac-2ffe423cb5e4-full.webp"
  },
  "Triệu Quang Phục": {
    "thumb": "/history/card-candidates/trieu-quang-phuc-4ff9167f52fe-thumb.webp",
    "full": "/history/card-candidates/trieu-quang-phuc-4ff9167f52fe-full.webp"
  },
  "Trần Nhân Tông": {
    "thumb": "/history/card-candidates/tran-nhan-tong-89251bb322a9-thumb.webp",
    "full": "/history/card-candidates/tran-nhan-tong-89251bb322a9-full.webp"
  },
  "Phan Châu Trinh": {
    "thumb": "/history/card-candidates/phan-chau-trinh-ca8d5d01a040-thumb.webp",
    "full": "/history/card-candidates/phan-chau-trinh-ca8d5d01a040-full.webp"
  },
  "Trưng Nhị": {
    "thumb": "/history/card-candidates/trung-nhi-0b813028c579-thumb.webp",
    "full": "/history/card-candidates/trung-nhi-0b813028c579-full.webp"
  },
  "Lê Thánh Tông": {
    "thumb": "/history/card-candidates/le-thanh-tong-947a72585084-thumb.webp",
    "full": "/history/card-candidates/le-thanh-tong-947a72585084-full.webp"
  },
  "Lê Trang Tông": {
    "thumb": "/history/card-candidates/le-trang-tong-cf8fe6314567-thumb.webp",
    "full": "/history/card-candidates/le-trang-tong-cf8fe6314567-full.webp"
  },
  "Võ Nguyên Giáp": {
    "thumb": "/history/card-candidates/vo-nguyen-giap-5c6e192976bf-thumb.webp",
    "full": "/history/card-candidates/vo-nguyen-giap-5c6e192976bf-full.webp"
  },
  "Hồ Quý Ly": {
    "thumb": "/history/card-candidates/ho-quy-ly-8f7277307a99-thumb.webp",
    "full": "/history/card-candidates/ho-quy-ly-8f7277307a99-full.webp"
  },
  "Minh Mạng": {
    "thumb": "/history/card-candidates/vua-minh-mang-09385980552d-thumb.webp",
    "full": "/history/card-candidates/vua-minh-mang-09385980552d-full.webp"
  },
  "Nguyễn Thị Định": {
    "thumb": "/history/card-candidates/nguyen-thi-dinh-c23946c25466-thumb.webp",
    "full": "/history/card-candidates/nguyen-thi-dinh-c23946c25466-full.webp"
  },
  "Hàm Nghi": {
    "thumb": "/history/card-candidates/vua-ham-nghi-a158c23f2ea8-thumb.webp",
    "full": "/history/card-candidates/vua-ham-nghi-a158c23f2ea8-full.webp"
  },
  "Hoàng Hoa Thám": {
    "thumb": "/history/card-candidates/hoang-hoa-tham-322aa1204309-thumb.webp",
    "full": "/history/card-candidates/hoang-hoa-tham-322aa1204309-full.webp"
  },
  "Ngô Quyền": {
    "thumb": "/history/card-candidates/ngo-quyen-21322268cd6e-thumb.webp",
    "full": "/history/card-candidates/ngo-quyen-21322268cd6e-full.webp"
  },
  "Nguyễn Hoàng": {
    "thumb": "/history/card-candidates/nguyen-hoang-ab4dd9f394d7-thumb.webp",
    "full": "/history/card-candidates/nguyen-hoang-ab4dd9f394d7-full.webp"
  },
  "Lê Lợi": {
    "thumb": "/history/card-candidates/le-loi-9e3ea496a0ad-thumb.webp",
    "full": "/history/card-candidates/le-loi-9e3ea496a0ad-full.webp"
  },
  "Mạc Đăng Dung": {
    "thumb": "/history/card-candidates/mac-dang-dung-7308c0c5778f-thumb.webp",
    "full": "/history/card-candidates/mac-dang-dung-7308c0c5778f-full.webp"
  },
  "Trần Hưng Đạo": {
    "thumb": "/history/card-candidates/tran-hung-dao-8a69ce2bfea2-thumb.webp",
    "full": "/history/card-candidates/tran-hung-dao-8a69ce2bfea2-full.webp"
  },
  "Nguyễn Nhạc": {
    "thumb": "/history/card-candidates/nguyen-nhac-5f4d60c0046f-thumb.webp",
    "full": "/history/card-candidates/nguyen-nhac-5f4d60c0046f-full.webp"
  },
  "Bảo Đại": {
    "thumb": "/history/card-candidates/bao-dai-21476774d647-thumb.webp",
    "full": "/history/card-candidates/bao-dai-21476774d647-full.webp"
  },
  "Quang Trung": {
    "thumb": "/history/card-candidates/quang-trung-0cdd31df08ca-thumb.webp",
    "full": "/history/card-candidates/quang-trung-0cdd31df08ca-full.webp"
  },
  "Lý Thường Kiệt": {
    "thumb": "/history/card-candidates/ly-thuong-kiet-c8074a8a7cbe-thumb.webp",
    "full": "/history/card-candidates/ly-thuong-kiet-c8074a8a7cbe-full.webp"
  },
  "Lê Hoàn": {
    "thumb": "/history/card-candidates/le-hoan-le-dai-hanh-19854c866b4c-thumb.webp",
    "full": "/history/card-candidates/le-hoan-le-dai-hanh-19854c866b4c-full.webp"
  }
};

const visualScenes = [
  {
    "end": -179,
    "title": "Buổi đầu dựng nước",
    "color": "#718b67",
    "image": null
  },
  {
    "end": 938,
    "title": "Thời kỳ đấu tranh tự chủ",
    "color": "#547c83",
    "image": "/history/illustrations/giao-chau-that-hung-567a2d1fc163-full.webp"
  },
  {
    "end": 1009,
    "title": "Khôi phục độc lập",
    "color": "#527b69",
    "image": null
  },
  {
    "end": 1400,
    "title": "Đại Việt thời Lý – Trần",
    "color": "#8b7951",
    "image": "/history/card-candidates/hoang-thanh-thang-long-6ad7d6cc639d-full.webp"
  },
  {
    "end": 1527,
    "title": "Đại Việt thời Lê sơ",
    "color": "#8e7855",
    "image": "/history/illustrations/hau-le-trieu-hoang-de-le-so-a8c0172282c7-full.webp"
  },
  {
    "end": 1802,
    "title": "Thời kỳ phân tranh và Tây Sơn",
    "color": "#9c6550",
    "image": null
  },
  {
    "end": 1887,
    "title": "Kinh đô và triều Nguyễn",
    "color": "#92734c",
    "image": "/history/illustrations/hoang-thanh-noi-hue-khoang-nam-1909-huong-nam-o-tren-5b6bb99928fb-full.webp"
  },
  {
    "end": 1945,
    "title": "Việt Nam thời thuộc địa",
    "color": "#77766d",
    "image": "/history/illustrations/nam-dinh-1891-bb67db14ab77-full.webp"
  },
  {
    "end": 1976,
    "title": "Độc lập và thống nhất",
    "color": "#56786a",
    "image": null
  },
  {
    "end": 9999,
    "title": "Đổi mới và hội nhập",
    "color": "#547e91",
    "image": null
  }
];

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
  const portraits = { ...fallbackPortraits, ...overview.portraits };
  const visualScene = visualScenes.find((x) => centerYear < x.end) ?? visualScenes[visualScenes.length - 1]!;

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
  const canvasHeight = Math.max(830, (Math.max(0, ...data.map((x) => x.lane)) + 1) * laneHeight + 70);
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
    : selected.image ?? scenes.find((x) => selected.start < x.endYear)?.image ?? visualScenes.find((x) => selected.start < x.end)?.image ?? undefined;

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
            style={{ '--scene-color': scene?.image ? scene.color : visualScene.color } as CSSProperties}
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
              {!scene?.image && visualScene.image && (
                <div className="ha4-scene ha4-scene-active" style={{
                  backgroundColor: visualScene.color,
                  backgroundImage: `linear-gradient(110deg,${visualScene.color}aa,#fff5df55),url("${visualScene.image}")`,
                }} />
              )}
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
