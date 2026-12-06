import type { Prisma, PrismaClient } from '../../src/generated/prisma/client.js';

const SCENES = [
  { endYear: -179, title: 'Buổi đầu dựng nước', color: '#718b67', image: null },
  { endYear: 938, title: 'Thời kỳ đấu tranh tự chủ', color: '#547c83', image: '/history/illustrations/giao-chau-that-hung-567a2d1fc163-full.webp' },
  { endYear: 1009, title: 'Khôi phục độc lập', color: '#527b69', image: null },
  { endYear: 1400, title: 'Đại Việt thời Lý – Trần', color: '#8b7951', image: '/history/card-candidates/hoang-thanh-thang-long-6ad7d6cc639d-full.webp' },
  { endYear: 1527, title: 'Đại Việt thời Lê sơ', color: '#8e7855', image: '/history/illustrations/hau-le-trieu-hoang-de-le-so-a8c0172282c7-full.webp' },
  { endYear: 1802, title: 'Thời kỳ phân tranh và Tây Sơn', color: '#9c6550', image: null },
  { endYear: 1887, title: 'Kinh đô và triều Nguyễn', color: '#92734c', image: '/history/illustrations/hoang-thanh-noi-hue-khoang-nam-1909-huong-nam-o-tren-5b6bb99928fb-full.webp' },
  { endYear: 1945, title: 'Việt Nam thời thuộc địa', color: '#77766d', image: '/history/illustrations/nam-dinh-1891-bb67db14ab77-full.webp' },
  { endYear: 1976, title: 'Độc lập và thống nhất', color: '#56786a', image: null },
  { endYear: 9999, title: 'Đổi mới và hội nhập', color: '#547e91', image: null },
];

