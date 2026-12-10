import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type {
  AtlasEntryDto,
  AtlasFamilyNodeDto,
  AtlasFamilyTreeDto,
  AtlasKind,
  AtlasOverviewResponseDto,
  AtlasPortraitDto,
  AtlasProfileResponseDto,
  AtlasRelationDto,
  AtlasSceneDto,
  CreateAtlasEntryDto,
  CreateAtlasFamilyTreeDto,
  CreateAtlasRelationDto,
  CreateAtlasSceneDto,
  UpdateAtlasEntryDto,
  UpdateAtlasFamilyTreeDto,
  UpdateAtlasRelationDto,
  UpdateAtlasSceneDto,
  UpsertAtlasAliasDto,
} from '@history-learning/shared';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';

export const DEFAULT_ATLAS_ALIASES: Record<string, string> = {
  'period:nhà trần': 'trieu-tran',
  'period:nhà lý': 'trieu-ly',
  'period:nhà lê sơ': 'trieu-le-so',
  'character:quang trung': 'quang-trung-nguyen-hue',
  'character:nguyễn huệ': 'quang-trung-nguyen-hue',
  'character:trần quốc tuấn': 'tran-hung-dao',
  'character:lý thái tổ': 'ly-cong-uan',
};

const EXCLUDED_SLUGS = ['hl-e2e-', 'rc_', 's29d_', 's29bc_'].map((prefix) => ({
  slug: { startsWith: prefix, mode: 'insensitive' as const },
}));
const ACTIVE_TAXONOMY_WHERE = { status: 'ACTIVE' as const, NOT: EXCLUDED_SLUGS };
const FIXTURE_SLUG_REGEX = /^(hl-e2e-|rc_|s29d_|s29bc_)/i;
const OFFICIAL_GRADE_CODES = Array.from({ length: 9 }, (_, i) => `GRADE_${i + 4}`);

@Injectable()
export class AtlasService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(): Promise<AtlasOverviewResponseDto> {
    const [scenes, entries, charactersWithAvatar, relations, familyTrees] = await Promise.all([
      this.prisma.atlasScene.findMany({ orderBy: [{ displayOrder: 'asc' }, { endYear: 'asc' }] }),
      this.prisma.atlasEntry.findMany({
        orderBy: [{ displayOrder: 'asc' }, { startYear: 'asc' }],
        include: {
          event: { select: { image: true } },
          characters: {
            orderBy: { displayOrder: 'asc' },
            include: { character: { select: { name: true, status: true } } },
          },
        },
      }),
      this.prisma.historicalCharacter.findMany({
        where: { ...ACTIVE_TAXONOMY_WHERE, avatar: { not: null } },
        select: { name: true, avatar: true },
      }),
      this.prisma.atlasRelation.findMany({
        orderBy: [{ displayOrder: 'asc' }],
        include: {
          fromCharacter: { select: { name: true } },
          toCharacter: { select: { name: true } },
        },
      }),
      this.prisma.atlasFamilyTree.findMany({ orderBy: [{ displayOrder: 'asc' }] }),
    ]);

    const mappedScenes: AtlasSceneDto[] = scenes.map((s) => ({
      id: s.id,
      endYear: s.endYear,
      title: s.title,
      color: s.color,
      image: s.image,
    }));

    const toEntryDto = (e: (typeof entries)[number]): AtlasEntryDto => {
      const linkedNames = e.characters
        .filter((c) => c.character.status === 'ACTIVE')
        .map((c) => c.character.name);
      const mergedPeople = Array.from(new Set([...linkedNames, ...e.people]));
      const resolvedImage = e.image ?? e.event?.image ?? null;

      return {
        id: e.id,
        mode: e.mode as AtlasEntryDto['mode'],
        name: e.name,
        start: e.startYear,
        end: e.endYear,
        lane: e.lane,
        role: e.role,
        description: e.description,
        ...(mergedPeople.length > 0 ? { people: mergedPeople } : {}),
        ...(resolvedImage ? { image: resolvedImage } : {}),
      };
    };

    const portraitMap: Record<string, AtlasPortraitDto> = {};
    for (const c of charactersWithAvatar) {
      if (c.avatar) {
        portraitMap[c.name] = { thumb: c.avatar, full: c.avatar };
      }
    }

