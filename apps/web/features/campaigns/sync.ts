
import type { QueryClient } from '@tanstack/react-query';
import { campaignsApi } from './api';
import { campaignKeys } from './hooks';

export async function syncCampaignAfterActivity(
  queryClient: QueryClient,
  nodeId?: string,
): Promise<boolean> {
  if (!nodeId) return false;

  try {
    await campaignsApi.syncNode(nodeId);

    await queryClient.invalidateQueries({
      queryKey: campaignKeys.all,
    });

    return true;
  } catch (error) {
    // Lesson/Quiz đã được lưu thành công.
    // Lỗi đồng bộ Campaign không được làm mất kết quả đó.
    console.error('Campaign sync failed:', error);

    return false;
  }
}
