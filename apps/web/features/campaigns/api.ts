
import { api } from '@/lib/api-client';
import type {
  Campaign,
  CampaignEnrollment,
  CampaignProgress,
  CampaignRewardResult,
} from './types';

export const campaignsApi = {
  list: () =>
    api.get<Campaign[]>('campaigns'),

  detail: (campaignId: string) =>
    api.get<Campaign>(`campaigns/${campaignId}`),

  myEnrollments: () =>
    api.get<CampaignEnrollment[]>(
      'campaigns/enrollments/me',
    ),

  enrollmentProgress: (enrollmentId: string) =>
    api.get<CampaignProgress>(
      `campaigns/enrollments/${enrollmentId}/progress`,
    ),

  enroll: (campaignId: string) =>
    api.post<CampaignEnrollment>(
      `campaigns/${campaignId}/enroll`,
    ),

  startNode: (nodeId: string) =>
    api.post<unknown>(
      `campaigns/nodes/${nodeId}/start`,
    ),

  syncNode: (nodeId: string) =>
    api.post<unknown>(
      `campaigns/nodes/${nodeId}/sync`,
    ),

  claimNodeReward: (nodeId: string) =>
    api.post<CampaignRewardResult>(
      `rewards/nodes/${nodeId}/claim`,
    ),

  claimCampaignReward: (releaseId: string) =>
    api.post<CampaignRewardResult>(
      `rewards/campaigns/${releaseId}/claim`,
    ),
};
