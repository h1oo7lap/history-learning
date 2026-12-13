export interface CampaignRewardPreview {
  expAmount: number;
  card: {
    id: string;
    slug?: string;
    name: string;
    type: string;
    rarity: string;
    image: string | null;
    status: string;
  } | null;
}

export type CampaignStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'COMPLETED';

export interface CampaignActivity {
  id: string;
  type: string;
  title: string;
  isRequired: boolean;
  displayOrder: number;
}

export interface CampaignNode {
  id: string;
  title: string;
  description: string | null;
  nodeType: string;
  displayOrder: number;
  prerequisites: {
    prerequisiteNodeId: string;
  }[];
  activities: CampaignActivity[];
}

export interface CampaignRelease {
  id: string;
  version: number;
  title: string;
  description: string | null;
  thumbnail: string | null;
  nodes?: CampaignNode[];
}

export interface Campaign {
  id: string;
  slug: string;
  gradeId: string;
  releases: CampaignRelease[];
}

export interface CampaignEnrollment {
  id: string;
  userId: string;
  campaignId: string;
  releaseId: string;
  status: string;
  startedAt: string;
  release: {
    title: string;
    version: number;
    status: string;
  };
  campaign: {
    slug: string;
  };
}

export interface CampaignProgressActivity {
  id: string;
  title: string;
  type: string;
  isRequired: boolean;
  status: string;

  lessonSlug: string | null;
  lessonId: string | null;
  quizId: string | null;
  videoSlug?: string | null;
  reviewAttemptId?: string | null;
}

export interface CampaignProgressNode {
  id: string;
  title: string;
  nodeType: string;
  displayOrder: number;
  unlocked: boolean;
  rewardClaimed: boolean;
  reward: CampaignRewardPreview | null;
  status: CampaignStatus;
  activities: CampaignProgressActivity[];
}

export interface CampaignProgress {
  enrollmentId: string;
  releaseId: string;
  campaignRewardClaimed: boolean;
  campaignReward: CampaignRewardPreview | null;
  status: string;
  nodes: CampaignProgressNode[];
}

export interface CampaignRewardResult {
  alreadyClaimed: boolean;
  expGained: number;
  cardGranted: boolean;
  grant: {
    id: string;
    scope: string;
    grantedExp: number;
    cardId: string | null;
    cardGranted: boolean;
  };
}
