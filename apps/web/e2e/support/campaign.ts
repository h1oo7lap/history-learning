import type {
  BrowserContext,
  Page,
} from '@playwright/test';

import { readApiData } from './api';

export interface E2eCampaign {
  id: string;
  slug: string;
  gradeId: string;
  releases: Array<{
    id: string;
    version: number;
    title: string;
  }>;
}

export interface E2eActivity {
  id: string;
  type: string;
  title: string;
  isRequired: boolean;
  displayOrder: number;
}

export interface E2eNode {
  id: string;
  title: string;
  displayOrder: number;
  prerequisites: Array<{
    prerequisiteNodeId: string;
  }>;
  activities: E2eActivity[];
}

export interface E2eCampaignDetail {
  id: string;
  slug: string;
  gradeId: string;
  releases: Array<{
    id: string;
    version: number;
    title: string;
    nodes: E2eNode[];
  }>;
}

export async function listCampaigns(
  context: BrowserContext,
): Promise<E2eCampaign[]> {
  const response = await context.request.get(
    '/api/campaigns',
  );

  const campaigns = await readApiData<E2eCampaign[]>(
    response,
    200,
  );

  if (!Array.isArray(campaigns)) {
    throw new Error('Invalid campaign list');
  }

  return campaigns;
}

export async function getCampaignDetail(
  context: BrowserContext,
  campaignId: string,
): Promise<E2eCampaignDetail> {
  const response = await context.request.get(
    `/api/campaigns/${encodeURIComponent(campaignId)}`,
  );

  return readApiData<E2eCampaignDetail>(
    response,
    200,
  );
}

export async function openActivity(
  page: Page,
  campaignId: string,
  nodeId: string,
  activityId: string,
): Promise<void> {
  const path = [
    '/campaigns',
    encodeURIComponent(campaignId),
    'nodes',
    encodeURIComponent(nodeId),
    'activities',
    encodeURIComponent(activityId),
  ].join('/');

  const response = await page.goto(path);

  if (!response?.ok()) {
    throw new Error(
      `Unable to open activity: ${response?.status()}`,
    );
  }
}