// Map Atlas character names to official HistoricalCharacter slug + portrait URL
const ATLAS_CHARACTERS: Array<{ name: string; slug: string; avatar: string | null }> = [
  { name: 'Phan Bội Châu', slug: 'phan-boi-chau', avatar: '/history/card-candidates/phan-boi-chau-13aa916c3cb0-full.webp' },
  { name: 'Trịnh Kiểm', slug: 'trinh-kiem', avatar: '/history/card-candidates/trinh-kiem-3b1e681f3634-full.webp' },
  { name: 'Lý Bí', slug: 'ly-bi', avatar: '/history/card-candidates/ly-bi-18d76f3bf4b2-full.webp' },
  { name: 'Đinh Bộ Lĩnh', slug: 'dinh-bo-linh', avatar: '/history/card-candidates/dinh-bo-linh-59d86e0a4376-full.webp' },
  { name: 'Gia Long', slug: 'gia-long', avatar: '/history/card-candidates/gia-long-8c20b89002ec-full.webp' },
  { name: 'Hồ Chí Minh', slug: 'ho-chi-minh', avatar: '/history/card-candidates/ho-chi-minh-96611d55efa7-full.webp' },
  { name: 'An Dương Vương', slug: 'an-duong-vuong', avatar: '/history/card-candidates/an-duong-vuong-afb7630a298b-full.webp' },
  { name: 'Chu Văn An', slug: 'chu-van-an', avatar: '/history/card-candidates/chu-van-an-469af7017b98-full.webp' },
  { name: 'Lý Công Uẩn', slug: 'ly-cong-uan', avatar: '/history/card-candidates/ly-cong-uan-dd5db27939f0-full.webp' },
  { name: 'Nguyễn Trãi', slug: 'nguyen-trai', avatar: '/history/card-candidates/nguyen-trai-a583f6565707-full.webp' },
  { name: 'Các vua Hùng', slug: 'cac-vua-hung', avatar: '/history/card-candidates/vua-hung-6ed0153429ca-full.webp' },
  { name: 'Trưng Trắc', slug: 'trung-trac', avatar: '/history/card-candidates/trung-trac-2ffe423cb5e4-full.webp' },
  { name: 'Triệu Quang Phục', slug: 'trieu-quang-phuc', avatar: '/history/card-candidates/trieu-quang-phuc-4ff9167f52fe-full.webp' },
  { name: 'Trần Nhân Tông', slug: 'tran-nhan-tong', avatar: '/history/card-candidates/tran-nhan-tong-89251bb322a9-full.webp' },
  { name: 'Phan Châu Trinh', slug: 'phan-chau-trinh', avatar: '/history/card-candidates/phan-chau-trinh-ca8d5d01a040-full.webp' },
  { name: 'Trưng Nhị', slug: 'trung-nhi', avatar: '/history/card-candidates/trung-nhi-0b813028c579-full.webp' },
  { name: 'Lê Thánh Tông', slug: 'le-thanh-tong', avatar: '/history/card-candidates/le-thanh-tong-947a72585084-full.webp' },
  { name: 'Lê Trang Tông', slug: 'le-trang-tong', avatar: '/history/card-candidates/le-trang-tong-cf8fe6314567-full.webp' },
  { name: 'Võ Nguyên Giáp', slug: 'vo-nguyen-giap', avatar: '/history/card-candidates/vo-nguyen-giap-5c6e192976bf-full.webp' },
  { name: 'Hồ Quý Ly', slug: 'ho-quy-ly', avatar: '/history/card-candidates/ho-quy-ly-8f7277307a99-full.webp' },
  { name: 'Minh Mạng', slug: 'minh-mang', avatar: '/history/card-candidates/vua-minh-mang-09385980552d-full.webp' },
  { name: 'Nguyễn Thị Định', slug: 'nguyen-thi-dinh', avatar: '/history/card-candidates/nguyen-thi-dinh-c23946c25466-full.webp' },
  { name: 'Hàm Nghi', slug: 'ham-nghi', avatar: '/history/card-candidates/vua-ham-nghi-a158c23f2ea8-full.webp' },
  { name: 'Hoàng Hoa Thám', slug: 'hoang-hoa-tham', avatar: '/history/card-candidates/hoang-hoa-tham-322aa1204309-full.webp' },
  { name: 'Ngô Quyền', slug: 'ngo-quyen', avatar: '/history/card-candidates/ngo-quyen-21322268cd6e-full.webp' },
  { name: 'Nguyễn Hoàng', slug: 'nguyen-hoang', avatar: '/history/card-candidates/nguyen-hoang-ab4dd9f394d7-full.webp' },
  { name: 'Lê Lợi', slug: 'le-loi', avatar: '/history/card-candidates/le-loi-9e3ea496a0ad-full.webp' },
  { name: 'Mạc Đăng Dung', slug: 'mac-dang-dung', avatar: '/history/card-candidates/mac-dang-dung-7308c0c5778f-full.webp' },
  { name: 'Trần Hưng Đạo', slug: 'tran-hung-dao', avatar: '/history/card-candidates/tran-hung-dao-8a69ce2bfea2-full.webp' },
  { name: 'Nguyễn Nhạc', slug: 'nguyen-nhac', avatar: '/history/card-candidates/nguyen-nhac-5f4d60c0046f-full.webp' },
  { name: 'Bảo Đại', slug: 'bao-dai', avatar: '/history/card-candidates/bao-dai-21476774d647-full.webp' },
  { name: 'Quang Trung', slug: 'quang-trung-nguyen-hue', avatar: '/history/card-candidates/quang-trung-0cdd31df08ca-full.webp' },
  { name: 'Lý Thường Kiệt', slug: 'ly-thuong-kiet', avatar: '/history/card-candidates/ly-thuong-kiet-c8074a8a7cbe-full.webp' },
  { name: 'Lê Hoàn', slug: 'le-hoan', avatar: '/history/card-candidates/le-hoan-le-dai-hanh-19854c866b4c-full.webp' },
];

