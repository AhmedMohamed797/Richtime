import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { getFunctionName, type FunctionReference } from "convex/server";
import { createRoot } from "react-dom/client";
import {
  createHashRouter,
  createRoutesFromElements,
  Route,
  RouterProvider,
} from "react-router";

import { PublicLayout } from "@/components/layout/public-layout";
import { DirectionProvider } from "@/components/ui/direction";
import { BackendAvailabilityProvider } from "@/providers/backend-provider";
import { ThemeProvider } from "@/providers/theme-provider";
import { HomePage } from "@/pages/home-page";
import { ProductDetailsPage } from "@/pages/product-details-page";
import {
  CategoryPage,
  OffersPage,
  NotFoundPage,
} from "@/pages/placeholder-pages";
import "@/styles/globals.css";

const IMG =
  "https://res.cloudinary.com/demo/image/upload/v1/richtime/dev/owner-preview.webp";
const listeners = new Set<() => void>();

const categories = [
  {
    id: "category-1",
    name: "برفانات",
    slug: "perfumes",
    icon: "perfume",
    sortOrder: 0,
  },
  {
    id: "category-2",
    name: "ألعاب أطفال",
    slug: "toys",
    icon: "toys",
    sortOrder: 1,
  },
  {
    id: "category-3",
    name: "أدوات مكتبية",
    slug: "stationery",
    icon: "stationery",
    sortOrder: 2,
  },
  {
    id: "category-4",
    name: "هدايا",
    slug: "gifts",
    icon: "gift",
    sortOrder: 3,
  },
  {
    id: "category-5",
    name: "شنط رجالي",
    slug: "mens-bags",
    icon: "briefcase",
    sortOrder: 4,
  },
  {
    id: "category-6",
    name: "شنط حريمي",
    slug: "womens-bags",
    icon: "shopping-bag",
    sortOrder: 5,
  },
] as const;

const cards = [
  {
    id: "product-1",
    name: "عود فاخر",
    slug: "oud-premium",
    price: 85000,
    oldPrice: 100000,
    isOffer: true,
    available: true,
    thumbnailUrl: IMG,
    imageAlt: "عرض أمامي لعود فاخر",
  },
  {
    id: "product-2",
    name: "شنطة كلاسيكية",
    slug: "classic-bag",
    price: 125000,
    isOffer: false,
    available: true,
    thumbnailUrl: IMG,
    imageAlt: "شنطة كلاسيكية",
  },
  {
    id: "product-3",
    name: "لعبة تعليمية",
    slug: "learning-toy",
    price: 45000,
    oldPrice: 60000,
    isOffer: true,
    available: false,
    thumbnailUrl: IMG,
    imageAlt: "لعبة تعليمية ملونة",
  },
  {
    id: "product-4",
    name: "دفتر مكتبي",
    slug: "office-notebook",
    price: 35000,
    isOffer: false,
    available: true,
    thumbnailUrl: IMG,
    imageAlt: "دفتر مكتبي",
  },
];

function productDetail(slug: string) {
  const card = cards.find((item) => item.slug === slug);
  if (!card) return null;
  const category =
    slug === "learning-toy"
      ? categories[1]
      : slug === "classic-bag"
        ? categories[4]
        : slug === "office-notebook"
          ? categories[2]
          : categories[0];
  return {
    ...card,
    category: {
      id: category.id,
      name: category.name,
      slug: category.slug,
      icon: category.icon,
      sortOrder: category.sortOrder,
    },
    description:
      slug === "learning-toy"
        ? "لعبة تعليمية للأطفال تساعد على تطوير المهارات والحركة."
        : "منتج تجريبي فاخر تم إعدادـه لعرض رحلة المتجر قبل ربط بيانات الإنتاج.",
    stock: card.available ? (slug === "oud-premium" ? 8 : 3) : 0,
    colors: slug === "classic-bag" ? ["أسود", "بني"] : ["ذهبي", "أسود"],
    images: [
      { url: IMG, alt: card.imageAlt, isPrimary: true },
      {
        url: "https://res.cloudinary.com/demo/image/upload/v1/richtime/dev/owner-preview-2.webp",
        alt: `${card.name} — عرض جانبي`,
        isPrimary: false,
      },
    ],
    amazonUrl: card.available ? "https://www.amazon.eg/" : undefined,
    jumiaUrl: card.available ? "https://www.jumia.com.eg/" : undefined,
  };
}

