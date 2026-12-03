import * as fs from 'fs';
import * as path from 'path';

export const GRADE_ORDER = [
  'GRADE_4',
  'GRADE_5',
  'GRADE_6',
  'GRADE_7',
  'GRADE_8',
  'GRADE_9',
  'GRADE_10',
  'GRADE_11',
  'GRADE_12',
] as const;

export type GradeCode = (typeof GRADE_ORDER)[number];

export const GRADE_FOLDER_TO_CODE: Record<string, GradeCode> = {
  'grade-4': 'GRADE_4',
  'grade-5': 'GRADE_5',
  'grade-6': 'GRADE_6',
  'grade-7': 'GRADE_7',
  'grade-8': 'GRADE_8',
  'grade-9': 'GRADE_9',
  'grade-10': 'GRADE_10',
  'grade-11': 'GRADE_11',
  'grade-12': 'GRADE_12',
};

export const GRADE_CODE_TO_LABEL: Record<GradeCode, string> = {
  GRADE_4: 'Lớp 4',
  GRADE_5: 'Lớp 5',
  GRADE_6: 'Lớp 6',
  GRADE_7: 'Lớp 7',
  GRADE_8: 'Lớp 8',
  GRADE_9: 'Lớp 9',
  GRADE_10: 'Lớp 10',
  GRADE_11: 'Lớp 11',
  GRADE_12: 'Lớp 12',
};

export interface SeedJsonFile {
  filePath: string;
  filename: string;
  fileSlug: string;
  relativePath: string;
  folderGradeCode: GradeCode | null;
}

/**
 * Recursively collect `.json` files under `baseDir`, ignoring entries starting with `_` or `.`.
 * Maps top-level folders `grade-4`..`grade-12` to `folderGradeCode`.
 */
export function collectSeedJsonFiles(baseDir: string): SeedJsonFile[] {
  if (!fs.existsSync(baseDir)) {
    return [];
  }

  const results: SeedJsonFile[] = [];

  function walk(currentDir: string, folderGradeCode: GradeCode | null) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('_') || entry.name.startsWith('.')) {
        continue;
      }

      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        const nextGradeCode =
          folderGradeCode ?? GRADE_FOLDER_TO_CODE[entry.name] ?? null;
        walk(fullPath, nextGradeCode);
      } else if (entry.isFile() && entry.name.endsWith('.json')) {
        results.push({
          filePath: fullPath,
          filename: entry.name,
          fileSlug: path.basename(entry.name, '.json'),
          relativePath: path.relative(baseDir, fullPath).replace(/\\/g, '/'),
          folderGradeCode,
        });
      }
    }
  }

  walk(baseDir, null);

  return results.sort((a, b) => {
    const aIdx = a.folderGradeCode ? GRADE_ORDER.indexOf(a.folderGradeCode) : 999;
    const bIdx = b.folderGradeCode ? GRADE_ORDER.indexOf(b.folderGradeCode) : 999;
    if (aIdx !== bIdx) return aIdx - bIdx;
    return a.relativePath.localeCompare(b.relativePath);
  });
}

export function readSeedJson<T = Record<string, unknown>>(file: SeedJsonFile): T {
  let raw: string;
  try {
    raw = fs.readFileSync(file.filePath, 'utf8');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`[Lỗi File: ${file.relativePath}] Không thể đọc file: ${message}`);
  }

  try {
    return JSON.parse(raw) as T;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`[Lỗi File: ${file.relativePath}] Định dạng JSON không hợp lệ: ${message}`);
  }
}
