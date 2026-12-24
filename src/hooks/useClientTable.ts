import { useEffect, useMemo, useState } from 'react';

export interface ClientTable<T> {
  page: number;
  setPage: (page: number) => void;
  pageCount: number;
  pageSize: number;
  pageItems: T[];
  total: number;
  from: number;
  to: number;
}

export function useClientTable<T>(items: T[], pageSize = 8): ClientTable<T> {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(page, pageCount);

  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  const pageItems = useMemo(
    () => items.slice((safePage - 1) * pageSize, safePage * pageSize),
    [items, safePage, pageSize],
  );

  const from = items.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const to = Math.min(safePage * pageSize, items.length);

  return { page: safePage, setPage, pageCount, pageSize, pageItems, total: items.length, from, to };
}
