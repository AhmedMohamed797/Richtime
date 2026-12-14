import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { getFunctionName, type FunctionReference } from "convex/server";
import { ConvexError } from "convex/values";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  createBrowserRouter,
  createRoutesFromElements,
  Route,
  RouterProvider,
} from "react-router";

import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { ProductImage } from "@/components/media/product-image";
import { PaginatedProductGrid } from "@/components/storefront/paginated-product-grid";
import { ProductCard } from "@/components/storefront/product-card";
import { DirectionProvider } from "@/components/ui/direction";
import { useDocumentMeta } from "@/lib/document-meta";
import type { PublicProductCard } from "@/lib/pagination";
import { BackendAvailabilityProvider } from "@/providers/backend-provider";
import { ThemeProvider } from "@/providers/theme-provider";
import "@/styles/globals.css";

const IMG_URL =
  "https://res.cloudinary.com/demo/image/upload/v1/richtime/dev/sample.webp";

type Scenario =
  | "multi-page"
  | "slow-load-more"
  | "empty-non-final"
  | "invalid-cursor-recover"
  | "invalid-cursor-twice"
  | "error"
  | "unavailable";

type CursorArgs = {
  paginationOpts?: {
    id?: number;
    numItems?: number;
    cursor?: string | null;
  };
};

let currentScenario = "multi-page" as Scenario;
const requestedPages: Array<{ cursor: string | null; numItems: number }> = [];
const listeners = new Set<() => void>();

function makeCard(
  index: number,
  overrides?: Partial<PublicProductCard>,
): PublicProductCard {
  return {
    id: `product-${index}` as Id<"products">,
    name: `منتج تجريبي ${index}`,
    slug: `product-${index}`,
    price: 19900,
    oldPrice: index % 2 === 1 ? 25000 : undefined,
    isOffer: index % 2 === 1,
    available: index !== 2,
    thumbnailUrl: IMG_URL,
    imageAlt: `صورة منتج ${index}`,
    ...overrides,
  };
}

const pageOneCards = Array.from({ length: 20 }, (_, i) => makeCard(i + 1));
const pageTwoCards = [makeCard(21), makeCard(22)];
let invalidCursorThrows = 0;
let invalidCursorTwiceResolved = false;
let slowPageTwoReady = false;
let slowTimer: number | undefined;

function resetScenario(next: Scenario) {
  currentScenario = next;
  requestedPages.length = 0;
  invalidCursorThrows = 0;
  invalidCursorTwiceResolved = false;
  slowPageTwoReady = false;
  if (slowTimer !== undefined) {
    window.clearTimeout(slowTimer);
    slowTimer = undefined;
  }
  const win = window as unknown as {
    __requestedPages: typeof requestedPages;
    __resolveInvalidCursorTwice: () => void;
  };
  win.__requestedPages = requestedPages;
  win.__resolveInvalidCursorTwice = () => {
    invalidCursorTwiceResolved = true;
  };
}

resetScenario("multi-page");

