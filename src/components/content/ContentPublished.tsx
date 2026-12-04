import { useMemo, useState } from 'react';
import { dateLabel } from '@/lib/editorial';

export type PublishedEntry = {
  id: number | string;
  title: string;
  channel: string;
  date: string;
  leads?: number;
  sales?: number;
};

type SortKey = 'date' | 'sales' | 'leads';
type Direction = 'asc' | 'desc';
type Sort = { key: SortKey; direction: Direction };

const DASH = '—';
const formatter = new Intl.NumberFormat('ru-RU');
const isKnown = (value: number | undefined): value is number => typeof value === 'number' && Number.isFinite(value);
const formatCount = (value: number | undefined) => isKnown(value) ? formatter.format(value) : DASH;
const knownSum = (values: Array<number | undefined>) => {
  const known = values.filter(isKnown);
  return known.length ? known.reduce((sum, value) => sum + value, 0) : undefined;
};

function compareKnown(left: number | undefined, right: number | undefined, direction: Direction) {
  if (!isKnown(left) || !isKnown(right)) return Number(!isKnown(left)) - Number(!isKnown(right));
  return direction === 'asc' ? left - right : right - left;
}

const sortValue = (entry: PublishedEntry, key: SortKey) => key === 'date' ? Date.parse(entry.date) : entry[key];

export function ContentPublished({ entries, onOpen }: {
  entries: PublishedEntry[];
  onOpen: (entry: PublishedEntry) => void;
}) {
  const [sort, setSort] = useState<Sort>({ key: 'date', direction: 'desc' });
  const sorted = useMemo(() => [...entries].sort((left, right) =>
    compareKnown(sortValue(left, sort.key), sortValue(right, sort.key), sort.direction)
    || left.title.localeCompare(right.title, 'ru')), [entries, sort]);
  const leads = knownSum(entries.map(entry => entry.leads));
  const sales = knownSum(entries.map(entry => entry.sales));
  const measured = entries.filter(entry => isKnown(entry.leads) || isKnown(entry.sales)).length;

  function toggleSort(key: SortKey) {
    setSort(current => ({ key, direction: current.key === key && current.direction === 'desc' ? 'asc' : 'desc' }));
  }

  function sortHeader(key: SortKey, label: string, className?: string) {
    const direction = sort.key === key ? sort.direction : undefined;
    return (
      <th scope="col" className={className} aria-sort={direction ? (direction === 'asc' ? 'ascending' : 'descending') : undefined}>
        <button type="button" onClick={() => toggleSort(key)} aria-label={key === 'date' ? 'Сортировать по дате публикации' : undefined}>
          {label}{direction && <span aria-hidden="true"> {direction === 'asc' ? '↑' : '↓'}</span>}
        </button>
      </th>
    );
  }

  if (!entries.length) return <p className="ed-empty">По этому фильтру вышедших публикаций пока нет.</p>;

  return (
    <section className="cw-stats" aria-label="Результаты публикаций">
      <div className="cw-totals">
        <span>Переходы <b>{DASH}</b></span>
        <span>Заявки <b>{formatCount(leads)}</b></span>
        <span>Покупки <b className="cw-value">{formatCount(sales)}</b></span>
        <span>Выручка <b>{DASH}</b></span>
        <span>Результаты внесены · {measured} из {entries.length}</span>
      </div>
      <table className="cw-table" aria-label="Статистика публикаций">
        <thead>
          <tr>
            {sortHeader('date', 'Публикация')}
            <th scope="col">Просмотры</th>
            <th scope="col" className="cw-secondary">Комм. и ответы</th>
            <th scope="col" className="cw-secondary">Переходы</th>
            {sortHeader('leads', 'Заявки', 'cw-secondary')}
            {sortHeader('sales', 'Покупки')}
            <th scope="col" className="cw-secondary">Выручка</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map(entry => (
            <tr key={entry.id}>
              <td>
                <button className="cw-entry" type="button" onClick={() => onOpen(entry)}>
                  {entry.title}<small>{entry.channel}{entry.date && ' · ' + dateLabel(entry.date)}</small>
                </button>
              </td>
              <td>{DASH}</td>
              <td className="cw-secondary">{DASH}</td>
              <td className="cw-secondary">{DASH}</td>
              <td className="cw-secondary">{formatCount(entry.leads)}</td>
              <td className="cw-value">{formatCount(entry.sales)}</td>
              <td className="cw-secondary">{DASH}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="ed-note cw-legend">— нет данных · 0 измеренный ноль</p>
    </section>
  );
}
