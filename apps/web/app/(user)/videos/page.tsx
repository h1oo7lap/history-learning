import { VideoLibrary } from '@/features/videos/VideoLibrary';

export default async function VideosPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  return <VideoLibrary initialTab={(await searchParams).tab} />;
}
