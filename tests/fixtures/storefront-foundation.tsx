import { createRoot } from "react-dom/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/shared/content-states";
import "@/styles/globals.css";

function Controls() {
  return (
    <>
      <Button>متابعة</Button>
      <label className="store-field">
        <span>الاسم</span>
        <Input />
      </label>
      <Card>
        <span className="store-badge">عرض</span>
      </Card>
      <EmptyState title="فارغ" description="لا توجد نتائج" />
      <LoadingState />
      <ErrorState title="خطأ" description="حاول مرة أخرى" />
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <>
    <aside>
      <Controls />
    </aside>
    <main className="storefront">
      <Controls />
    </main>
  </>,
);
