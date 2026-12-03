# Mục lục chuẩn dữ liệu Seed (Taxonomy, Lessons, Quizzes & Exams)

> File này được sinh tự động bằng lệnh `pnpm --filter api seed:catalog` từ các file JSON trong `apps/api/prisma/seed/`.
> Các bài khung mới tạo có trạng thái `DRAFT`; khi biên soạn xong nội dung, đổi `"status": "PUBLISHED"` để hiển thị cho học sinh.

## 1. Dữ liệu tham chiếu (Taxonomy)

- **Chủ đề (`taxonomy/topics/`):** 23
- **Giai đoạn (`taxonomy/periods/`):** 19
- **Nhân vật (`taxonomy/characters/`):** 18
- **Sự kiện (`taxonomy/events/`):** 15

## 2. Tổng quan theo khối lớp

| Khối lớp | Mã lớp | Tổng bài khung | Đã xuất bản (`PUBLISHED`) | Quiz theo bài | Đề luyện thi (`exams`) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Lớp 4 | `GRADE_4` | 25 | 10/25 | 25/25 | 0 |
| Lớp 5 | `GRADE_5` | 32 | 10/32 | 32/32 | 0 |
| Lớp 6 | `GRADE_6` | 22 | 10/22 | 22/22 | 0 |
| Lớp 7 | `GRADE_7` | 29 | 10/29 | 29/29 | 0 |
| Lớp 8 | `GRADE_8` | 27 | 10/27 | 27/27 | 0 |
| Lớp 9 | `GRADE_9` | 35 | 10/35 | 35/35 | 0 |
| Lớp 10 | `GRADE_10` | 34 | 10/34 | 34/34 | 0 |
| Lớp 11 | `GRADE_11` | 40 | 10/40 | 40/40 | 0 |
| Lớp 12 | `GRADE_12` | 48 | 10/48 | 48/48 | 0 |

---

## 3. Chi tiết bài học, quiz & đề thi theo từng lớp

### Lớp 4 (`GRADE_4`)