const ENTRY_PERIOD_SLUGS: Record<string, string> = {
  'Văn Lang – Âu Lạc': 'thoi-ky-hung-vuong',
  'Bắc thuộc': 'bac-thuoc-va-dau-tranh-gianh-doc-lap',
  'Nhà Ngô': 'trieu-ngo-dinh-tien-le',
  'Nhà Đinh': 'trieu-ngo-dinh-tien-le',
  'Tiền Lê': 'trieu-ngo-dinh-tien-le',
  'Nhà Lý': 'trieu-ly',
  'Nhà Trần': 'trieu-tran',
  'Nhà Hồ': 'nha-ho-va-khang-chien-chong-minh',
  'Lê sơ': 'trieu-le-so',
  'Nhà Nguyễn': 'trieu-nguyen',
  'Thời thuộc địa': 'thoi-ky-phap-thuoc',
  'Kháng chiến chống Pháp': 'viet-nam-1945-1954',
  'Kháng chiến chống Mỹ': 'khang-chien-chong-my-period',
  'Đổi mới và hội nhập': 'viet-nam-tu-1975-den-nay',
};

const ENTRY_EVENT_SLUGS: Record<string, string> = {
  'Khởi nghĩa Hai Bà Trưng40': 'khoi-nghia-hai-ba-trung',
  'Chiến thắng Bạch Đằng938': 'chien-thang-bach-dang-938',
  'Dời đô về Thăng Long1010': 'doi-do-ve-thang-long',
  'Khởi nghĩa Lam Sơn1418': 'khoi-nghia-lam-son',
  'Đại thắng Ngọc Hồi – Đống Đa1789': 'tran-ngoc-hoi-dong-da',
  'Thành lập Đảng Cộng sản Việt Nam1930': 'thanh-lap-dang-cong-san-viet-nam',
  'Tuyên ngôn Độc lập1945': 'tuyen-ngon-doc-lap-1945',
  'Chiến thắng Điện Biên Phủ1954': 'chien-dich-dien-bien-phu',
  'Hiệp định Paris1973': 'hiep-dinh-paris-1973',
  'Thống nhất đất nước1975': 'dai-thang-mua-xuan-1975',
  'Đổi mới1986': 'cong-cuoc-doi-moi-1986',
  'Gia nhập ASEAN1995': 'viet-nam-gia-nhap-asean-1995',
};

const EVENT_ART: Record<string, string> = {
  'Khởi nghĩa Hai Bà Trưng40': '/history/illustrations/hai-ba-trung-393ba62f4c61-full.webp',
  'Khởi nghĩa Bà Triệu248': '/history/illustrations/khoi-nghia-ba-trieu-65b7e6f6450f-full.webp',
  'Chiến thắng Bạch Đằng938': '/history/illustrations/ngo-quyen-11ba6877b600-full.webp',
  'Dời đô về Thăng Long1010': '/history/illustrations/chieu-doi-do-64c66ba6c971-full.webp',
  'Khởi nghĩa Lam Sơn1418': '/history/illustrations/le-loi-d153bb52bad4-full.webp',
  'Đại thắng Ngọc Hồi – Đống Đa1789': '/history/illustrations/nguyen-hue-b3ce6874f9dc-full.webp',
};

