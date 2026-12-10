import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../common/prisma/prisma.service';
import type { CampaignCompletionService } from '../campaign/campaign-completion.service';
import { VideoService } from './video.service';

function fixture(
  verified: boolean,
  response = 'Apollo 11 có Armstrong và Aldrin. [1]',
) {
  const db = {
    historicalVideo: {
      findFirst: vi.fn().mockResolvedValue({
        grade: { name: 'Lớp 12' },
        transcript: {
          verifiedAt: verified ? new Date(0) : null,
          sourceUrl: 'https://example.org/transcript',
          segments: [
            { at: 28, text: 'Apollo 11 có Armstrong, Aldrin và Collins.' },
          ],
        },
      }),
    },
  };
  const chat = vi.fn().mockResolvedValue(response);
  const service = new VideoService(
    db as unknown as PrismaService,
    { chat },
    {} as CampaignCompletionService,
  );
  return { service, chat, db };
}

describe('transcript grounding', () => {
  it('uses the verified source only and attaches citations from the database', async () => {
    const f = fixture(true);
    expect(
      await f.service.ask('apollo', 'Apollo 11 có những ai?'),
    ).toMatchObject({
      status: 'answered',
      sourceUrl: 'https://example.org/transcript',
      sources: [{ id: 1, at: 28 }],
    });
    expect(f.db.historicalVideo.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { slug: 'apollo', status: 'PUBLISHED' },
      }),
    );
    expect(f.chat).toHaveBeenCalledOnce();
  });

  it('refuses an unverified transcript without calling the provider', async () => {
    const f = fixture(false);
    expect(await f.service.ask('apollo', 'Apollo 11 có những ai?')).toEqual({
      status: 'unavailable',
    });
    expect(f.chat).not.toHaveBeenCalled();
  });

  it('rejects an answer with a fabricated citation or an uncited paragraph', async () => {
    for (const answer of [
      'Apollo 11. [2]',
      'Apollo 11. [1]\n\nNội dung không có nguồn.',
    ]) {
      const f = fixture(true, answer);
      expect(await f.service.ask('apollo', 'Tóm tắt video')).toEqual({
        status: 'unavailable',
      });
    }
  });
});
