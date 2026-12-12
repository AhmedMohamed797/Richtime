import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import { env, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";

export type AdminGoogleProfile = {
  id: string;
  emailVerified: boolean;
};

export function authorizedGoogleProfile(
  profile: AdminGoogleProfile,
  configuredSubject: string | undefined,
):
  | { allowed: true; subject: string }
  | { allowed: false; code: "ADMIN_NOT_CONFIGURED" | "UNAUTHORIZED_ADMIN" } {
  const subject = configuredSubject?.trim();
  if (!subject) return { allowed: false, code: "ADMIN_NOT_CONFIGURED" };
  if (!profile.emailVerified || profile.id !== subject)
    return { allowed: false, code: "UNAUTHORIZED_ADMIN" };
  return { allowed: true, subject };
}

export function rejectUnauthorizedAdmin(
  profile: AdminGoogleProfile,
  configuredSubject: string | undefined,
) {
  const result = authorizedGoogleProfile(profile, configuredSubject);
  if (!result.allowed) throw new ConvexError({ code: result.code });
  return result.subject;
}

export async function requireAdmin(
  ctx: QueryCtx | MutationCtx,
): Promise<{ userId: Id<"users">; user: Doc<"users"> }> {
  const subject = env.RICHTIME_ADMIN_GOOGLE_SUB?.trim();
  if (!subject) throw new ConvexError({ code: "ADMIN_NOT_CONFIGURED" });

  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new ConvexError({ code: "UNAUTHENTICATED" });

  const user = await ctx.db.get("users", userId);
  if (user === null || !user.emailVerified || user.googleId !== subject) {
    throw new ConvexError({ code: "UNAUTHORIZED_ADMIN" });
  }
  return { userId, user };
}