    const mappedRelations: AtlasRelationDto[] = relations.map((r) => ({
      id: r.id,
      from: r.fromCharacter?.name ?? r.fromName,
      to: r.toCharacter?.name ?? r.toName,
      kind: r.kind as AtlasRelationDto['kind'],
      label: r.label,
    }));

    const mappedTrees: AtlasFamilyTreeDto[] = familyTrees.map((t) => ({
      id: t.id,
      slug: t.slug,
      title: t.title,
      match: t.matchPeople,
      root: t.root as unknown as AtlasFamilyNodeDto,
    }));

    return {
      scenes: mappedScenes,
      ancient: entries.filter((e) => e.mode === 'ancient').map(toEntryDto),
      modern: entries.filter((e) => e.mode === 'modern').map(toEntryDto),
      events: entries.filter((e) => e.mode === 'events').map(toEntryDto),
      portraits: portraitMap,
      relations: mappedRelations,
      familyTrees: mappedTrees,
    };
  }

  async getProfile(
    kind: string,
    name?: string,
    idQuery?: string,
  ): Promise<AtlasProfileResponseDto> {
    if (
      !['character', 'event', 'period'].includes(kind) ||
      (idQuery !== undefined
        ? typeof idQuery !== 'string' || !idQuery.trim() || idQuery.length > 160
        : typeof name !== 'string' || !name.trim() || name.length > 160)
    ) {
      throw new BadRequestException('Invalid Atlas selection');
    }

    const typedKind = kind as AtlasKind;
    const lookup = async (selector: {
      id?: string;
      slug?: string;
      name?: { equals: string; mode: 'insensitive' };
    }) => {
      const where = { ...ACTIVE_TAXONOMY_WHERE, ...selector };
      if (typedKind === 'character') {
        return this.prisma.historicalCharacter.findMany({ where, take: 2 });
      }
      if (typedKind === 'event') {
        return this.prisma.historicalEvent.findMany({ where, take: 2 });
      }
      return this.prisma.historicalPeriod.findMany({ where, take: 2 });
    };

    const key = `${typedKind}:${(name ?? '').trim().normalize('NFC').toLowerCase()}`;
    const override =
      idQuery === undefined
        ? await this.prisma.atlasAlias.findUnique({ where: { key } })
        : null;
    const alias = DEFAULT_ATLAS_ALIASES[key];

    const candidates =
      idQuery !== undefined
        ? await lookup({ id: idQuery.trim() })
        : override
          ? override.enabled
            ? await lookup({ id: override.targetId })
            : await lookup({ name: { equals: name!.trim(), mode: 'insensitive' } })
          : alias
            ? await lookup({ slug: alias })
            : await lookup({ name: { equals: name!.trim(), mode: 'insensitive' } });

    if (candidates.length !== 1) {
      return { profile: null, lessons: [], related: [] };
    }

    const profile = candidates[0]!;
    const targetId = profile.id;
    const relationFilter =
      typedKind === 'character'
        ? { characters: { some: { characterId: targetId } } }
        : typedKind === 'event'
          ? { events: { some: { eventId: targetId } } }
          : { periods: { some: { periodId: targetId } } };

    const lessons = await this.prisma.lesson.findMany({
      where: {
        status: 'PUBLISHED',
        NOT: EXCLUDED_SLUGS,
        grade: { status: 'ACTIVE', code: { in: OFFICIAL_GRADE_CODES } },
        OR: [
          { currentRevision: { is: { status: 'PUBLISHED', ...relationFilter } } },
          { currentRevisionId: null, ...relationFilter },
        ],
      },
      take: 20,
      orderBy: { slug: 'asc' },
      select: {
        slug: true,
        title: true,
        characters: {
          where: { character: { status: 'ACTIVE' } },
          select: { character: { select: { id: true, name: true, slug: true } } },
        },
        events: {
          where: { event: { status: 'ACTIVE' } },
          select: { event: { select: { id: true, name: true, slug: true } } },
        },
        periods: {
          where: { period: { status: 'ACTIVE' } },
          select: { period: { select: { id: true, name: true, slug: true } } },
        },
        currentRevision: {
          select: {
            title: true,
            characters: {
              where: { character: { status: 'ACTIVE' } },
              select: { character: { select: { id: true, name: true, slug: true } } },
            },
            events: {
              where: { event: { status: 'ACTIVE' } },
              select: { event: { select: { id: true, name: true, slug: true } } },
            },
            periods: {
              where: { period: { status: 'ACTIVE' } },
              select: { period: { select: { id: true, name: true, slug: true } } },
            },
          },
        },
      },
    });

    const related = new Map<
      string,
      { kind: AtlasKind; id: string; name: string; slug: string }
    >();
    const visibleLessons: Array<{ slug: string; title: string }> = [];

    for (const lesson of lessons) {
      if (FIXTURE_SLUG_REGEX.test(lesson.slug)) continue;
      const source = lesson.currentRevision ?? lesson;
      visibleLessons.push({
        slug: lesson.slug,
        title: lesson.currentRevision?.title ?? lesson.title ?? lesson.slug,
      });

      const groups: Array<[AtlasKind, Array<{ id: string; name: string; slug: string }>]> = [
        ['character', source.characters.map((x) => x.character)],
        ['event', source.events.map((x) => x.event)],
        ['period', source.periods.map((x) => x.period)],
      ];
      for (const [k, items] of groups) {
        for (const item of items) {
          if (k === typedKind && item.slug === profile.slug) continue;
          if (FIXTURE_SLUG_REGEX.test(item.slug)) continue;
          related.set(`${k}:${item.slug}`, { kind: k, ...item });
        }
      }
    }

    return {
      profile,
      lessons: visibleLessons,
      related: [...related.values()],
    };
  }

  async adminList() {
    const select = { id: true, name: true, slug: true } as const;
    const [
      characters,
      events,
      periods,
      overrides,
      entries,
      relations,
      scenes,
      familyTrees,
    ] = await Promise.all([
      this.prisma.historicalCharacter.findMany({
        where: ACTIVE_TAXONOMY_WHERE,
        select,
        orderBy: { name: 'asc' },
      }),
      this.prisma.historicalEvent.findMany({
        where: ACTIVE_TAXONOMY_WHERE,
        select,
        orderBy: { name: 'asc' },
      }),
      this.prisma.historicalPeriod.findMany({
        where: ACTIVE_TAXONOMY_WHERE,
        select,
        orderBy: { name: 'asc' },
      }),
      this.prisma.atlasAlias.findMany({ orderBy: { key: 'asc' } }),
      this.prisma.atlasEntry.findMany({
        orderBy: [{ mode: 'asc' }, { displayOrder: 'asc' }, { startYear: 'asc' }],
        include: {
          characters: {
            orderBy: { displayOrder: 'asc' },
            select: { characterId: true },
          },
        },
      }),
      this.prisma.atlasRelation.findMany({
        orderBy: [{ displayOrder: 'asc' }, { fromName: 'asc' }],
      }),
      this.prisma.atlasScene.findMany({
        orderBy: [{ displayOrder: 'asc' }, { endYear: 'asc' }],
      }),
      this.prisma.atlasFamilyTree.findMany({
        orderBy: [{ displayOrder: 'asc' }, { title: 'asc' }],
      }),
    ]);

    return {
      characters,
      events,
      periods,
      overrides,
      defaults: DEFAULT_ATLAS_ALIASES,
      entries: entries.map(({ characters: chars, ...rest }) => ({
        ...rest,
        characterIds: chars.map((c) => c.characterId),
      })),
      relations,
      scenes,
      familyTrees,
    };
  }

  private handlePrismaError(
    err: unknown,
    duplicateMessage: string,
    notFoundMessage: string,
  ): never {
    const code = (err as { code?: string })?.code;
    if (code === 'P2002') {
      throw new ConflictException(duplicateMessage);
    }
    if (code === 'P2025') {
      throw new NotFoundException(notFoundMessage);
    }
    if (code === 'P2003') {
      throw new BadRequestException('Tham chiếu nhân vật, sự kiện hoặc thời kỳ không hợp lệ');
    }
    throw err;
  }

  // ---- Atlas Entries CRUD ----

  async adminCreateEntry(dto: CreateAtlasEntryDto) {
    try {
      return await this.prisma.atlasEntry.create({
        data: {
          mode: dto.mode,
          name: dto.name,
          startYear: dto.startYear,
          endYear: dto.endYear,
          lane: dto.lane,
          role: dto.role,
          description: dto.description,
          people: dto.people,
          periodId: dto.periodId ?? null,
          eventId: dto.eventId ?? null,
          image: dto.image ?? null,
          displayOrder: dto.displayOrder,
          ...(dto.characterIds.length > 0
            ? {
                characters: {
                  create: dto.characterIds.map((characterId, idx) => ({
                    characterId,
                    displayOrder: idx,
                  })),
                },
              }
            : {}),
        },
      });
    } catch (err) {
      this.handlePrismaError(err, 'Mốc niên biểu này đã tồn tại', 'Không tìm thấy mốc niên biểu');
    }
  }

  async adminUpdateEntry(id: string, dto: UpdateAtlasEntryDto) {
    const existing = await this.prisma.atlasEntry.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Không tìm thấy mốc niên biểu');

    const startYear = dto.startYear ?? existing.startYear;
    const endYear = dto.endYear ?? existing.endYear;
    if (endYear < startYear) {
      throw new BadRequestException('Năm kết thúc phải lớn hơn hoặc bằng năm bắt đầu');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        if (dto.characterIds !== undefined) {
          await tx.atlasEntryCharacter.deleteMany({ where: { entryId: id } });
          if (dto.characterIds.length > 0) {
            await tx.atlasEntryCharacter.createMany({
              data: dto.characterIds.map((characterId, idx) => ({
                entryId: id,
                characterId,
                displayOrder: idx,
              })),
            });
          }
        }

        return tx.atlasEntry.update({
          where: { id },
          data: {
            ...(dto.mode !== undefined ? { mode: dto.mode } : {}),
            ...(dto.name !== undefined ? { name: dto.name } : {}),
            ...(dto.startYear !== undefined ? { startYear: dto.startYear } : {}),
            ...(dto.endYear !== undefined ? { endYear: dto.endYear } : {}),
            ...(dto.lane !== undefined ? { lane: dto.lane } : {}),
            ...(dto.role !== undefined ? { role: dto.role } : {}),
            ...(dto.description !== undefined ? { description: dto.description } : {}),
            ...(dto.people !== undefined ? { people: dto.people } : {}),
            ...(dto.periodId !== undefined ? { periodId: dto.periodId } : {}),
            ...(dto.eventId !== undefined ? { eventId: dto.eventId } : {}),
            ...(dto.image !== undefined ? { image: dto.image } : {}),
            ...(dto.displayOrder !== undefined ? { displayOrder: dto.displayOrder } : {}),
          },
        });
      });
    } catch (err) {
      this.handlePrismaError(err, 'Mốc niên biểu bị trùng', 'Không tìm thấy mốc niên biểu');
    }
  }

  async adminDeleteEntry(id: string) {
    try {
      return await this.prisma.atlasEntry.delete({ where: { id } });
    } catch (err) {
      this.handlePrismaError(err, 'Xung đột dữ liệu', 'Không tìm thấy mốc niên biểu');
    }
  }

  // ---- Atlas Relations CRUD ----

  async adminCreateRelation(dto: CreateAtlasRelationDto) {
    try {
      return await this.prisma.atlasRelation.create({
        data: {
          fromName: dto.fromName,
          toName: dto.toName,
          fromCharacterId: dto.fromCharacterId ?? null,
          toCharacterId: dto.toCharacterId ?? null,
          kind: dto.kind,
          label: dto.label,
          displayOrder: dto.displayOrder,
        },
      });
    } catch (err) {
      this.handlePrismaError(err, 'Quan hệ nhân vật này đã tồn tại', 'Không tìm thấy quan hệ');
    }
  }

  async adminUpdateRelation(id: string, dto: UpdateAtlasRelationDto) {
    try {
      return await this.prisma.atlasRelation.update({ where: { id }, data: dto });
    } catch (err) {
      this.handlePrismaError(err, 'Quan hệ nhân vật bị trùng', 'Không tìm thấy quan hệ');
    }
  }

  async adminDeleteRelation(id: string) {
    try {
      return await this.prisma.atlasRelation.delete({ where: { id } });
    } catch (err) {
      this.handlePrismaError(err, 'Xung đột dữ liệu', 'Không tìm thấy quan hệ');
    }
  }

  // ---- Atlas Scenes CRUD ----

  async adminCreateScene(dto: CreateAtlasSceneDto) {
    try {
      return await this.prisma.atlasScene.create({
        data: { ...dto, image: dto.image ?? null },
      });
    } catch (err) {
      this.handlePrismaError(err, 'Mốc năm kết thúc của bối cảnh đã tồn tại', 'Không tìm thấy bối cảnh');
    }
  }

  async adminUpdateScene(id: string, dto: UpdateAtlasSceneDto) {
    try {
      return await this.prisma.atlasScene.update({ where: { id }, data: dto });
    } catch (err) {
      this.handlePrismaError(err, 'Mốc năm kết thúc của bối cảnh bị trùng', 'Không tìm thấy bối cảnh');
    }
  }

  async adminDeleteScene(id: string) {
    try {
      return await this.prisma.atlasScene.delete({ where: { id } });
    } catch (err) {
      this.handlePrismaError(err, 'Xung đột dữ liệu', 'Không tìm thấy bối cảnh');
    }
  }

  // ---- Atlas Family Trees CRUD ----

  async adminCreateFamilyTree(dto: CreateAtlasFamilyTreeDto) {
    try {
      return await this.prisma.atlasFamilyTree.create({
        data: {
          slug: dto.slug,
          title: dto.title,
          matchPeople: dto.matchPeople,
          root: dto.root as unknown as Prisma.InputJsonValue,
          displayOrder: dto.displayOrder,
        },
      });
    } catch (err) {
      this.handlePrismaError(err, 'Slug cây phả hệ đã tồn tại', 'Không tìm thấy cây phả hệ');
    }
  }

  async adminUpdateFamilyTree(id: string, dto: UpdateAtlasFamilyTreeDto) {
    try {
      return await this.prisma.atlasFamilyTree.update({
        where: { id },
        data: {
          ...(dto.slug !== undefined ? { slug: dto.slug } : {}),
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.matchPeople !== undefined ? { matchPeople: dto.matchPeople } : {}),
          ...(dto.root !== undefined ? { root: dto.root as unknown as Prisma.InputJsonValue } : {}),
          ...(dto.displayOrder !== undefined ? { displayOrder: dto.displayOrder } : {}),
        },
      });
    } catch (err) {
      this.handlePrismaError(err, 'Slug cây phả hệ bị trùng', 'Không tìm thấy cây phả hệ');
    }
  }

  async adminDeleteFamilyTree(id: string) {
    try {
      return await this.prisma.atlasFamilyTree.delete({ where: { id } });
    } catch (err) {
      this.handlePrismaError(err, 'Xung đột dữ liệu', 'Không tìm thấy cây phả hệ');
    }
  }

  // ---- Atlas Aliases CRUD ----

  async adminUpsertAlias(dto: UpsertAtlasAliasDto) {
    const { kind, name, targetId, enabled } = dto;
    const where = { ...ACTIVE_TAXONOMY_WHERE, id: targetId };

    const target =
      kind === 'character'
        ? await this.prisma.historicalCharacter.findFirst({ where })
        : kind === 'event'
          ? await this.prisma.historicalEvent.findFirst({ where })
          : await this.prisma.historicalPeriod.findFirst({ where });

    if (!target) {
      throw new BadRequestException('Invalid target');
    }

    const key = `${kind}:${name.normalize('NFC').toLowerCase()}`;
    const data = { kind, name, targetId, enabled };
    return this.prisma.atlasAlias.upsert({
      where: { key },
      create: { key, ...data },
      update: data,
    });
  }

  async adminDeleteAlias(key: string) {
    try {
      return await this.prisma.atlasAlias.delete({ where: { key } });
    } catch (err) {
      this.handlePrismaError(err, 'Xung đột dữ liệu', 'Không tìm thấy ánh xạ');
    }
  }
}
