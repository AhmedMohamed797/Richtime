import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth, useQuery } from "convex/react";
import { useState } from "react";
import { Link, Navigate } from "react-router";
import { LogOut, RotateCcw } from "lucide-react";

import { api } from "../../convex/_generated/api";
import { BrandLogo } from "@/components/shared/brand-logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { useBackendAvailability } from "@/providers/backend-provider";

function ProtectedAdmin() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const status = useQuery(api.users.getAdminStatus, {});
  const { signOut } = useAuthActions();
  const [isSigningOut, setIsSigningOut] = useState(false);

  if (isLoading || status === undefined) {
    return (
      <main className="grid min-h-dvh place-items-center px-4" dir="rtl">
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3"
        >
          <RotateCcw className="size-5 animate-spin" aria-hidden="true" />
          <span>جارٍ التحقق من صلاحية الإدارة...</span>
        </div>
      </main>
    );
  }

  if (!isAuthenticated || status?.status === "ANONYMOUS") {
    return <Navigate to="/admin/login" replace />;
  }

  if (status?.status === "ADMIN_NOT_CONFIGURED") {
    return (
      <StatusPage
        title="المستخدم الإداري غير مُهيأ"
        message="لن يتاح تسجيل دخول مشمول حتى إعداد RICHTIME_ADMIN_GOOGLE_SUB."
      />
    );
  }

  if (status?.status === "UNAUTHORIZED_ADMIN") {
    return (
      <StatusPage
        title="دخول غير مصرح"
        message="حسابك لا يطابق هوية مسؤول Richtime."
      />
    );
  }

  if (status?.status !== "ADMIN") return null;

  async function handleLogout() {
    setIsSigningOut(true);
    try {
      await signOut();
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <main className="min-h-dvh bg-background text-foreground" dir="rtl">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <BrandLogo />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button
              type="button"
              variant="outline"
              onClick={handleLogout}
              disabled={isSigningOut}
              aria-busy={isSigningOut}
            >
              <LogOut className="size-4" aria-hidden="true" />
              {isSigningOut ? "جارٍ تسجيل الخروج..." : "تسجيل الخروج"}
            </Button>
          </div>
        </div>
      </header>
      <section className="mx-auto max-w-5xl px-4 py-10">
        <h1 className="text-2xl font-bold">لوحة الإدارة</h1>
        <p className="mt-2 text-muted-foreground">
          تم التحقق من هوية المسؤول. ميزات لوحة الإدارة تأتي في مرحلة لاحقة.
        </p>
      </section>
    </main>
  );
}

function StatusPage({ title, message }: { title: string; message: string }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4" dir="rtl">
      <section className="w-full max-w-md rounded-xl border border-destructive/40 bg-card p-6 text-center">
        <h1 className="text-xl font-bold text-destructive">{title}</h1>
        <p className="mt-3 text-sm text-muted-foreground">{message}</p>
        <Link
          to="/"
          className="mt-5 inline-block text-sm font-bold underline underline-offset-4"
        >
          العودة إلى المتجر
        </Link>
      </section>
    </main>
  );
}

export function AdminPage() {
  const hasBackend = useBackendAvailability();
  if (!hasBackend) {
    return <Navigate to="/admin/login" replace />;
  }
  return <ProtectedAdmin />;
}
