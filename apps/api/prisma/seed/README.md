# Hướng dẫn quản lý dữ liệu Seed (Taxonomy, Lessons, Quizzes & Exams)

Toàn bộ dữ liệu tham chiếu (`taxonomy/`), bài học (`lessons/`), quiz gắn theo bài (`quizzes/`) và đề luyện thi độc lập (`exams/`) đều được tách riêng thành từng thư mục và nạp từ các file `.json`.

---

## 1. Cấu trúc thư mục

```text
apps/api/prisma/seed/
├── core.ts                     # Seed tài khoản, vai trò, khối lớp (GRADE_4..GRADE_12), cấp độ
├── taxonomy.ts                 # Bộ nạp dữ liệu từ taxonomy/{topics,periods,characters,events}/
├── lessons.ts                  # Bộ nạp bài học từ lessons/grade-4..12/*.json
├── quizzes.ts                  # Bộ nạp quiz gắn bài học từ quizzes/grade-4..12/*.json
├── exams.ts                    # Bộ nạp đề luyện thi độc lập từ exams/grade-4..12/*.json
├── gamification.ts             # Seed nhiệm vụ, thẻ bài lịch sử
├── seed-utils.ts               # Helper đọc JSON đệ quy theo thư mục
├── quiz-utils.ts               # Helper validate & đồng bộ câu hỏi dùng chung cho quizzes & exams
├── generate-catalog.ts         # Sinh mục lục chuẩn CATALOG.md
├── CATALOG.md                  # Mục lục chuẩn (tự sinh bằng pnpm --filter api seed:catalog)
├── README.md                   # Tài liệu hướng dẫn này
├── _templates/                 # Bộ form mẫu (.json) cho tất cả đối tượng
│   ├── lesson.template.json
│   ├── lesson-quiz.template.json
│   ├── exam-quiz.template.json
│   ├── topic.template.json
│   ├── period.template.json
│   ├── character.template.json
│   ├── event.template.json
│   └── taxonomy-reference.md   # Bảng tra cứu nhanh các slug hiện có
├── taxonomy/
│   ├── topics/                 # Mỗi file <slug>.json là 1 chủ đề
│   ├── periods/                # Mỗi file <slug>.json là 1 giai đoạn
│   ├── characters/             # Mỗi file <slug>.json là 1 nhân vật
│   └── events/                 # Mỗi file <slug>.json là 1 sự kiện
├── lessons/
│   └── grade-4/ ... grade-12/  # Các bài học (.json) theo từng lớp
├── quizzes/
│   └── grade-4/ ... grade-12/  # Quiz gắn theo bài học (<lesson-slug>.json)
└── exams/
    └── grade-4/ ... grade-12/  # Đề luyện thi độc lập, luôn mở (<exam-slug>.json)
```

---

## 2. Quy trình tự biên soạn dữ liệu

### A. Thêm Chủ đề / Giai đoạn / Nhân vật / Sự kiện mới (`taxonomy/`)
1. Copy template tương ứng trong `_templates/` (`topic`, `period`, `character`, `event`) vào đúng thư mục:
   - `taxonomy/topics/<slug>.json`
   - `taxonomy/periods/<slug>.json`
   - `taxonomy/characters/<slug>.json`
   - `taxonomy/events/<slug>.json`
2. Tên file `.json` **bắt buộc trùng trường `"slug"`** bên trong.

### B. Biên soạn Bài học (`lessons/grade-X/`)
1. Mở trực tiếp file khung đã tạo sẵn trong `lessons/grade-X/` (hoặc copy [lesson.template.json](./_templates/lesson.template.json)).
2. Điền nội dung vào `blocks` (`text`, `image`, `video`, `audio`), kiểm tra `topics`, `periods`, `characters`, `events` và đổi `"status": "PUBLISHED"` khi hoàn tất.
3. Quy tắc bắt buộc: `slug` trùng tên file, `grade` khớp thư mục `grade-X/`, `displayOrder` là số nguyên `>= 1` không trùng trong cùng lớp.

### C. Tạo Quiz gắn theo bài học (`quizzes/grade-X/`)
1. Copy [lesson-quiz.template.json](./_templates/lesson-quiz.template.json) vào `apps/api/prisma/seed/quizzes/grade-X/<lesson-slug>.json`.
2. **Tên file bắt buộc trùng `slug` của bài học** và nằm đúng thư mục `grade-X` của bài học đó.

### D. Tạo Đề luyện thi độc lập (`exams/grade-X/`)
1. Copy [exam-quiz.template.json](./_templates/exam-quiz.template.json) vào `apps/api/prisma/seed/exams/grade-X/<exam-slug>.json`.
2. Khai báo `"grade": "GRADE_X"` khớp thư mục `grade-X/`, `title` không trùng trong cùng lớp. Đề này sẽ không gắn vào bài học nào.

---

## 3. Cập nhật Mục lục & Chạy Seed

- **Cập nhật file mục lục chuẩn [CATALOG.md](./CATALOG.md):**
  ```bash
  pnpm --filter api seed:catalog
  ```
- **Chạy seed cập nhật vào DB (idempotent):**
  ```bash
  pnpm --filter api db:seed
  ```
- **Khi muốn xóa sạch dữ liệu cũ ở DB dev để nạp mới:** chạy `pnpm db:reset`, sau đó `pnpm --filter api db:seed` (và `pnpm --filter api ai:reindex` nếu dùng AI RAG).