| STT | Chủ đề / Chuyên đề | Tiêu đề | Trạng thái | Quiz | File |
| :---: | :--- | :--- | :---: | :---: | :--- |
| 1 | Chủ đề 1. Làm quen với lịch sử | Lịch sử là gì? | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-4/01-lich-su-la-gi-lop-4.json` |
| 2 | Chủ đề 1. Làm quen với lịch sử | Tìm hiểu về quá khứ | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-4/02-tim-hieu-ve-qua-khu-lop-4.json` |
| 3 | Chủ đề 1. Làm quen với lịch sử | Các nguồn tư liệu lịch sử | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-4/03-cac-nguon-tu-lieu-lich-su-lop-4.json` |
| 4 | Chủ đề 1. Làm quen với lịch sử | Thời gian và mốc thời gian lịch sử | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-4/04-thoi-gian-va-moc-thoi-gian-lich-su-lop-4.json` |
| 5 | Chủ đề 2. Buổi đầu dựng nước | Nước Văn Lang | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-4/05-nuoc-van-lang-lop-4.json` |
| 6 | Chủ đề 2. Buổi đầu dựng nước | Đời sống của cư dân Văn Lang | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-4/06-doi-song-cua-cu-dan-van-lang-lop-4.json` |
| 7 | Chủ đề 2. Buổi đầu dựng nước | Nước Âu Lạc | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-4/07-nuoc-au-lac-lop-4.json` |
| 8 | Chủ đề 2. Buổi đầu dựng nước | Thành Cổ Loa và An Dương Vương | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-4/08-thanh-co-loa-va-an-duong-vuong-lop-4.json` |
| 9 | Chủ đề 3. Việt Nam trong thời kì Bắc thuộc | Nước ta dưới ách đô hộ của các triều đại phương Bắc | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-4/09-nuoc-ta-duoi-ach-do-ho-cua-cac-trieu-dai-phuong-bac-lop-4.json` |
| 10 | Chủ đề 3. Việt Nam trong thời kì Bắc thuộc | Đời sống của người Việt thời Bắc thuộc | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-4/10-doi-song-cua-nguoi-viet-thoi-bac-thuoc-lop-4.json` |
| 11 | Chủ đề 3. Việt Nam trong thời kì Bắc thuộc | Những cuộc đấu tranh giành độc lập tiêu biểu | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-4/11-nhung-cuoc-dau-tranh-gianh-doc-lap-tieu-bieu-lop-4.json` |
| 12 | Chủ đề 3. Việt Nam trong thời kì Bắc thuộc | Khởi nghĩa Hai Bà Trưng | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-4/12-khoi-nghia-hai-ba-trung-lop-4.json` |
| 13 | Chủ đề 3. Việt Nam trong thời kì Bắc thuộc | Bà Triệu và tinh thần đấu tranh giành độc lập | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-4/13-ba-trieu-va-tinh-than-dau-tranh-gianh-doc-lap-lop-4.json` |
| 14 | Chủ đề 4. Bước ngoặt giành độc lập | Chiến thắng Bạch Đằng năm 938 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-4/14-chien-thang-bach-dang-nam-938-lop-4.json` |
| 15 | Chủ đề 4. Bước ngoặt giành độc lập | Ngô Quyền và sự nghiệp giành độc lập | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-4/15-ngo-quyen-va-su-nghiep-gianh-doc-lap-lop-4.json` |
| 16 | Chủ đề 4. Bước ngoặt giành độc lập | Nhà Ngô và buổi đầu tự chủ | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-4/16-nha-ngo-va-buoi-dau-tu-chu-lop-4.json` |
| 17 | Chủ đề 5. Các triều đại đầu tiên của quốc gia độc lập | Đinh Bộ Lĩnh và công thống nhất đất nước | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-4/17-dinh-bo-linh-va-cong-thong-nhat-dat-nuoc-lop-4.json` |
| 18 | Chủ đề 5. Các triều đại đầu tiên của quốc gia độc lập | Nhà Đinh | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-4/18-nha-dinh-lop-4.json` |
| 19 | Chủ đề 5. Các triều đại đầu tiên của quốc gia độc lập | Nhà Tiền Lê | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-4/19-nha-tien-le-lop-4.json` |
| 20 | Chủ đề 5. Các triều đại đầu tiên của quốc gia độc lập | Lý Công Uẩn và sự kiện dời đô | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-4/20-ly-cong-uan-va-su-kien-doi-do-lop-4.json` |
| 21 | Chủ đề 5. Các triều đại đầu tiên của quốc gia độc lập | Thăng Long – kinh đô của Đại Việt | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-4/21-thang-long-kinh-do-cua-dai-viet-lop-4.json` |
| 22 | Chủ đề 6. Di sản và truyền thống lịch sử | Di tích lịch sử ở địa phương | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-4/22-di-tich-lich-su-o-dia-phuong-lop-4.json` |
| 23 | Chủ đề 6. Di sản và truyền thống lịch sử | Các nhân vật lịch sử tiêu biểu | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-4/23-cac-nhan-vat-lich-su-tieu-bieu-lop-4.json` |
| 24 | Chủ đề 6. Di sản và truyền thống lịch sử | Lễ hội và truyền thống dân tộc | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-4/24-le-hoi-va-truyen-thong-dan-toc-lop-4.json` |
| 25 | Chủ đề 6. Di sản và truyền thống lịch sử | Bảo tồn di sản lịch sử | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-4/25-bao-ton-di-san-lich-su-lop-4.json` |

### Lớp 5 (`GRADE_5`)

| STT | Chủ đề / Chuyên đề | Tiêu đề | Trạng thái | Quiz | File |
| :---: | :--- | :--- | :---: | :---: | :--- |
| 1 | Chủ đề 1. Đại Việt thời Lý – Trần | Nhà Lý và sự phát triển đất nước | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-5/01-nha-ly-va-su-phat-trien-dat-nuoc-lop-5.json` |
| 2 | Chủ đề 1. Đại Việt thời Lý – Trần | Cuộc kháng chiến chống Tống thời Lý | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-5/02-cuoc-khang-chien-chong-tong-thoi-ly-lop-5.json` |
| 3 | Chủ đề 1. Đại Việt thời Lý – Trần | Nhà Trần và tổ chức đất nước | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-5/03-nha-tran-va-to-chuc-dat-nuoc-lop-5.json` |
| 4 | Chủ đề 1. Đại Việt thời Lý – Trần | Ba lần kháng chiến chống quân Mông – Nguyên | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-5/04-ba-lan-khang-chien-chong-quan-mong-nguyen-lop-5.json` |
| 5 | Chủ đề 1. Đại Việt thời Lý – Trần | Trần Hưng Đạo và tinh thần đoàn kết dân tộc | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-5/05-tran-hung-dao-va-tinh-than-doan-ket-dan-toc-lop-5.json` |
| 6 | Chủ đề 2. Đại Việt thời Hậu Lê | Khởi nghĩa Lam Sơn | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-5/06-khoi-nghia-lam-son-lop-5.json` |
| 7 | Chủ đề 2. Đại Việt thời Hậu Lê | Lê Lợi và Nguyễn Trãi | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-5/07-le-loi-va-nguyen-trai-lop-5.json` |
| 8 | Chủ đề 2. Đại Việt thời Hậu Lê | Nhà Hậu Lê | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-5/08-nha-hau-le-lop-5.json` |
| 9 | Chủ đề 2. Đại Việt thời Hậu Lê | Những thành tựu dưới thời Lê Thánh Tông | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-5/09-nhung-thanh-tuu-duoi-thoi-le-thanh-tong-lop-5.json` |
| 10 | Chủ đề 3. Đại Việt từ thế kỉ XVI đến thế kỉ XVIII | Sự suy yếu của nhà Lê | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-5/10-su-suy-yeu-cua-nha-le-lop-5.json` |
| 11 | Chủ đề 3. Đại Việt từ thế kỉ XVI đến thế kỉ XVIII | Trịnh – Nguyễn phân tranh | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/11-trinh-nguyen-phan-tranh-lop-5.json` |
| 12 | Chủ đề 3. Đại Việt từ thế kỉ XVI đến thế kỉ XVIII | Đời sống xã hội Đại Việt | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/12-doi-song-xa-hoi-dai-viet-lop-5.json` |
| 13 | Chủ đề 3. Đại Việt từ thế kỉ XVI đến thế kỉ XVIII | Phong trào Tây Sơn | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/13-phong-trao-tay-son-lop-5.json` |
| 14 | Chủ đề 3. Đại Việt từ thế kỉ XVI đến thế kỉ XVIII | Nguyễn Huệ và chiến thắng Ngọc Hồi – Đống Đa | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/14-nguyen-hue-va-chien-thang-ngoc-hoi-dong-da-lop-5.json` |
| 15 | Chủ đề 4. Việt Nam thời Nguyễn | Nhà Nguyễn thành lập | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/15-nha-nguyen-thanh-lap-lop-5.json` |
| 16 | Chủ đề 4. Việt Nam thời Nguyễn | Tổ chức đất nước dưới triều Nguyễn | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/16-to-chuc-dat-nuoc-duoi-trieu-nguyen-lop-5.json` |
| 17 | Chủ đề 4. Việt Nam thời Nguyễn | Kinh thành Huế và di sản triều Nguyễn | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/17-kinh-thanh-hue-va-di-san-trieu-nguyen-lop-5.json` |
| 18 | Chủ đề 5. Lịch sử Việt Nam từ năm 1858 đến năm 1945 | Thực dân Pháp xâm lược Việt Nam | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/18-thuc-dan-phap-xam-luoc-viet-nam-lop-5.json` |
| 19 | Chủ đề 5. Lịch sử Việt Nam từ năm 1858 đến năm 1945 | Các phong trào yêu nước chống Pháp | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/19-cac-phong-trao-yeu-nuoc-chong-phap-lop-5.json` |
| 20 | Chủ đề 5. Lịch sử Việt Nam từ năm 1858 đến năm 1945 | Nguyễn Ái Quốc và con đường cứu nước | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/20-nguyen-ai-quoc-va-con-duong-cuu-nuoc-lop-5.json` |
| 21 | Chủ đề 5. Lịch sử Việt Nam từ năm 1858 đến năm 1945 | Sự ra đời của Đảng Cộng sản Việt Nam | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/21-su-ra-doi-cua-dang-cong-san-viet-nam-lop-5.json` |
| 22 | Chủ đề 5. Lịch sử Việt Nam từ năm 1858 đến năm 1945 | Cách mạng tháng Tám năm 1945 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/22-cach-mang-thang-tam-nam-1945-lop-5.json` |
| 23 | Chủ đề 6. Việt Nam từ năm 1945 đến nay | Nước Việt Nam Dân chủ Cộng hòa ra đời | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/23-nuoc-viet-nam-dan-chu-cong-hoa-ra-doi-lop-5.json` |
| 24 | Chủ đề 6. Việt Nam từ năm 1945 đến nay | Chiến thắng Điện Biên Phủ năm 1954 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/24-chien-thang-dien-bien-phu-nam-1954-lop-5.json` |
| 25 | Chủ đề 6. Việt Nam từ năm 1945 đến nay | Đại thắng mùa Xuân năm 1975 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/25-dai-thang-mua-xuan-nam-1975-lop-5.json` |
| 26 | Chủ đề 6. Việt Nam từ năm 1945 đến nay | Công cuộc Đổi mới từ năm 1986 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/26-cong-cuoc-doi-moi-tu-nam-1986-lop-5.json` |
| 27 | Chủ đề 6. Việt Nam từ năm 1945 đến nay | Việt Nam trong thời kì hội nhập | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/27-viet-nam-trong-thoi-ki-hoi-nhap-lop-5.json` |
| 28 | Chủ đề 7. Một số nền văn minh thế giới | Văn minh Ai Cập cổ đại | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/28-van-minh-ai-cap-co-dai-lop-5.json` |
| 29 | Chủ đề 7. Một số nền văn minh thế giới | Văn minh Lưỡng Hà | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/29-van-minh-luong-ha-lop-5.json` |
| 30 | Chủ đề 7. Một số nền văn minh thế giới | Văn minh Ấn Độ | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/30-van-minh-an-do-lop-5.json` |
| 31 | Chủ đề 7. Một số nền văn minh thế giới | Văn minh Trung Hoa | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/31-van-minh-trung-hoa-lop-5.json` |
| 32 | Chủ đề 7. Một số nền văn minh thế giới | Văn minh Hy Lạp và La Mã | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-5/32-van-minh-hy-lap-va-la-ma-lop-5.json` |

### Lớp 6 (`GRADE_6`)

| STT | Chủ đề / Chuyên đề | Tiêu đề | Trạng thái | Quiz | File |
| :---: | :--- | :--- | :---: | :---: | :--- |
| 1 | Chủ đề 1. Lịch sử và con người | Lịch sử và cuộc sống | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-6/01-lich-su-va-cuoc-song-lop-6.json` |
| 2 | Chủ đề 1. Lịch sử và con người | Cách tính thời gian trong lịch sử | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-6/02-cach-tinh-thoi-gian-trong-lich-su-lop-6.json` |
| 3 | Chủ đề 1. Lịch sử và con người | Nguồn tư liệu lịch sử | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-6/03-nguon-tu-lieu-lich-su-lop-6.json` |
| 4 | Chủ đề 2. Nguồn gốc loài người | Quá trình tiến hóa của loài người | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-6/04-qua-trinh-tien-hoa-cua-loai-nguoi-lop-6.json` |
| 5 | Chủ đề 2. Nguồn gốc loài người | Đời sống người nguyên thủy | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-6/05-doi-song-nguoi-nguyen-thuy-lop-6.json` |
| 6 | Chủ đề 2. Nguồn gốc loài người | Sự xuất hiện của công cụ kim loại | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-6/06-su-xuat-hien-cua-cong-cu-kim-loai-lop-6.json` |
| 7 | Chủ đề 2. Nguồn gốc loài người | Sự chuyển biến từ xã hội nguyên thủy sang xã hội có giai cấp | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-6/07-su-chuyen-bien-tu-xa-hoi-nguyen-thuy-sang-xa-hoi-co-giai-cap-lop-6.json` |
| 8 | Chủ đề 3. Xã hội cổ đại phương Đông | Ai Cập cổ đại | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-6/08-ai-cap-co-dai-lop-6.json` |
| 9 | Chủ đề 3. Xã hội cổ đại phương Đông | Lưỡng Hà cổ đại | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-6/09-luong-ha-co-dai-lop-6.json` |
| 10 | Chủ đề 3. Xã hội cổ đại phương Đông | Ấn Độ cổ đại | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-6/10-an-do-co-dai-lop-6.json` |
| 11 | Chủ đề 3. Xã hội cổ đại phương Đông | Trung Quốc cổ đại | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-6/11-trung-quoc-co-dai-lop-6.json` |
| 12 | Chủ đề 4. Xã hội cổ đại phương Tây | Hy Lạp cổ đại | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-6/12-hy-lap-co-dai-lop-6.json` |
| 13 | Chủ đề 4. Xã hội cổ đại phương Tây | La Mã cổ đại | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-6/13-la-ma-co-dai-lop-6.json` |
| 14 | Chủ đề 4. Xã hội cổ đại phương Tây | Thành tựu văn hóa Hy Lạp và La Mã | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-6/14-thanh-tuu-van-hoa-hy-lap-va-la-ma-lop-6.json` |
| 15 | Chủ đề 5. Đông Nam Á thời cổ đại | Vị trí và điều kiện hình thành các quốc gia cổ đại | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-6/15-vi-tri-va-dieu-kien-hinh-thanh-cac-quoc-gia-co-dai-lop-6.json` |
| 16 | Chủ đề 5. Đông Nam Á thời cổ đại | Văn hóa Đông Nam Á | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-6/16-van-hoa-dong-nam-a-lop-6.json` |
| 17 | Chủ đề 5. Đông Nam Á thời cổ đại | Giao lưu thương mại và văn hóa | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-6/17-giao-luu-thuong-mai-va-van-hoa-lop-6.json` |
| 18 | Chủ đề 6. Việt Nam thời nguyên thủy và cổ đại | Dấu tích người nguyên thủy trên đất Việt Nam | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-6/18-dau-tich-nguoi-nguyen-thuy-tren-dat-viet-nam-lop-6.json` |
| 19 | Chủ đề 6. Việt Nam thời nguyên thủy và cổ đại | Các nền văn hóa thời tiền sử | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-6/19-cac-nen-van-hoa-thoi-tien-su-lop-6.json` |
| 20 | Chủ đề 6. Việt Nam thời nguyên thủy và cổ đại | Văn hóa Đông Sơn | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-6/20-van-hoa-dong-son-lop-6.json` |
| 21 | Chủ đề 6. Việt Nam thời nguyên thủy và cổ đại | Nhà nước Văn Lang | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-6/21-nha-nuoc-van-lang-lop-6.json` |
| 22 | Chủ đề 6. Việt Nam thời nguyên thủy và cổ đại | Nhà nước Âu Lạc | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-6/22-nha-nuoc-au-lac-lop-6.json` |

### Lớp 7 (`GRADE_7`)

| STT | Chủ đề / Chuyên đề | Tiêu đề | Trạng thái | Quiz | File |
| :---: | :--- | :--- | :---: | :---: | :--- |
| 1 | Chủ đề 1. Tây Âu thời trung đại | Sự hình thành xã hội phong kiến Tây Âu | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-7/01-su-hinh-thanh-xa-hoi-phong-kien-tay-au-lop-7.json` |
| 2 | Chủ đề 1. Tây Âu thời trung đại | Lãnh địa phong kiến | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-7/02-lanh-dia-phong-kien-lop-7.json` |
| 3 | Chủ đề 1. Tây Âu thời trung đại | Thành thị trung đại | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-7/03-thanh-thi-trung-dai-lop-7.json` |
| 4 | Chủ đề 1. Tây Âu thời trung đại | Các cuộc phát kiến địa lí | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-7/04-cac-cuoc-phat-kien-dia-li-lop-7.json` |
| 5 | Chủ đề 1. Tây Âu thời trung đại | Phong trào Văn hóa Phục hưng | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-7/05-phong-trao-van-hoa-phuc-hung-lop-7.json` |
| 6 | Chủ đề 1. Tây Âu thời trung đại | Cải cách tôn giáo | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-7/06-cai-cach-ton-giao-lop-7.json` |
| 7 | Chủ đề 2. Trung Quốc thời phong kiến | Trung Quốc từ thế kỉ VII đến thế kỉ XIX | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-7/07-trung-quoc-tu-the-ki-vii-den-the-ki-xix-lop-7.json` |
| 8 | Chủ đề 2. Trung Quốc thời phong kiến | Các triều đại Đường, Tống, Nguyên, Minh, Thanh | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-7/08-cac-trieu-dai-duong-tong-nguyen-minh-thanh-lop-7.json` |
| 9 | Chủ đề 2. Trung Quốc thời phong kiến | Kinh tế, xã hội và văn hóa Trung Quốc | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-7/09-kinh-te-xa-hoi-va-van-hoa-trung-quoc-lop-7.json` |
| 10 | Chủ đề 3. Ấn Độ và Đông Nam Á thời trung đại | Ấn Độ thời phong kiến | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-7/10-an-do-thoi-phong-kien-lop-7.json` |
| 11 | Chủ đề 3. Ấn Độ và Đông Nam Á thời trung đại | Vương quốc Campuchia | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-7/11-vuong-quoc-campuchia-lop-7.json` |
| 12 | Chủ đề 3. Ấn Độ và Đông Nam Á thời trung đại | Vương quốc Lào | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-7/12-vuong-quoc-lao-lop-7.json` |
| 13 | Chủ đề 3. Ấn Độ và Đông Nam Á thời trung đại | Các quốc gia phong kiến Đông Nam Á | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-7/13-cac-quoc-gia-phong-kien-dong-nam-a-lop-7.json` |
| 14 | Chủ đề 3. Ấn Độ và Đông Nam Á thời trung đại | Văn minh Đông Nam Á | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-7/14-van-minh-dong-nam-a-lop-7.json` |
| 15 | Chủ đề 4. Việt Nam từ thế kỉ X đến thế kỉ XIII | Nhà Ngô và nhà Đinh | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-7/15-nha-ngo-va-nha-dinh-lop-7.json` |
| 16 | Chủ đề 4. Việt Nam từ thế kỉ X đến thế kỉ XIII | Nhà Tiền Lê | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-7/16-nha-tien-le-lop-7.json` |
| 17 | Chủ đề 4. Việt Nam từ thế kỉ X đến thế kỉ XIII | Nhà Lý | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-7/17-nha-ly-lop-7.json` |
| 18 | Chủ đề 4. Việt Nam từ thế kỉ X đến thế kỉ XIII | Nhà Trần | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-7/18-nha-tran-lop-7.json` |
| 19 | Chủ đề 4. Việt Nam từ thế kỉ X đến thế kỉ XIII | Ba lần kháng chiến chống Mông – Nguyên | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-7/19-ba-lan-khang-chien-chong-mong-nguyen-lop-7.json` |
| 20 | Chủ đề 5. Việt Nam từ thế kỉ XV đến thế kỉ XVI | Nhà Hồ | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-7/20-nha-ho-lop-7.json` |
| 21 | Chủ đề 5. Việt Nam từ thế kỉ XV đến thế kỉ XVI | Cuộc kháng chiến chống Minh | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-7/21-cuoc-khang-chien-chong-minh-lop-7.json` |
| 22 | Chủ đề 5. Việt Nam từ thế kỉ XV đến thế kỉ XVI | Khởi nghĩa Lam Sơn | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-7/22-khoi-nghia-lam-son-lop-7.json` |
| 23 | Chủ đề 5. Việt Nam từ thế kỉ XV đến thế kỉ XVI | Nhà Lê sơ | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-7/23-nha-le-so-lop-7.json` |
| 24 | Chủ đề 5. Việt Nam từ thế kỉ XV đến thế kỉ XVI | Đại Việt thời Lê Thánh Tông | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-7/24-dai-viet-thoi-le-thanh-tong-lop-7.json` |
| 25 | Chủ đề 6. Việt Nam từ thế kỉ XVI đến thế kỉ XVIII | Nhà Mạc | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-7/25-nha-mac-lop-7.json` |
| 26 | Chủ đề 6. Việt Nam từ thế kỉ XVI đến thế kỉ XVIII | Trịnh – Nguyễn phân tranh | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-7/26-trinh-nguyen-phan-tranh-lop-7.json` |
| 27 | Chủ đề 6. Việt Nam từ thế kỉ XVI đến thế kỉ XVIII | Kinh tế và văn hóa Đại Việt | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-7/27-kinh-te-va-van-hoa-dai-viet-lop-7.json` |
| 28 | Chủ đề 6. Việt Nam từ thế kỉ XVI đến thế kỉ XVIII | Phong trào Tây Sơn | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-7/28-phong-trao-tay-son-lop-7.json` |
| 29 | Chủ đề 6. Việt Nam từ thế kỉ XVI đến thế kỉ XVIII | Nguyễn Huệ và chiến thắng năm 1789 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-7/29-nguyen-hue-va-chien-thang-nam-1789-lop-7.json` |

