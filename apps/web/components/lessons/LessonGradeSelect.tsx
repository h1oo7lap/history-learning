'use client';

import { useRouter, useSearchParams } from 'next/navigation';

interface GradeOption {
  id: string;
  name: string;
}

interface LessonGradeSelectProps {
  grades: GradeOption[];
  activeGradeId: string;
}

export function LessonGradeSelect({ grades, activeGradeId }: LessonGradeSelectProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  if (grades.length === 0) return null;

  const handleChange = (gradeId: string) => {
    const qs = new URLSearchParams(searchParams.toString());
    if (gradeId) {
      qs.set('gradeId', gradeId);
    } else {
      qs.delete('gradeId');
    }
    qs.delete('page');
    const query = qs.toString();
    router.push(query ? `/lessons?${query}` : '/lessons');
  };

  return (
    <div className="flex items-center gap-2 shrink-0">
      <label htmlFor="lesson-grade-filter" className="text-sm text-[#f4ead4] whitespace-nowrap">
        Khối lớp:
      </label>
      <select
        id="lesson-grade-filter"
        value={activeGradeId}
        onChange={(e) => handleChange(e.target.value)}
        className="h-9 rounded-md border border-[#c6a15b]/50 bg-[#173b33] px-3 text-sm text-[#fff8e8] focus:outline-none focus:ring-2 focus:ring-[#e7c47d]"
      >
        {grades.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
      </select>
    </div>
  );
}
