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

const EVENT_ART: Record<string, string> = {
  'Khởi nghĩa Hai Bà Trưng40': '/history/illustrations/hai-ba-trung-393ba62f4c61-full.webp',
  'Khởi nghĩa Bà Triệu248': '/history/illustrations/khoi-nghia-ba-trieu-65b7e6f6450f-full.webp',
  'Chiến thắng Bạch Đằng938': '/history/illustrations/ngo-quyen-11ba6877b600-full.webp',
  'Dời đô về Thăng Long1010': '/history/illustrations/chieu-doi-do-64c66ba6c971-full.webp',
  'Khởi nghĩa Lam Sơn1418': '/history/illustrations/le-loi-d153bb52bad4-full.webp',
  'Đại thắng Ngọc Hồi – Đống Đa1789': '/history/illustrations/nguyen-hue-b3ce6874f9dc-full.webp',
};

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

const PORTRAITS: Record<string, { thumb: string; full: string }> = {
  'Phan Bội Châu': { thumb: '/history/card-candidates/phan-boi-chau-13aa916c3cb0-thumb.webp', full: '/history/card-candidates/phan-boi-chau-13aa916c3cb0-full.webp' },
  'Trịnh Kiểm': { thumb: '/history/card-candidates/trinh-kiem-3b1e681f3634-thumb.webp', full: '/history/card-candidates/trinh-kiem-3b1e681f3634-full.webp' },
  'Lý Bí': { thumb: '/history/card-candidates/ly-bi-18d76f3bf4b2-thumb.webp', full: '/history/card-candidates/ly-bi-18d76f3bf4b2-full.webp' },
  'Đinh Bộ Lĩnh': { thumb: '/history/card-candidates/dinh-bo-linh-59d86e0a4376-thumb.webp', full: '/history/card-candidates/dinh-bo-linh-59d86e0a4376-full.webp' },
  'Gia Long': { thumb: '/history/card-candidates/gia-long-8c20b89002ec-thumb.webp', full: '/history/card-candidates/gia-long-8c20b89002ec-full.webp' },
  'Hồ Chí Minh': { thumb: '/history/card-candidates/ho-chi-minh-96611d55efa7-thumb.webp', full: '/history/card-candidates/ho-chi-minh-96611d55efa7-full.webp' },
  'An Dương Vương': { thumb: '/history/card-candidates/an-duong-vuong-afb7630a298b-thumb.webp', full: '/history/card-candidates/an-duong-vuong-afb7630a298b-full.webp' },
  'Chu Văn An': { thumb: '/history/card-candidates/chu-van-an-469af7017b98-thumb.webp', full: '/history/card-candidates/chu-van-an-469af7017b98-full.webp' },
  'Lý Công Uẩn': { thumb: '/history/card-candidates/ly-cong-uan-dd5db27939f0-thumb.webp', full: '/history/card-candidates/ly-cong-uan-dd5db27939f0-full.webp' },
  'Nguyễn Trãi': { thumb: '/history/card-candidates/nguyen-trai-a583f6565707-thumb.webp', full: '/history/card-candidates/nguyen-trai-a583f6565707-full.webp' },
  'Các vua Hùng': { thumb: '/history/card-candidates/vua-hung-6ed0153429ca-thumb.webp', full: '/history/card-candidates/vua-hung-6ed0153429ca-full.webp' },
  'Trưng Trắc': { thumb: '/history/card-candidates/trung-trac-2ffe423cb5e4-thumb.webp', full: '/history/card-candidates/trung-trac-2ffe423cb5e4-full.webp' },
  'Triệu Quang Phục': { thumb: '/history/card-candidates/trieu-quang-phuc-4ff9167f52fe-thumb.webp', full: '/history/card-candidates/trieu-quang-phuc-4ff9167f52fe-full.webp' },
  'Trần Nhân Tông': { thumb: '/history/card-candidates/tran-nhan-tong-89251bb322a9-thumb.webp', full: '/history/card-candidates/tran-nhan-tong-89251bb322a9-full.webp' },
  'Phan Châu Trinh': { thumb: '/history/card-candidates/phan-chau-trinh-ca8d5d01a040-thumb.webp', full: '/history/card-candidates/phan-chau-trinh-ca8d5d01a040-full.webp' },
  'Trưng Nhị': { thumb: '/history/card-candidates/trung-nhi-0b813028c579-thumb.webp', full: '/history/card-candidates/trung-nhi-0b813028c579-full.webp' },
  'Lê Thánh Tông': { thumb: '/history/card-candidates/le-thanh-tong-947a72585084-thumb.webp', full: '/history/card-candidates/le-thanh-tong-947a72585084-full.webp' },
  'Lê Trang Tông': { thumb: '/history/card-candidates/le-trang-tong-cf8fe6314567-thumb.webp', full: '/history/card-candidates/le-trang-tong-cf8fe6314567-full.webp' },
  'Võ Nguyên Giáp': { thumb: '/history/card-candidates/vo-nguyen-giap-5c6e192976bf-thumb.webp', full: '/history/card-candidates/vo-nguyen-giap-5c6e192976bf-full.webp' },
  'Hồ Quý Ly': { thumb: '/history/card-candidates/ho-quy-ly-8f7277307a99-thumb.webp', full: '/history/card-candidates/ho-quy-ly-8f7277307a99-full.webp' },
  'Minh Mạng': { thumb: '/history/card-candidates/vua-minh-mang-09385980552d-thumb.webp', full: '/history/card-candidates/vua-minh-mang-09385980552d-full.webp' },
  'Nguyễn Thị Định': { thumb: '/history/card-candidates/nguyen-thi-dinh-c23946c25466-thumb.webp', full: '/history/card-candidates/nguyen-thi-dinh-c23946c25466-full.webp' },
  'Hàm Nghi': { thumb: '/history/card-candidates/vua-ham-nghi-a158c23f2ea8-thumb.webp', full: '/history/card-candidates/vua-ham-nghi-a158c23f2ea8-full.webp' },
  'Hoàng Hoa Thám': { thumb: '/history/card-candidates/hoang-hoa-tham-322aa1204309-thumb.webp', full: '/history/card-candidates/hoang-hoa-tham-322aa1204309-full.webp' },
  'Ngô Quyền': { thumb: '/history/card-candidates/ngo-quyen-21322268cd6e-thumb.webp', full: '/history/card-candidates/ngo-quyen-21322268cd6e-full.webp' },
  'Nguyễn Hoàng': { thumb: '/history/card-candidates/nguyen-hoang-ab4dd9f394d7-thumb.webp', full: '/history/card-candidates/nguyen-hoang-ab4dd9f394d7-full.webp' },
  'Lê Lợi': { thumb: '/history/card-candidates/le-loi-9e3ea496a0ad-thumb.webp', full: '/history/card-candidates/le-loi-9e3ea496a0ad-full.webp' },
  'Mạc Đăng Dung': { thumb: '/history/card-candidates/mac-dang-dung-7308c0c5778f-thumb.webp', full: '/history/card-candidates/mac-dang-dung-7308c0c5778f-full.webp' },
  'Trần Hưng Đạo': { thumb: '/history/card-candidates/tran-hung-dao-8a69ce2bfea2-thumb.webp', full: '/history/card-candidates/tran-hung-dao-8a69ce2bfea2-full.webp' },
  'Nguyễn Nhạc': { thumb: '/history/card-candidates/nguyen-nhac-5f4d60c0046f-thumb.webp', full: '/history/card-candidates/nguyen-nhac-5f4d60c0046f-full.webp' },
  'Bảo Đại': { thumb: '/history/card-candidates/bao-dai-21476774d647-thumb.webp', full: '/history/card-candidates/bao-dai-21476774d647-full.webp' },
  'Quang Trung': { thumb: '/history/card-candidates/quang-trung-0cdd31df08ca-thumb.webp', full: '/history/card-candidates/quang-trung-0cdd31df08ca-full.webp' },
  'Lý Thường Kiệt': { thumb: '/history/card-candidates/ly-thuong-kiet-c8074a8a7cbe-thumb.webp', full: '/history/card-candidates/ly-thuong-kiet-c8074a8a7cbe-full.webp' },
  'Lê Hoàn': { thumb: '/history/card-candidates/le-hoan-le-dai-hanh-19854c866b4c-thumb.webp', full: '/history/card-candidates/le-hoan-le-dai-hanh-19854c866b4c-full.webp' },
};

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
  console.log('  Seeding Historical Atlas data...');

  for (const [index, s] of SCENES.entries()) {
    await prisma.atlasScene.upsert({
      where: { endYear: s.endYear },
      update: { title: s.title, color: s.color, image: s.image, displayOrder: index },
      create: { ...s, displayOrder: index },
    });
  }

  const allEntries = [
    ...ANCIENT_ENTRIES.map((e, i) => ({ ...e, mode: 'ancient', image: null, displayOrder: i })),
    ...MODERN_ENTRIES.map((e, i) => ({ ...e, mode: 'modern', image: null, displayOrder: i })),
    ...EVENT_ENTRIES.map(([name, year], i) => ({
      mode: 'events',
      name,
      startYear: year,
      endYear: year,
      lane: i % 3,
      role: 'Sự kiện',
      description: 'Dấu mốc lịch sử chọn lọc.',
      people: [],
      image: EVENT_ART[`${name}${year}`] ?? null,
      displayOrder: i,
    })),
  ];

  for (const e of allEntries) {
    await prisma.atlasEntry.upsert({
      where: { mode_name_startYear: { mode: e.mode, name: e.name, startYear: e.startYear } },
      update: {
        endYear: e.endYear,
        lane: e.lane,
        role: e.role,
        description: e.description,
        people: e.people,
        image: e.image,
        displayOrder: e.displayOrder,
      },
      create: e,
    });
  }

  for (const [name, urls] of Object.entries(PORTRAITS)) {
    await prisma.atlasPortrait.upsert({
      where: { name },
      update: { thumbUrl: urls.thumb, fullUrl: urls.full },
      create: { name, thumbUrl: urls.thumb, fullUrl: urls.full },
    });
  }

  for (const [index, r] of RELATIONS.entries()) {
    await prisma.atlasRelation.upsert({
      where: { fromName_toName_kind: { fromName: r.fromName, toName: r.toName, kind: r.kind } },
      update: { label: r.label, displayOrder: index },
      create: { ...r, displayOrder: index },
    });
  }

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
    `  ✓ Atlas seed done (${SCENES.length} scenes, ${allEntries.length} entries, ${Object.keys(PORTRAITS).length} portraits, ${RELATIONS.length} relations, ${FAMILY_TREES.length} family trees)`,
  );
}