const ANCIENT_ENTRIES = [
  { name: 'Văn Lang – Âu Lạc', startYear: -700, endYear: -179, lane: 0, role: 'Thời kỳ', description: 'Niên đại dựng nước chỉ mang tính quy ước minh họa.', people: ['Các vua Hùng', 'An Dương Vương'] },
  { name: 'Bắc thuộc', startYear: -179, endYear: 938, lane: 1, role: 'Thời kỳ', description: 'Các thời kỳ Bắc thuộc xen kẽ những giai đoạn tự chủ.', people: [] },
  { name: 'Hai Bà Trưng', startYear: 40, endYear: 43, lane: 0, role: 'Khởi nghĩa', description: 'Khởi nghĩa và chính quyền tự chủ.', people: ['Trưng Trắc', 'Trưng Nhị'] },
  { name: 'Vạn Xuân', startYear: 544, endYear: 602, lane: 0, role: 'Triều đại', description: 'Nhà nước do Lý Bí thành lập.', people: ['Lý Bí', 'Triệu Quang Phục'] },
  { name: 'Nhà Ngô', startYear: 939, endYear: 965, lane: 0, role: 'Triều đại', description: 'Khôi phục nền độc lập.', people: ['Ngô Quyền'] },
  { name: 'Nhà Đinh', startYear: 968, endYear: 980, lane: 0, role: 'Triều đại', description: 'Thống nhất đất nước.', people: ['Đinh Bộ Lĩnh'] },
  { name: 'Tiền Lê', startYear: 980, endYear: 1009, lane: 0, role: 'Triều đại', description: 'Bảo vệ quốc gia độc lập.', people: ['Lê Hoàn'] },
  { name: 'Nhà Lý', startYear: 1009, endYear: 1225, lane: 0, role: 'Triều đại', description: 'Xây dựng Thăng Long.', people: ['Lý Công Uẩn', 'Lý Thường Kiệt'] },
  { name: 'Nhà Trần', startYear: 1225, endYear: 1400, lane: 0, role: 'Triều đại', description: 'Ba lần kháng chiến chống Mông – Nguyên.', people: ['Trần Hưng Đạo', 'Trần Nhân Tông', 'Chu Văn An'] },
  { name: 'Nhà Hồ', startYear: 1400, endYear: 1407, lane: 0, role: 'Triều đại', description: 'Giai đoạn cải cách và biến động.', people: ['Hồ Quý Ly'] },
  { name: 'Minh thuộc', startYear: 1407, endYear: 1427, lane: 1, role: 'Thời kỳ', description: 'Thời kỳ đô hộ của nhà Minh.', people: [] },
  { name: 'Lam Sơn', startYear: 1418, endYear: 1427, lane: 2, role: 'Khởi nghĩa', description: 'Khởi nghĩa giành độc lập.', people: ['Lê Lợi', 'Nguyễn Trãi'] },
  { name: 'Lê sơ', startYear: 1428, endYear: 1527, lane: 0, role: 'Triều đại', description: 'Khôi phục và phát triển Đại Việt.', people: ['Lê Lợi', 'Lê Thánh Tông'] },
  { name: 'Nhà Mạc', startYear: 1527, endYear: 1592, lane: 1, role: 'Triều đại', description: 'Giai đoạn triều đình nhà Mạc tại Thăng Long.', people: ['Mạc Đăng Dung'] },
  { name: 'Lê Trung Hưng', startYear: 1533, endYear: 1789, lane: 0, role: 'Triều đại', description: 'Triều Lê được khôi phục.', people: ['Lê Trang Tông'] },
  { name: 'Chúa Trịnh', startYear: 1545, endYear: 1787, lane: 2, role: 'Chính quyền', description: 'Chính quyền chúa Trịnh ở Đàng Ngoài.', people: ['Trịnh Kiểm'] },
  { name: 'Chúa Nguyễn', startYear: 1558, endYear: 1777, lane: 3, role: 'Chính quyền', description: 'Chính quyền chúa Nguyễn ở Đàng Trong.', people: ['Nguyễn Hoàng'] },
  { name: 'Tây Sơn', startYear: 1778, endYear: 1802, lane: 1, role: 'Triều đại', description: 'Triều đại Tây Sơn.', people: ['Nguyễn Nhạc', 'Quang Trung'] },
  { name: 'Nhà Nguyễn', startYear: 1802, endYear: 1945, lane: 0, role: 'Triều đại', description: 'Triều đại quân chủ cuối cùng.', people: ['Gia Long', 'Minh Mạng', 'Hàm Nghi', 'Bảo Đại'] },
];

