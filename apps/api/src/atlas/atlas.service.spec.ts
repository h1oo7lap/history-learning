import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { AtlasService } from './atlas.service';

describe('AtlasService', () => {
  let service: AtlasService;
  let prisma: {
    atlasScene: { findMany: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn> };
    atlasEntry: { findMany: ReturnType<typeof vi.fn>; findUnique: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn> };
    atlasRelation: { findMany: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn> };
    atlasFamilyTree: { findMany: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn> };
    atlasAlias: { findUnique: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn>; upsert: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn> };
    historicalCharacter: { findMany: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn> };
    historicalEvent: { findMany: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn> };
    historicalPeriod: { findMany: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn> };
    lesson: { findMany: ReturnType<typeof vi.fn> };
  };

  beforeEach(() => {
    prisma = {
      atlasScene: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
      atlasEntry: { findMany: vi.fn().mockResolvedValue([]), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
      atlasRelation: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
      atlasFamilyTree: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
      atlasAlias: { findUnique: vi.fn(), findMany: vi.fn().mockResolvedValue([]), upsert: vi.fn(), delete: vi.fn() },
      historicalCharacter: { findMany: vi.fn().mockResolvedValue([]), findFirst: vi.fn() },
      historicalEvent: { findMany: vi.fn().mockResolvedValue([]), findFirst: vi.fn() },
      historicalPeriod: { findMany: vi.fn().mockResolvedValue([]), findFirst: vi.fn() },
      lesson: { findMany: vi.fn().mockResolvedValue([]) },
    };
    service = new AtlasService(prisma as any);
  });

  it('returns grouped overview using HistoricalCharacter avatars and linked entities', async () => {
    prisma.atlasScene.findMany.mockResolvedValue([
      { id: 's1', endYear: -179, title: 'Buổi đầu', color: '#718b67', image: null, displayOrder: 0 },
    ]);
    prisma.atlasEntry.findMany.mockResolvedValue([
      {
        id: 'e1', mode: 'ancient', name: 'Lam Sơn', startYear: 1418, endYear: 1427,
        lane: 2, role: 'Khởi nghĩa', description: 'Desc', people: [], image: null,
        event: { image: '/event.webp' },
        characters: [{ character: { name: 'Lê Lợi', status: 'ACTIVE' } }],
        displayOrder: 0,
      },
    ]);
    prisma.historicalCharacter.findMany.mockResolvedValue([
      { name: 'Lê Lợi', avatar: '/avatar.webp' },
    ]);
    prisma.atlasRelation.findMany.mockResolvedValue([
      {
        id: 'r1', fromName: 'Lê Lợi', toName: 'Nguyễn Trãi',
        fromCharacter: { name: 'Lê Lợi' }, toCharacter: { name: 'Nguyễn Trãi' },
        kind: 'service', label: 'Lãnh tụ', displayOrder: 0,
      },
    ]);
    prisma.atlasFamilyTree.findMany.mockResolvedValue([
      { id: 'f1', slug: 'nha-tran', title: 'Phả hệ nhà Trần', matchPeople: ['Trần Nhân Tông'], root: { name: 'Trần Thừa', title: 'Thượng hoàng', years: '1184–1234' }, displayOrder: 0 },
    ]);

    const res = await service.getOverview();
    expect(res.ancient[0]?.people).toEqual(['Lê Lợi']);
    expect(res.ancient[0]?.image).toBe('/event.webp');
    expect(res.portraits['Lê Lợi']).toEqual({ thumb: '/avatar.webp', full: '/avatar.webp' });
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

  it('maps P2002 to ConflictException on createEntry and P2025 to NotFoundException on deleteRelation', async () => {
    prisma.atlasEntry.create.mockRejectedValue({ code: 'P2002' });
    await expect(
      service.adminCreateEntry({
        mode: 'ancient',
        name: 'Nhà Lý',
        startYear: 1009,
        endYear: 1225,
        lane: 0,
        role: 'Triều đại',
        description: 'Desc',
        people: [],
        characterIds: [],
        displayOrder: 0,
      }),
    ).rejects.toThrow(ConflictException);

    prisma.atlasRelation.delete.mockRejectedValue({ code: 'P2025' });
    await expect(service.adminDeleteRelation('missing')).rejects.toThrow(NotFoundException);
  });

  it('validates year range on updateEntry', async () => {
    prisma.atlasEntry.findUnique.mockResolvedValue({ id: 'e1', startYear: 1009, endYear: 1225 });
    await expect(service.adminUpdateEntry('e1', { endYear: 900 })).rejects.toThrow(
      BadRequestException,
    );
  });
});