### Lớp 8 (`GRADE_8`)

| STT | Chủ đề / Chuyên đề | Tiêu đề | Trạng thái | Quiz | File |
| :---: | :--- | :--- | :---: | :---: | :--- |
| 1 | Chủ đề 1. Châu Âu và Bắc Mỹ thời cận đại | Cách mạng tư sản Anh | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-8/01-cach-mang-tu-san-anh-lop-8.json` |
| 2 | Chủ đề 1. Châu Âu và Bắc Mỹ thời cận đại | Chiến tranh giành độc lập của 13 thuộc địa Anh ở Bắc Mỹ | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-8/02-chien-tranh-gianh-doc-lap-cua-13-thuoc-dia-anh-o-bac-my-lop-8.json` |
| 3 | Chủ đề 1. Châu Âu và Bắc Mỹ thời cận đại | Cách mạng tư sản Pháp | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-8/03-cach-mang-tu-san-phap-lop-8.json` |
| 4 | Chủ đề 1. Châu Âu và Bắc Mỹ thời cận đại | Cách mạng công nghiệp | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-8/04-cach-mang-cong-nghiep-lop-8.json` |
| 5 | Chủ đề 1. Châu Âu và Bắc Mỹ thời cận đại | Sự phát triển của chủ nghĩa tư bản | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-8/05-su-phat-trien-cua-chu-nghia-tu-ban-lop-8.json` |
| 6 | Chủ đề 2. Châu Á từ thế kỉ XVIII đến thế kỉ XIX | Trung Quốc trước sự xâm lược của phương Tây | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-8/06-trung-quoc-truoc-su-xam-luoc-cua-phuong-tay-lop-8.json` |
| 7 | Chủ đề 2. Châu Á từ thế kỉ XVIII đến thế kỉ XIX | Nhật Bản và cuộc Duy tân Minh Trị | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-8/07-nhat-ban-va-cuoc-duy-tan-minh-tri-lop-8.json` |
| 8 | Chủ đề 2. Châu Á từ thế kỉ XVIII đến thế kỉ XIX | Ấn Độ dưới ách thống trị thực dân | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-8/08-an-do-duoi-ach-thong-tri-thuc-dan-lop-8.json` |
| 9 | Chủ đề 2. Châu Á từ thế kỉ XVIII đến thế kỉ XIX | Đông Nam Á trong quá trình xâm lược của phương Tây | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-8/09-dong-nam-a-trong-qua-trinh-xam-luoc-cua-phuong-tay-lop-8.json` |
| 10 | Chủ đề 3. Thế giới cuối thế kỉ XIX – đầu thế kỉ XX | Chủ nghĩa đế quốc | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-8/10-chu-nghia-de-quoc-lop-8.json` |
| 11 | Chủ đề 3. Thế giới cuối thế kỉ XIX – đầu thế kỉ XX | Phong trào công nhân quốc tế | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-8/11-phong-trao-cong-nhan-quoc-te-lop-8.json` |
| 12 | Chủ đề 3. Thế giới cuối thế kỉ XIX – đầu thế kỉ XX | Sự ra đời của chủ nghĩa xã hội khoa học | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-8/12-su-ra-doi-cua-chu-nghia-xa-hoi-khoa-hoc-lop-8.json` |
| 13 | Chủ đề 3. Thế giới cuối thế kỉ XIX – đầu thế kỉ XX | Cách mạng tháng Mười Nga năm 1917 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-8/13-cach-mang-thang-muoi-nga-nam-1917-lop-8.json` |
| 14 | Chủ đề 4. Việt Nam từ năm 1858 đến cuối thế kỉ XIX | Pháp xâm lược Việt Nam năm 1858 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-8/14-phap-xam-luoc-viet-nam-nam-1858-lop-8.json` |
| 15 | Chủ đề 4. Việt Nam từ năm 1858 đến cuối thế kỉ XIX | Kháng chiến chống Pháp ở Đà Nẵng và Nam Kì | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-8/15-khang-chien-chong-phap-o-da-nang-va-nam-ki-lop-8.json` |
| 16 | Chủ đề 4. Việt Nam từ năm 1858 đến cuối thế kỉ XIX | Phong trào Cần Vương | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-8/16-phong-trao-can-vuong-lop-8.json` |
| 17 | Chủ đề 4. Việt Nam từ năm 1858 đến cuối thế kỉ XIX | Khởi nghĩa Yên Thế | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-8/17-khoi-nghia-yen-the-lop-8.json` |
| 18 | Chủ đề 4. Việt Nam từ năm 1858 đến cuối thế kỉ XIX | Trách nhiệm của triều Nguyễn trước cuộc xâm lược | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-8/18-trach-nhiem-cua-trieu-nguyen-truoc-cuoc-xam-luoc-lop-8.json` |
| 19 | Chủ đề 5. Việt Nam đầu thế kỉ XX đến năm 1918 | Phong trào yêu nước đầu thế kỉ XX | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-8/19-phong-trao-yeu-nuoc-dau-the-ki-xx-lop-8.json` |
| 20 | Chủ đề 5. Việt Nam đầu thế kỉ XX đến năm 1918 | Phan Bội Châu và phong trào Đông Du | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-8/20-phan-boi-chau-va-phong-trao-dong-du-lop-8.json` |
| 21 | Chủ đề 5. Việt Nam đầu thế kỉ XX đến năm 1918 | Phan Châu Trinh và phong trào Duy Tân | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-8/21-phan-chau-trinh-va-phong-trao-duy-tan-lop-8.json` |
| 22 | Chủ đề 5. Việt Nam đầu thế kỉ XX đến năm 1918 | Nguyễn Tất Thành ra đi tìm đường cứu nước | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-8/22-nguyen-tat-thanh-ra-di-tim-duong-cuu-nuoc-lop-8.json` |
| 23 | Chủ đề 5. Việt Nam đầu thế kỉ XX đến năm 1918 | Việt Nam trong Chiến tranh thế giới thứ nhất | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-8/23-viet-nam-trong-chien-tranh-the-gioi-thu-nhat-lop-8.json` |
| 24 | Chủ đề 6. Văn hóa và xã hội Việt Nam thời cận đại | Sự chuyển biến kinh tế | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-8/24-su-chuyen-bien-kinh-te-lop-8.json` |
| 25 | Chủ đề 6. Văn hóa và xã hội Việt Nam thời cận đại | Sự thay đổi trong cơ cấu xã hội | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-8/25-su-thay-doi-trong-co-cau-xa-hoi-lop-8.json` |
| 26 | Chủ đề 6. Văn hóa và xã hội Việt Nam thời cận đại | Sự phát triển của giáo dục và báo chí | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-8/26-su-phat-trien-cua-giao-duc-va-bao-chi-lop-8.json` |
| 27 | Chủ đề 6. Văn hóa và xã hội Việt Nam thời cận đại | Văn hóa Việt Nam trước năm 1918 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-8/27-van-hoa-viet-nam-truoc-nam-1918-lop-8.json` |

### Lớp 9 (`GRADE_9`)

| STT | Chủ đề / Chuyên đề | Tiêu đề | Trạng thái | Quiz | File |
| :---: | :--- | :--- | :---: | :---: | :--- |
| 1 | Chủ đề 1. Thế giới giữa hai cuộc chiến tranh thế giới | Trật tự thế giới sau Chiến tranh thế giới thứ nhất | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-9/01-trat-tu-the-gioi-sau-chien-tranh-the-gioi-thu-nhat-lop-9.json` |
| 2 | Chủ đề 1. Thế giới giữa hai cuộc chiến tranh thế giới | Cách mạng tháng Mười Nga và Liên Xô | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-9/02-cach-mang-thang-muoi-nga-va-lien-xo-lop-9.json` |
| 3 | Chủ đề 1. Thế giới giữa hai cuộc chiến tranh thế giới | Khủng hoảng kinh tế thế giới năm 1929–1933 | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-9/03-khung-hoang-kinh-te-the-gioi-nam-1929-1933-lop-9.json` |
| 4 | Chủ đề 1. Thế giới giữa hai cuộc chiến tranh thế giới | Chủ nghĩa phát xít | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-9/04-chu-nghia-phat-xit-lop-9.json` |
| 5 | Chủ đề 1. Thế giới giữa hai cuộc chiến tranh thế giới | Chiến tranh thế giới thứ hai | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-9/05-chien-tranh-the-gioi-thu-hai-lop-9.json` |
| 6 | Chủ đề 2. Thế giới sau năm 1945 | Trật tự thế giới hai cực | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-9/06-trat-tu-the-gioi-hai-cuc-lop-9.json` |
| 7 | Chủ đề 2. Thế giới sau năm 1945 | Chiến tranh lạnh | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-9/07-chien-tranh-lanh-lop-9.json` |
| 8 | Chủ đề 2. Thế giới sau năm 1945 | Phong trào giải phóng dân tộc ở châu Á và châu Phi | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-9/08-phong-trao-giai-phong-dan-toc-o-chau-a-va-chau-phi-lop-9.json` |
| 9 | Chủ đề 2. Thế giới sau năm 1945 | Sự phát triển của Nhật Bản và Tây Âu | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-9/09-su-phat-trien-cua-nhat-ban-va-tay-au-lop-9.json` |
| 10 | Chủ đề 2. Thế giới sau năm 1945 | Sự tan rã của Liên Xô và hệ thống xã hội chủ nghĩa ở Đông Âu | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-9/10-su-tan-ra-cua-lien-xo-va-he-thong-xa-hoi-chu-nghia-o-dong-au-lop-9.json` |
| 11 | Chủ đề 3. Việt Nam từ năm 1919 đến năm 1930 | Chính sách khai thác thuộc địa lần thứ hai | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/11-chinh-sach-khai-thac-thuoc-dia-lan-thu-hai-lop-9.json` |
| 12 | Chủ đề 3. Việt Nam từ năm 1919 đến năm 1930 | Các phong trào yêu nước | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/12-cac-phong-trao-yeu-nuoc-lop-9.json` |
| 13 | Chủ đề 3. Việt Nam từ năm 1919 đến năm 1930 | Nguyễn Ái Quốc và hoạt động cách mạng | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/13-nguyen-ai-quoc-va-hoat-dong-cach-mang-lop-9.json` |
| 14 | Chủ đề 3. Việt Nam từ năm 1919 đến năm 1930 | Sự ra đời của Đảng Cộng sản Việt Nam | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/14-su-ra-doi-cua-dang-cong-san-viet-nam-lop-9.json` |
| 15 | Chủ đề 4. Việt Nam từ năm 1930 đến năm 1945 | Phong trào cách mạng 1930–1931 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/15-phong-trao-cach-mang-1930-1931-lop-9.json` |
| 16 | Chủ đề 4. Việt Nam từ năm 1930 đến năm 1945 | Phong trào dân chủ 1936–1939 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/16-phong-trao-dan-chu-1936-1939-lop-9.json` |
| 17 | Chủ đề 4. Việt Nam từ năm 1930 đến năm 1945 | Phong trào giải phóng dân tộc 1939–1945 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/17-phong-trao-giai-phong-dan-toc-1939-1945-lop-9.json` |
| 18 | Chủ đề 4. Việt Nam từ năm 1930 đến năm 1945 | Cách mạng tháng Tám năm 1945 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/18-cach-mang-thang-tam-nam-1945-lop-9.json` |
| 19 | Chủ đề 5. Việt Nam từ năm 1945 đến năm 1954 | Xây dựng và bảo vệ chính quyền cách mạng | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/19-xay-dung-va-bao-ve-chinh-quyen-cach-mang-lop-9.json` |
| 20 | Chủ đề 5. Việt Nam từ năm 1945 đến năm 1954 | Toàn quốc kháng chiến chống Pháp | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/20-toan-quoc-khang-chien-chong-phap-lop-9.json` |
| 21 | Chủ đề 5. Việt Nam từ năm 1945 đến năm 1954 | Chiến dịch Việt Bắc | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/21-chien-dich-viet-bac-lop-9.json` |
| 22 | Chủ đề 5. Việt Nam từ năm 1945 đến năm 1954 | Chiến dịch Biên giới | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/22-chien-dich-bien-gioi-lop-9.json` |
| 23 | Chủ đề 5. Việt Nam từ năm 1945 đến năm 1954 | Chiến dịch Điện Biên Phủ | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/23-chien-dich-dien-bien-phu-lop-9.json` |
| 24 | Chủ đề 5. Việt Nam từ năm 1945 đến năm 1954 | Hiệp định Genève năm 1954 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/24-hiep-dinh-geneve-nam-1954-lop-9.json` |
| 25 | Chủ đề 6. Việt Nam từ năm 1954 đến năm 1975 | Miền Bắc xây dựng chủ nghĩa xã hội | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/25-mien-bac-xay-dung-chu-nghia-xa-hoi-lop-9.json` |
| 26 | Chủ đề 6. Việt Nam từ năm 1954 đến năm 1975 | Miền Nam đấu tranh chống Mỹ | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/26-mien-nam-dau-tranh-chong-my-lop-9.json` |
| 27 | Chủ đề 6. Việt Nam từ năm 1954 đến năm 1975 | Phong trào Đồng Khởi | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/27-phong-trao-dong-khoi-lop-9.json` |
| 28 | Chủ đề 6. Việt Nam từ năm 1954 đến năm 1975 | Cuộc Tổng tiến công và nổi dậy Tết Mậu Thân 1968 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/28-cuoc-tong-tien-cong-va-noi-day-tet-mau-than-1968-lop-9.json` |
| 29 | Chủ đề 6. Việt Nam từ năm 1954 đến năm 1975 | Hiệp định Paris năm 1973 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/29-hiep-dinh-paris-nam-1973-lop-9.json` |
| 30 | Chủ đề 6. Việt Nam từ năm 1954 đến năm 1975 | Đại thắng mùa Xuân năm 1975 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/30-dai-thang-mua-xuan-nam-1975-lop-9.json` |
| 31 | Chủ đề 7. Việt Nam từ năm 1975 đến nay | Thống nhất đất nước | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/31-thong-nhat-dat-nuoc-lop-9.json` |
| 32 | Chủ đề 7. Việt Nam từ năm 1975 đến nay | Bảo vệ Tổ quốc sau năm 1975 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/32-bao-ve-to-quoc-sau-nam-1975-lop-9.json` |
| 33 | Chủ đề 7. Việt Nam từ năm 1975 đến nay | Công cuộc Đổi mới năm 1986 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/33-cong-cuoc-doi-moi-nam-1986-lop-9.json` |
| 34 | Chủ đề 7. Việt Nam từ năm 1975 đến nay | Việt Nam trong thời kì hội nhập quốc tế | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/34-viet-nam-trong-thoi-ki-hoi-nhap-quoc-te-lop-9.json` |
| 35 | Chủ đề 7. Việt Nam từ năm 1975 đến nay | Thành tựu và thách thức của Việt Nam hiện đại | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-9/35-thanh-tuu-va-thach-thuc-cua-viet-nam-hien-dai-lop-9.json` |

