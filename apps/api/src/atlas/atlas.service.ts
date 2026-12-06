import { Injectable, BadRequestException } from '@nestjs/common';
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
  UpsertAtlasAliasDto,
} from '@history-learning/shared';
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
    const [scenes, entries, portraits, relations, familyTrees] = await Promise.all([
      this.prisma.atlasScene.findMany({ orderBy: [{ displayOrder: 'asc' }, { endYear: 'asc' }] }),
      this.prisma.atlasEntry.findMany({ orderBy: [{ displayOrder: 'asc' }, { startYear: 'asc' }] }),
      this.prisma.atlasPortrait.findMany(),
      this.prisma.atlasRelation.findMany({ orderBy: [{ displayOrder: 'asc' }] }),
      this.prisma.atlasFamilyTree.findMany({ orderBy: [{ displayOrder: 'asc' }] }),
    ]);

    const mappedScenes: AtlasSceneDto[] = scenes.map((s) => ({
      id: s.id,
      endYear: s.endYear,
      title: s.title,
      color: s.color,
      image: s.image,
    }));

    const toEntryDto = (e: (typeof entries)[number]): AtlasEntryDto => ({
      id: e.id,
      mode: e.mode as AtlasEntryDto['mode'],
      name: e.name,
      start: e.startYear,
      end: e.endYear,
      lane: e.lane,
      role: e.role,
      description: e.description,
      ...(e.people.length > 0 ? { people: e.people } : {}),
      ...(e.image ? { image: e.image } : {}),
    });

    const portraitMap: Record<string, AtlasPortraitDto> = {};
    for (const p of portraits) {
      portraitMap[p.name] = { thumb: p.thumbUrl, full: p.fullUrl };
    }

    const mappedRelations: AtlasRelationDto[] = relations.map((r) => ({
      id: r.id,
      from: r.fromName,
      to: r.toName,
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

    // Support both published revisions and direct lesson taxonomy links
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
    const [characters, events, periods, overrides] = await Promise.all([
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
    ]);

    return {
      characters,
      events,
      periods,
      overrides,
      defaults: DEFAULT_ATLAS_ALIASES,
    };
  }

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
}
