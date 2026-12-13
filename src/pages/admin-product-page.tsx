import { Component, useState, type ReactNode } from "react";
import { useMutation, useQuery } from "convex/react";
import { Link, useNavigate, useParams } from "react-router";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { ProductForm } from "@/components/admin/product-form";
import { actionCopy } from "@/components/admin/product-publication";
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
  const actions = {
    publish: useMutation(api.products.publishAdmin),
    unpublish: useMutation(api.products.unpublishAdmin),
    delete: useMutation(api.products.deleteAdmin),
  };
  const [result, setResult] = useState({ serial: 0, message: "" });
  function success(message: string) {
    setResult((previous) => ({ serial: previous.serial + 1, message }));
  }
  if (result.message === actionCopy.delete.success)
    return (
      <div className="space-y-4">
        <p role="status">{result.message}</p>
        <Link className="underline" to="/admin/products/new">
          إضافة منتج جديد
        </Link>
      </div>
    );
  if (categories === undefined || (id && product === undefined))
    return <p role="status">جارٍ تحميل بيانات النموذج…</p>;
  if (product === null) return <p role="alert">المنتج غير موجود.</p>;
  if (!categories.length && !product)
    return <p role="status">أضف قسمًا من إدارة الأقسام قبل إنشاء منتج.</p>;
  return (
    <ProductForm
      key={result.serial}
      product={product}
      categories={categories}
      saved={result.message}
      onAction={async (action, revision) => {
        if (!id) throw Error();
        await actions[action]({ id, expectedUpdatedAt: revision });
        success(actionCopy[action].success);
      }}
      onSave={async (args, revision) => {
        if (id) {
          await update({ id, expectedUpdatedAt: revision, ...args });
          success("تم حفظ التغييرات.");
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