const client = {
  logger: console,
  watchQuery(
    query: FunctionReference<"query">,
    rawArgs: Record<string, unknown>,
  ) {
    const name = getFunctionName(query);
    if (name === "categories:listPublic") {
      return {
        localQueryResult: () => categories,
        onUpdate(listener: () => void) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      };
    }
    if (name === "categories:getBySlug") {
      const slug = (rawArgs as { slug?: string }).slug;
      return {
        localQueryResult: () => {
          const category = categories.find((item) => item.slug === slug);
          if (!category) return null;
          return {
            ...category,
            description: `مجموعة ${category.name} المختارة بعناية.`,
            imageUrl: IMG,
          };
        },
        onUpdate(listener: () => void) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      };
    }
    if (name === "settings:getPublic") {
      return {
        localQueryResult: () => ({
          bannerTitle: "كتالوج Richtime التجريبي",
          bannerImageUrl: IMG,
          bannerAlt: "بانر الرئيسي لعرض المنتجات",
          phone: "+20 100 123 4567",
          whatsappNumber: "+20 100 123 4567",
          email: "preview@example.com",
          socialLinks: [
            { label: "إنستغرام", url: "https://example.com/instagram" },
            { label: "فيسبوك", url: "https://example.com/facebook" },
          ],
        }),
        onUpdate(listener: () => void) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      };
    }
    if (
      name === "products:listLatest" ||
      name === "products:listOffers" ||
      name === "products:listByCategory"
    ) {
      const args = rawArgs as {
        slug?: string;
        paginationOpts?: { cursor?: string | null };
      };
      return {
        localQueryResult: () => {
          let page = cards;
          if (name === "products:listOffers")
            page = cards.filter((item) => item.isOffer);
          if (name === "products:listByCategory") {
            const categorySlug = args.slug;
            page =
              categorySlug === "perfumes"
                ? cards.filter((item) => item.slug === "oud-premium")
                : categorySlug === "toys"
                  ? cards.filter((item) => item.slug === "learning-toy")
                  : categorySlug === "stationery"
                    ? cards.filter((item) => item.slug === "office-notebook")
                    : categorySlug === "mens-bags"
                      ? cards.filter((item) => item.slug === "classic-bag")
                      : [];
          }
          return { page, isDone: true, continueCursor: "" };
        },
        onUpdate(listener: () => void) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      };
    }
    if (name === "products:listRelated") {
      return { localQueryResult: () => [], onUpdate: () => () => undefined };
    }
    if (name === "products:getBySlug") {
      const slug = (rawArgs as { slug?: string }).slug ?? "";
      return {
        localQueryResult: () => productDetail(slug),
        onUpdate(listener: () => void) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      };
    }
    throw new Error(`Unexpected fixture query: ${name}`);
  },
};

const router = createHashRouter(
  createRoutesFromElements(
    <Route
      element={
        <BackendAvailabilityProvider available>
          <PublicLayout />
        </BackendAvailabilityProvider>
      }
    >
      <Route index element={<HomePage />} />
      <Route path="offers" element={<OffersPage />} />
      <Route path="categories/:slug" element={<CategoryPage />} />
      <Route path="products/:slug" element={<ProductDetailsPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Route>,
  ),
);

createRoot(document.getElementById("root")!).render(
  <DirectionProvider dir="rtl">
    <ThemeProvider>
      <ConvexProvider client={client as unknown as ConvexReactClient}>
        <RouterProvider router={router} />
      </ConvexProvider>
    </ThemeProvider>
  </DirectionProvider>,
);
