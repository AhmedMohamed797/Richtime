// Offline fixture data only. No clocks, randomness, uploads, or external lookups.
export const productCount = 5_000;
const epoch = Date.UTC(2026, 0, 1);

// Exclusive cutoffs in a permuted 100-row cycle keep newest-first pages mixed.
const profiles = [
  {
    slug: "perfumes",
    name: "برفانات",
    icon: "perfume",
    until: 40,
    ar: "عطر",
    en: "Scent",
  },
  {
    slug: "toys",
    name: "ألعاب أطفال",
    icon: "toys",
    until: 63,
    ar: "لعبة",
    en: "Puzzle",
  },
  {
    slug: "stationery",
    name: "أدوات مكتبية",
    icon: "stationery",
    until: 78,
    ar: "دفتر",
    en: "Notebook",
  },
  {
    slug: "gifts",
    name: "هدايا",
    icon: "gift",
    until: 88,
    ar: "هدية",
    en: "Keepsake",
  },
  {
    slug: "mens-bags",
    name: "شنط رجالي",
    icon: "briefcase",
    until: 95,
    ar: "حقيبة رجالي",
    en: "Satchel",
  },
  {
    slug: "womens-bags",
    name: "شنط حريمي",
    icon: "shopping-bag",
    until: 100,
    ar: "حقيبة حريمي",
    en: "Tote",
  },
];

export const categorySpecs = profiles.map(
  ({ slug, name, icon }, sortOrder) => ({
    slug,
    name,
    icon,
    sortOrder,
    isActive: slug !== "womens-bags",
    updatedAt: epoch,
  }),
);

function profileFor(i) {
  const slot = (i * 37) % 100;
  return profiles.find(({ until }) => slot < until);
}

const active = (i) => i % 10 !== 9;
const englishOnly = (i) => i % 11 === 0;
const series = [
  "Velmori",
  "Tavessa",
  "Nesqeli",
  "Silvuno",
  "Ruvani",
  "Kesvara",
  "Lumiro",
];
const motifs = [
  "ظل النخيل",
  "موج الرمل",
  "فضة الوادي",
  "ندى الفجر",
  "ليل المرج",
  "قوس السحاب",
];
const palette = ["رملي", "كحلي", "مرجاني", "نعناعي", "فضي", "بنفسجي"];
const passages = [
  "يرسم الوصف المتخيل خطوطا رفيعة على خلفية بلون الرمل، ثم يعيد ترتيبها حول دائرة صغيرة.",
  "تتبع الصورة الثانية انحناءة القوس من الطرف إلى الوسط حتى تتضح المسافات بين الأجزاء.",
  "في دفتر الرسم نسخة نهارية وأخرى مسائية؛ تختلف فيهما الظلال ويبقى شكل النموذج واحدا.",
  "The fictional studio labels this sketch by its series, motif and position in the test catalog.",
  "تجمع لوحة الألوان بين درجة هادئة عند الحافة وشريط أغمق في المنتصف وخط فاتح قصير.",
  "هذا وصف لقطعة خيالية في بيانات الاختبار، وليس تعريفا بمنتج معروض للبيع.",
];

const longToken = "المستحضراتالتجميليةالطويلةجدا";
const markers = new Map([
  [0, "أَطْـيَاف"],
  [1, "لجينار Velquin"],
  [2, "آطياف"],
  [3, "لجينار"],
  [4, "إطياف Velquin"],
  [5, "ٱطياف 884731"],
  [6, "سِمْـسِمَارَا"],
  [7, longToken],
  [8, "اطياف سترغيمة"],
  [9, "أطياف سرمدونة"],
  [16, "اطياف"],
]);

// These 73 indices alternate through four active categories and are never drafts.
const cohortIndices = Array.from({ length: 73 }, (_, n) => 102 + 60 * n);
const cohortToken = "طيفمارا";
const cohort = new Set(cohortIndices);

function normalizeName(name) {
  return name
    .normalize("NFC")
    .replace(/[\u064b-\u0652\u0670\u0640]/gu, "")
    .replace(/[أإآٱ]/gu, "ا")
    .replace(/\s+/gu, " ")
    .trim()
    .toLowerCase();
}

function descriptionFor(i, name) {
  let text = `عينة اختبار خيالية: ${name}.`;
  const tier = i % 13;
  const limit =
    tier === 0 ? 5_000 : tier < 4 ? 1_000 + (i % 900) : 150 + (i % 470);
  for (let j = i; ; j++) {
    const next = passages[j % passages.length];
    if (text.length + next.length + 1 > limit) return text;
    text += " " + next;
  }
}

// Every ten rows sum to 30 images; rotate the cycle to avoid tying drafts to one size.
const galleryCycle = [3, 1, 4, 2, 6, 3, 2, 5, 1, 3];