const MODERN_ENTRIES = [
  { name: 'Thời thuộc địa', startYear: 1887, endYear: 1945, lane: 0, role: 'Thời kỳ', description: 'Giai đoạn Liên bang Đông Dương và đấu tranh độc lập.', people: ['Phan Bội Châu', 'Phan Châu Trinh', 'Hoàng Hoa Thám'] },
  { name: 'Việt Nam Dân chủ Cộng hòa', startYear: 1945, endYear: 1976, lane: 0, role: 'Nhà nước', description: 'Thành lập năm 1945.', people: ['Hồ Chí Minh', 'Võ Nguyên Giáp', 'Phạm Văn Đồng'] },
  { name: 'Việt Nam Cộng hòa', startYear: 1955, endYear: 1975, lane: 1, role: 'Nhà nước', description: 'Chính thể tại miền Nam trong giai đoạn đất nước chia cắt.', people: ['Ngô Đình Diệm', 'Nguyễn Văn Thiệu'] },
  { name: 'Kháng chiến chống Pháp', startYear: 1945, endYear: 1954, lane: 2, role: 'Thời kỳ', description: 'Kháng chiến bảo vệ độc lập.', people: ['Võ Nguyên Giáp'] },
  { name: 'Kháng chiến chống Mỹ', startYear: 1954, endYear: 1975, lane: 2, role: 'Thời kỳ', description: 'Đấu tranh thống nhất đất nước.', people: ['Lê Duẩn', 'Nguyễn Thị Định'] },
  { name: 'Cộng hòa xã hội chủ nghĩa Việt Nam', startYear: 1976, endYear: 2026, lane: 0, role: 'Nhà nước', description: 'Thống nhất về mặt nhà nước từ năm 1976.', people: [] },
  { name: 'Đổi mới và hội nhập', startYear: 1986, endYear: 2026, lane: 2, role: 'Thời kỳ', description: 'Đổi mới kinh tế và hội nhập quốc tế.', people: ['Nguyễn Văn Linh'] },
];

const EVENT_ENTRIES: Array<[string, number]> = [
  ['Khởi nghĩa Hai Bà Trưng', 40],
  ['Khởi nghĩa Bà Triệu', 248],
  ['Thành lập Vạn Xuân', 544],
  ['Chiến thắng Bạch Đằng', 938],
  ['Thống nhất đất nước', 968],
  ['Dời đô về Thăng Long', 1010],
  ['Xây dựng Văn Miếu', 1070],
  ['Kháng chiến Mông – Nguyên lần thứ nhất', 1258],
  ['Chiến thắng Bạch Đằng', 1288],
  ['Khởi nghĩa Lam Sơn', 1418],
  ['Bình Ngô đại cáo', 1428],
  ['Đại thắng Ngọc Hồi – Đống Đa', 1789],
  ['Pháp xâm lược Đà Nẵng', 1858],
  ['Thành lập Đảng Cộng sản Việt Nam', 1930],
  ['Tuyên ngôn Độc lập', 1945],
  ['Chiến thắng Điện Biên Phủ', 1954],
  ['Hiệp định Paris', 1973],
  ['Thống nhất đất nước', 1975],
  ['Thống nhất về mặt nhà nước', 1976],
  ['Đổi mới', 1986],
  ['Gia nhập ASEAN', 1995],
  ['Gia nhập WTO', 2007],
];

const RELATIONS = [
  { fromName: 'Trưng Trắc', toName: 'Trưng Nhị', kind: 'family', label: 'Chị em' },
  { fromName: 'Lý Bí', toName: 'Triệu Quang Phục', kind: 'service', label: 'Tướng lĩnh tiếp tục kháng chiến' },
  { fromName: 'Lê Lợi', toName: 'Nguyễn Trãi', kind: 'service', label: 'Lãnh tụ và mưu sĩ khởi nghĩa Lam Sơn' },
  { fromName: 'Nguyễn Nhạc', toName: 'Quang Trung', kind: 'family', label: 'Anh em' },
  { fromName: 'Gia Long', toName: 'Minh Mạng', kind: 'succession', label: 'Cha truyền ngôi cho con' },
  { fromName: 'Hồ Chí Minh', toName: 'Võ Nguyên Giáp', kind: 'event', label: 'Cùng lãnh đạo cuộc đấu tranh giành và bảo vệ độc lập' },
];

type FamilyNode = { name: string; title: string; years: string; children?: FamilyNode[] };
const node = (name: string, title: string, years: string, children?: FamilyNode[]): FamilyNode => ({
  name,
  title,
  years,
  ...(children ? { children } : {}),
});

