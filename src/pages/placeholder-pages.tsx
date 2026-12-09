import { ArrowLeft, type LucideIcon } from "lucide-react";
import { Link, useParams } from "react-router";

import { categories } from "@/app/catalog-sections";
import { Container } from "@/components/shared/container";
import { EmptyState, ErrorState } from "@/components/shared/content-states";
import { PageHeading } from "@/components/shared/page-heading";
import { Button } from "@/components/ui/button";

export function PlaceholderPage({
  title,
  description,
  icon,
}: {
  title: string;
  description: string;
  icon?: LucideIcon;
}) {
  return (
    <Container className="space-y-5 py-7 sm:py-9">
      <PageHeading title={title} />
      <EmptyState title="قيد التجهيز" description={description} icon={icon} />
    </Container>
  );
}

export function CategoryPage() {
  const { slug } = useParams();
  const category = categories.find((item) => item.slug === slug);

  if (!category) return <NotFoundPage />;

  return (
    <PlaceholderPage
      title={category.label}
      description="ستظهر منتجات القسم ووصفه هنا بعد إضافة المحتوى."
      icon={category.icon}
    />
  );
}

export function NotFoundPage() {
  return (
    <Container className="space-y-5 py-7 sm:py-9">
      <PageHeading title="الصفحة غير موجودة" />
      <ErrorState
        title="تعذّر فتح الرابط"
        description="تأكد من الرابط أو ارجع إلى الصفحة الرئيسية."
        action={
          <Button asChild variant="outline" className="min-h-11 border-input">
            <Link to="/">
              <ArrowLeft
                aria-hidden="true"
                className="size-4 rtl:-scale-x-100"
              />
              العودة إلى الرئيسية
            </Link>
          </Button>
        }
      />
    </Container>
  );
}
