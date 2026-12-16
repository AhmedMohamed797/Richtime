/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as authz from "../authz.js";
import type * as cardReader from "../cardReader.js";
import type * as catalog from "../catalog.js";
import type * as catalogDomain from "../catalogDomain.js";
import type * as catalogMaintenance from "../catalogMaintenance.js";
import type * as catalogStats from "../catalogStats.js";
import type * as catalogVisibility from "../catalogVisibility.js";
import type * as categories from "../categories.js";
import type * as categoryMedia from "../categoryMedia.js";
import type * as fields from "../fields.js";
import type * as health from "../health.js";
import type * as media from "../media.js";
import type * as mediaCrypto from "../mediaCrypto.js";
import type * as mediaNode from "../mediaNode.js";
import type * as mediaVerification from "../mediaVerification.js";
import type * as products from "../products.js";
import type * as publicRead from "../publicRead.js";
import type * as readState from "../readState.js";
import type * as settings from "../settings.js";
import type * as summaryProjection from "../summaryProjection.js";
import type * as users from "../users.js";
import type * as validation from "../validation.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  authz: typeof authz;
  cardReader: typeof cardReader;
  catalog: typeof catalog;
  catalogDomain: typeof catalogDomain;
  catalogMaintenance: typeof catalogMaintenance;
  catalogStats: typeof catalogStats;
  catalogVisibility: typeof catalogVisibility;
  categories: typeof categories;
  categoryMedia: typeof categoryMedia;
  fields: typeof fields;
  health: typeof health;
  media: typeof media;
  mediaCrypto: typeof mediaCrypto;
  mediaNode: typeof mediaNode;
  mediaVerification: typeof mediaVerification;
  products: typeof products;
  publicRead: typeof publicRead;
  readState: typeof readState;
  settings: typeof settings;
  summaryProjection: typeof summaryProjection;
  users: typeof users;
  validation: typeof validation;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authGoogle: import("@convex-dev/auth/components/google/_generated/component.js").ComponentApi<"authGoogle">;
};
