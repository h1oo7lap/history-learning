import { VideoScreen } from '@/features/videos/VideoScreen';

type Query = { campaignId?: string; nodeId?: string; activityId?: string; lessonSlug?: string };
export default async function VideoPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Query> }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const { campaignId, nodeId, activityId } = query;
  const context = typeof nodeId === 'string' && typeof activityId === 'string' ? { nodeId, activityId } : undefined;
  return <VideoScreen slug={slug} context={context} lessonSlug={typeof query.lessonSlug === 'string' ? query.lessonSlug : undefined} campaignId={typeof campaignId === 'string' ? campaignId : undefined} />;
}
