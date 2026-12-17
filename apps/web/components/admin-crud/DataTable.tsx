'use client';

import { Pencil, Trash2 } from 'lucide-react';

import { useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import { StatusBadge } from '../admin/StatusBadge';

// ─── Types ──────────────────────────────────────────────────────

export interface ColumnDef<T> {
 key: string;
 header: string;
 /** Custom cell renderer. Falls back to item[key] */
 render?: (item: T, index: number) => ReactNode;
 /** Header alignment */
 align?: 'left' | 'center' | 'right';
 /** Minimum width */
 minWidth?: number;
 /** Maximum width */
 maxWidth?: number;
 /** Don't wrap */
 nowrap?: boolean;
 /** Truncate text with ellipsis (...) and show tooltip */
 ellipsis?: boolean;
}

export interface PaginatedData<T> {
 items: T[];
 page: number;
 pageSize: number;
 total: number;
 totalPages: number;
}

export interface DataTableProps<T extends { id: string }> {
 /** Column definitions */
 columns: ColumnDef<T>[];
 /** Paginated result from server */
 data: PaginatedData<T> | undefined;
 /** Loading state */
 isLoading: boolean;
 /** Error state */
 isError: boolean;
 /** Current page (1-indexed) */
 page: number;
 /** Page size */
 pageSize: number;
 /** Search query */
 search: string;
 /** Status filter */
 statusFilter: string;
 /** Page change handler */
 onPageChange: (page: number) => void;
 /** Page size change handler */
 onPageSizeChange: (size: number) => void;
 /** Search change handler (debounced internally) */
 onSearchChange: (search: string) => void;
 /** Status filter change handler */
 onStatusFilterChange: (status: string) => void;
 /** Optional: status filter options. Default: ACTIVE/INACTIVE */
 statusOptions?: { value: string; label: string }[];
 /** Entity label for empty states */
 entityLabel: string;
 /** Optional eyebrow text for the banner */
 eyebrow?: string;
 /** Optional description text for the banner */
 description?: string;
 /** Emoji icon for the entity */
 entityIcon: React.ReactNode;
 /** Search placeholder */
 searchPlaceholder?: string;
 /** "Create" button label */
 createLabel?: string;
 /** On create click */
 onCreate?: () => void;
 /** Optional row actions renderer */
 renderActions?: (item: T) => ReactNode;
 /** Custom extra filter elements */
 extraFilters?: ReactNode;
 /** Whether extra filters are currently active */
 hasExtraFilters?: boolean;
 /** Callback to reset extra filters */
 onClearExtraFilters?: () => void;
 /** Unique id prefix for testing */
 idPrefix?: string;
}

// ─── Component ──────────────────────────────────────────────────

export function DataTable<T extends { id: string }>({
 columns,
 data,
 isLoading,
 isError,
 page,
 pageSize,
 search,
 statusFilter,
 onPageChange,
 onPageSizeChange,
 onSearchChange,
 onStatusFilterChange,
 statusOptions,
 entityLabel,
 eyebrow,
 description,
 entityIcon,
 searchPlaceholder,
 createLabel,
 extraFilters,
 hasExtraFilters,
 onClearExtraFilters,
 onCreate,
 renderActions,
 idPrefix,
}: DataTableProps<T>) {
 const [searchInput, setSearchInput] = useState(search);
 const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

 // Keep searchInput in sync when parent clears search
 useEffect(() => {
    setSearchInput(search);
 }, [search]);

 const handleSearchInput = useCallback(
    (val: string) => {
      setSearchInput(val);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        onSearchChange(val);
        onPageChange(1);
      }, 300);
    },
    [onSearchChange, onPageChange],
 );

 const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      onSearchChange(searchInput);
      onPageChange(1);
    }
 };

 const handleStatusChange = (val: string) => {
    onStatusFilterChange(val);
    onPageChange(1);
 };

 const clearFilters = () => {
    setSearchInput('');
    onSearchChange('');
    onStatusFilterChange('');
    onClearExtraFilters?.();
    onPageChange(1);
 };

 const [lastData, setLastData] = useState<PaginatedData<T> | undefined>(data);
 useEffect(() => {
    if (data) {
       setLastData(data);
    }
 }, [data]);
 const activeData = data ?? (isLoading ? lastData : undefined);
 const showInitialLoading = isLoading && !activeData;
 const hasFilters = Boolean(search || statusFilter || hasExtraFilters);
 const totalPages = activeData?.totalPages ?? 1;
 const defaultStatusOptions = statusOptions ?? [
    { value: 'ACTIVE', label: 'Hoạt động' },
    { value: 'INACTIVE', label: 'Ẩn' },
 ];

 const thStyle: React.CSSProperties = {
    padding: '0.75rem 1rem',
    textAlign: 'left',
    fontWeight: 600,
    color: 'var(--muted)',
    whiteSpace: 'nowrap',
    fontSize: '0.8rem',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
 };

 const tdStyle: React.CSSProperties = {
    padding: '0.875rem 1rem',
 };

 return (
    <div className="space-y-4">
      {/* Header */}
      <header className="a15-video-head">
        <p>{eyebrow ?? `KHO NỘI DUNG / ${entityLabel.toUpperCase()}`}</p>
        <h1 className="text-2xl font-bold">Quản lý {entityLabel.toLowerCase()}</h1>
        <span>{description ?? `Quản lý danh sách, trạng thái và nội dung ${entityLabel.toLowerCase()}.`}</span>
      </header>

      {/* Filters */}
      <div className="a15-filter flex flex-wrap items-center gap-2">
        <div className="min-w-[220px] flex-1">
          <input
            className="a15-control w-full rounded-lg border border-line bg-card p-2"
            placeholder={searchPlaceholder ?? `Tìm kiếm ${entityLabel.toLowerCase()}...`}
            value={searchInput}
            onChange={(e) => handleSearchInput(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            id={idPrefix ? `input-search-${idPrefix}` : undefined}
          />
        </div>
        {extraFilters}
        <select
          className="a15-control rounded-lg border border-line bg-card p-2 sm:w-48"
          value={statusFilter}
          onChange={(e) => handleStatusChange(e.target.value)}
          id={idPrefix ? `select-status-${idPrefix}` : undefined}
        >
          <option value="">Tất cả trạng thái</option>
          {defaultStatusOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {hasFilters && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>
            Xóa bộ lọc
          </button>
        )}
      </div>

      {onCreate && (
        <div>
          <button
            type="button"
            className="a15-button rounded-lg border border-[#173b33] bg-[#173b33] px-3 py-2 text-sm font-medium text-[#fff8e7] hover:bg-[#102e29] disabled:opacity-50"
            onClick={onCreate}
            id={idPrefix ? `btn-create-${idPrefix}` : undefined}
          >
            {createLabel ?? `Thêm ${entityLabel.toLowerCase()}`}
          </button>
        </div>
      )}

      {/* Table card */}
      <div className="card" style={{ overflow: 'hidden', opacity: isLoading && activeData ? 0.6 : 1, pointerEvents: isLoading && activeData ? 'none' : undefined, transition: 'opacity 150ms ease' }}>
        {showInitialLoading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--muted)' }}>
            <div
              className="data-table-spinner"
              style={{
                width: 40,
                height: 40,
                margin: '0 auto 1rem',
                border: '3px solid var(--border)',
                borderTopColor: 'var(--brand-500)',
                borderRadius: '50%',
                animation: 'dt-spin 0.8s linear infinite',
              }}
            />
            <p>Đang tải dữ liệu...</p>
          </div>
        ) : isError ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--error)' }}>
            <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}></div>
            <p style={{ fontWeight: 600 }}>Không thể tải dữ liệu</p>
            <p style={{ color: 'var(--muted)', fontSize: '0.875rem' }}>
              Vui lòng kiểm tra kết nối và thử lại.
            </p>
          </div>
        ) : !activeData?.items.length ? (
          <div style={{ padding: '3rem', textAlign: 'center' }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem', opacity: 0.5 }}>{entityIcon}</div>
            <h3 style={{ fontWeight: 700, marginBottom: '0.5rem' }}>
              {search ? 'Không tìm thấy kết quả' : `Chưa có ${entityLabel.toLowerCase()} nào`}
            </h3>
            <p style={{ color: 'var(--muted)', marginBottom: '1.25rem', fontSize: '0.9rem' }}>
              {search
                ? 'Thử thay đổi từ khóa hoặc bộ lọc.'
                : `Bắt đầu bằng cách thêm ${entityLabel.toLowerCase()} đầu tiên.`}
            </p>
            {!search && onCreate && (
              <button className="btn btn-primary btn-sm" onClick={onCreate}>
                + {createLabel ?? `Thêm ${entityLabel.toLowerCase()}`}
              </button>
            )}
          </div>
        ) : (
          <div tabIndex={0} aria-label="Bảng dữ liệu, cuộn ngang để xem thêm" style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
              <thead>
                <tr
                  style={{
                    borderBottom: '1px solid var(--border)',
                    background: 'var(--surface-2)',
                  }}
                >
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      style={{
                        ...thStyle,
                        textAlign: col.align ?? 'left',
                        ...(col.minWidth ? { minWidth: col.minWidth } : {}),
                        ...(col.maxWidth ? { maxWidth: col.maxWidth } : {}),
                      }}
                    >
                      {col.header}
                    </th>
                  ))}
                  {renderActions && <th style={{ ...thStyle, color: '#173b33', position: 'sticky', right: 0, background: 'var(--surface-2)', textAlign: 'right' }}>Thao tác</th>}
                </tr>
              </thead>
              <tbody>
                {activeData.items.map((item, rowIdx) => (
                  <tr
                    key={item.id}
                    style={{
                      borderBottom:
                        rowIdx < activeData.items.length - 1 ? '1px solid var(--border)' : 'none',
                      transition: 'background 0.12s ease',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface-2)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = '')}
                  >
                    {columns.map((col) => {
                      const rawContent = col.render
                        ? col.render(item, rowIdx)
                        : (item as Record<string, unknown>)[col.key] != null
                          ? String((item as Record<string, unknown>)[col.key])
                          : '';

                      const shouldEllipsis =
                        col.ellipsis && typeof rawContent === 'string' && rawContent.length > 0;

                      return (
                        <td
                          key={col.key}
                          style={{
                            ...tdStyle,
                            textAlign: col.align ?? 'left',
                            whiteSpace: col.nowrap ? 'nowrap' : undefined,
                            ...(col.maxWidth ? { maxWidth: col.maxWidth } : {}),
                          }}
                        >
                          {shouldEllipsis ? (
                            <div
                              title={rawContent}
                              style={{
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                                maxWidth: col.maxWidth ?? '100%',
                              }}
                            >
                              {rawContent}
                            </div>
                          ) : (
                            rawContent
                          )}
                        </td>
                      );
                    })}
                    {renderActions && (
                      <td style={{ ...tdStyle, position: 'sticky', right: 0, background: 'var(--card, #fffdf7)', textAlign: 'right' }}>
                        <div
                          style={{ display: 'flex', gap: '0.25rem', justifyContent: 'flex-end' }}
                        >
                          {renderActions(item)}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {activeData && (totalPages > 1 || activeData.total > 0) && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: '1rem',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <p style={{ color: 'var(--muted)', fontSize: '0.875rem', margin: 0 }}>
              Tổng cộng <strong>{activeData.total}</strong> {entityLabel.toLowerCase()}
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.875rem', color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                Hiển thị:
              </span>
              <input
                type="number"
                className="input"
                style={{
                  padding: '0.2rem 0.5rem',
                  fontSize: '0.875rem',
                  height: 'auto',
                  minHeight: 'unset',
                  width: '60px',
                }}
                value={pageSize}
                onChange={(e) => {
                  onPageSizeChange(Number(e.target.value));
                  onPageChange(1);
                }}
              />
            </div>
            {totalPages > 1 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.875rem', color: 'var(--muted)' }}>Đến trang:</span>
                <input
                  type="number"
                  className="input"
                  style={{
                    padding: '0.2rem 0.5rem',
                    fontSize: '0.875rem',
                    height: 'auto',
                    minHeight: 'unset',
                    width: '60px',
                  }}
                  min={1}
                  max={totalPages}
                  value={page}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (val >= 1 && val <= totalPages) {
                      onPageChange(val);
                    }
                  }}
                />
              </div>
            )}
          </div>

          {totalPages > 1 && (
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <button
                className="btn btn-ghost btn-sm"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
                id={idPrefix ? `btn-prev-${idPrefix}` : 'btn-prev-page'}
              >
                ← Trước
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 2)
                .map((p, idx, arr) => (
                  <span key={p} style={{ display: 'flex', alignItems: 'center' }}>
                    {idx > 0 && arr[idx - 1] !== p - 1 && (
                      <span style={{ padding: '0 0.25rem', color: 'var(--muted)' }}>…</span>
                    )}
                    <button
                      className={`btn btn-sm ${p === page ? 'btn-primary' : 'btn-ghost'}`}
                      onClick={() => onPageChange(p)}
                    >
                      {p}
                    </button>
                  </span>
                ))}
              <button
                className="btn btn-ghost btn-sm"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
                id={idPrefix ? `btn-next-${idPrefix}` : 'btn-next-page'}
              >
                Tiếp →
              </button>
            </div>
          )}
        </div>
      )}

      <style>{`
        @keyframes dt-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
 );
}

// ─── Pre-built column helpers ───────────────────────────────────

/** Standard "Name + description" column */
export function nameColumn<T extends { name: string; description?: string | null }>(
 header = 'Tên',
 options?: { maxWidth?: number },
): ColumnDef<T> {
 const maxWidth = options?.maxWidth ?? 280;
 return {
    key: 'name',
    header,
    maxWidth,
    render: (item) => (
      <div style={{ maxWidth, minWidth: 0 }}>
        <div
          title={item.name}
          style={{
            fontWeight: 600,
            color: 'var(--foreground)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {item.name}
        </div>
        {item.description && (
          <div
            title={item.description}
            style={{
              color: 'var(--muted)',
              fontSize: '0.8rem',
              marginTop: '0.15rem',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {item.description}
          </div>
        )}
      </div>
    ),
 };
}

/** Standard "slug" column */
export function slugColumn<T extends { slug: string }>(maxWidth = 180): ColumnDef<T> {
 return {
    key: 'slug',
    header: 'Slug',
    maxWidth,
    render: (item) => (
      <code
        title={item.slug}
        style={{
          fontSize: '0.8rem',
          background: 'var(--surface-2)',
          padding: '0.15rem 0.5rem',
          borderRadius: 4,
          color: 'var(--brand-600)',
          display: 'inline-block',
          maxWidth,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          verticalAlign: 'middle',
        }}
      >
        {item.slug}
      </code>
    ),
 };
}

/** Standard "status" column */
export function statusColumn<T extends { status: string }>(): ColumnDef<T> {
 return {
    key: 'status',
    header: 'Trạng thái',
    render: (item) => <StatusBadge status={item.status} />,
 };
}

/** Standard "createdAt" column */
export function dateColumn<T>(
 key: string = 'createdAt',
 header: string = 'Ngày tạo',
): ColumnDef<T> {
 return {
    key,
    header,
    nowrap: true,
    render: (item) => (
      <span style={{ color: 'var(--muted)' }}>
        {new Date(String((item as Record<string, unknown>)[key])).toLocaleDateString('vi-VN')}
      </span>
    ),
 };
}

/** Standard action buttons (edit, delete) */
export function actionButtons<T extends { id: string }>(
 onEdit: (item: T) => void,
 onDelete: (item: T) => void,
 idPrefix?: string,
) {
 return function ActionButtonsCell(item: T) {
    return (
      <>
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => onEdit(item)}
          title="Sửa"
          style={{ padding: '0.3rem 0.6rem', fontSize: '1rem' }}
          id={idPrefix ? `btn-edit-${item.id}` : undefined}
        >
          <Pencil size={15} aria-hidden="true" />
        </button>
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => onDelete(item)}
          title="Xóa"
          style={{ padding: '0.3rem 0.6rem', fontSize: '1rem', color: 'var(--error)' }}
          id={idPrefix ? `btn-delete-${item.id}` : undefined}
        >
          <Trash2 size={15} aria-hidden="true" />
        </button>
      </>
    );
 };
}
