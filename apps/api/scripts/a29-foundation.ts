import assert from 'node:assert/strict';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { seedTaxonomy } from '../prisma/seed/taxonomy';

assert(process.env.HL_E2E_ALLOW_TEST === 'YES');
const url = process.env.DATABASE_URL!;
const db = new PrismaService({getOrThrow: () => url} as any);

async function main() {
    await db.onModuleInit();
    await db.$transaction(async tx => {
        const prisma = tx;
// Education Levels
  const primary = await prisma.educationLevel.upsert({
    where: { code: 'PRIMARY' },
    update: {},
    create: { name: 'Tiểu học', code: 'PRIMARY', displayOrder: 1 },
  });
  const secondary = await prisma.educationLevel.upsert({
    where: { code: 'SECONDARY' },
    update: {},
    create: { name: 'Trung học cơ sở', code: 'SECONDARY', displayOrder: 2 },
  });
  const highSchool = await prisma.educationLevel.upsert({
    where: { code: 'HIGH_SCHOOL' },
    update: {},
    create: { name: 'Trung học phổ thông', code: 'HIGH_SCHOOL', displayOrder: 3 },
  });

  // Grades 4-6 (Primary)
  const primaryGrades = [
    { name: 'Lớp 4', code: 'GRADE_4', displayOrder: 1, educationLevelId: primary.id },
    { name: 'Lớp 5', code: 'GRADE_5', displayOrder: 2, educationLevelId: primary.id },
  ];
  // Grades 6-9 (Secondary)
  const secondaryGrades = [
    { name: 'Lớp 6', code: 'GRADE_6', displayOrder: 1, educationLevelId: secondary.id },
    { name: 'Lớp 7', code: 'GRADE_7', displayOrder: 2, educationLevelId: secondary.id },
    { name: 'Lớp 8', code: 'GRADE_8', displayOrder: 3, educationLevelId: secondary.id },
    { name: 'Lớp 9', code: 'GRADE_9', displayOrder: 4, educationLevelId: secondary.id },
  ];
  // Grades 10-12 (High School)
  const highSchoolGrades = [
    { name: 'Lớp 10', code: 'GRADE_10', displayOrder: 1, educationLevelId: highSchool.id },
    { name: 'Lớp 11', code: 'GRADE_11', displayOrder: 2, educationLevelId: highSchool.id },
    { name: 'Lớp 12', code: 'GRADE_12', displayOrder: 3, educationLevelId: highSchool.id },
  ];

  for (const grade of [...primaryGrades, ...secondaryGrades, ...highSchoolGrades]) {
    await prisma.grade.upsert({
      where: { code: grade.code },
      update: {},
      create: grade,
    });
  }

  
        await seedTaxonomy(prisma as any);
    }, {timeout: 60000});
    console.log('A29 FOUNDATION PASS');
}

main()
    .catch(e => {
        console.error(e);
        process.exitCode = 1;
    })
    .finally(() => db.$disconnect());