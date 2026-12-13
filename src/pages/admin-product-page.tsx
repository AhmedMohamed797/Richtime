import { Component, useState, type ReactNode } from "react";
import { useMutation, useQuery } from "convex/react";
import { useNavigate, useParams } from "react-router";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { ProductForm } from "@/components/admin/product-form";
import { Button } from "@/components/ui/button";

class LoadBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="space-y-4" role="alert">
        <p>تعذّر تحميل بيانات المنتج. تأكد من الرابط وصلاحية الدخول.</p>
        <Button onClick={() => this.setState({ failed: false })}>
          إعادة المحاولة
        </Button>
      </div>
    ) : (
      this.props.children
    );
  }
}

function Editor({ id }: { id?: Id<"products"> }) {
  const categories = useQuery(api.categories.listAdmin, {});
  const product = useQuery(api.products.getAdmin, id ? { id } : "skip");
  const create = useMutation(api.products.createAdmin);
  const update = useMutation(api.products.updateAdmin);
  const navigate = useNavigate();
  const [saved, setSaved] = useState(0);
  if (categories === undefined || (id && product === undefined))
    return <p role="status">جارٍ تحميل بيانات النموذج…</p>;
  if (product === null) return <p role="alert">المنتج غير موجود.</p>;
  if (product?.gallery === null)
    return <p role="alert">راجع ارتباط صور المنتج قبل تعديله.</p>;
  if (!categories.length)
    return <p role="status">أضف قسمًا من إدارة الأقسام قبل إنشاء منتج.</p>;
  return (
    <ProductForm
      key={saved}
      product={product}
      categories={categories}
      saved={saved > 0}
      onSave={async (args, revision) => {
        if (id) {
          await update({ id, expectedUpdatedAt: revision, ...args });
          setSaved((count) => count + 1);
        } else {
          const created = await create(args);
          await navigate("/admin/products/" + created + "/edit", {
            replace: true,
            state: { created: true },
          });
        }
      }}
    />
  );
}

export default function AdminProductPage() {
  const { productId } = useParams();
  return (
    <LoadBoundary key={productId ?? "new"}>
      <Editor id={productId as Id<"products"> | undefined} />
    </LoadBoundary>
  );
}
