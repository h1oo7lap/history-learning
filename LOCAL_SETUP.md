# Hướng dẫn chạy dự án trên máy cá nhân (Local)

## 1. Yêu cầu môi trường

- **Node.js**: `>= 22.0.0` (tải bản LTS tại https://nodejs.org hoặc `winget install OpenJS.NodeJS.LTS`)
- **pnpm**: `>= 10.0.0` (cài bằng `corepack enable && corepack prepare pnpm@latest --activate` hoặc `npm install -g pnpm`)
- **Docker** & **Docker Desktop**: để chạy PostgreSQL + pgvector và Mailpit

## 2. Cài đặt dependencies & build package dùng chung

Tại thư mục gốc của dự án:

```bash
pnpm install
pnpm --filter @history-learning/shared build
```

## 3. Cấu hình biến môi trường

Tạo file `.env` cho Backend (`apps/api/.env`) từ file mẫu `.env.example` ở thư mục gốc:

```bash
# macOS / Linux
cp .env.example .env
cp .env.example apps/api/.env

# Windows (PowerShell)
Copy-Item .env.example .env
Copy-Item .env.example apps\api\.env
```

> **Lưu ý:**
> - Nếu Frontend cần biến môi trường riêng (ví dụ `NEXT_PUBLIC_*`), tạo thêm `apps/web/.env.local`.
> - Có thể giữ nguyên các giá trị mặc định trong `.env.example` để chạy local.
> - Mặc định mail chạy qua **Mailpit** (chỉ bắt email ở local để xem/test, không gửi ra mail thật và không cần key). Nếu muốn gửi mail thật, hãy thay `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` bằng thông tin/API key của dịch vụ SMTP thật (Gmail App Password, Resend, SendGrid...).
> - Nếu muốn dùng tính năng AI hoặc upload ảnh Cloudinary, điền thêm `AI_API_KEY` / `CLOUDINARY_*`.

## 4. Khởi động Database & Mailpit

```bash
docker compose up -d
```

Lệnh này sẽ khởi chạy:
- **PostgreSQL (pgvector)**: `localhost:5432` (user: `history`, password: `history`, db: `history_learning`)
- **Mailpit** (xem email dev): SMTP `localhost:1025`, Web UI `http://localhost:8025`

## 5. Khởi tạo dữ liệu (Generate Prisma, Migration & Seed)

```bash
pnpm --filter api prisma generate
pnpm db:migrate
pnpm db:seed
```

Tài khoản mẫu sau khi seed (xem/đổi trong `.env`):
- **Admin**: `admin@example.com` / `Admin@12345`
- **User**: `user@example.com` / `User@12345`

## 6. Chạy ứng dụng

Chạy đồng thời cả Frontend và Backend:

```bash
pnpm dev
```

Hoặc chạy riêng từng phần:

```bash
pnpm dev:api   # Backend (NestJS) - http://localhost:4000
pnpm dev:web   # Frontend (Next.js) - http://localhost:3000
```

## 7. Các lệnh hữu ích khác

- `pnpm db:studio`: Mở Prisma Studio để xem/sửa dữ liệu DB
- `pnpm build`: Build toàn bộ workspace
- `pnpm lint`: Kiểm tra lint
- `pnpm typecheck`: Kiểm tra TypeScript
- `pnpm test`: Chạy test
