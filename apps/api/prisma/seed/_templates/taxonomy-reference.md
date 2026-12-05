# Bảng tra cứu Slug & Mã tham chiếu Seed

Dùng các mã/slug dưới đây khi biên soạn file JSON bài học (`lessons/grade-X/*.json`) và đề luyện thi (`quizzes/exams/grade-X/*.json`).

## 1. Khối lớp (`grade`) & Thư mục tương ứng
| Mã `grade` | Tên hiển thị | Thư mục bài học |
| :--- | :--- | :--- |
| `GRADE_4` | Lớp 4 | `lessons/grade-4/` |
| `GRADE_5` | Lớp 5 | `lessons/grade-5/` |
| `GRADE_6` | Lớp 6 | `lessons/grade-6/` |
| `GRADE_7` | Lớp 7 | `lessons/grade-7/` |
| `GRADE_8` | Lớp 8 | `lessons/grade-8/` |
| `GRADE_9` | Lớp 9 | `lessons/grade-9/` |
| `GRADE_10` | Lớp 10 | `lessons/grade-10/` |
| `GRADE_11` | Lớp 11 | `lessons/grade-11/` |
| `GRADE_12` | Lớp 12 | `lessons/grade-12/` |

## 2. Giá trị cố định khác
- **`difficulty`:** `"EASY"` | `"MEDIUM"` | `"HARD"`
- **`status`:** `"PUBLISHED"` | `"DRAFT"` | `"ARCHIVED"`
- **`isFeatured`:** `true` | `false` *(chỉ bài `PUBLISHED` và `isFeatured: true` mới hiển thị cho khách chưa đăng nhập/chưa chọn lớp)*
- **`question.type`:** `"SINGLE_CHOICE"` (đúng 1 đáp án đúng) | `"TRUE_FALSE"` (đúng 2 đáp án, 1 đúng) | `"MULTIPLE_CHOICE"` (ít nhất 1 đáp án đúng)

## 3. Chủ đề (`topics` - từ `taxonomy.ts`)
- `nhap-mon-lich-su-va-su-hoc` — Nhập môn Lịch sử và Sử học
- `nguon-goc-loai-nguoi-va-nguyen-thuy` — Nguồn gốc loài người và Thời nguyên thủy
- `lich-su-viet-nam-co-dai` — Lịch sử Việt Nam cổ đại
- `thoi-ky-bac-thuoc` — Thời kỳ Bắc thuộc
- `doc-lap-va-phong-kien` — Độc lập và phong kiến
- `cai-cach-trong-lich-su-viet-nam` — Các cuộc cải cách trong lịch sử Việt Nam
- `khang-chien-chong-phap` — Kháng chiến chống Pháp
- `cach-mang-thang-tam-1945` — Cách mạng tháng Tám năm 1945
- `khang-chien-chong-my` — Kháng chiến chống Mỹ
- `viet-nam-doi-moi-va-hoi-nhap` — Việt Nam thời kỳ Đổi mới và hội nhập
- `chu-quyen-bien-dong` — Chủ quyền Việt Nam ở Biển Đông
- `doi-ngoai-viet-nam` — Lịch sử đối ngoại Việt Nam
- `cong-dong-cac-dan-toc-viet-nam` — Cộng đồng các dân tộc Việt Nam
- `di-san-van-hoa-va-tin-nguong` — Di sản văn hóa, tín ngưỡng và tôn giáo
- `van-hoa-nghe-thuat-truyen-thong` — Văn hóa và nghệ thuật truyền thống
- `lich-su-the-gioi-co-dai` — Lịch sử thế giới cổ đại
- `lich-su-the-gioi-trung-dai` — Lịch sử thế giới trung đại
- `lich-su-the-gioi-can-dai` — Lịch sử thế giới cận đại
- `lich-su-the-gioi-hien-dai` — Lịch sử thế giới hiện đại
- `lich-su-dong-nam-a-va-asean` — Lịch sử Đông Nam Á và ASEAN
- `cach-mang-cong-nghiep` — Các cuộc cách mạng công nghiệp
- `danh-nhan-lich-su` — Danh nhân lịch sử
- `cac-tran-danh-lich-su` — Các trận đánh lịch sử

## 4. Giai đoạn (`periods` - từ `taxonomy.ts`)
- `thoi-ky-nguyen-thuy` — Thời kỳ nguyên thủy (đến -3000)
- `thoi-ky-hung-vuong` — Thời kỳ Hùng Vương (-2879 → -258)
- `bac-thuoc-lan-thu-nhat` — Bắc thuộc lần thứ nhất (-111 → 39)
- `bac-thuoc-va-dau-tranh-gianh-doc-lap` — Thời kỳ Bắc thuộc và đấu tranh giành độc lập (-179 → 938)
- `trieu-ngo-dinh-tien-le` — Triều Ngô - Đinh - Tiền Lê (939 → 1009)
- `trieu-ly` — Triều Lý (1009 → 1225)
- `trieu-tran` — Triều Trần (1225 → 1400)
- `nha-ho-va-khang-chien-chong-minh` — Nhà Hồ và kháng chiến chống Minh (1400 → 1427)
- `trieu-le-so` — Triều Lê sơ (1428 → 1527)
- `dai-viet-the-ky-xvi-xviii` — Đại Việt thế kỉ XVI – XVIII (1527 → 1802)
- `trieu-nguyen` — Triều Nguyễn (1802 → 1945)
- `thoi-ky-phap-thuoc` — Thời kỳ Pháp thuộc (1858 → 1945)
- `viet-nam-1945-1954` — Việt Nam 1945 – 1954 (1945 → 1954)
- `khang-chien-chong-my-period` — Kháng chiến chống Mỹ (1954 → 1975)
- `viet-nam-tu-1975-den-nay` — Việt Nam từ năm 1975 đến nay (1975 → nay)
- `the-gioi-co-dai` — Thế giới cổ đại (-3000 → 476)
- `the-gioi-trung-dai` — Thế giới trung đại (476 → 1500)
- `the-gioi-can-dai` — Thế giới cận đại (1500 → 1917)
- `the-gioi-hien-dai` — Thế giới hiện đại (1917 → nay)

## 5. Nhân vật (`characters` - từ `taxonomy.ts`)
- `an-duong-vuong`, `hai-ba-trung`, `ba-trieu`, `ngo-quyen`, `dinh-bo-linh`, `ly-cong-uan`, `ly-thuong-kiet`, `tran-hung-dao`, `ho-quy-ly`, `le-loi`, `nguyen-trai`, `le-thanh-tong`, `quang-trung-nguyen-hue`, `minh-mang`, `phan-boi-chau`, `phan-chau-trinh`, `ho-chi-minh`, `vo-nguyen-giap`

## 6. Sự kiện (`events` - từ `taxonomy.ts`)
- `khoi-nghia-hai-ba-trung`, `chien-thang-bach-dang-938`, `doi-do-ve-thang-long`, `hoi-nghi-dien-hong`, `khoi-nghia-lam-son`, `tran-ngoc-hoi-dong-da`, `thanh-lap-dang-cong-san-viet-nam`, `cach-mang-thang-tam-1945`, `tuyen-ngon-doc-lap-1945`, `chien-dich-dien-bien-phu`, `tong-tien-cong-mau-than-1968`, `hiep-dinh-paris-1973`, `dai-thang-mua-xuan-1975`, `cong-cuoc-doi-moi-1986`, `viet-nam-gia-nhap-asean-1995`