### Lớp 10 (`GRADE_10`)

| STT | Chủ đề / Chuyên đề | Tiêu đề | Trạng thái | Quiz | File |
| :---: | :--- | :--- | :---: | :---: | :--- |
| 1 | Chủ đề 1. Lịch sử và Sử học | Lịch sử và hiện thực lịch sử | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-10/01-lich-su-va-hien-thuc-lich-su-lop-10.json` |
| 2 | Chủ đề 1. Lịch sử và Sử học | Sử học là gì? | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-10/02-su-hoc-la-gi-lop-10.json` |
| 3 | Chủ đề 1. Lịch sử và Sử học | Chức năng và nhiệm vụ của Sử học | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-10/03-chuc-nang-va-nhiem-vu-cua-su-hoc-lop-10.json` |
| 4 | Chủ đề 1. Lịch sử và Sử học | Các nguồn sử liệu | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-10/04-cac-nguon-su-lieu-lop-10.json` |
| 5 | Chủ đề 1. Lịch sử và Sử học | Phương pháp nghiên cứu lịch sử | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-10/05-phuong-phap-nghien-cuu-lich-su-lop-10.json` |
| 6 | Chủ đề 1. Lịch sử và Sử học | Vai trò của lịch sử trong đời sống | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-10/06-vai-tro-cua-lich-su-trong-doi-song-lop-10.json` |
| 7 | Chủ đề 2. Một số nền văn minh thế giới thời cổ – trung đại | Khái niệm văn minh | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-10/07-khai-niem-van-minh-lop-10.json` |
| 8 | Chủ đề 2. Một số nền văn minh thế giới thời cổ – trung đại | Văn minh Ai Cập cổ đại | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-10/08-van-minh-ai-cap-co-dai-lop-10.json` |
| 9 | Chủ đề 2. Một số nền văn minh thế giới thời cổ – trung đại | Văn minh Trung Hoa | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-10/09-van-minh-trung-hoa-lop-10.json` |
| 10 | Chủ đề 2. Một số nền văn minh thế giới thời cổ – trung đại | Văn minh Ấn Độ | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-10/10-van-minh-an-do-lop-10.json` |
| 11 | Chủ đề 2. Một số nền văn minh thế giới thời cổ – trung đại | Văn minh Hy Lạp – La Mã | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/11-van-minh-hy-lap-la-ma-lop-10.json` |
| 12 | Chủ đề 2. Một số nền văn minh thế giới thời cổ – trung đại | Văn minh thời Phục hưng | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/12-van-minh-thoi-phuc-hung-lop-10.json` |
| 13 | Chủ đề 2. Một số nền văn minh thế giới thời cổ – trung đại | Những thành tựu tiêu biểu của các nền văn minh | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/13-nhung-thanh-tuu-tieu-bieu-cua-cac-nen-van-minh-lop-10.json` |
| 14 | Chủ đề 3. Một số nền văn minh trên đất nước Việt Nam | Văn minh Văn Lang – Âu Lạc | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/14-van-minh-van-lang-au-lac-lop-10.json` |
| 15 | Chủ đề 3. Một số nền văn minh trên đất nước Việt Nam | Văn minh Chăm-pa | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/15-van-minh-cham-pa-lop-10.json` |
| 16 | Chủ đề 3. Một số nền văn minh trên đất nước Việt Nam | Văn minh Phù Nam | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/16-van-minh-phu-nam-lop-10.json` |
| 17 | Chủ đề 3. Một số nền văn minh trên đất nước Việt Nam | Văn minh Đại Việt | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/17-van-minh-dai-viet-lop-10.json` |
| 18 | Chủ đề 3. Một số nền văn minh trên đất nước Việt Nam | Những thành tựu văn hóa, khoa học và nghệ thuật | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/18-nhung-thanh-tuu-van-hoa-khoa-hoc-va-nghe-thuat-lop-10.json` |
| 19 | Chủ đề 4. Văn minh Đông Nam Á thời cổ – trung đại | Cơ sở hình thành văn minh Đông Nam Á | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/19-co-so-hinh-thanh-van-minh-dong-nam-a-lop-10.json` |
| 20 | Chủ đề 4. Văn minh Đông Nam Á thời cổ – trung đại | Văn minh các quốc gia Đông Nam Á | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/20-van-minh-cac-quoc-gia-dong-nam-a-lop-10.json` |
| 21 | Chủ đề 4. Văn minh Đông Nam Á thời cổ – trung đại | Ảnh hưởng của Ấn Độ và Trung Hoa | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/21-anh-huong-cua-an-do-va-trung-hoa-lop-10.json` |
| 22 | Chủ đề 4. Văn minh Đông Nam Á thời cổ – trung đại | Giao lưu và tiếp biến văn hóa | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/22-giao-luu-va-tiep-bien-van-hoa-lop-10.json` |
| 23 | Chủ đề 4. Văn minh Đông Nam Á thời cổ – trung đại | Giá trị của văn minh Đông Nam Á | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/23-gia-tri-cua-van-minh-dong-nam-a-lop-10.json` |
| 24 | Chủ đề 5. Các cuộc cách mạng công nghiệp trong lịch sử thế giới | Cách mạng công nghiệp lần thứ nhất | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/24-cach-mang-cong-nghiep-lan-thu-nhat-lop-10.json` |
| 25 | Chủ đề 5. Các cuộc cách mạng công nghiệp trong lịch sử thế giới | Cách mạng công nghiệp lần thứ hai | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/25-cach-mang-cong-nghiep-lan-thu-hai-lop-10.json` |
| 26 | Chủ đề 5. Các cuộc cách mạng công nghiệp trong lịch sử thế giới | Cách mạng công nghiệp lần thứ ba | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/26-cach-mang-cong-nghiep-lan-thu-ba-lop-10.json` |
| 27 | Chủ đề 5. Các cuộc cách mạng công nghiệp trong lịch sử thế giới | Cách mạng công nghiệp lần thứ tư | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/27-cach-mang-cong-nghiep-lan-thu-tu-lop-10.json` |
| 28 | Chủ đề 5. Các cuộc cách mạng công nghiệp trong lịch sử thế giới | Tác động của các cuộc cách mạng công nghiệp đến kinh tế và xã hội | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/28-tac-dong-cua-cac-cuoc-cach-mang-cong-nghiep-den-kinh-te-va-xa-hoi-lop-10.json` |
| 29 | Chủ đề 6. Cộng đồng các dân tộc Việt Nam | Các dân tộc trong cộng đồng Việt Nam | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/29-cac-dan-toc-trong-cong-dong-viet-nam-lop-10.json` |
| 30 | Chủ đề 6. Cộng đồng các dân tộc Việt Nam | Đời sống kinh tế và văn hóa | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/30-doi-song-kinh-te-va-van-hoa-lop-10.json` |
| 31 | Chủ đề 6. Cộng đồng các dân tộc Việt Nam | Truyền thống đoàn kết dân tộc | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/31-truyen-thong-doan-ket-dan-toc-lop-10.json` |
| 32 | Chủ đề 6. Cộng đồng các dân tộc Việt Nam | Chính sách dân tộc và sự phát triển đất nước | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/32-chinh-sach-dan-toc-va-su-phat-trien-dat-nuoc-lop-10.json` |
| 33 | Chuyên đề học tập (Lớp 10) | Bảo tồn và phát huy giá trị di sản văn hóa Việt Nam | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/33-bao-ton-va-phat-huy-gia-tri-di-san-van-hoa-viet-nam-lop-10.json` |
| 34 | Chuyên đề học tập (Lớp 10) | Nhà nước và pháp luật Việt Nam trong lịch sử | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-10/34-nha-nuoc-va-phap-luat-viet-nam-trong-lich-su-lop-10.json` |