const FAMILY_TREES = [
  {
    slug: 'pha-he-nha-nguyen',
    title: 'Phả hệ chọn lọc nhà Nguyễn',
    matchPeople: ['Gia Long', 'Minh Mạng', 'Hàm Nghi', 'Bảo Đại'],
    root: node('Gia Long', 'Hoàng đế', '1762–1820', [
      node('Minh Mạng', 'Hoàng đế', '1791–1841', [
        node('Thiệu Trị', 'Hoàng đế', '1807–1847', [
          node('Tự Đức', 'Hoàng đế', '1829–1883'),
          node('Hồng Cai', 'Kiên Thái Vương', '1845–1876', [
            node('Đồng Khánh', 'Hoàng đế', '1864–1889', [
              node('Khải Định', 'Hoàng đế', '1885–1925', [
                node('Bảo Đại', 'Hoàng đế', '1913–1997'),
              ]),
            ]),
            node('Hàm Nghi', 'Hoàng đế', '1871–1944'),
          ]),
        ]),
      ]),
      node('Nguyễn Phúc Cảnh', 'Hoàng thái tử', '1780–1801'),
    ]),
  },
  {
    slug: 'pha-he-nha-tran',
    title: 'Phả hệ chọn lọc nhà Trần',
    matchPeople: ['Trần Nhân Tông', 'Trần Hưng Đạo'],
    root: node('Trần Thừa', 'Thượng hoàng', '1184–1234', [
      node('Trần Liễu', 'An Sinh Vương', '1211–1251', [
        node('Trần Hưng Đạo', 'Quốc công Tiết chế', '1228?–1300'),
      ]),
      node('Trần Thái Tông', 'Hoàng đế', '1218–1277', [
        node('Trần Thánh Tông', 'Hoàng đế', '1240–1290', [
          node('Trần Nhân Tông', 'Hoàng đế', '1258–1308'),
        ]),
      ]),
    ]),
  },
];

