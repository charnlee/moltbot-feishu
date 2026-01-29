/**
 * Feishu account management
 */

import type { MoltbotConfig } from "moltbot/plugin-sdk";
import type { ResolvedFeishuAccount } from "./types.js";

const DEFAULT_ACCOUNT_ID = "default";

/**
 * List all Feishu account IDs from config
 */
export function listFeishuAccountIds(cfg: MoltbotConfig): string[] {
  const accounts = cfg.channels?.feishu?.accounts;
  if (!accounts || typeof accounts !== "object") {
    return [];
  }
  return Object.keys(accounts);
}

/**
 * Resolve a Feishu account from config
 */
export function resolveFeishuAccount(
  cfg: MoltbotConfig,
  accountId?: string,
): ResolvedFeishuAccount {
  const resolvedAccountId = accountId || DEFAULT_ACCOUNT_ID;
  const accounts = cfg.channels?.feishu?.accounts;

  if (!accounts || typeof accounts !== "object") {
    return {
      accountId: resolvedAccountId,
      enabled: false,
      appId: "",
      appSecret: "",
    };
  }

  const account = accounts[resolvedAccountId];

  if (!account || typeof account !== "object") {
    return {
      accountId: resolvedAccountId,
      enabled: false,
      appId: "",
      appSecret: "",
    };
  }

  return {
    accountId: resolvedAccountId,
    enabled: account.enabled === true,
    appId: account.appId || "",
    appSecret: account.appSecret || "",
    verificationToken: account.verificationToken,
    encryptKey: account.encryptKey,
    name: account.name,
  };
}

/**
 * Find account by app_id
 */
export function findFeishuAccountByAppId(
  cfg: MoltbotConfig,
  appId: string,
): ResolvedFeishuAccount | null {
  const accountIds = listFeishuAccountIds(cfg);

  for (const accountId of accountIds) {
    const account = resolveFeishuAccount(cfg, accountId);
    if (account.appId === appId) {
      return account;
    }
  }

  return null;
}
