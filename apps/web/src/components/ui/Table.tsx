import type { ReactNode } from 'react';
import { useI18n } from '../../core/i18n';
import { EmptyState } from './EmptyState';

export interface TableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  className?: string;
}

export interface TableProps<T> {
  columns: TableColumn<T>[];
  data: T[];
  rowKey: (row: T) => string;
  emptyMessage?: string;
}

export function Table<T>({
  columns,
  data,
  rowKey,
  emptyMessage,
}: TableProps<T>) {
  const { t } = useI18n();

  if (data.length === 0) {
    return <EmptyState title={emptyMessage ?? t('common.noData')} />;
  }

  return (
    <div className="w-full overflow-x-auto rounded-xl border border-line-hairline bg-surface">
      <table className="w-full border-collapse text-start text-sm">
        <thead>
          <tr className="border-b border-line-hairline bg-subtle/60">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`px-4 py-3 text-start text-xs font-semibold text-ink-secondary ${col.className ?? ''}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line-hairline">
          {data.map((row) => (
            <tr key={rowKey(row)} className="transition-colors hover:bg-subtle/40">
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-4 py-3.5 text-ink-primary ${col.className ?? ''}`}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
