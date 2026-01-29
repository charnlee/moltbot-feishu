/**
 * Moltbot Feishu/Lark Channel Plugin
 *
 * This plugin integrates Feishu (Lark) messaging platform with Moltbot,
 * enabling AI conversations through Feishu bots.
 *
 * @packageDocumentation
 */

import type { MoltbotPluginApi } from "moltbot/plugin-sdk";
import { feishuPlugin, handleFeishuWebhookRequest } from "./src/channel.js";
import { setFeishuRuntime } from "./src/runtime.js";

const plugin = {
  id: "feishu",
  name: "Feishu",
  description: "Feishu/Lark channel plugin for enterprise messaging",
  configSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      webhookPath: {
        type: "string",
        description: "Webhook path prefix for Feishu event callbacks",
      },
    },
  },
  register(api: MoltbotPluginApi) {
    api.logger.info("Registering Feishu channel plugin");

    // Set runtime for access to Moltbot services
    setFeishuRuntime(api.runtime);

    // Register the channel
    api.registerChannel({ plugin: feishuPlugin });

    // Register HTTP handler for webhooks
    api.registerHttpHandler(handleFeishuWebhookRequest);

    api.logger.info("Feishu channel plugin registered successfully");
  },
};

export default plugin;
