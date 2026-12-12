import {
  useSignInWithGoogle,
  useOauth,
} from "@convex-dev/auth/methods/google/react";
import { useConvexAuth, useQuery } from "convex/react";
import { useState } from "react";
import { Link, Navigate } from "react-router";
import { LogIn, RotateCcw } from "lucide-react";

import { api } from "../../convex/_generated/api";
import { BrandLogo } from "@/components/shared/brand-logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { useBackendAvailability } from "@/providers/backend-provider";

function flowErrorMessage(cause: unknown, flowError: unknown) {
  if (flowError && typeof flowError === "object" && "error" in flowError) {
    const code = (flowError as { error: string }).error;
    if (code === "ACCESS_DENIED") return "تم إلغاء تسجيل الدخول.";
    if (code === "EXPIRED")
      return "انتهت صلاحية محاولة تسجيل الدخول. أعد المحاولة.";
    if (code === "INVALID_FLOW") return "تعذّر استكمال جلسة تسجيل الدخول.";
  }
  if (
    cause &&
    typeof cause === "object" &&
    "data" in cause &&
    typeof (cause as { data?: unknown }).data === "object"
  ) {
    const data = (cause as { data: { code?: string } }).data;
    if (data.code === "ADMIN_NOT_CONFIGURED") {
      return "المستخدم الإداري غير مُهيأ بعد. عد لاحقًا.";
    }
    if (data.code === "UNAUTHORIZED_ADMIN") {
      return "هذا الحساب غير مصرح له بالدخول إلى لوحة الإدارة.";
    }
  }
  return "تعذّر تسجيل الدخول عبر Google. أعد المحاولة.";
}

function AuthenticatedLogin() {
  const { isLoading } = useConvexAuth();
  const { signIn } = useSignInWithGoogle(api.auth);
  const { flowError } = useOauth();
  const status = useQuery(api.users.getAdminStatus, {});
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  if (isLoading || status === undefined) {
    return (
      <main className="grid min-h-dvh place-items-center px-4" dir="rtl">
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3"
        >
          <RotateCcw className="size-5 animate-spin" aria-hidden="true" />
          <span>جارٍ التحقق من جلسة الدخول...</span>
        </div>
      </main>
    );
  }

  if (status?.status === "ADMIN") return <Navigate to="/admin" replace />;

  let oauthError: string | null = null;
  if (flowError) {
    oauthError =
      flowError.error === "OTHER_ERROR"
        ? flowErrorMessage(flowError.cause, flowError)
        : flowErrorMessage(undefined, flowError);
  }

  const statusError =
    status?.status === "ADMIN_NOT_CONFIGURED"
      ? "المستخدم الإداري غير مُهيأ بعد. لن يُسمح بأي دخول حتى اكتمال التهيئة."
      : status?.status === "UNAUTHORIZED_ADMIN"
        ? "هذا الحساب غير مصرح له بالدخول إلى لوحة الإدارة."
        : null;

  async function handleSignIn() {
    setIsStarting(true);
    setStartError(null);
    try {
      const redirectTo = `${window.location.origin}/admin`;
      const result = await signIn({ redirectTo });
      if (result.status === "error") {
        setStartError(flowErrorMessage(undefined, result.userError));
      }
    } catch {
      setStartError("تعذّر بدء تسجيل الدخول عبر Google.");
    } finally {
      setIsStarting(false);
    }
  }

  return (
    <main
      className="grid min-h-dvh place-items-center bg-background px-4 py-8"
      dir="rtl"
    >
      <div className="absolute end-4 top-4">
        <ThemeToggle />
      </div>
      <section
        className="w-full max-w-md rounded-xl border border-border bg-card p-6 text-card-foreground shadow-menu sm:p-8"
        aria-labelledby="admin-login-title"
      >
        <div className="mb-6 flex justify-center">
          <BrandLogo />
        </div>
        <h1 id="admin-login-title" className="text-center text-2xl font-bold">
          دخول الإدارة
        </h1>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          تسجيل الدخول حصري لحساب المسؤول المصرح به.
        </p>

        {(statusError || oauthError || startError) && (
          <div
            role="alert"
            className="mt-5 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            {startError ?? oauthError ?? statusError}
          </div>
        )}

        <Button
          type="button"
          onClick={handleSignIn}
          disabled={isStarting}
          className="mt-6 h-12 w-full gap-3 bg-primary text-primary-foreground"
          aria-busy={isStarting}
        >
          {isStarting ? (
            <RotateCcw className="size-5 animate-spin" aria-hidden="true" />
          ) : (
            <LogIn className="size-5" aria-hidden="true" />
          )}
          {isStarting ? "جارٍ الانتقال إلى Google..." : "المتابعة عبر Google"}
        </Button>

        <Link
          to="/"
          className="mt-5 block text-center text-sm font-bold text-foreground underline-offset-4 hover:underline focus-visible:rounded"
        >
          العودة إلى المتجر
        </Link>
      </section>
    </main>
  );
}

export function AdminLoginPage() {
  const hasBackend = useBackendAvailability();
  if (!hasBackend) {
    return (
      <main className="grid min-h-dvh place-items-center px-4" dir="rtl">
        <div
          role="alert"
          className="max-w-md rounded-xl border border-destructive/40 p-6 text-destructive"
        >
          خادم Richtime غير مُهيأ حاليًا. شغّل إعداد Convex المحلي ثم أعد المحاولة.
        </div>
      </main>
    );
  }
  return <AuthenticatedLogin />;
}
