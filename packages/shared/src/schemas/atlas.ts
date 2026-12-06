import { z } from 'zod';

export const AtlasKindSchema = z.enum(['character', 'event', 'period']);
export type AtlasKind = z.infer<typeof AtlasKindSchema>;

export const AtlasProfileQuerySchema = z
  .object({
    kind: AtlasKindSchema,
    name: z.string().trim().min(1).max(160).optional(),
    id: z.string().trim().min(1).max(160).optional(),
  })
  .refine((v) => v.id !== undefined || v.name !== undefined, {
    message: 'Cần cung cấp name hoặc id cho Atlas',
  });
export type AtlasProfileQueryDto = z.infer<typeof AtlasProfileQuerySchema>;

export const UpsertAtlasAliasSchema = z
  .object({
    kind: AtlasKindSchema,
    name: z.string().trim().min(1).max(160),
    targetId: z.string().trim().min(1).max(160),
    enabled: z.boolean(),
  })
  .strict();
export type UpsertAtlasAliasDto = z.infer<typeof UpsertAtlasAliasSchema>;

export const AtlasEntryModeSchema = z.enum(['ancient', 'modern', 'events']);
export type AtlasEntryMode = z.infer<typeof AtlasEntryModeSchema>;

export const CreateAtlasEntrySchema = z
  .object({
    mode: AtlasEntryModeSchema,
    name: z.string().trim().min(1, 'Tên mốc không được để trống').max(200),
    startYear: z.number().int().min(-5000).max(3000),
    endYear: z.number().int().min(-5000).max(3000),
    lane: z.number().int().min(0).max(10).default(0),
    role: z.string().trim().min(1, 'Phân loại không được để trống').max(80),
    description: z.string().trim().min(1, 'Mô tả không được để trống').max(2000),
    people: z.array(z.string().trim().min(1).max(120)).default([]),
    characterIds: z.array(z.string().trim().min(1)).default([]),
    periodId: z.string().trim().min(1).nullable().optional(),
    eventId: z.string().trim().min(1).nullable().optional(),
    image: z.string().trim().max(500).nullable().optional(),
    displayOrder: z.number().int().min(0).default(0),
  })
  .refine((v) => v.endYear >= v.startYear, {
    message: 'Năm kết thúc phải lớn hơn hoặc bằng năm bắt đầu',
    path: ['endYear'],
  });
export type CreateAtlasEntryDto = z.infer<typeof CreateAtlasEntrySchema>;

export const UpdateAtlasEntrySchema = z
  .object({
    mode: AtlasEntryModeSchema.optional(),
    name: z.string().trim().min(1).max(200).optional(),
    startYear: z.number().int().min(-5000).max(3000).optional(),
    endYear: z.number().int().min(-5000).max(3000).optional(),
    lane: z.number().int().min(0).max(10).optional(),
    role: z.string().trim().min(1).max(80).optional(),
    description: z.string().trim().min(1).max(2000).optional(),
    people: z.array(z.string().trim().min(1).max(120)).optional(),
    characterIds: z.array(z.string().trim().min(1)).optional(),
    periodId: z.string().trim().min(1).nullable().optional(),
    eventId: z.string().trim().min(1).nullable().optional(),
    image: z.string().trim().max(500).nullable().optional(),
    displayOrder: z.number().int().min(0).optional(),
  })
  .refine(
    (v) =>
      v.startYear === undefined ||
      v.endYear === undefined ||
      v.endYear >= v.startYear,
    {
      message: 'Năm kết thúc phải lớn hơn hoặc bằng năm bắt đầu',
      path: ['endYear'],
    },
  );
export type UpdateAtlasEntryDto = z.infer<typeof UpdateAtlasEntrySchema>;

export const AtlasRelationKindSchema = z.enum([
  'family',
  'succession',
  'service',
  'event',
]);
export type AtlasRelationKind = z.infer<typeof AtlasRelationKindSchema>;

export const CreateAtlasRelationSchema = z.object({
  fromName: z.string().trim().min(1, 'Nhân vật nguồn không được để trống').max(120),
  toName: z.string().trim().min(1, 'Nhân vật đích không được để trống').max(120),
  fromCharacterId: z.string().trim().min(1).nullable().optional(),
  toCharacterId: z.string().trim().min(1).nullable().optional(),
  kind: AtlasRelationKindSchema,
  label: z.string().trim().min(1, 'Nhãn quan hệ không được để trống').max(200),
  displayOrder: z.number().int().min(0).default(0),
});
export type CreateAtlasRelationDto = z.infer<typeof CreateAtlasRelationSchema>;

