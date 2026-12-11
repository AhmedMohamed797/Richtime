// The baseline has no product-delete endpoint. Install only in its disposable copy.
import { v } from "convex/values";
import { internalMutation } from "./_generated/server";

export const deleteProduct = internalMutation({
  args: { id: v.id("products") },
  handler: (ctx, { id }) => ctx.db.delete("products", id),
});
