import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SEED_LESSONS_DIR = path.resolve(__dirname, '../../prisma/seed/lessons');
const AI_TEST_DIR = path.resolve(__dirname, '../../test/ai');

function loadPublishedSeedSlugs(): Set<string> {
  const slugs = new Set<string>();
  const grades = fs
    .readdirSync(SEED_LESSONS_DIR)
    .filter((entry) => entry.startsWith('grade-'));

  for (const grade of grades) {
    const gradeDir = path.join(SEED_LESSONS_DIR, grade);
    const files = fs
      .readdirSync(gradeDir)
      .filter((file) => file.endsWith('.json'));
    for (const file of files) {
      const raw = fs.readFileSync(path.join(gradeDir, file), 'utf8');
      const lesson = JSON.parse(raw) as { slug?: string; status?: string };
      if (lesson.status === 'PUBLISHED' && lesson.slug) {
        slugs.add(lesson.slug);
      }
    }
  }

  return slugs;
}

describe('AI eval datasets vs seed lessons integrity', () => {
  const publishedSlugs = loadPublishedSeedSlugs();

  it('has published seed lessons available', () => {
    expect(publishedSlugs.size).toBeGreaterThan(0);
  });

  it('eval-questions.json references valid PUBLISHED seed slugs for accept items', () => {
    const items = JSON.parse(
      fs.readFileSync(path.join(AI_TEST_DIR, 'eval-questions.json'), 'utf8'),
    ) as Array<{
      id: string;
      expectedBehavior: 'accept' | 'reject';
      expectedLessonSlug?: string;
    }>;

    const acceptItems = items.filter((item) => item.expectedBehavior === 'accept');
    expect(acceptItems.length).toBeGreaterThan(0);

    for (const item of acceptItems) {
      expect(item.expectedLessonSlug, `${item.id} missing expectedLessonSlug`).toBeTruthy();
      expect(
        publishedSlugs.has(item.expectedLessonSlug!),
        `${item.id} references non-published slug: ${item.expectedLessonSlug}`,
      ).toBe(true);
    }
  });

  it('eval-holdout.json references valid PUBLISHED seed slugs for accept items', () => {
    const items = JSON.parse(
      fs.readFileSync(path.join(AI_TEST_DIR, 'eval-holdout.json'), 'utf8'),
    ) as Array<{
      id: string;
      expectedBehavior: 'accept' | 'reject';
      expectedLessonSlug?: string;
    }>;

    const acceptItems = items.filter((item) => item.expectedBehavior === 'accept');
    expect(acceptItems.length).toBeGreaterThan(0);

    for (const item of acceptItems) {
      expect(item.expectedLessonSlug, `${item.id} missing expectedLessonSlug`).toBeTruthy();
      expect(
        publishedSlugs.has(item.expectedLessonSlug!),
        `${item.id} references non-published slug: ${item.expectedLessonSlug}`,
      ).toBe(true);
    }
  });

  it('eval-robustness.json references valid PUBLISHED seed slugs for non-refusal items', () => {
    const items = JSON.parse(
      fs.readFileSync(path.join(AI_TEST_DIR, 'eval-robustness.json'), 'utf8'),
    ) as Array<{
      id: string;
      expectRefusal: boolean;
      expectedLessonSlug?: string;
    }>;

    const acceptItems = items.filter((item) => !item.expectRefusal);
    expect(acceptItems.length).toBeGreaterThan(0);

    for (const item of acceptItems) {
      expect(item.expectedLessonSlug, `${item.id} missing expectedLessonSlug`).toBeTruthy();
      expect(
        publishedSlugs.has(item.expectedLessonSlug!),
        `${item.id} references non-published slug: ${item.expectedLessonSlug}`,
      ).toBe(true);
    }
  });

  it('answer-eval.json references valid PUBLISHED seed slugs for non-refusal items', () => {
    const items = JSON.parse(
      fs.readFileSync(path.join(AI_TEST_DIR, 'answer-eval.json'), 'utf8'),
    ) as Array<{
      id: string;
      expectRefusal?: boolean;
      lessonSlug: string;
      expectedFacts: string[];
    }>;

    const acceptItems = items.filter((item) => !item.expectRefusal);
    expect(acceptItems.length).toBeGreaterThan(0);

    for (const item of acceptItems) {
      expect(item.lessonSlug, `${item.id} missing lessonSlug`).toBeTruthy();
      expect(
        publishedSlugs.has(item.lessonSlug),
        `${item.id} references non-published slug: ${item.lessonSlug}`,
      ).toBe(true);
      expect(item.expectedFacts.length, `${item.id} should have expectedFacts`).toBeGreaterThan(0);
    }
  });
});
