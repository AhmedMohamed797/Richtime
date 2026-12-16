import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { useQuery } from "convex/react";
import { ChevronLeft, ChevronRight, Plus, RotateCcw } from "lucide-react";

import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { formatEgp } from "@/lib/currency";
import { formatNumber, formatPercent } from "@/lib/numbers";
import { discountPercent } from "@/lib/product-commerce";
import { ProductCommerceEditor } from "@/components/admin/product-commerce-editor";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type Publication = "all" | "published" | "unpublished";
type Stock = "all" | "in_stock" | "out_of_stock";
type Offers = "all" | "offers" | "not_offers";
type Sort = "newest" | "oldest";

export function AdminProductsPage() {
  const categories = useQuery(api.categories.listAdmin, {});
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryId, setCategoryId] = useState<Id<"categories"> | undefined>();
  const [publication, setPublication] = useState<Publication>("all");
  const [stock, setStock] = useState<Stock>("all");
  const [offers, setOffers] = useState<Offers>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [cursor, setCursor] = useState<string | null>(null);
  const [history, setHistory] = useState<Array<string | null>>([]);
  const [editing, setEditing] = useState<Id<"products"> | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setCursor(null);
      setHistory([]);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const result = useQuery(api.products.listAdmin, {
    paginationOpts: { cursor, numItems: 20 },
    search: debouncedSearch || undefined,
    categoryId,
    publication,
    stock,
    offers,
    sort,
  });

  const activeFilters = useMemo(
    () =>
      debouncedSearch ||
      categoryId ||
      publication !== "all" ||
      stock !== "all" ||
      offers !== "all" ||
      sort !== "newest",
    [debouncedSearch, categoryId, publication, stock, offers, sort],
  );

  function clearFilters() {
    setSearch("");
    setDebouncedSearch("");
    setCategoryId(undefined);
    setPublication("all");
    setStock("all");
    setOffers("all");
    setSort("newest");
    setCursor(null);
    setHistory([]);
  }

  function nextPage() {
    if (!result || result.isDone) return;
    setHistory((rows) => [...rows, cursor]);
    setCursor(result.continueCursor);
  }

  function previousPage() {
    setHistory((rows) => {
      const next = [...rows];
      setCursor(next.pop() ?? null);
      return next;
    });
  }

  return (
    <div className="space-y-5" dir="rtl">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">المنتجات</h1>
          <p className="text-sm text-muted-foreground">
            إدارة وعرض منتجات الكتالوج.
          </p>
        </div>
        <Button asChild>
          <Link to="/admin/products/new">
            <Plus className="size-4" aria-hidden="true" />
            منتج جديد
          </Link>
        </Button>
      </header>

      <Card>
        <CardContent className="grid gap-3 py-4 sm:grid-cols-2 xl:grid-cols-6">
          <label className="flex flex-col gap-2 text-sm sm:col-span-2 xl:col-span-2">
            <span className="font-bold">البحث</span>
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="ابحث باسم المنتج"
            />
          </label>
          <label className="flex flex-col gap-2 text-sm">
            <span className="font-bold">القسم</span>
            <select
              className="h-10 w-full rounded-lg border border-input bg-background px-3"
              value={categoryId ?? ""}
              onChange={(event) => {
                setCategoryId(
                  event.target.value
                    ? (event.target.value as Id<"categories">)
                    : undefined,
                );
                setCursor(null);
                setHistory([]);
              }}
            >
              <option value="">كل الأقسام</option>
              {categories?.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-2 text-sm">
            <span className="font-bold">النشر</span>
            <select
              className="h-10 w-full rounded-lg border border-input bg-background px-3"
              value={publication}
              onChange={(event) => {
                setPublication(event.target.value as Publication);
                setCursor(null);
                setHistory([]);
              }}
            >
              <option value="all">الكل</option>
              <option value="published">منشور</option>
              <option value="unpublished">غير منشور</option>
            </select>
          </label>
          <label className="flex flex-col gap-2 text-sm">
            <span className="font-bold">المخزون</span>
            <select
              className="h-10 w-full rounded-lg border border-input bg-background px-3"
              value={stock}
              onChange={(event) => {
                setStock(event.target.value as Stock);
                setCursor(null);
                setHistory([]);
              }}
            >
              <option value="all">الكل</option>
              <option value="in_stock">متوفر</option>
              <option value="out_of_stock">غير متوفر</option>
            </select>
          </label>
          <label className="flex flex-col gap-2 text-sm">
            <span className="font-bold">العرض والترتيب</span>
            <select
              className="h-10 w-full rounded-lg border border-input bg-background px-3"
              value={offers}
              onChange={(event) => {
                setOffers(event.target.value as Offers);
                setCursor(null);
                setHistory([]);
              }}
            >
              <option value="all">كل المنتجات</option>
              <option value="offers">عروض فقط</option>
              <option value="not_offers">بدون عروض</option>
            </select>
          </label>
          <label className="flex flex-col gap-2 text-sm">
            <span className="font-bold">الترتيب الزمني</span>
            <select
              className="h-10 w-full rounded-lg border border-input bg-background px-3"
              value={sort}
              onChange={(event) => {
                setSort(event.target.value as Sort);
                setCursor(null);
                setHistory([]);
              }}
            >
              <option value="newest">الأحدث أولًا</option>
              <option value="oldest">الأقدم أولًا</option>
            </select>
          </label>
          {activeFilters ? (
            <div className="flex items-end sm:col-span-2 xl:col-span-6">
              <Button type="button" variant="outline" onClick={clearFilters}>
                <RotateCcw className="size-4" aria-hidden="true" />
                إعادة التصفية
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {result === undefined ? (
        <Card>
          <CardContent
            className="py-8 text-sm text-muted-foreground"
            role="status"
          >
            جارٍ تحميل المنتجات...
          </CardContent>
        </Card>
      ) : result.page.length === 0 ? (
        <Card>
          <CardContent className="space-y-3 py-8 text-center">
            <p className="font-bold">لا توجد منتجات مطابقة.</p>
            {activeFilters ? (
              <Button type="button" variant="outline" onClick={clearFilters}>
                مسح الفلاتر
              </Button>
            ) : (
              <Button asChild>
                <Link to="/admin/products/new">إضافة منتج</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-3">
            {result.page.map((product) => {
              const discount = discountPercent(product.price, product.oldPrice);
              const open = editing === product.id;
              return (
                <Card key={product.id} data-product-id={product.id}>
                  <CardContent className="space-y-3 py-4">
                    <div className="grid gap-3 sm:grid-cols-[5rem_1fr_auto] sm:items-center">
                      {product.primaryImage ? (
                        <img
                          src={product.primaryImage.url}
                          alt={product.primaryImage.alt ?? product.name}
                          width={product.primaryImage.width}
                          height={product.primaryImage.height}
                          className="aspect-square w-20 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="grid aspect-square w-20 place-items-center rounded-lg bg-secondary text-xs text-muted-foreground">
                          بلا صورة
                        </div>
                      )}
                      <div className="min-w-0 space-y-1">
                        <Link
                          to={`/admin/products/${product.id}/edit`}
                          className="block truncate font-bold hover:underline"
                        >
                          {product.name}
                        </Link>
                        <p className="text-sm text-muted-foreground">
                          {product.category.name}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="text-sm font-bold">
                            {formatEgp(product.price)}
                          </span>
                          {discount !== undefined &&
                          product.oldPrice !== undefined ? (
                            <>
                              <span className="text-muted-foreground line-through">
                                {formatEgp(product.oldPrice)}
                              </span>
                              <span
                                data-discount
                                className="rounded-md bg-secondary px-2 py-0.5 font-bold"
                              >
                                خصم{" "}
                                <bdi dir="ltr">{formatPercent(discount)}</bdi>
                              </span>
                            </>
                          ) : null}
                          <span>
                            {product.available ? (
                              <>
                                مخزون{" "}
                                <bdi dir="ltr">
                                  {formatNumber(product.stock)}
                                </bdi>
                              </>
                            ) : (
                              "غير متوفر"
                            )}
                          </span>
                          {product.isOffer ? <span>عرض</span> : null}
                          <span>{product.isPublished ? "منشور" : "مسودة"}</span>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button asChild variant="outline">
                          <Link to={`/admin/products/${product.id}/edit`}>
                            تعديل
                          </Link>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          aria-expanded={open}
                          aria-controls={`commerce-${product.id}`}
                          onClick={() => setEditing(open ? null : product.id)}
                        >
                          {open ? "إغلاق التعديل السريع" : "تعديل سريع"}
                        </Button>
                      </div>
                    </div>
                    {open ? (
                      <div id={`commerce-${product.id}`}>
                        <ProductCommerceEditor
                          productId={product.id}
                          onClose={() => setEditing(null)}
                        />
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>
          <nav
            className="flex items-center justify-between gap-3"
            aria-label="صفحات المنتجات"
          >
            <Button
              type="button"
              variant="outline"
              disabled={history.length === 0}
              onClick={previousPage}
            >
              <ChevronRight className="size-4" aria-hidden="true" />
              السابق
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={result.isDone}
              onClick={nextPage}
            >
              التالي
              <ChevronLeft className="size-4" aria-hidden="true" />
            </Button>
          </nav>
        </>
      )}
    </div>
  );
}
