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
