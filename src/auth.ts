/**
 * Feishu authentication module
 * Handles tenant access token management with caching
 */

import type { ResolvedFeishuAccount } from "./types.js";
import type { FeishuAccessTokenResponse } from "./types.js";

const FEISHU_API_BASE = "https://open.feishu.cn/open-apis";
const TOKEN_EXPIRE_BUFFER_MS = 5 * 60 * 1000; // 5 minutes buffer before expiry

/**
 * Token cache entry
 */
interface TokenCacheEntry {
  token: string;
  expiresAt: number;
}

/**
 * Token cache keyed by app_id
 */
const tokenCache = new Map<string, TokenCacheEntry>();

/**
 * Get cached token if valid
 */
function getCachedToken(appId: string): string | null {
  const entry = tokenCache.get(appId);
  if (!entry) return null;

  const now = Date.now();
  if (now >= entry.expiresAt - TOKEN_EXPIRE_BUFFER_MS) {
    tokenCache.delete(appId);
    return null;
  }

  return entry.token;
}

/**
 * Cache token with expiry
 */
function cacheToken(appId: string, token: string, expiresInSeconds: number): void {
  const expiresAt = Date.now() + expiresInSeconds * 1000;
  tokenCache.set(appId, { token, expiresAt });
}

/**
 * Fetch new tenant access token from Feishu API
 */
async function fetchTenantAccessToken(
  appId: string,
  appSecret: string,
): Promise<{ token: string; expire: number }> {
  const url = `${FEISHU_API_BASE}/auth/v3/tenant_access_token/internal`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      app_id: appId,
      app_secret: appSecret,
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Feishu auth API ${response.status}: ${text || response.statusText}`);
  }

  const data = (await response.json()) as FeishuAccessTokenResponse;

  if (data.code !== 0) {
    throw new Error(`Feishu auth failed: ${data.msg} (code: ${data.code})`);
  }

  if (!data.tenant_access_token) {
    throw new Error("Feishu auth response missing tenant_access_token");
  }

  return {
    token: data.tenant_access_token,
    expire: data.expire,
  };
}

/**
 * Get tenant access token for the account
 * Uses cache if available, otherwise fetches new token
 */
export async function getFeishuAccessToken(account: ResolvedFeishuAccount): Promise<string> {
  const { appId, appSecret } = account;

  if (!appId || !appSecret) {
    throw new Error("Feishu account missing appId or appSecret");
  }

  // Check cache first
  const cached = getCachedToken(appId);
  if (cached) {
    return cached;
  }

  // Fetch new token
  const { token, expire } = await fetchTenantAccessToken(appId, appSecret);

  // Cache the token
  cacheToken(appId, token, expire);

  return token;
}

/**
 * Clear cached token for an account (useful for testing or forced refresh)
 */
export function clearFeishuAccessToken(appId: string): void {
  tokenCache.delete(appId);
}

/**
 * Clear all cached tokens
 */
export function clearAllFeishuAccessTokens(): void {
  tokenCache.clear();
}
