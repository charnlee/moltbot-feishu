/**
 * 本地类型定义文件
 * 因为 npm 上的 moltbot 包尚未提供完整的类型定义
 */

declare module "moltbot/plugin-sdk" {
  export interface MoltbotConfig {
    channels?: {
      feishu?: {
        accounts?: Record<string, FeishuAccountConfig>;
      };
    };
  }

  export interface FeishuAccountConfig {
    appId?: string;
    appSecret?: string;
    encryptKey?: string;
    verificationToken?: string;
    label?: string;
    name?: string;
    enabled?: boolean;
  }

  export interface SendTextParams<TAccount = any> {
    text: string;
    to: string;
    account: TAccount;
    replyTo?: string;
  }

  export interface SendTextResult {
    ok: boolean;
    messageId?: string;
    error?: string;
  }

  export interface StartParams<TAccount = any> {
    config: MoltbotConfig;
    account: TAccount;
  }

  export interface StartResult {
    ok: boolean;
    error?: string;
  }

  export interface StopParams<TAccount = any> {
    account: TAccount;
  }

  export interface StopResult {
    ok: boolean;
    error?: string;
  }

  export interface CheckParams<TAccount = any> {
    account: TAccount;
  }

  export interface CheckResult {
    ok: boolean;
    error?: string;
  }

  export interface ChannelPlugin<TAccount = any> {
    id: string;
    meta: {
      id: string;
      label: string;
      selectionLabel: string;
      docsPath: string;
      docsLabel: string;
      blurb: string;
      aliases?: string[];
    };
    capabilities: {
      chatTypes: ("direct" | "group")[];
      reactions: boolean;
      threads: boolean;
      media: {
        image?: { send: boolean; receive: boolean };
        video?: { send: boolean; receive: boolean };
        audio?: { send: boolean; receive: boolean };
        file?: { send: boolean; receive: boolean };
      };
    };
    config: {
      listAccountIds: (cfg: MoltbotConfig) => string[];
      resolveAccount: (cfg: MoltbotConfig, accountId: string) => TAccount;
      isConfigured: (account: TAccount) => boolean;
      describeAccount: (account: TAccount) => {
        accountId: string;
        name: string;
        enabled: boolean;
        configured: boolean;
        [key: string]: any;
      };
    };
    outbound?: {
      deliveryMode: string;
      sendText: (params: SendTextParams<TAccount>) => Promise<SendTextResult>;
    };
    gateway?: {
      start: (params: StartParams<TAccount>) => Promise<StartResult>;
      stop: (params: StopParams<TAccount>) => Promise<StopResult>;
    };
    status?: {
      check: (params: CheckParams<TAccount>) => Promise<CheckResult>;
    };
  }

  export interface MoltbotRuntime {
    config: MoltbotConfig;
    logger: {
      info: (message: string, ...args: any[]) => void;
      warn: (message: string, ...args: any[]) => void;
      error: (message: string, ...args: any[]) => void;
      debug: (message: string, ...args: any[]) => void;
    };
    handleIncomingMessage: (params: {
      channelId: string;
      accountId: string;
      message: {
        from: string;
        text?: string;
        [key: string]: any;
      };
      replyFn: (text: string) => Promise<void>;
    }) => Promise<void>;
  }
}
