import * as path from 'path';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { collectSeedJsonFiles, readSeedJson } from './seed-utils.js';

interface BaseTaxonomyItem {
  name: string;
  slug: string;
}

interface TopicJsonItem extends BaseTaxonomyItem {
  description?: string | null;
  thumbnail?: string | null;
  displayOrder?: number;
}

interface PeriodJsonItem extends BaseTaxonomyItem {
  description?: string | null;
  startYear?: number | null;
  endYear?: number | null;
  displayOrder?: number;
}

interface CharacterJsonItem extends BaseTaxonomyItem {
  avatar?: string | null;
  shortDescription?: string | null;
  biography?: string | null;
  birthYear?: number | null;
  deathYear?: number | null;
}

interface EventJsonItem extends BaseTaxonomyItem {
  image?: string | null;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  location?: string | null;
}

const SLUG_RE = /^[a-z0-9-]+$/;

function loadTaxonomyFolder<T extends BaseTaxonomyItem>(
  taxonomyDir: string,
  folderName: string,
): T[] {
  const folderPath = path.join(taxonomyDir, folderName);
  const files = collectSeedJsonFiles(folderPath);
  const seenSlugs = new Set<string>();
  const items: T[] = [];

  for (const file of files) {
    const label = `taxonomy/${folderName}/${file.relativePath}`;
    const item = readSeedJson<Partial<T>>(file);

    if (!item?.name || typeof item.name !== 'string' || !item.name.trim()) {
      throw new Error(`[Lỗi File: ${label}] Thiếu trường bắt buộc "name".`);
    }
    if (!item?.slug || typeof item.slug !== 'string' || !SLUG_RE.test(item.slug)) {
      throw new Error(`[Lỗi File: ${label}] Trường "slug" không hợp lệ.`);
    }
    if (file.fileSlug !== item.slug) {
      throw new Error(
        `[Lỗi File: ${label}] Tên file "${file.filename}" không khớp với "slug" ("${item.slug}").`,
      );
    }
    if (seenSlugs.has(item.slug)) {
      throw new Error(`[Lỗi File: ${label}] Trùng slug "${item.slug}".`);
    }

    seenSlugs.add(item.slug);
    items.push(item as T);
  }

  return items;
}

function parseOptionalDate(
  value: string | null | undefined,
  field: string,
  slug: string,
): Date | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(
      `[Lỗi taxonomy/events/${slug}.json] Trường "${field}" không hợp lệ: "${value}".`,
    );
  }
  return date;
}

export async function seedTaxonomy(prisma: PrismaClient) {
  const taxonomyDir = path.resolve(__dirname, 'taxonomy');

  console.log('  Seeding topics and periods...');
  const topics = loadTaxonomyFolder<TopicJsonItem>(taxonomyDir, 'topics');
  for (const [idx, topic] of topics.entries()) {
    const data = {
      name: topic.name.trim(),
      description: topic.description?.trim() || null,
      thumbnail: topic.thumbnail?.trim() || null,
      displayOrder: topic.displayOrder ?? idx + 1,
    };
    await prisma.topic.upsert({
      where: { slug: topic.slug },
      update: data,
      create: { ...data, slug: topic.slug },
    });
  }

  const periods = loadTaxonomyFolder<PeriodJsonItem>(taxonomyDir, 'periods');
  for (const [idx, period] of periods.entries()) {
    const data = {
      name: period.name.trim(),
      description: period.description?.trim() || null,
      startYear: period.startYear ?? null,
      endYear: period.endYear ?? null,
      displayOrder: period.displayOrder ?? idx + 1,
    };
    await prisma.historicalPeriod.upsert({
      where: { slug: period.slug },
      update: data,
      create: { ...data, slug: period.slug },
    });
  }

  console.log('  Seeding characters...');
  const characters = loadTaxonomyFolder<CharacterJsonItem>(
    taxonomyDir,
    'characters',
  );
  for (const char of characters) {
    const data = {
      name: char.name.trim(),
      avatar: char.avatar?.trim() || null,
      shortDescription: char.shortDescription?.trim() || null,
      biography: char.biography?.trim() || null,
      birthYear: char.birthYear ?? null,
      deathYear: char.deathYear ?? null,
    };
    await prisma.historicalCharacter.upsert({
      where: { slug: char.slug },
      update: data,
      create: { ...data, slug: char.slug },
    });
  }

  console.log('  Seeding events...');
  const events = loadTaxonomyFolder<EventJsonItem>(taxonomyDir, 'events');
  for (const event of events) {
    const data = {
      name: event.name.trim(),
      image: event.image?.trim() || null,
      description: event.description?.trim() || null,
      startDate: parseOptionalDate(event.startDate, 'startDate', event.slug),
      endDate: parseOptionalDate(event.endDate, 'endDate', event.slug),
      location: event.location?.trim() || null,
    };
    await prisma.historicalEvent.upsert({
      where: { slug: event.slug },
      update: data,
      create: { ...data, slug: event.slug },
    });
  }

  console.log(
    `  ✓ Taxonomy seed done (${topics.length} topics, ${periods.length} periods, ${characters.length} characters, ${events.length} events)`,
  );
}
