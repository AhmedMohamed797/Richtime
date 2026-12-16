import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useAction, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { directUpload, prepareImage } from "@/lib/image-upload";
import type { AdminProduct } from "@/lib/product-form";

export type Gallery = NonNullable<AdminProduct["gallery"]>;
type AssetId = Id<"mediaAssets">;
type Upload = {
  file: File;
  controller: AbortController;
  phase: "queued" | "preparing" | "sending" | "verifying" | "failed";
  progress: number;
  preview?: File;
  error?: string;
};
export type Slot = {
  key: string;
  original?: AssetId;
  assetId?: AssetId;
  remote?: AdminProduct["previews"][number];
  local?: File;
  alt?: string;
  isPrimary: boolean;
  upload?: Upload;
};

function initial(product?: AdminProduct): Slot[] {
  return (product?.gallery ?? []).map((image) => ({
    ...image,
    key: image.assetId,
    original: image.assetId,
    remote: product?.previews.find((row) => row.assetId === image.assetId),
  }));
}

function without(slots: Slot[], key: string) {
  const remaining = slots.filter((slot) => slot.key !== key);
  if (remaining.length && !remaining.some((slot) => slot.isPrimary))
    remaining[0] = { ...remaining[0], isPrimary: true };
  return remaining;
}

export function useProductGallery(product?: AdminProduct) {
  const authorize = useMutation(api.media.authorizeUpload);
  const abandon = useMutation(api.media.abandonUpload);
  const finalize = useAction(api.mediaNode.finalizeUpload);
  const [slots, setSlots] = useState(() => initial(product));
  const [notice, setNotice] = useState("");
  const keep = useMutation(api.media.keepProductUploads);
  const [protectionFailed, setProtectionFailed] = useState(false);
  const temporary = slots.flatMap((row) =>
    row.local && row.assetId ? [row.assetId] : [],
  );
  const hasTemporary = temporary.length > 0;
  const refreshProtection = useEffectEvent(async () => {
    if (!temporary.length) return;
    try {
      await keep({ assetIds: temporary });
      setProtectionFailed(false);
    } catch {
      setProtectionFailed(true);
    }
  });
  useEffect(() => {
    if (!hasTemporary) return;
    const hour = 60 * 60 * 1000;
    let lastRefresh = Date.now();
    const refresh = () => {
      if (Date.now() - lastRefresh < hour) return;
      lastRefresh = Date.now();
      void refreshProtection();
    };
    const timer = window.setInterval(refresh, hour);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [hasTemporary]);
  const controllers = useRef(new Set<AbortController>());
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    const running = controllers.current;
    return () => {
      for (const controller of running) controller.abort();
    };
  }, []);

  // Serialize decoding and uploading to bound memory on mobile devices.
  function schedule(slot: Slot) {
    const job = slot.upload!;
    const { controller, file } = job;
    const { signal } = controller;
    controllers.current.add(controller);
    const update = (patch: Partial<Upload>) => {
      if (!signal.aborted)
        setSlots((rows) =>
          rows.map((row) =>
            row.upload?.controller === controller
              ? { ...row, upload: { ...row.upload, ...patch } }
              : row,
          ),
        );
    };
    queue.current = queue.current.then(async () => {
      let ticketId: AssetId | undefined;
      let sent = false;
      let preparing = true;
      try {
        signal.throwIfAborted();
        update({ phase: "preparing" });
        const prepared = await prepareImage(file);
        signal.throwIfAborted();
        preparing = false;
        update({ preview: prepared.file, phase: "sending" });
        const ticket = await authorize({
          assetType: "product",
          purpose: slot.original ? "replacement" : "upload",
          replacementOf: slot.original,
        });
        ticketId = ticket.ticketId;
        signal.throwIfAborted();
        await directUpload(ticket, prepared, {
          signal,
          onProgress: (progress) => update({ progress }),
        });
        sent = true;
        // Finalize by the issued ticket even if cancellation races completion.
        // Never persist URLs or IDs from the upload response.
        update({ phase: "verifying", progress: 100 });
        const verified = await finalize({
          ticketId,
          publicId: ticket.publicId,
        });
        if (verified.status !== "verified" || verified.assetId !== ticketId)
          throw Error();
        if (signal.aborted) return;
        const assetId = ticket.ticketId;
        setSlots((rows) =>
          rows.map((row) =>
            row.upload?.controller === controller
              ? { ...row, assetId, local: prepared.file, upload: undefined }
              : row,
          ),
        );
      } catch (error) {
        update({
          phase: "failed",
          error:
            preparing && error instanceof Error
              ? error.message
              : sent
                ? "تعذّر التحقق من الصورة."
                : "تعذّر رفع الصورة. تحقق من الاتصال وحاول مجددًا.",
        });
        if (ticketId && !sent) {
          // Server-side expiry covers disconnects and uncertain upload results.
          await abandon({ assetId: ticketId }).catch(() => undefined);
        }
      } finally {
        controllers.current.delete(controller);
      }
    });
  }

  function select(files: File[], replacement?: Slot) {
    if (!files.length) return;
    const file = files[0];
    if (replacement && replacement.local) {
      const existing = replacement.local;
      if (
        existing.name === file.name &&
        existing.size === file.size &&
        existing.type === file.type
      )
        return; // identical prepared file already present: no re-encode, no duplicate upload
    }
    if (replacement ? files.length !== 1 : slots.length + files.length > 6) {
      setNotice("يمكن إضافة ست صور فقط. اختر عددًا أقل.");
      return;
    }
    setNotice("");
    const additions: Slot[] = files.map((file, index) => ({
      ...replacement,
      key: replacement?.key ?? crypto.randomUUID(),
      isPrimary: replacement?.isPrimary ?? (!slots.length && index === 0),
      upload: {
        file,
        controller: new AbortController(),
        phase: "queued",
        progress: 0,
      },
    }));
    replacement?.upload?.controller.abort();
    setSlots((rows) =>
      replacement
        ? rows.map((row) =>
            row.key === replacement.key
              ? { ...row, upload: additions[0].upload }
              : row,
          )
        : [...rows, ...additions],
    );
    additions.forEach(schedule);
  }

  function remove(slot: Slot, cancel = false) {
    slot.upload?.controller.abort();
    setNotice("");
    setSlots((rows) =>
      cancel && slot.assetId
        ? rows.map((row) =>
            row.key === slot.key ? { ...row, upload: undefined } : row,
          )
        : without(rows, slot.key),
    );
  }
  function move(index: number, delta: number) {
    setSlots((rows) => {
      const next = rows.slice();
      next.splice(index + delta, 0, ...next.splice(index, 1));
      return next;
    });
  }
  function primary(key: string) {
    setSlots((rows) =>
      rows.map((row) => ({ ...row, isPrimary: row.key === key })),
    );
  }
  function describe(key: string, alt: string) {
    setSlots((rows) =>
      rows.map((row) => (row.key === key ? { ...row, alt } : row)),
    );
  }
  function reset(next?: AdminProduct) {
    for (const controller of controllers.current) controller.abort();
    setNotice("");
    setSlots(initial(next));
  }

  const original = product?.gallery ?? [];
  const dirty =
    slots.length !== original.length ||
    slots.some((row, index) => {
      const saved = original[index];
      return (
        !!row.upload ||
        row.assetId !== saved?.assetId ||
        row.isPrimary !== saved?.isPrimary ||
        (row.alt ?? "") !== (saved?.alt ?? "")
      );
    });
  const incomplete = slots.some((row) => !!row.upload || !row.assetId);
  const needsPrimary =
    !!product?.isActive && !slots.some((row) => row.isPrimary);
  const blocked = incomplete || needsPrimary;
  const gallery: Gallery | undefined =
    dirty && !blocked
      ? slots.map(({ assetId, isPrimary, alt }) => ({
          assetId: assetId!,
          isPrimary,
          alt: alt?.trim() || undefined,
        }))
      : undefined;
  return {
    slots,
    select,
    remove,
    move,
    primary,
    describe,
    reset,
    notice:
      notice ||
      (hasTemporary && protectionFailed
        ? "تعذّر تجديد حماية الصور المؤقتة. احفظ المنتج قريبًا أو أعد رفع الصور المنتهية."
        : ""),
    dirty,
    blocked,
    needsPrimary,
    gallery,
  };
}
