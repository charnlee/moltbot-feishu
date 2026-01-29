/**
 * Feishu Webhook Handler
 * Handles incoming webhook events from Feishu
 */

import crypto from "node:crypto";
import type {
  FeishuWebhookRequest,
  FeishuUrlVerification,
  FeishuEventPayload,
  FeishuMessageEvent,
  ResolvedFeishuAccount,
} from "./types.js";

/**
 * Verify webhook request signature (when encrypt_key is configured)
 */
export function verifyFeishuSignature(params: {
  timestamp: string;
  nonce: string;
  encryptKey: string;
  bodySignature: string;
}): boolean {
  const { timestamp, nonce, encryptKey, bodySignature } = params;

  // Calculate expected signature
  const str = timestamp + nonce + encryptKey;
  const hash = crypto.createHash("sha256");
  hash.update(str);
  const expectedSignature = hash.digest("hex");

  return expectedSignature === bodySignature;
}

/**
 * Decrypt event data (when encrypt_key is configured)
 */
export function decryptFeishuEvent(encryptedData: string, encryptKey: string): string {
  const key = Buffer.from(encryptKey);

  // Parse encrypted data (format: base64)
  const encrypted = Buffer.from(encryptedData, "base64");

  // Extract IV (first 16 bytes) and ciphertext
  const iv = encrypted.subarray(0, 16);
  const ciphertext = encrypted.subarray(16);

  // Decrypt
  const decipher = crypto.createDecipheriv("aes-256-cbc", key, iv);
  let decrypted = decipher.update(ciphertext);
  decrypted = Buffer.concat([decrypted, decipher.final()]);

  return decrypted.toString("utf8");
}

/**
 * Check if request is URL verification challenge
 */
export function isFeishuUrlVerification(data: any): data is FeishuUrlVerification {
  return (
    typeof data === "object" &&
    data !== null &&
    data.type === "url_verification" &&
    typeof data.challenge === "string" &&
    typeof data.token === "string"
  );
}

/**
 * Check if request is an event payload
 */
export function isFeishuEventPayload(data: any): data is FeishuEventPayload {
  return (
    typeof data === "object" &&
    data !== null &&
    typeof data.schema === "string" &&
    typeof data.header === "object" &&
    typeof data.event === "object"
  );
}

/**
 * Handle URL verification challenge
 */
export function handleFeishuUrlVerification(
  data: FeishuUrlVerification,
  account: ResolvedFeishuAccount,
): { challenge: string } {
  // Verify token if configured
  if (account.verificationToken && data.token !== account.verificationToken) {
    throw new Error("Feishu verification token mismatch");
  }

  return { challenge: data.challenge };
}

/**
 * Parse message content based on message type
 */
export function parseFeishuMessageContent(
  messageType: string,
  content: string,
): { text?: string; imageKey?: string; fileKey?: string } {
  try {
    const parsed = JSON.parse(content);

    switch (messageType) {
      case "text":
        return { text: parsed.text };
      case "image":
        return { imageKey: parsed.image_key };
      case "file":
        return { fileKey: parsed.file_key };
      default:
        return {};
    }
  } catch {
    return {};
  }
}

/**
 * Extract sender ID from message event
 */
export function extractFeishuSenderId(event: FeishuMessageEvent): string {
  const { sender } = event;
  return (
    sender.sender_id.open_id ||
    sender.sender_id.union_id ||
    sender.sender_id.user_id ||
    "unknown"
  );
}

/**
 * Check if bot is mentioned in the message
 */
export function isFeishuBotMentioned(event: FeishuMessageEvent, botOpenId?: string): boolean {
  const { message } = event;

  if (!message.mentions || message.mentions.length === 0) {
    return false;
  }

  if (!botOpenId) {
    // If bot open_id is not known, assume mentioned if any mentions exist
    return true;
  }

  // Check if bot is in mentions list
  return message.mentions.some((mention) => {
    return (
      mention.id.open_id === botOpenId ||
      mention.id.union_id === botOpenId ||
      mention.id.user_id === botOpenId
    );
  });
}

/**
 * Check if message is in a group chat
 */
export function isFeishuGroupMessage(event: FeishuMessageEvent): boolean {
  return event.message.chat_type === "group";
}

/**
 * Extract plain text from message (remove @ mentions)
 */
export function extractFeishuPlainText(text: string, mentions?: FeishuMessageEvent["message"]["mentions"]): string {
  let plainText = text;

  if (mentions && mentions.length > 0) {
    // Remove @ mentions from text
    for (const mention of mentions) {
      const mentionPattern = new RegExp(`@${mention.name}\\s*`, "g");
      plainText = plainText.replace(mentionPattern, "");
    }
  }

  return plainText.trim();
}

/**
 * Webhook event handler interface
 */
export interface FeishuWebhookHandler {
  onMessage?: (event: FeishuMessageEvent, account: ResolvedFeishuAccount) => Promise<void>;
  onOtherEvent?: (eventType: string, event: any, account: ResolvedFeishuAccount) => Promise<void>;
}

/**
 * Process webhook event
 */
export async function processFeishuWebhookEvent(
  payload: FeishuEventPayload,
  account: ResolvedFeishuAccount,
  handler: FeishuWebhookHandler,
): Promise<void> {
  const { header, event } = payload;

  // Verify token if configured
  if (account.verificationToken && header.token !== account.verificationToken) {
    throw new Error("Feishu event token mismatch");
  }

  // Verify app_id
  if (header.app_id !== account.appId) {
    throw new Error(
      `Feishu event app_id mismatch: expected ${account.appId}, got ${header.app_id}`,
    );
  }

  // Handle different event types
  switch (header.event_type) {
    case "im.message.receive_v1":
      if (handler.onMessage) {
        await handler.onMessage(event as FeishuMessageEvent, account);
      }
      break;

    default:
      if (handler.onOtherEvent) {
        await handler.onOtherEvent(header.event_type, event, account);
      }
      break;
  }
}