export function makeProduct(i, categories) {
  if (!Number.isInteger(i) || i < 0 || i >= productCount)
    throw new RangeError("Invalid fixture index");
  const { slug, ar, en } = profileFor(i);
  const category = categories.find((c) => c.slug === slug);
  if (!category?._id || typeof category.isActive !== "boolean")
    throw new Error(`Missing fixture category document: ${slug}`);

  const code = String(i).padStart(4, "0");
  const brand = series[i % series.length];
  const motif = motifs[Math.floor(i / 7) % motifs.length];
  const stem = englishOnly(i)
    ? `${brand} ${en}`
    : i % 3 === 0
      ? `${ar} ${motif}`
      : `${ar} ${brand} ${motif}`;
  const name = [stem, markers.get(i), cohort.has(i) && cohortToken, code]
    .filter(Boolean)
    .join(" ");
  const size = galleryCycle[(i + Math.floor(i / 10)) % galleryCycle.length];
  const primary = Math.floor(i / 3) % size;
  const images = Array.from({ length: size }, (_, j) => {
    const publicId = `phase-04-4/${slug}/${code}/view-${j + 1}`;
    const base = "https://media.catalog.invalid/fictional/image/upload";
    return {
      publicId,
      secureUrl: `${base}/v1700000000/${publicId}.webp`,
      ...((i + j) % 3 !== 0 && {
        thumbnailUrl: `${base}/c_fill,w_320,h_320/v1700000000/${publicId}.webp`,
      }),
      ...((i + j) % 5 !== 0 && { alt: `رسم تخيلي ${code}، منظر ${j + 1}` }),
      width: 960 + ((i + j) % 4) * 160,
      height: 960 + ((i + 2 * j) % 3) * 160,
      isPrimary: j === primary,
      sortOrder: j,
    };
  });
  const price = 4_900 + ((i * 193) % 85_000);
  const isActive = active(i);
  const createdAt = epoch + i * 60_000;
  return {
    categoryId: category._id,
    name,
    normalizedName: normalizeName(name),
    slug: `fixture-${code}`,
    description: descriptionFor(i, name),
    price,
    ...(i % 4 === 0 && { oldPrice: price + 500 + (i % 7) * 100 }),
    stock: i % 6 === 0 ? 0 : 1 + ((i * 17) % 95),
    colors: Array.from(
      { length: i % 5 },
      (_, j) => palette[(i + j) % palette.length],
    ),
    images,
    ...(i % 3 === 0 && {
      amazonUrl: `https://www.amazon.eg/fictional-fixture/${code}`,
    }),
    ...(i % 5 === 0 && {
      jumiaUrl: `https://www.jumia.com.eg/fictional-fixture/${code}`,
    }),
    isOffer: i % 7 === 0,
    isActive,
    isPublished: category.isActive && isActive,
    createdAt,
    updatedAt: createdAt + (i % 4) * 1_000,
  };
}

const indices = Array.from({ length: productCount }, (_, i) => i);
const arabicStemMembers = (slug) =>
  indices.filter(
    (i) => active(i) && !englishOnly(i) && profileFor(i).slug === slug,
  );
const spectra = [0, 2, 4, 5, 16];

// Judgments are fixture indices, not a relevance/tie order. Long tokens have a
// human-relevant row even though the current engine misses the indexed token.
export const searchCases = [
  { label: "bare-alef", text: "اطياف", expected: spectra },
  { label: "alef-variants", text: "إطياف", expected: spectra },
  { label: "diacritics", text: "أَطْيَاف", expected: spectra },
  { label: "tatweel", text: "اطــياف", expected: spectra },
  { label: "arabic-prefix", text: "سمسما", expected: [6] },
  { label: "english-case", text: "vELqUIN", expected: [1, 4] },
  { label: "numeric-token", text: "884731", expected: [5] },
  { label: "multi-word-or", text: "لجينار    VELQUIN", expected: [1, 3, 4] },
  {
    label: "scoped-perfumes",
    text: "اطياف",
    categorySlug: "perfumes",
    expected: [0],
  },
  { label: "scoped-toys", text: "اطياف", categorySlug: "toys", expected: [4] },
  {
    label: "scoped-stationery",
    text: "اطياف",
    categorySlug: "stationery",
    expected: [2],
  },
  {
    label: "scoped-gifts",
    text: "اطياف",
    categorySlug: "gifts",
    expected: [5],
  },
  {
    label: "scoped-mens-bags",
    text: "اطياف",
    categorySlug: "mens-bags",
    expected: [16],
  },
  {
    label: "scoped-nonmatch",
    text: "884731",
    categorySlug: "toys",
    kind: "empty",
    expected: [],
  },
  {
    label: "inactive-category",
    text: "اطياف",
    categorySlug: "womens-bags",
    kind: "hidden",
    expected: [],
  },
  { label: "hidden-draft", text: "سرمدونة", kind: "hidden", expected: [] },
  { label: "hidden-parent", text: "سترغيمة", kind: "hidden", expected: [] },
  { label: "blank", text: "   ", kind: "empty", expected: [] },
  { label: "no-match", text: "zeruvathon", kind: "empty", expected: [] },
  { label: "long-token", text: longToken, kind: "long-token", expected: [7] },
  {
    label: "long-token-prefix",
    text: "المستحضرات",
    kind: "long-token",
    expected: [7],
  },
  {
    label: "paginated-cohort",
    text: cohortToken,
    kind: "cohort",
    expected: cohortIndices,
  },
  {
    label: "many-gifts",
    text: "هدية",
    kind: "many",
    expected: arabicStemMembers("gifts"),
  },
  {
    label: "broad-perfumes",
    text: "عطر",
    kind: "limit",
    expected: arabicStemMembers("perfumes"),
  },
];
