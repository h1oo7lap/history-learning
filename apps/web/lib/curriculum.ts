export function officialEducationLevels<L extends { code: string; grades: { code: string }[] }>(levels: L[]): L[] {
  const curriculum = [
    { code: 'PRIMARY', grades: ['GRADE_4', 'GRADE_5'] },
    { code: 'SECONDARY', grades: ['GRADE_6', 'GRADE_7', 'GRADE_8', 'GRADE_9'] },
    { code: 'HIGH_SCHOOL', grades: ['GRADE_10', 'GRADE_11', 'GRADE_12'] },
  ];
  return curriculum.flatMap(({ code, grades }) => {
    const level = levels.find((item) => item.code === code);
    if (!level || !Array.isArray(level.grades)) return [];
    const officialGrades = grades.flatMap((gradeCode) => {
      const grade = level.grades.find((item) => item.code === gradeCode);
      return grade ? [grade] : [];
    });
    return officialGrades.length ? [{ ...level, grades: officialGrades }] : [];
  });
}

