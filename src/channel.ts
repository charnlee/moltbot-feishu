/**
 * Feishu Channel Implementation
 *
 * Implements the Moltbot channel interface for Feishu/Lark.
 */

import type { ChannelPlugin } from "moltbot/plugin-sdk";
import type { ResolvedFeishuAccount } from "./types.js";
import { listFeishuAccountIds, resolveFeishuAccount, findFeishuAccountByAppId } from "./accounts.js";
import {
  sendFeishuTextMessage,
  sendFeishuMessage,
  getFeishuBotInfo,
  FeishuApiError,
} from "./client.js";
import {
  isFeishuUrlVerification,
  isFeishuEventPayload,
  handleFeishuUrlVerification,
  processFeishuWebhookEvent,
  parseFeishuMessageContent,
  extractFeishuSenderId,
  isFeishuGroupMessage,
  isFeishuBotMentioned,
  extractFeishuPlainText,
  type FeishuWebhookHandler,
} from "./webhook.js";
import { getFeishuRuntime } from "./runtime.js";

/**
 * Feishu channel plugin implementation
 */
export const feishuPlugin: ChannelPlugin<ResolvedFeishuAccount> = {
  id: "feishu",
  meta: {
    id: "feishu",
    label: "Feishu",
    selectionLabel: "Feishu/Lark (飞书)",
    docsPath: "/channels/feishu",
    docsLabel: "feishu",
    blurb: "飞书/Lark 企业通讯集成，支持单聊、群聊、富媒体消息",
    aliases: ["lark"],
  },
  capabilities: {
    chatTypes: ["direct", "group"],
    reactions: false,
    threads: true, // Feishu supports thread replies
    media: {
      image: { send: true, receive: true },
      video: { send: false, receive: true },
      audio: { send: false, receive: true },
      file: { send: true, receive: true },
    },
  },
  config: {
    listAccountIds: (cfg) => listFeishuAccountIds(cfg),
    resolveAccount: (cfg, accountId) => resolveFeishuAccount(cfg, accountId),
    isConfigured: (account) => Boolean(account.appId && account.appSecret),
    describeAccount: (account: ResolvedFeishuAccount) => ({
      accountId: account.accountId,
      name: account.name || account.accountId,
      enabled: account.enabled,
      configured: Boolean(account.appId && account.appSecret),
    }),
  },
  outbound: {
    deliveryMode: "direct",
    sendText: async ({ text, to, account, replyTo }) => {
      try {
        // Determine receive_id_type based on the format of 'to'
        let receiveIdType: "chat_id" | "open_id" = "chat_id";

        // If 'to' looks like a user ID (starts with "ou_"), use open_id
        if (to.startsWith("ou_") || to.startsWith("on_")) {
          receiveIdType = "open_id";
        }

        const messageId = await sendFeishuTextMessage({
          account,
          receiveId: to,
          receiveIdType,
          text,
          replyTo,
        });

        return {
          ok: true,
          messageId,
        };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        return {
          ok: false,
          error: `Failed to send Feishu message: ${errorMessage}`,
        };
      }
    },
  },
  gateway: {
    start: async ({ config, account }) => {
      try {
        // Verify account credentials by fetching bot info
        await getFeishuBotInfo(account);

        getFeishuRuntime().logger?.info(`Feishu gateway started for account ${account.accountId}`);

        return { ok: true };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        return {
          ok: false,
          error: `Failed to start Feishu gateway: ${errorMessage}`,
        };
      }
    },
    stop: async ({ account }) => {
      getFeishuRuntime().logger?.info(`Feishu gateway stopped for account ${account.accountId}`);
      return { ok: true };
    },
  },
  status: {
    check: async ({ account }: { account: ResolvedFeishuAccount }) => {
      try {
        // Check credentials by fetching bot info
        const botInfo = await getFeishuBotInfo(account);

        return {
          ok: true,
          status: "online",
          details: {
            accountId: account.accountId,
            appId: account.appId,
            botName: botInfo?.bot?.app_name || "unknown",
            connected: true,
          },
        };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        return {
          ok: false,
          status: "offline",
          error: errorMessage,
          details: {
            accountId: account.accountId,
            appId: account.appId,
            connected: false,
          },
        };
      }
    },
  },
};

/**
 * HTTP handler for Feishu webhook
 */
export async function handleFeishuWebhookRequest(params: {
  request: Request;
  config: any;
}): Promise<Response | null> {
  const { request, config } = params;
  const url = new URL(request.url);

  // Check if this is a Feishu webhook request
  const pluginConfig = config.plugins?.entries?.feishu?.config;
  const webhookPath = pluginConfig?.webhookPath || "/webhook/feishu";

  if (!url.pathname.startsWith(webhookPath)) {
    return null; // Not a Feishu webhook
  }

  try {
    const body = await request.json();

    // Handle URL verification challenge
    if (isFeishuUrlVerification(body)) {
      // Try to find the account (use app_id if available)
      const account = config.channels?.feishu?.accounts?.default
        ? resolveFeishuAccount(config, "default")
        : null;

      if (!account) {
        return new Response(JSON.stringify({ error: "No Feishu account configured" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      const response = handleFeishuUrlVerification(body, account);

      return new Response(JSON.stringify(response), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Handle event payload
    if (isFeishuEventPayload(body)) {
      const { header } = body;

      // Find the account by app_id
      const account = findFeishuAccountByAppId(config, header.app_id);

      if (!account) {
        return new Response(
          JSON.stringify({ error: `No account found for app_id: ${header.app_id}` }),
          {
            status: 400,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      if (!account.enabled) {
        return new Response(JSON.stringify({ error: "Account is disabled" }), {
          status: 403,
          headers: { "Content-Type": "application/json" },
        });
      }

      // Create webhook handler
      const handler: FeishuWebhookHandler = {
        onMessage: async (event, account) => {
          const runtime = getFeishuRuntime();
          const { message, sender } = event;

          // Parse message content
          const parsed = parseFeishuMessageContent(message.message_type, message.content);

          // Check if this is a group message
          const isGroup = isFeishuGroupMessage(event);

          // For group messages, check if bot is mentioned
          if (isGroup) {
            const isMentioned = isFeishuBotMentioned(event);
            if (!isMentioned) {
              // Ignore group messages where bot is not mentioned
              return;
            }
          }

          // Extract sender ID
          const senderId = extractFeishuSenderId(event);

          // Extract plain text (remove mentions)
          const plainText = parsed.text ? extractFeishuPlainText(parsed.text, message.mentions) : "";

          if (!plainText && !parsed.imageKey && !parsed.fileKey) {
            // No meaningful content
            return;
          }

          // Route message to Moltbot gateway
          // This would integrate with Moltbot's message routing system
          runtime.logger?.info(`Received Feishu message from ${senderId}: ${plainText || "(media)"}`);

          // TODO: Integrate with Moltbot's message routing
          // For now, just log the message
        },
        onOtherEvent: async (eventType, event, account) => {
          const runtime = getFeishuRuntime();
          runtime.logger?.debug(`Received Feishu event: ${eventType}`);
        },
      };

      // Process the event
      await processFeishuWebhookEvent(body, account, handler);

      // Return success response
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Unknown request format
    return new Response(JSON.stringify({ error: "Unknown request format" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    getFeishuRuntime().logger?.error(`Feishu webhook error: ${errorMessage}`);

    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
