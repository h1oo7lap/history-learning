import { describe, expect, it, vi } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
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
        featured: true,
        grade: {
          name: 'Lớp 12',
          displayOrder: 12,
          educationLevel: { displayOrder: 3 },
        },
        transcript: {
          verifiedAt: verified ? new Date(0) : null,
          sourceUrl: 'https://example.org/transcript',
          segments: [
            { at: 28, text: 'Apollo 11 có Armstrong, Aldrin và Collins.' },
          ],
        },
      }),
    },
    grade: {
      findUnique: vi.fn().mockResolvedValue({
        displayOrder: 12,
        educationLevel: { displayOrder: 3 },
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

  it('blocks users without grade from asking about a non-featured video', async () => {
    const f = fixture(true);
    f.db.historicalVideo.findFirst.mockResolvedValue({
      featured: false,
      grade: {
        name: 'Lớp 12',
        displayOrder: 12,
        educationLevel: { displayOrder: 3 },
      },
      transcript: {
        verifiedAt: new Date(0),
        sourceUrl: 'https://example.org/transcript',
        segments: [{ at: 28, text: 'Apollo 11 có Armstrong.' }],
      },
    });
    await expect(
      f.service.ask('apollo', 'Apollo 11 có những ai?', {
        id: 'user-1',
        role: 'USER',
        gradeId: null,
      } as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(f.chat).not.toHaveBeenCalled();
  });

  it('blocks a student from asking about a higher-grade video', async () => {
    const f = fixture(true);
    f.db.grade.findUnique.mockResolvedValue({
      displayOrder: 10,
      educationLevel: { displayOrder: 2 },
    });
    await expect(
      f.service.ask('apollo', 'Apollo 11 có những ai?', {
        id: 'user-1',
        role: 'USER',
        gradeId: 'grade-12',
      } as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(f.chat).not.toHaveBeenCalled();
  });

  it('blocks asking when the saved user grade no longer exists', async () => {
    const f = fixture(true);
    f.db.grade.findUnique.mockResolvedValue(null);
    await expect(
      f.service.ask('apollo', 'Apollo 11 có những ai?', {
        id: 'user-1',
        role: 'USER',
        gradeId: 'deleted-grade',
      } as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(f.chat).not.toHaveBeenCalled();
  });

  it('allows a student to ask about a lower-grade video', async () => {
    const f = fixture(true);
    f.db.grade.findUnique.mockResolvedValue({
      displayOrder: 12,
      educationLevel: { displayOrder: 3 },
    });
    f.db.historicalVideo.findFirst.mockResolvedValue({
      featured: false,
      grade: {
        name: 'Lớp 10',
        displayOrder: 10,
        educationLevel: { displayOrder: 2 },
      },
      transcript: {
        verifiedAt: new Date(0),
        sourceUrl: 'https://example.org/transcript',
        segments: [{ at: 28, text: 'Apollo 11 có Armstrong.' }],
      },
    });
    await expect(
      f.service.ask('apollo', 'Apollo 11 có những ai?', {
        id: 'user-1',
        role: 'USER',
        gradeId: 'grade-12',
      } as never),
    ).resolves.toMatchObject({ status: 'answered' });
  });
});
