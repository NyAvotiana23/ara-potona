import { useMemo } from 'react';
import { useQuery } from '@/shared/useQuery';
import { categoriesRepository, type CategoryWithCount } from './categoriesRepository';

export function useCategories() {
  const { data, loading } = useQuery(() => categoriesRepository().list(), []);
  const list = useMemo(() => data ?? [], [data]);
  const byId = useMemo(
    () => new Map<string, CategoryWithCount>(list.map((c) => [c.id, c])),
    [list],
  );
  return { list, byId, loading };
}
