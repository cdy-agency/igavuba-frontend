import type { QueryClient } from '@tanstack/react-query';

export function refreshBuilderRevision(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: ['courses', 'detail'], refetchType: 'active' });
}