### Lớp 11 (`GRADE_11`)

| STT | Chủ đề / Chuyên đề | Tiêu đề | Trạng thái | Quiz | File |
| :---: | :--- | :--- | :---: | :---: | :--- |
| 1 | Chủ đề 1. Cách mạng tư sản và sự phát triển của chủ nghĩa tư bản | Tiền đề của các cuộc cách mạng tư sản | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-11/01-tien-de-cua-cac-cuoc-cach-mang-tu-san-lop-11.json` |
| 2 | Chủ đề 1. Cách mạng tư sản và sự phát triển của chủ nghĩa tư bản | Cách mạng tư sản Anh | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-11/02-cach-mang-tu-san-anh-lop-11.json` |
| 3 | Chủ đề 1. Cách mạng tư sản và sự phát triển của chủ nghĩa tư bản | Chiến tranh giành độc lập của 13 thuộc địa Anh ở Bắc Mỹ | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-11/03-chien-tranh-gianh-doc-lap-cua-13-thuoc-dia-anh-o-bac-my-lop-11.json` |
| 4 | Chủ đề 1. Cách mạng tư sản và sự phát triển của chủ nghĩa tư bản | Cách mạng tư sản Pháp | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-11/04-cach-mang-tu-san-phap-lop-11.json` |
| 5 | Chủ đề 1. Cách mạng tư sản và sự phát triển của chủ nghĩa tư bản | Sự phát triển của chủ nghĩa tư bản | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-11/05-su-phat-trien-cua-chu-nghia-tu-ban-lop-11.json` |
| 6 | Chủ đề 1. Cách mạng tư sản và sự phát triển của chủ nghĩa tư bản | Chủ nghĩa tư bản từ tự do cạnh tranh đến độc quyền | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-11/06-chu-nghia-tu-ban-tu-tu-do-canh-tranh-den-doc-quyen-lop-11.json` |
| 7 | Chủ đề 1. Cách mạng tư sản và sự phát triển của chủ nghĩa tư bản | Chủ nghĩa tư bản hiện đại | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-11/07-chu-nghia-tu-ban-hien-dai-lop-11.json` |
| 8 | Chủ đề 2. Chủ nghĩa xã hội từ năm 1917 đến nay | Cách mạng tháng Mười Nga năm 1917 | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-11/08-cach-mang-thang-muoi-nga-nam-1917-lop-11.json` |
| 9 | Chủ đề 2. Chủ nghĩa xã hội từ năm 1917 đến nay | Sự ra đời của Liên bang Cộng hòa xã hội chủ nghĩa Xô viết | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-11/09-su-ra-doi-cua-lien-bang-cong-hoa-xa-hoi-chu-nghia-xo-viet-lop-11.json` |
| 10 | Chủ đề 2. Chủ nghĩa xã hội từ năm 1917 đến nay | Sự phát triển của chủ nghĩa xã hội sau Chiến tranh thế giới thứ hai | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-11/10-su-phat-trien-cua-chu-nghia-xa-hoi-sau-chien-tranh-the-gioi-thu-hai-lop-11.json` |
| 11 | Chủ đề 2. Chủ nghĩa xã hội từ năm 1917 đến nay | Chủ nghĩa xã hội ở Đông Âu và châu Á | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/11-chu-nghia-xa-hoi-o-dong-au-va-chau-a-lop-11.json` |
| 12 | Chủ đề 2. Chủ nghĩa xã hội từ năm 1917 đến nay | Sự khủng hoảng và tan rã của mô hình xã hội chủ nghĩa ở Liên Xô và Đông Âu | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/12-su-khung-hoang-va-tan-ra-cua-mo-hinh-xa-hoi-chu-nghia-o-lien-xo-va-dong-au-lop-11.json` |
| 13 | Chủ đề 2. Chủ nghĩa xã hội từ năm 1917 đến nay | Chủ nghĩa xã hội từ năm 1991 đến nay | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/13-chu-nghia-xa-hoi-tu-nam-1991-den-nay-lop-11.json` |
| 14 | Chủ đề 3. Quá trình giành độc lập dân tộc ở Đông Nam Á | Đông Nam Á dưới ách thống trị thực dân | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/14-dong-nam-a-duoi-ach-thong-tri-thuc-dan-lop-11.json` |
| 15 | Chủ đề 3. Quá trình giành độc lập dân tộc ở Đông Nam Á | Phong trào đấu tranh chống thực dân | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/15-phong-trao-dau-tranh-chong-thuc-dan-lop-11.json` |
| 16 | Chủ đề 3. Quá trình giành độc lập dân tộc ở Đông Nam Á | Quá trình giành độc lập của Indonesia | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/16-qua-trinh-gianh-doc-lap-cua-indonesia-lop-11.json` |
| 17 | Chủ đề 3. Quá trình giành độc lập dân tộc ở Đông Nam Á | Quá trình giành độc lập của Philippines | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/17-qua-trinh-gianh-doc-lap-cua-philippines-lop-11.json` |
| 18 | Chủ đề 3. Quá trình giành độc lập dân tộc ở Đông Nam Á | Quá trình giành độc lập của Myanmar và các quốc gia khác | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/18-qua-trinh-gianh-doc-lap-cua-myanmar-va-cac-quoc-gia-khac-lop-11.json` |
| 19 | Chủ đề 3. Quá trình giành độc lập dân tộc ở Đông Nam Á | Sự hình thành các quốc gia độc lập ở Đông Nam Á | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/19-su-hinh-thanh-cac-quoc-gia-doc-lap-o-dong-nam-a-lop-11.json` |
| 20 | Chủ đề 4. Chiến tranh bảo vệ Tổ quốc và giải phóng dân tộc trong lịch sử Việt Nam | Truyền thống đấu tranh bảo vệ đất nước | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/20-truyen-thong-dau-tranh-bao-ve-dat-nuoc-lop-11.json` |
| 21 | Chủ đề 4. Chiến tranh bảo vệ Tổ quốc và giải phóng dân tộc trong lịch sử Việt Nam | Các cuộc kháng chiến thời phong kiến | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/21-cac-cuoc-khang-chien-thoi-phong-kien-lop-11.json` |
| 22 | Chủ đề 4. Chiến tranh bảo vệ Tổ quốc và giải phóng dân tộc trong lịch sử Việt Nam | Kháng chiến chống Tống | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/22-khang-chien-chong-tong-lop-11.json` |
| 23 | Chủ đề 4. Chiến tranh bảo vệ Tổ quốc và giải phóng dân tộc trong lịch sử Việt Nam | Kháng chiến chống Mông – Nguyên | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/23-khang-chien-chong-mong-nguyen-lop-11.json` |
| 24 | Chủ đề 4. Chiến tranh bảo vệ Tổ quốc và giải phóng dân tộc trong lịch sử Việt Nam | Khởi nghĩa Lam Sơn | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/24-khoi-nghia-lam-son-lop-11.json` |
| 25 | Chủ đề 4. Chiến tranh bảo vệ Tổ quốc và giải phóng dân tộc trong lịch sử Việt Nam | Phong trào Tây Sơn | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/25-phong-trao-tay-son-lop-11.json` |
| 26 | Chủ đề 4. Chiến tranh bảo vệ Tổ quốc và giải phóng dân tộc trong lịch sử Việt Nam | Phong trào đấu tranh chống Pháp | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/26-phong-trao-dau-tranh-chong-phap-lop-11.json` |
| 27 | Chủ đề 4. Chiến tranh bảo vệ Tổ quốc và giải phóng dân tộc trong lịch sử Việt Nam | Nghệ thuật quân sự và bài học lịch sử | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/27-nghe-thuat-quan-su-va-bai-hoc-lich-su-lop-11.json` |
| 28 | Chủ đề 5. Những cuộc cải cách lớn trong lịch sử Việt Nam | Cải cách của Hồ Quý Ly | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/28-cai-cach-cua-ho-quy-ly-lop-11.json` |
| 29 | Chủ đề 5. Những cuộc cải cách lớn trong lịch sử Việt Nam | Cải cách của Lê Thánh Tông | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/29-cai-cach-cua-le-thanh-tong-lop-11.json` |
| 30 | Chủ đề 5. Những cuộc cải cách lớn trong lịch sử Việt Nam | Cải cách của Minh Mạng | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/30-cai-cach-cua-minh-mang-lop-11.json` |
| 31 | Chủ đề 5. Những cuộc cải cách lớn trong lịch sử Việt Nam | Bối cảnh, nội dung và kết quả của các cuộc cải cách | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/31-boi-canh-noi-dung-va-ket-qua-cua-cac-cuoc-cai-cach-lop-11.json` |
| 32 | Chủ đề 5. Những cuộc cải cách lớn trong lịch sử Việt Nam | Bài học kinh nghiệm về cải cách đất nước | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/32-bai-hoc-kinh-nghiem-ve-cai-cach-dat-nuoc-lop-11.json` |
| 33 | Chủ đề 6. Lịch sử bảo vệ chủ quyền Việt Nam ở Biển Đông | Vị trí và tầm quan trọng của Biển Đông | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/33-vi-tri-va-tam-quan-trong-cua-bien-dong-lop-11.json` |
| 34 | Chủ đề 6. Lịch sử bảo vệ chủ quyền Việt Nam ở Biển Đông | Quá trình xác lập và thực thi chủ quyền của Việt Nam | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/34-qua-trinh-xac-lap-va-thuc-thi-chu-quyen-cua-viet-nam-lop-11.json` |
| 35 | Chủ đề 6. Lịch sử bảo vệ chủ quyền Việt Nam ở Biển Đông | Hoàng Sa và Trường Sa trong lịch sử | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/35-hoang-sa-va-truong-sa-trong-lich-su-lop-11.json` |
| 36 | Chủ đề 6. Lịch sử bảo vệ chủ quyền Việt Nam ở Biển Đông | Những vấn đề về chủ quyền và quyền lợi hợp pháp | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/36-nhung-van-de-ve-chu-quyen-va-quyen-loi-hop-phap-lop-11.json` |
| 37 | Chủ đề 6. Lịch sử bảo vệ chủ quyền Việt Nam ở Biển Đông | Chủ trương giải quyết tranh chấp bằng biện pháp hòa bình | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/37-chu-truong-giai-quyet-tranh-chap-bang-bien-phap-hoa-binh-lop-11.json` |
| 38 | Chuyên đề học tập (Lớp 11) | Lịch sử nghệ thuật truyền thống Việt Nam | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/38-lich-su-nghe-thuat-truyen-thong-viet-nam-lop-11.json` |
| 39 | Chuyên đề học tập (Lớp 11) | Chiến tranh và hòa bình trong thế kỉ XX | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/39-chien-tranh-va-hoa-binh-trong-the-ki-xx-lop-11.json` |
| 40 | Chuyên đề học tập (Lớp 11) | Danh nhân trong lịch sử Việt Nam | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-11/40-danh-nhan-trong-lich-su-viet-nam-lop-11.json` |