export async function seedAtlas(prisma: PrismaClient) {
  console.log('  Seeding Historical Atlas data & linking taxonomy...');

  // 1. Ensure all Atlas characters exist in HistoricalCharacter with avatar
  const characterByName = new Map<string, string>();
  for (const c of ATLAS_CHARACTERS) {
    const existing = await prisma.historicalCharacter.findUnique({
      where: { slug: c.slug },
      select: { id: true, name: true, avatar: true },
    });
    const record = existing
      ? await prisma.historicalCharacter.update({
          where: { id: existing.id },
          data: existing.avatar ? {} : { avatar: c.avatar },
          select: { id: true, name: true },
        })
      : await prisma.historicalCharacter.create({
          data: { name: c.name, slug: c.slug, avatar: c.avatar, status: 'ACTIVE' },
          select: { id: true, name: true },
        });
    characterByName.set(c.name, record.id);
    characterByName.set(record.name, record.id);
  }

  // 2. Lookup Periods and Events (and attach EVENT_ART image if missing)
  const periods = await prisma.historicalPeriod.findMany({ select: { id: true, slug: true } });
  const periodBySlug = new Map(periods.map((p) => [p.slug, p.id]));

  const events = await prisma.historicalEvent.findMany({
    select: { id: true, slug: true, image: true },
  });
  const eventBySlug = new Map(events.map((e) => [e.slug, e]));

  for (const [key, slug] of Object.entries(ENTRY_EVENT_SLUGS)) {
    const ev = eventBySlug.get(slug);
    const art = EVENT_ART[key];
    if (ev && !ev.image && art) {
      await prisma.historicalEvent.update({ where: { id: ev.id }, data: { image: art } });
    }
  }

  // 3. Scenes
  for (const [index, s] of SCENES.entries()) {
    await prisma.atlasScene.upsert({
      where: { endYear: s.endYear },
      update: { title: s.title, color: s.color, image: s.image, displayOrder: index },
      create: { ...s, displayOrder: index },
    });
  }

  // 4. Entries + FK links (periodId, eventId, AtlasEntryCharacter)
  const allEntries = [
    ...ANCIENT_ENTRIES.map((e, i) => ({ ...e, mode: 'ancient', image: null as string | null, displayOrder: i })),
    ...MODERN_ENTRIES.map((e, i) => ({ ...e, mode: 'modern', image: null as string | null, displayOrder: i })),
    ...EVENT_ENTRIES.map(([name, year], i) => ({
      mode: 'events',
      name,
      startYear: year,
      endYear: year,
      lane: i % 3,
      role: 'Sự kiện',
      description: 'Dấu mốc lịch sử chọn lọc.',
      people: [] as string[],
      image: EVENT_ART[`${name}${year}`] ?? null,
      displayOrder: i,
    })),
  ];

  for (const e of allEntries) {
    const periodSlug = ENTRY_PERIOD_SLUGS[e.name];
    const eventSlug = ENTRY_EVENT_SLUGS[`${e.name}${e.startYear}`];
    const periodId = periodSlug ? (periodBySlug.get(periodSlug) ?? null) : null;
    const eventId = eventSlug ? (eventBySlug.get(eventSlug)?.id ?? null) : null;

    const linkedCharIds: string[] = [];
    const unlinkedPeople: string[] = [];
    for (const pName of e.people) {
      const charId = characterByName.get(pName);
      if (charId) linkedCharIds.push(charId);
      else unlinkedPeople.push(pName);
    }

    const entry = await prisma.atlasEntry.upsert({
      where: { mode_name_startYear: { mode: e.mode, name: e.name, startYear: e.startYear } },
      update: {
        endYear: e.endYear,
        lane: e.lane,
        role: e.role,
        description: e.description,
        people: unlinkedPeople,
        periodId,
        eventId,
        image: e.image,
        displayOrder: e.displayOrder,
      },
      create: {
        mode: e.mode,
        name: e.name,
        startYear: e.startYear,
        endYear: e.endYear,
        lane: e.lane,
        role: e.role,
        description: e.description,
        people: unlinkedPeople,
        periodId,
        eventId,
        image: e.image,
        displayOrder: e.displayOrder,
      },
    });

    await prisma.atlasEntryCharacter.deleteMany({ where: { entryId: entry.id } });
    if (linkedCharIds.length > 0) {
      await prisma.atlasEntryCharacter.createMany({
        data: linkedCharIds.map((characterId, idx) => ({
          entryId: entry.id,
          characterId,
          displayOrder: idx,
        })),
        skipDuplicates: true,
      });
    }
  }

  // 5. Relations + FK links (fromCharacterId, toCharacterId)
  for (const [index, r] of RELATIONS.entries()) {
    const fromCharacterId = characterByName.get(r.fromName) ?? null;
    const toCharacterId = characterByName.get(r.toName) ?? null;
    await prisma.atlasRelation.upsert({
      where: { fromName_toName_kind: { fromName: r.fromName, toName: r.toName, kind: r.kind } },
      update: { label: r.label, fromCharacterId, toCharacterId, displayOrder: index },
      create: { ...r, fromCharacterId, toCharacterId, displayOrder: index },
    });
  }

  // 6. Family trees
  for (const [index, t] of FAMILY_TREES.entries()) {
    await prisma.atlasFamilyTree.upsert({
      where: { slug: t.slug },
      update: {
        title: t.title,
        matchPeople: t.matchPeople,
        root: t.root as unknown as Prisma.InputJsonValue,
        displayOrder: index,
      },
      create: {
        slug: t.slug,
        title: t.title,
        matchPeople: t.matchPeople,
        root: t.root as unknown as Prisma.InputJsonValue,
        displayOrder: index,
      },
    });
  }

  console.log(
    `  ✓ Atlas seed done (${SCENES.length} scenes, ${allEntries.length} entries, ${ATLAS_CHARACTERS.length} characters linked, ${RELATIONS.length} relations, ${FAMILY_TREES.length} family trees)`,
  );
}
