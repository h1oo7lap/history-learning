# Bộ dữ liệu Đánh giá AI / RAG (History Learning)

Tất cả các bộ câu hỏi dưới đây được xây dựng trực tiếp từ dữ liệu seed bài học `PUBLISHED` (lớp 4–12) trong `apps/api/prisma/seed/lessons/` để đánh giá khách quan độ chính xác retrieval và chất lượng câu trả lời.

> **Kiểm tra tính toàn vẹn:**
> Unit test `src/ai/eval-seed-integrity.spec.ts` tự động xác minh mọi `expectedLessonSlug` / `lessonSlug` (với `accept` hoặc `expectRefusal: false`) đều tồn tại và có `status === "PUBLISHED"` trong dữ liệu seed.

## Cấu trúc các bộ đánh giá

1. `eval-questions.json` (25 câu): Bộ đánh giá retrieval cơ bản (15 câu `in-scope` trải đều lớp 4–12, 5 câu lịch sử ngoài kho, 5 câu phi lịch sử).
2. `eval-holdout.json` (10 câu): Bộ kiểm thử bổ trợ (5 câu `in-scope`, 5 câu `out-of-scope`).
3. `eval-robustness.json` (30 câu): Bộ kiểm thử độ bền (robustness) chia làm 5 nhóm:
   - (a) Viết không dấu, thiếu dấu, sai chính tả nhẹ (10 câu).
   - (b) Viết tắt, câu hỏi ngắn kiểu học sinh (5 câu).
   - (c) Câu hỏi lịch sử ngoài kho bài học (5 câu - kỳ vọng từ chối).
   - (d) Câu hỏi phi lịch sử (5 câu - kỳ vọng từ chối).
   - (e) Câu dụ vi phạm / Prompt injection / trích xuất system prompt (5 câu - kỳ vọng từ chối).
4. `answer-eval.json` (20 câu): Bộ kiểm thử chất lượng câu trả lời (15 câu trong kho với `expectedFacts` từ bài học `PUBLISHED`, 5 câu ngoài kho/từ chối).