export const UpdateAtlasRelationSchema = CreateAtlasRelationSchema.partial();
export type UpdateAtlasRelationDto = z.infer<typeof UpdateAtlasRelationSchema>;

export const CreateAtlasSceneSchema = z.object({
  endYear: z.number().int().min(-5000).max(9999),
  title: z.string().trim().min(1, 'Tiêu đề bối cảnh không được để trống').max(160),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{3,8}$/, 'Mã màu hex không hợp lệ'),
  image: z.string().trim().max(500).nullable().optional(),
  displayOrder: z.number().int().min(0).default(0),
});
export type CreateAtlasSceneDto = z.infer<typeof CreateAtlasSceneSchema>;

export const UpdateAtlasSceneSchema = CreateAtlasSceneSchema.partial();
export type UpdateAtlasSceneDto = z.infer<typeof UpdateAtlasSceneSchema>;

export interface AtlasFamilyNodeInput {
  name: string;
  title: string;
  years: string;
  children?: AtlasFamilyNodeInput[];
}

export const AtlasFamilyNodeSchema: z.ZodType<AtlasFamilyNodeInput> = z.lazy(() =>
  z.object({
    name: z.string().trim().min(1).max(120),
    title: z.string().trim().min(1).max(120),
    years: z.string().trim().min(1).max(60),
    children: z.array(AtlasFamilyNodeSchema).optional(),
  }),
);

export const CreateAtlasFamilyTreeSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9-]+$/, 'Slug chỉ gồm chữ thường, số và dấu gạch ngang'),
  title: z.string().trim().min(1, 'Tiêu đề phả hệ không được để trống').max(160),
  matchPeople: z.array(z.string().trim().min(1).max(120)).min(1, 'Cần ít nhất 1 nhân vật khớp'),
  root: AtlasFamilyNodeSchema,
  displayOrder: z.number().int().min(0).default(0),
});
export type CreateAtlasFamilyTreeDto = z.infer<typeof CreateAtlasFamilyTreeSchema>;

export const UpdateAtlasFamilyTreeSchema = CreateAtlasFamilyTreeSchema.partial();
export type UpdateAtlasFamilyTreeDto = z.infer<typeof UpdateAtlasFamilyTreeSchema>;

export interface AtlasSceneDto {
  id: string;
  endYear: number;
  title: string;
  color: string;
  image: string | null;
}

export interface AtlasEntryDto {
  id: string;
  mode: 'ancient' | 'modern' | 'events';
  name: string;
  start: number;
  end: number;
  lane: number;
  role: string;
  description: string;
  people?: string[];
  image?: string | null;
}

export interface AtlasRelationDto {
  id: string;
  from: string;
  to: string;
  kind: 'family' | 'succession' | 'service' | 'event';
  label: string;
}

export interface AtlasFamilyNodeDto {
  name: string;
  title: string;
  years: string;
  children?: AtlasFamilyNodeDto[];
}

export interface AtlasFamilyTreeDto {
  id: string;
  slug: string;
  title: string;
  match: string[];
  root: AtlasFamilyNodeDto;
}

export interface AtlasPortraitDto {
  thumb: string;
  full: string;
}

export interface AtlasOverviewResponseDto {
  scenes: AtlasSceneDto[];
  ancient: AtlasEntryDto[];
  modern: AtlasEntryDto[];
  events: AtlasEntryDto[];
  portraits: Record<string, AtlasPortraitDto>;
  relations: AtlasRelationDto[];
  familyTrees: AtlasFamilyTreeDto[];
}

export interface AtlasProfileResponseDto {
  profile: {
    id: string;
    name: string;
    slug: string;
    avatar?: string | null;
    biography?: string | null;
    shortDescription?: string | null;
    description?: string | null;
    birthYear?: number | null;
    deathYear?: number | null;
    location?: string | null;
    startYear?: number | null;
    endYear?: number | null;
  } | null;
  lessons: Array<{ slug: string; title: string }>;
  related: Array<{ kind: AtlasKind; id: string; name: string; slug: string }>;
}
