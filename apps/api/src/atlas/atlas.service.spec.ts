import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { AtlasService } from './atlas.service';

describe('AtlasService', () => {
  let service: AtlasService;
  let prisma: {
    atlasScene: { findMany: ReturnType<typeof vi.fn> };
    atlasEntry: { findMany: ReturnType<typeof vi.fn> };
    atlasPortrait: { findMany: ReturnType<typeof vi.fn> };
    atlasRelation: { findMany: ReturnType<typeof vi.fn> };
    atlasFamilyTree: { findMany: ReturnType<typeof vi.fn> };
    atlasAlias: { findUnique: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn>; upsert: ReturnType<typeof vi.fn> };
    historicalCharacter: { findMany: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn> };
    historicalEvent: { findMany: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn> };
    historicalPeriod: { findMany: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn> };
    lesson: { findMany: ReturnType<typeof vi.fn> };
  };

  beforeEach(() => {
    prisma = {
      atlasScene: { findMany: vi.fn().mockResolvedValue([]) },
      atlasEntry: { findMany: vi.fn().mockResolvedValue([]) },
      atlasPortrait: { findMany: vi.fn().mockResolvedValue([]) },
      atlasRelation: { findMany: vi.fn().mockResolvedValue([]) },
      atlasFamilyTree: { findMany: vi.fn().mockResolvedValue([]) },
      atlasAlias: { findUnique: vi.fn(), findMany: vi.fn().mockResolvedValue([]), upsert: vi.fn() },
      historicalCharacter: { findMany: vi.fn(), findFirst: vi.fn() },
      historicalEvent: { findMany: vi.fn(), findFirst: vi.fn() },
      historicalPeriod: { findMany: vi.fn(), findFirst: vi.fn() },
      lesson: { findMany: vi.fn().mockResolvedValue([]) },
    };
    service = new AtlasService(prisma as any);
  });

  it('returns grouped overview data from database', async () => {
    prisma.atlasScene.findMany.mockResolvedValue([
      { id: 's1', endYear: -179, title: 'Buổi đầu', color: '#718b67', image: null, displayOrder: 0 },
    ]);
    prisma.atlasEntry.findMany.mockResolvedValue([
      { id: 'e1', mode: 'ancient', name: 'Văn Lang', startYear: -700, endYear: -179, lane: 0, role: 'Thời kỳ', description: 'Desc', people: ['Các vua Hùng'], image: null, displayOrder: 0 },
      { id: 'e2', mode: 'modern', name: 'Đổi mới', startYear: 1986, endYear: 2026, lane: 2, role: 'Thời kỳ', description: 'Desc', people: [], image: null, displayOrder: 0 },
      { id: 'e3', mode: 'events', name: 'Bạch Đằng', startYear: 938, endYear: 938, lane: 0, role: 'Sự kiện', description: 'Desc', people: [], image: '/img.webp', displayOrder: 0 },
    ]);
    prisma.atlasPortrait.findMany.mockResolvedValue([
      { name: 'Lê Lợi', thumbUrl: '/t.webp', fullUrl: '/f.webp' },
    ]);
    prisma.atlasRelation.findMany.mockResolvedValue([
      { id: 'r1', fromName: 'Lê Lợi', toName: 'Nguyễn Trãi', kind: 'service', label: 'Lãnh tụ', displayOrder: 0 },
    ]);
    prisma.atlasFamilyTree.findMany.mockResolvedValue([
      { id: 'f1', slug: 'nha-tran', title: 'Phả hệ nhà Trần', matchPeople: ['Trần Nhân Tông'], root: { name: 'Trần Thừa', title: 'Thượng hoàng', years: '1184–1234' }, displayOrder: 0 },
    ]);

    const res = await service.getOverview();
    expect(res.scenes).toHaveLength(1);
    expect(res.ancient).toHaveLength(1);
    expect(res.modern).toHaveLength(1);
    expect(res.events).toHaveLength(1);
    expect(res.events[0]?.image).toBe('/img.webp');
    expect(res.portraits['Lê Lợi']).toEqual({ thumb: '/t.webp', full: '/f.webp' });
    expect(res.relations[0]?.from).toBe('Lê Lợi');
    expect(res.familyTrees[0]?.slug).toBe('nha-tran');
  });

  it('rejects invalid kind in getProfile', async () => {
    await expect(service.getProfile('unknown', 'Lê Lợi')).rejects.toThrow(BadRequestException);
  });

  it('resolves profile and direct lesson links without revision', async () => {
    prisma.atlasAlias.findUnique.mockResolvedValue(null);
    prisma.historicalCharacter.findMany.mockResolvedValue([
      { id: 'c1', name: 'Lê Lợi', slug: 'le-loi' },
    ]);
    prisma.lesson.findMany.mockResolvedValue([
      {
        slug: 'khoi-nghia-lam-son',
        title: 'Khởi nghĩa Lam Sơn',
        characters: [{ character: { id: 'c2', name: 'Nguyễn Trãi', slug: 'nguyen-trai' } }],
        events: [],
        periods: [],
        currentRevision: null,
      },
    ]);

    const res = await service.getProfile('character', 'Lê Lợi');
    expect(res.profile?.slug).toBe('le-loi');
    expect(res.lessons).toEqual([{ slug: 'khoi-nghia-lam-son', title: 'Khởi nghĩa Lam Sơn' }]);
    expect(res.related).toEqual([{ kind: 'character', id: 'c2', name: 'Nguyễn Trãi', slug: 'nguyen-trai' }]);
  });
});
