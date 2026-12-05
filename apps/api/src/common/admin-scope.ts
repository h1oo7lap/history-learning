import { BadRequestException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
export function parseScope(value?: string) {
  if (value === undefined || value === 'all') return 'all';
  if (value === 'official' || value === 'test') return value;
  throw new BadRequestException('Invalid data scope');
}
export function scopeFilters(value?: string) {
  const scope = parseScope(value);
  const grade: Prisma.GradeWhereInput = {code:{in:Array.from({length:9},(_,i)=>`GRADE_${i+4}`)}};
  const slug = {OR:['hl-e2e-','rc_','s29d_','s29bc_'].map(prefix=>({slug:{startsWith:prefix,mode:'insensitive' as const}}))};
  const lesson: Prisma.LessonWhereInput = {grade,NOT:slug};
  const campaign: Prisma.CampaignWhereInput = {grade,NOT:slug};
  const card: Prisma.HistoryCardWhereInput = {NOT:slug};
  const user: Prisma.UserWhereInput = {AND:[{OR:[{gradeId:null},{grade}]},{NOT:{OR:[{email:{endsWith:'@example.invalid',mode:'insensitive'}},{email:{startsWith:'hl-e2e-',mode:'insensitive'}}]}}]};
  const enrollment: Prisma.CampaignEnrollmentWhereInput = {user,campaign};
  const apply = <T extends object>(where:T):T => scope==='all'?{} as T:scope==='official'?where:{NOT:where} as T;
  return {grade:apply(grade),lesson:apply(lesson),campaign:apply(campaign),card:apply(card),user:apply(user),enrollment:apply(enrollment),quiz:apply<Prisma.QuizWhereInput>({grade,lessons:{some:{lesson}}})};
}
