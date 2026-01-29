/**
 * Type definitions for Feishu plugin
 */

/**
 * Feishu account configuration
 */
export interface FeishuAccount {
  accountId: string;
  enabled: boolean;
  appId: string;
  appSecret: string;
  verificationToken?: string;
  encryptKey?: string;
}

/**
 * Resolved Feishu account with computed fields
 */
export interface ResolvedFeishuAccount extends FeishuAccount {
  name?: string;
}

/**
 * Feishu plugin configuration
 */
export interface FeishuPluginConfig {
  webhookPath?: string;
}

/**
 * Feishu access token response
 */
export interface FeishuAccessTokenResponse {
  code: number;
  msg: string;
  tenant_access_token?: string;
  expire: number;
}

/**
 * Feishu message types
 */
export type FeishuMessageType = "text" | "image" | "file" | "audio" | "video" | "interactive";

/**
 * Feishu message content
 */
export interface FeishuTextContent {
  text: string;
}

export interface FeishuImageContent {
  image_key: string;
}

export interface FeishuFileContent {
  file_key: string;
}

/**
 * Feishu message request
 */
export interface FeishuSendMessageRequest {
  receive_id: string;
  msg_type: FeishuMessageType;
  content: string;
  uuid?: string;
}

/**
 * Feishu message response
 */
export interface FeishuSendMessageResponse {
  code: number;
  msg: string;
  data?: {
    message_id: string;
    root_id?: string;
    parent_id?: string;
    msg_type: string;
    create_time: string;
    update_time: string;
  };
}

/**
 * Feishu event header
 */
export interface FeishuEventHeader {
  event_id: string;
  event_type: string;
  create_time: string;
  token: string;
  app_id: string;
  tenant_key: string;
}

/**
 * Feishu message event
 */
export interface FeishuMessageEvent {
  sender: {
    sender_id: {
      union_id?: string;
      user_id?: string;
      open_id?: string;
    };
    sender_type: string;
    tenant_key: string;
  };
  message: {
    message_id: string;
    root_id?: string;
    parent_id?: string;
    create_time: string;
    chat_id: string;
    chat_type: string;
    message_type: string;
    content: string;
    mentions?: Array<{
      key: string;
      id: {
        union_id?: string;
        user_id?: string;
        open_id?: string;
      };
      name: string;
      tenant_key: string;
    }>;
  };
}

/**
 * Feishu event payload
 */
export interface FeishuEventPayload {
  schema: string;
  header: FeishuEventHeader;
  event: FeishuMessageEvent | any;
}

/**
 * Feishu URL verification challenge
 */
export interface FeishuUrlVerification {
  challenge: string;
  token: string;
  type: "url_verification";
}

/**
 * Feishu webhook request
 */
export type FeishuWebhookRequest = FeishuEventPayload | FeishuUrlVerification;

/**
 * Message receive ID type
 */
export type FeishuReceiveIdType = "open_id" | "user_id" | "union_id" | "email" | "chat_id";
