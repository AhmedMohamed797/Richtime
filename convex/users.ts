import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { vGoogleProfile } from "@convex-dev/auth/methods/google/server";
import { env, internalMutation, query } from "./_generated/server";
import { rejectUnauthorizedAdmin, requireAdmin } from "./authz";

export const getAdminStatus = query({
  args: {},
  returns: v.union(
    v.object({ status: v.literal("ADMIN") }),
    v.object({ status: v.literal("ANONYMOUS") }),
    v.object({ status: v.literal("ADMIN_NOT_CONFIGURED") }),
    v.object({ status: v.literal("UNAUTHORIZED_ADMIN") }),
  ),
  handler: async (ctx) => {
    try {
      await requireAdmin(ctx);
      return { status: "ADMIN" as const };
    } catch (error) {
      if (error instanceof ConvexError) {
        const data = error.data as { code?: unknown } | undefined;
        if (data?.code === "ADMIN_NOT_CONFIGURED") {
          return { status: "ADMIN_NOT_CONFIGURED" as const };
        }
        if (data?.code === "UNAUTHORIZED_ADMIN") {
          return { status: "UNAUTHORIZED_ADMIN" as const };
        }
      }
      return { status: "ANONYMOUS" as const };
    }
  },
});

export const createUserGoogle = internalMutation({
  args: {
    method: v.object({
      name: v.literal("google"),
      profile: vGoogleProfile,
    }),
  },
  returns: v.id("users"),
  handler: async (ctx, { method }) => {
    const subject = rejectUnauthorizedAdmin(
      method.profile,
      env.RICHTIME_ADMIN_GOOGLE_SUB,
    );

    const existing = await ctx.db
      .query("users")
      .withIndex("by_google_id", (q) => q.eq("googleId", subject))
      .unique();
    if (existing) return existing._id;

    return await ctx.db.insert("users", {
      googleId: subject,
      email: method.profile.email,
      emailVerified: method.profile.emailVerified,
      name: method.profile.name,
      picture: method.profile.picture,
    });
  },
});

export const onSignInGoogle = internalMutation({
  args: {
    method: v.object({
      name: v.literal("google"),
      profile: vGoogleProfile,
    }),
    userId: v.id("users"),
  },
  returns: v.null(),
  handler: async (ctx, { method, userId }) => {
    const subject = rejectUnauthorizedAdmin(
      method.profile,
      env.RICHTIME_ADMIN_GOOGLE_SUB,
    );
    const user = await ctx.db.get("users", userId);
    if (user === null || user.googleId !== subject || !user.emailVerified) {
      throw new ConvexError({ code: "UNAUTHORIZED_ADMIN" });
    }
    if (
      method.profile.email !== undefined ||
      method.profile.name !== undefined
    ) {
      await ctx.db.patch("users", userId, {
        email: method.profile.email,
        emailVerified: method.profile.emailVerified,
        name: method.profile.name,
        picture: method.profile.picture,
      });
    }
    return null;
  },
});

export const getCurrentUser = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      id: v.id("users"),
      googleId: v.string(),
      email: v.optional(v.string()),
      name: v.optional(v.string()),
      isAdmin: v.boolean(),
    }),
  ),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const user = await ctx.db.get("users", userId);
    if (user === null) return null;
    const subject = env.RICHTIME_ADMIN_GOOGLE_SUB?.trim();
    return {
      id: user._id,
      googleId: user.googleId,
      email: user.email,
      name: user.name,
      isAdmin: !!subject && user.emailVerified && user.googleId === subject,
    };
  },
});