### Lớp 12 (`GRADE_12`)

| STT | Chủ đề / Chuyên đề | Tiêu đề | Trạng thái | Quiz | File |
| :---: | :--- | :--- | :---: | :---: | :--- |
| 1 | Chủ đề 1. Thế giới trong và sau Chiến tranh lạnh | Trật tự thế giới hai cực sau năm 1945 | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-12/01-trat-tu-the-gioi-hai-cuc-sau-nam-1945-lop-12.json` |
| 2 | Chủ đề 1. Thế giới trong và sau Chiến tranh lạnh | Chiến tranh lạnh | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-12/02-chien-tranh-lanh-lop-12.json` |
| 3 | Chủ đề 1. Thế giới trong và sau Chiến tranh lạnh | Sự sụp đổ của trật tự hai cực | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-12/03-su-sup-do-cua-trat-tu-hai-cuc-lop-12.json` |
| 4 | Chủ đề 1. Thế giới trong và sau Chiến tranh lạnh | Trật tự thế giới sau Chiến tranh lạnh | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-12/04-trat-tu-the-gioi-sau-chien-tranh-lanh-lop-12.json` |
| 5 | Chủ đề 1. Thế giới trong và sau Chiến tranh lạnh | Xu thế toàn cầu hóa | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-12/05-xu-the-toan-cau-hoa-lop-12.json` |
| 6 | Chủ đề 1. Thế giới trong và sau Chiến tranh lạnh | Các vấn đề toàn cầu trong thế kỉ XXI | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-12/06-cac-van-de-toan-cau-trong-the-ki-xxi-lop-12.json` |
| 7 | Chủ đề 2. ASEAN – Những chặng đường lịch sử | Bối cảnh thành lập ASEAN | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-12/07-boi-canh-thanh-lap-asean-lop-12.json` |
| 8 | Chủ đề 2. ASEAN – Những chặng đường lịch sử | Quá trình hình thành và phát triển | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-12/08-qua-trinh-hinh-thanh-va-phat-trien-lop-12.json` |
| 9 | Chủ đề 2. ASEAN – Những chặng đường lịch sử | Mở rộng thành viên | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-12/09-mo-rong-thanh-vien-lop-12.json` |
| 10 | Chủ đề 2. ASEAN – Những chặng đường lịch sử | Cộng đồng ASEAN | `PUBLISHED` | 2 câu (`PUBLISHED`) | `lessons/grade-12/10-cong-dong-asean-lop-12.json` |
| 11 | Chủ đề 2. ASEAN – Những chặng đường lịch sử | Vai trò của Việt Nam trong ASEAN | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/11-vai-tro-cua-viet-nam-trong-asean-lop-12.json` |
| 12 | Chủ đề 3. Cách mạng tháng Tám năm 1945 và sự thành lập nước Việt Nam Dân chủ Cộng hòa | Bối cảnh lịch sử | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/12-boi-canh-lich-su-lop-12.json` |
| 13 | Chủ đề 3. Cách mạng tháng Tám năm 1945 và sự thành lập nước Việt Nam Dân chủ Cộng hòa | Công cuộc chuẩn bị cách mạng | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/13-cong-cuoc-chuan-bi-cach-mang-lop-12.json` |
| 14 | Chủ đề 3. Cách mạng tháng Tám năm 1945 và sự thành lập nước Việt Nam Dân chủ Cộng hòa | Diễn biến Cách mạng tháng Tám | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/14-dien-bien-cach-mang-thang-tam-lop-12.json` |
| 15 | Chủ đề 3. Cách mạng tháng Tám năm 1945 và sự thành lập nước Việt Nam Dân chủ Cộng hòa | Sự ra đời của nước Việt Nam Dân chủ Cộng hòa | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/15-su-ra-doi-cua-nuoc-viet-nam-dan-chu-cong-hoa-lop-12.json` |
| 16 | Chủ đề 3. Cách mạng tháng Tám năm 1945 và sự thành lập nước Việt Nam Dân chủ Cộng hòa | Ý nghĩa lịch sử và bài học kinh nghiệm | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/16-y-nghia-lich-su-va-bai-hoc-kinh-nghiem-lop-12.json` |
| 17 | Chủ đề 4. Việt Nam trong các cuộc kháng chiến bảo vệ Tổ quốc từ năm 1945 đến nay | Kháng chiến chống thực dân Pháp (1945–1954) | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/17-khang-chien-chong-thuc-dan-phap-1945-1954-lop-12.json` |
| 18 | Chủ đề 4. Việt Nam trong các cuộc kháng chiến bảo vệ Tổ quốc từ năm 1945 đến nay | Kháng chiến chống Mỹ (1954–1975) | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/18-khang-chien-chong-my-1954-1975-lop-12.json` |
| 19 | Chủ đề 4. Việt Nam trong các cuộc kháng chiến bảo vệ Tổ quốc từ năm 1945 đến nay | Đại thắng mùa Xuân năm 1975 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/19-dai-thang-mua-xuan-nam-1975-lop-12.json` |
| 20 | Chủ đề 4. Việt Nam trong các cuộc kháng chiến bảo vệ Tổ quốc từ năm 1945 đến nay | Bảo vệ Tổ quốc sau năm 1975 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/20-bao-ve-to-quoc-sau-nam-1975-lop-12.json` |
| 21 | Chủ đề 4. Việt Nam trong các cuộc kháng chiến bảo vệ Tổ quốc từ năm 1945 đến nay | Bài học về quốc phòng và bảo vệ chủ quyền | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/21-bai-hoc-ve-quoc-phong-va-bao-ve-chu-quyen-lop-12.json` |
| 22 | Chủ đề 5. Công cuộc Đổi mới ở Việt Nam từ năm 1986 đến nay | Bối cảnh trước Đổi mới | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/22-boi-canh-truoc-doi-moi-lop-12.json` |
| 23 | Chủ đề 5. Công cuộc Đổi mới ở Việt Nam từ năm 1986 đến nay | Đường lối Đổi mới năm 1986 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/23-duong-loi-doi-moi-nam-1986-lop-12.json` |
| 24 | Chủ đề 5. Công cuộc Đổi mới ở Việt Nam từ năm 1986 đến nay | Đổi mới kinh tế | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/24-doi-moi-kinh-te-lop-12.json` |
| 25 | Chủ đề 5. Công cuộc Đổi mới ở Việt Nam từ năm 1986 đến nay | Đổi mới chính trị và xã hội | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/25-doi-moi-chinh-tri-va-xa-hoi-lop-12.json` |
| 26 | Chủ đề 5. Công cuộc Đổi mới ở Việt Nam từ năm 1986 đến nay | Những thành tựu nổi bật | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/26-nhung-thanh-tuu-noi-bat-lop-12.json` |
| 27 | Chủ đề 5. Công cuộc Đổi mới ở Việt Nam từ năm 1986 đến nay | Những hạn chế và thách thức | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/27-nhung-han-che-va-thach-thuc-lop-12.json` |
| 28 | Chủ đề 5. Công cuộc Đổi mới ở Việt Nam từ năm 1986 đến nay | Việt Nam trong thời kì hội nhập quốc tế | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/28-viet-nam-trong-thoi-ki-hoi-nhap-quoc-te-lop-12.json` |
| 29 | Chủ đề 6. Lịch sử đối ngoại Việt Nam thời cận – hiện đại | Hoạt động đối ngoại thời phong kiến | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/29-hoat-dong-doi-ngoai-thoi-phong-kien-lop-12.json` |
| 30 | Chủ đề 6. Lịch sử đối ngoại Việt Nam thời cận – hiện đại | Đối ngoại Việt Nam từ năm 1858 đến năm 1945 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/30-doi-ngoai-viet-nam-tu-nam-1858-den-nam-1945-lop-12.json` |
| 31 | Chủ đề 6. Lịch sử đối ngoại Việt Nam thời cận – hiện đại | Đối ngoại Việt Nam từ năm 1945 đến năm 1975 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/31-doi-ngoai-viet-nam-tu-nam-1945-den-nam-1975-lop-12.json` |
| 32 | Chủ đề 6. Lịch sử đối ngoại Việt Nam thời cận – hiện đại | Đối ngoại Việt Nam từ năm 1975 đến năm 1986 | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/32-doi-ngoai-viet-nam-tu-nam-1975-den-nam-1986-lop-12.json` |
| 33 | Chủ đề 6. Lịch sử đối ngoại Việt Nam thời cận – hiện đại | Đối ngoại Việt Nam từ năm 1986 đến nay | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/33-doi-ngoai-viet-nam-tu-nam-1986-den-nay-lop-12.json` |
| 34 | Chủ đề 7. Hồ Chí Minh trong lịch sử Việt Nam | Bối cảnh Việt Nam cuối thế kỉ XIX – đầu thế kỉ XX | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/34-boi-canh-viet-nam-cuoi-the-ki-xix-dau-the-ki-xx-lop-12.json` |
| 35 | Chủ đề 7. Hồ Chí Minh trong lịch sử Việt Nam | Quá trình tìm đường cứu nước | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/35-qua-trinh-tim-duong-cuu-nuoc-lop-12.json` |
| 36 | Chủ đề 7. Hồ Chí Minh trong lịch sử Việt Nam | Vai trò trong quá trình thành lập Đảng | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/36-vai-tro-trong-qua-trinh-thanh-lap-dang-lop-12.json` |
| 37 | Chủ đề 7. Hồ Chí Minh trong lịch sử Việt Nam | Vai trò trong Cách mạng tháng Tám | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/37-vai-tro-trong-cach-mang-thang-tam-lop-12.json` |
| 38 | Chủ đề 7. Hồ Chí Minh trong lịch sử Việt Nam | Vai trò trong sự nghiệp xây dựng và bảo vệ đất nước | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/38-vai-tro-trong-su-nghiep-xay-dung-va-bao-ve-dat-nuoc-lop-12.json` |
| 39 | Chủ đề 7. Hồ Chí Minh trong lịch sử Việt Nam | Di sản và giá trị lịch sử | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/39-di-san-va-gia-tri-lich-su-lop-12.json` |
| 40 | Chuyên đề học tập (Lớp 12) | Lịch sử tín ngưỡng và tôn giáo ở Việt Nam | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/40-lich-su-tin-nguong-va-ton-giao-o-viet-nam-lop-12.json` |
| 41 | Chuyên đề học tập (Lớp 12) | Nhật Bản: Hành trình lịch sử từ năm 1945 đến nay | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/41-nhat-ban-hanh-trinh-lich-su-tu-nam-1945-den-nay-lop-12.json` |
| 42 | Chuyên đề học tập (Lớp 12) | Quá trình hội nhập quốc tế của Việt Nam | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/42-qua-trinh-hoi-nhap-quoc-te-cua-viet-nam-lop-12.json` |
| 43 | Chuyên đề học tập (Lớp 12) | Mỗi khối lớp có chương trình và danh sách chương/chủ đề riêng. | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/43-moi-khoi-lop-co-chuong-trinh-va-danh-sach-chuong-chu-de-rieng-lop-12.json` |
| 44 | Chuyên đề học tập (Lớp 12) | Mỗi chương/chủ đề bao gồm nhiều bài học cụ thể. | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/44-moi-chuong-chu-de-bao-gom-nhieu-bai-hoc-cu-the-lop-12.json` |
| 45 | Chuyên đề học tập (Lớp 12) | Mỗi bài học có thể liên kết linh hoạt với nhiều bài kiểm tra hoặc bộ câu hỏi ôn tập. | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/45-moi-bai-hoc-co-the-lien-ket-linh-hoat-voi-nhieu-bai-kiem-tra-hoac-bo-cau-hoi-on-tap-lop-12.json` |
| 46 | Chuyên đề học tập (Lớp 12) | Phân biệt rõ ràng nội dung cốt lõi trong chương trình với nội dung kiến thức mở rộng. | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/46-phan-biet-ro-rang-noi-dung-cot-loi-trong-chuong-trinh-voi-noi-dung-kien-thuc-mo-rong-lop-12.json` |
| 47 | Chuyên đề học tập (Lớp 12) | Mỗi bài học cần gắn kèm nguồn tham khảo và thông tin căn cứ chương trình tương ứng. | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/47-moi-bai-hoc-can-gan-kem-nguon-tham-khao-va-thong-tin-can-cu-chuong-trinh-tuong-ung-lop-12.json` |
| 48 | Chuyên đề học tập (Lớp 12) | Không ép buộc nội dung của một bộ sách giáo khoa cụ thể thành chương trình chung cho tất cả các bộ sách. | `DRAFT` | 2 câu (`DRAFT`) | `lessons/grade-12/48-khong-ep-buoc-noi-dung-cua-mot-bo-sach-giao-khoa-cu-the-thanh-chuong-trinh-chung-cho-tat-ca-cac-bo-sach-lop-12.json` |
