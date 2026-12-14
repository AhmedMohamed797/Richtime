import { Share2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const feedback = {
  idle: "",
  pending: "جارٍ تجهيز المشاركة…",
  shared: "تمت مشاركة المنتج.",
  copied: "تم نسخ رابط المنتج.",
  cancelled: "تم إلغاء المشاركة.",
  manual: "تعذّرت المشاركة والنسخ التلقائي. انسخ الرابط يدويًا.",
};

async function shareProduct(data: { title: string; url: string }) {
  try {
    if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
      await navigator.share(data);
      return "shared";
    }
  } catch (error) {
    // Cancellation must leave the user's clipboard untouched.
    if (error instanceof Error && error.name === "AbortError")
      return "cancelled";
  }

  try {
    if (!navigator.clipboard?.writeText) return "manual";
    await navigator.clipboard.writeText(data.url);
    return "copied";
  } catch {
    return "manual";
  }
}

export function ProductShare({ title, slug }: { title: string; slug: string }) {
  const [status, setStatus] = useState<keyof typeof feedback>("idle");
  const url = new URL(
    `/products/${encodeURIComponent(slug)}`,
    window.location.origin,
  ).href;

  async function handleShare() {
    setStatus("pending");
    setStatus(await shareProduct({ title, url }));
  }

  return (
    <div className="min-w-0">
      <Button
        type="button"
        variant="outline"
        className="h-auto min-h-11 w-full border-input px-2 whitespace-normal"
        disabled={status === "pending"}
        onClick={handleShare}
      >
        <Share2 aria-hidden="true" />
        مشاركة المنتج
      </Button>
      <p role="status" aria-live="polite" className="text-sm empty:mt-0 mt-2">
        {feedback[status]}
      </p>
      {status === "manual" && (
        <Input
          dir="ltr"
          readOnly
          aria-label="رابط المنتج"
          value={url}
          className="mt-2"
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
    </div>
  );
}
