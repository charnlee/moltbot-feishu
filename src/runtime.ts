/**
 * Runtime support for Feishu plugin
 * Provides access to Moltbot runtime services
 */

import type { MoltbotRuntime } from "moltbot/plugin-sdk";

let feishuRuntime: MoltbotRuntime | null = null;

/**
 * Set the Feishu runtime (called during plugin registration)
 */
export function setFeishuRuntime(runtime: MoltbotRuntime): void {
  feishuRuntime = runtime;
}

/**
 * Get the Feishu runtime
 */
export function getFeishuRuntime(): MoltbotRuntime {
  if (!feishuRuntime) {
    throw new Error("Feishu runtime not initialized");
  }
  return feishuRuntime;
}
