import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from 'antd';
import { useEffect } from 'react';
import type { BoardApi, Changes } from './types';

const EMPTY: never[] = []; // 데이터가 없을 때도 같은 배열을 유지

export function useBoardQuery<T, S>(queryKey: string, api: BoardApi<T, S>, search: S) {
  const queryClient = useQueryClient();
  const { message } = App.useApp();
  const query = useQuery({ queryKey: [queryKey, search], queryFn: () => api.list(search) });
  const mutation = useMutation({
    mutationFn: (changes: Changes<T>) => api.save(changes),
    // 저장 후 다시 조회가 끝나야 mutation이 완료됨
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [queryKey] }),
    onError: (error) => message.error(error.message),
  });

  useEffect(() => {
    if (query.error) message.error(query.error.message);
  }, [query.error, query.errorUpdatedAt, message]);

  return {
    rows: query.data ?? EMPTY,
    loading: query.isFetching,
    refetch: () => void query.refetch(),
    save: mutation.mutateAsync,
    saving: mutation.isPending,
  };
}
