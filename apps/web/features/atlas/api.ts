import type {
  AtlasFamilyNodeInput,
  AtlasKind,
  AtlasOverviewResponseDto,
  AtlasProfileResponseDto,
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
import { api } from '@/lib/api-client';

export interface AdminAtlasTaxonomyTarget {
  id: string;
  name: string;
  slug: string;
}

export interface AdminAtlasAliasItem {
  key: string;
  kind: AtlasKind;
  name: string;
  targetId: string;
  enabled: boolean;
}

export interface AdminAtlasEntryItem {
  id: string;
  mode: 'ancient' | 'modern' | 'events';
  name: string;
  startYear: number;
  endYear: number;
  lane: number;
  role: string;
  description: string;
  people: string[];
  characterIds: string[];
  periodId: string | null;
  eventId: string | null;
  image: string | null;
  displayOrder: number;
}

export interface AdminAtlasRelationItem {
  id: string;
  fromName: string;
  toName: string;
  fromCharacterId: string | null;
  toCharacterId: string | null;
  kind: 'family' | 'succession' | 'service' | 'event';
  label: string;
  displayOrder: number;
}

export interface AdminAtlasSceneItem {
  id: string;
  endYear: number;
  title: string;
  color: string;
  image: string | null;
  displayOrder: number;
}

export interface AdminAtlasFamilyTreeItem {
  id: string;
  slug: string;
  title: string;
  matchPeople: string[];
  root: AtlasFamilyNodeInput;
  displayOrder: number;
}

export interface AdminAtlasData {
  characters: AdminAtlasTaxonomyTarget[];
  events: AdminAtlasTaxonomyTarget[];
  periods: AdminAtlasTaxonomyTarget[];
  overrides: AdminAtlasAliasItem[];
  defaults: Record<string, string>;
  entries: AdminAtlasEntryItem[];
  relations: AdminAtlasRelationItem[];
  scenes: AdminAtlasSceneItem[];
  familyTrees: AdminAtlasFamilyTreeItem[];
}

export const atlasApi = {
  getOverview: () => api.get<AtlasOverviewResponseDto>('atlas'),

  getProfile: (
    params: {
      kind: 'character' | 'event' | 'period';
      name?: string;
      id?: string;
    },
    signal?: AbortSignal,
  ) => api.get<AtlasProfileResponseDto>('atlas/profile', params, signal),
};

export const atlasAdminApi = {
  list: () => api.get<AdminAtlasData>('admin/atlas'),

  createEntry: (dto: CreateAtlasEntryDto) =>
    api.post<AdminAtlasEntryItem>('admin/atlas/entries', dto),
  updateEntry: (id: string, dto: UpdateAtlasEntryDto) =>
    api.patch<AdminAtlasEntryItem>(`admin/atlas/entries/${id}`, dto),
  deleteEntry: (id: string) => api.delete(`admin/atlas/entries/${id}`),

  createRelation: (dto: CreateAtlasRelationDto) =>
    api.post<AdminAtlasRelationItem>('admin/atlas/relations', dto),
  updateRelation: (id: string, dto: UpdateAtlasRelationDto) =>
    api.patch<AdminAtlasRelationItem>(`admin/atlas/relations/${id}`, dto),
  deleteRelation: (id: string) => api.delete(`admin/atlas/relations/${id}`),

  createScene: (dto: CreateAtlasSceneDto) =>
    api.post<AdminAtlasSceneItem>('admin/atlas/scenes', dto),
  updateScene: (id: string, dto: UpdateAtlasSceneDto) =>
    api.patch<AdminAtlasSceneItem>(`admin/atlas/scenes/${id}`, dto),
  deleteScene: (id: string) => api.delete(`admin/atlas/scenes/${id}`),

  createFamilyTree: (dto: CreateAtlasFamilyTreeDto) =>
    api.post<AdminAtlasFamilyTreeItem>('admin/atlas/family-trees', dto),
  updateFamilyTree: (id: string, dto: UpdateAtlasFamilyTreeDto) =>
    api.patch<AdminAtlasFamilyTreeItem>(`admin/atlas/family-trees/${id}`, dto),
  deleteFamilyTree: (id: string) => api.delete(`admin/atlas/family-trees/${id}`),

  upsertAlias: (dto: UpsertAtlasAliasDto) =>
    api.put<AdminAtlasAliasItem>('admin/atlas/aliases', dto),
  deleteAlias: (key: string) =>
    api.delete(`admin/atlas/aliases/${encodeURIComponent(key)}`),
};
