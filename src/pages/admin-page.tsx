import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth, useQuery } from "convex/react";
import { useState } from "react";
import { Link, Navigate, Outlet } from "react-router";
import { RotateCcw } from "lucide-react";

import { api } from "../../convex/_generated/api";
import { AdminShell } from "@/components/admin/admin-shell";
import { useBackendAvailability } from "@/providers/backend-provider";

function ProtectedAdmin() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const status = useQuery(api.users.getAdminStatus, {});

  if (isLoading || status === undefined) {
    return (
      <main className="grid min-h-dvh place-items-center px-4">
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

  return <Outlet />;
}

function StatusPage({ title, message }: { title: string; message: string }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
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

export function ProtectedAdminShell() {
  const { signOut } = useAuthActions();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [logoutNotice, setLogoutNotice] = useState<string | null>(null);

  async function handleLogout() {
    setIsSigningOut(true);
    setLogoutNotice(null);
    try {
      await signOut();
    } catch {
      setLogoutNotice("تعذّر تسجيل الخروج. أعد المحاولة.");
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <AdminShell
      onLogout={handleLogout}
      isSigningOut={isSigningOut}
      logoutNotice={logoutNotice}
    />
  );
}

export function AdminPage() {
  const hasBackend = useBackendAvailability();
  if (!hasBackend) {
    return <Navigate to="/admin/login" replace />;
  }
  return <ProtectedAdmin />;
}