const client = {
  logger: console,
  watchQuery(query: FunctionReference<"query">, rawArgs: CursorArgs) {
    if (getFunctionName(query) !== "products:listLatest") {
      throw new Error(`Unexpected query: ${getFunctionName(query)}`);
    }
    const cursor = rawArgs?.paginationOpts?.cursor ?? null;
    const numItems = rawArgs?.paginationOpts?.numItems ?? 0;

    return {
      localQueryResult() {
        const alreadyRecorded = requestedPages.some(
          (entry) => entry.cursor === cursor && entry.numItems === numItems,
        );
        if (!alreadyRecorded) {
          requestedPages.push({ cursor, numItems });
        }

        if (currentScenario === "error") {
          throw new Error("Transient backend error");
        }
        if (currentScenario === "invalid-cursor-recover") {
          if (cursor === "page-2") {
            invalidCursorThrows++;
            throw new ConvexError({
              code: "INVALID_CURSOR",
              message: "Restart pagination with a null cursor",
            });
          }
          if (cursor === null && invalidCursorThrows === 0) {
            return {
              page: pageOneCards,
              isDone: false,
              continueCursor: "page-2",
            };
          }
          return {
            page: [makeCard(101, { name: "منتج بعد الاستعادة" })],
            isDone: true,
            continueCursor: "",
          };
        }
        if (currentScenario === "invalid-cursor-twice") {
          if (!invalidCursorTwiceResolved) {
            throw new ConvexError({
              code: "INVALID_CURSOR",
              message: "Restart pagination with a null cursor",
            });
          }
          return {
            page: [makeCard(102, { name: "منتج بعد إعادة المحاولة" })],
            isDone: true,
            continueCursor: "",
          };
        }
        if (currentScenario === "empty-non-final") {
          if (cursor === null) {
            return { page: [], isDone: false, continueCursor: "batch-2" };
          }
          return {
            page: [makeCard(201, { name: "منتج في الدفعة الثانية" })],
            isDone: true,
            continueCursor: "",
          };
        }
        if (currentScenario === "slow-load-more" && cursor === "page-2") {
          if (!slowPageTwoReady) {
            if (slowTimer === undefined) {
              slowTimer = window.setTimeout(() => {
                slowPageTwoReady = true;
                slowTimer = undefined;
                listeners.forEach((notify) => notify());
              }, 150);
            }
            return undefined;
          }
          return {
            page: pageTwoCards,
            isDone: true,
            continueCursor: "",
          };
        }
        if (cursor === null) {
          return {
            page: pageOneCards,
            isDone: false,
            continueCursor: "page-2",
          };
        }
        return {
          page: pageTwoCards,
          isDone: true,
          continueCursor: "",
        };
      },
      onUpdate(listener: () => void) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
  },
};

function FixturePage() {
  const [scenario, setScenario] = useState<Scenario>("multi-page");
  useDocumentMeta({
    title: "مكونات المتجر",
    description: "اختبار مكونات المرحلة 08.1",
  });

  function switchScenario(next: Scenario) {
    resetScenario(next);
    setScenario(next);
  }

  const backendAvailable = scenario !== "unavailable";

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6" dir="rtl">
      <h1 className="text-2xl font-extrabold">اختبار مكونات المتجر</h1>

      <div className="flex flex-wrap gap-2">
        {(
          [
            "multi-page",
            "slow-load-more",
            "empty-non-final",
            "invalid-cursor-recover",
            "invalid-cursor-twice",
            "error",
            "unavailable",
          ] as const
        ).map((item) => (
          <button
            key={item}
            type="button"
            className="min-h-11 rounded-lg border border-input bg-card px-3 text-sm font-bold"
            onClick={() => switchScenario(item)}
          >
            {item}
          </button>
        ))}
      </div>

      <section
        aria-label="اختبار أبعاد الصورة"
        className="grid gap-4 sm:grid-cols-2"
      >
        <div data-testid="aspect-without-intrinsic" className="w-60">
          <ProductImage
            src={IMG_URL}
            alt="صورة بانر بنسبة عرض"
            aspectRatio="16 / 9"
            fit="cover"
          />
        </div>
        <div data-testid="aspect-with-intrinsic" className="w-40">
          <ProductImage
            src={IMG_URL}
            alt="صورة بأبعاد أصلية"
            width={800}
            height={600}
          />
        </div>
      </section>

      <section aria-label="بطاقة مفردة" className="max-w-xs">
        <ProductCard product={makeCard(1)} />
      </section>

      <BackendAvailabilityProvider available={backendAvailable}>
        <PaginatedProductGrid
          key={scenario}
          query={api.products.listLatest}
          args={{}}
          emptyTitle="لا توجد منتجات"
          emptyDescription="الكتالوج فارغ."
          unavailableTitle="الخادم غير متصل"
          unavailableDescription="تعذّر الاتصال بالكتالوج حاليًا."
        />
      </BackendAvailabilityProvider>
    </main>
  );
}

const router = createBrowserRouter(
  createRoutesFromElements(
    <>
      <Route path="/" element={<FixturePage />} />
      <Route path="/products/:slug" element={<div>صفحة المنتج</div>} />
    </>,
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
