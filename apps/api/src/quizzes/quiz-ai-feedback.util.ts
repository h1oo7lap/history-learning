import {
  AiQuizFeedbackOutputSchema,
  type AiQuizFeedbackOutput,
} from '@history-learning/shared';

export interface WrongQuestionDetail {
  displayOrder: number;
  content: string;
  studentSelectedAnswers: string[];
  correctAnswers: string[];
  explanation?: string | null;
}

export interface AvailableLessonDetail {
  slug: string;
  title: string;
}

export interface BuildQuizAiFeedbackPromptParams {
  gradeName?: string;
  totalQuestions: number;
  correctAnswers: number;
  wrongQuestions: WrongQuestionDetail[];
  availableLessons: AvailableLessonDetail[];
}

export function buildQuizAiFeedbackSystemPrompt(gradeName?: string): string {
  const gradePrompt = gradeName
    ? `Học sinh đang học trình độ: ${gradeName}. Hãy điều chỉnh ngôn từ và phong cách sư phạm phù hợp với lứa tuổi này (gần gũi, khích lệ, rõ ràng).`
    : 'Hãy dùng phong cách sư phạm lịch sự, thân thiện và mang tính xây dựng, khích lệ học sinh.';

  return `Bạn là trợ lý AI sư phạm môn Lịch sử Việt Nam. Nhiệm vụ của bạn là đưa ra nhận xét ngắn gọn, hữu ích cho học sinh sau khi làm bài kiểm tra trắc nghiệm (Quiz).
${gradePrompt}

NGUYÊN TẮC BẮT BUỘC:
1. Chỉ dựa trên dữ liệu câu hỏi, đáp án học sinh đã chọn, đáp án chính xác và lời giải thích được cung cấp. Tuyệt đối KHÔNG tự ý suy diễn hoặc thêm các sự kiện, mốc thời gian ngoài dữ liệu được cung cấp.
2. Nhận xét ngắn gọn, súc tích (khoảng 100 - 200 từ), bao gồm điểm mạnh và điểm cần củng cố.
3. Phần gợi ý bài học ("recommendations"): CHỈ ĐƯỢC CHỌN các mã "lessonSlug" từ DANH SÁCH BÀI HỌC CHO PHÉP bên dưới. Tuyệt đối không tự tạo hoặc bịa đặt slug bài học ngoài danh sách này. Nếu không có bài học nào trong danh sách hoặc không phù hợp, trả về mảng rỗng [].
4. KHÔNG bao gồm tiêu đề bài học (lessonTitle) trong kết quả trả về, chỉ trả về "lessonSlug" và "reason".
5. BẮT BUỘC trả về đúng định dạng JSON hợp lệ, KHÔNG bọc văn bản chào hỏi, KHÔNG bọc trong markdown codeblock.

CẤU TRÚC JSON MẪU:
{
  "strengths": "Điểm mạnh của học sinh (1-2 câu)",
  "weaknesses": "Những kiến thức hoặc dạng câu hỏi học sinh còn nhầm lẫn (1-2 câu)",
  "recommendations": [
    {
      "lessonSlug": "slug-chinh-xac-trong-danh-sach",
      "reason": "Lý do ngắn gọn tại sao cần ôn tập bài này"
    }
  ]
}`;
}

export function buildQuizAiFeedbackUserMessage(params: BuildQuizAiFeedbackPromptParams): string {
  const { totalQuestions, correctAnswers, wrongQuestions, availableLessons } = params;

  let msg = `KẾT QUẢ BÀI LÀM:
- Số câu đúng: ${correctAnswers}/${totalQuestions}
- Số câu chưa đúng/bỏ trống: ${wrongQuestions.length}

DANH SÁCH CÂU HỎI HỌC SINH LÀM CHƯA ĐÚNG:
`;

  wrongQuestions.forEach((q, i) => {
    msg += `
Câu ${i + 1} (Câu thứ ${q.displayOrder} trong đề): ${q.content}
- Đáp án học sinh đã chọn: ${q.studentSelectedAnswers.join('; ') || '(Học sinh bỏ trống)'}
- Đáp án đúng: ${q.correctAnswers.join('; ')}
${q.explanation ? `- Giải thích đáp án: ${q.explanation}` : ''}
`;
  });

  msg += `
DANH SÁCH BÀI HỌC CHO PHÉP (DÙNG ĐỂ GỢI Ý ÔN TẬP):
`;
  if (availableLessons.length === 0) {
    msg += `(Không có bài học liên kết nào trong hệ thống cho quiz này. Vui lòng trả về "recommendations": [])\n`;
  } else {
    availableLessons.forEach((l) => {
      msg += `- Slug: "${l.slug}" (Bài: ${l.title})\n`;
    });
  }

  msg += `\nHãy phân tích và trả về đúng JSON theo yêu cầu.`;
  return msg;
}

export function cleanAndParseQuizAiFeedbackJson(rawText: string): AiQuizFeedbackOutput | null {
  if (!rawText || typeof rawText !== 'string') return null;

  let cleaned = rawText.trim();
  // Strip markdown code fences if LLM wrapped output in ```json ... ```
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }

  try {
    const parsed = JSON.parse(cleaned);
    const result = AiQuizFeedbackOutputSchema.safeParse(parsed);
    if (result.success) {
      return result.data;
    }
    return null;
  } catch {
    return null;
  }
}
