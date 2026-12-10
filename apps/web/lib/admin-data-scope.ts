export type DataScope = 'official' | 'test' | 'all';
export const isOfficialGrade = (code?: string) => /^GRADE_(4|5|6|7|8|9|10|11|12)$/.test(code ?? '');
export const inScope = (official: boolean, scope: DataScope) => scope === 'all' || (scope === 'official' ? official : !official);
// Known fixture slug families only; unknown provenance is not inferred from display names.
export const isFixtureSlug = (slug: string) => /^(hl-e2e-|rc_|s29d_|s29bc_)/i.test(slug);
