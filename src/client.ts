/**
 * Feishu API Client
 * Implements core Feishu Open Platform API methods
 */

import { getFeishuAccessToken } from "./auth.js";
import type {
  ResolvedFeishuAccount,
  FeishuMessageType,
  FeishuReceiveIdType,
  FeishuSendMessageRequest,
  FeishuSendMessageResponse,
  FeishuTextContent,
} from "./types.js";

const FEISHU_API_BASE = "https://open.feishu.cn/open-apis";

/**
 * Feishu API error
 */
export class FeishuApiError extends Error {
  code: number;
  msg: string;

  constructor(code: number, msg: string) {
    super(`Feishu API error ${code}: ${msg}`);
    this.code = code;
    this.msg = msg;
  }
}

/**
 * Generic fetch helper for Feishu API
 */
async function fetchFeishuApi<T>(
  account: ResolvedFeishuAccount,
  path: string,
  init?: RequestInit,
): Promise<T> {
  const token = await getFeishuAccessToken(account);
  const url = `${FEISHU_API_BASE}${path}`;

  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Feishu API ${response.status}: ${text || response.statusText}`);
  }

  const data = await response.json();

  // Check Feishu's response code
  if (typeof data === "object" && data !== null && "code" in data) {
    const feishuResponse = data as { code: number; msg?: string };
    if (feishuResponse.code !== 0) {
      throw new FeishuApiError(feishuResponse.code, feishuResponse.msg || "Unknown error");
    }
  }

  return data as T;
}

/**
 * Send a text message
 */
export async function sendFeishuTextMessage(params: {
  account: ResolvedFeishuAccount;
  receiveId: string;
  receiveIdType: FeishuReceiveIdType;
  text: string;
  replyTo?: string;
}): Promise<string> {
  const { account, receiveId, receiveIdType, text, replyTo } = params;

  const content: FeishuTextContent = { text };

  const body: FeishuSendMessageRequest & { root_id?: string } = {
    receive_id: receiveId,
    msg_type: "text",
    content: JSON.stringify(content),
  };

  if (replyTo) {
    body.root_id = replyTo;
  }

  const response = await fetchFeishuApi<FeishuSendMessageResponse>(
    account,
    `/im/v1/messages?receive_id_type=${receiveIdType}`,
    {
      method: "POST",
      body: JSON.stringify(body),
    },
  );

  if (!response.data?.message_id) {
    throw new Error("Feishu send message response missing message_id");
  }

  return response.data.message_id;
}

/**
 * Send a message (generic)
 */
export async function sendFeishuMessage(params: {
  account: ResolvedFeishuAccount;
  receiveId: string;
  receiveIdType: FeishuReceiveIdType;
  msgType: FeishuMessageType;
  content: any;
  replyTo?: string;
}): Promise<string> {
  const { account, receiveId, receiveIdType, msgType, content, replyTo } = params;

  const body: FeishuSendMessageRequest & { root_id?: string } = {
    receive_id: receiveId,
    msg_type: msgType,
    content: typeof content === "string" ? content : JSON.stringify(content),
  };

  if (replyTo) {
    body.root_id = replyTo;
  }

  const response = await fetchFeishuApi<FeishuSendMessageResponse>(
    account,
    `/im/v1/messages?receive_id_type=${receiveIdType}`,
    {
      method: "POST",
      body: JSON.stringify(body),
    },
  );

  if (!response.data?.message_id) {
    throw new Error("Feishu send message response missing message_id");
  }

  return response.data.message_id;
}

/**
 * Reply to a message
 */
export async function replyFeishuMessage(params: {
  account: ResolvedFeishuAccount;
  messageId: string;
  msgType: FeishuMessageType;
  content: any;
}): Promise<string> {
  const { account, messageId, msgType, content } = params;

  const body = {
    msg_type: msgType,
    content: typeof content === "string" ? content : JSON.stringify(content),
  };

  const response = await fetchFeishuApi<FeishuSendMessageResponse>(
    account,
    `/im/v1/messages/${messageId}/reply`,
    {
      method: "POST",
      body: JSON.stringify(body),
    },
  );

  if (!response.data?.message_id) {
    throw new Error("Feishu reply message response missing message_id");
  }

  return response.data.message_id;
}

/**
 * Update a message (edit)
 */
export async function updateFeishuMessage(params: {
  account: ResolvedFeishuAccount;
  messageId: string;
  content: string;
}): Promise<void> {
  const { account, messageId, content } = params;

  await fetchFeishuApi(account, `/im/v1/messages/${messageId}`, {
    method: "PATCH",
    body: JSON.stringify({
      content,
    }),
  });
}

/**
 * Delete a message
 */
export async function deleteFeishuMessage(params: {
  account: ResolvedFeishuAccount;
  messageId: string;
}): Promise<void> {
  const { account, messageId } = params;

  await fetchFeishuApi(account, `/im/v1/messages/${messageId}`, {
    method: "DELETE",
  });
}

/**
 * Get message details
 */
export async function getFeishuMessage(params: {
  account: ResolvedFeishuAccount;
  messageId: string;
}): Promise<any> {
  const { account, messageId } = params;

  const response = await fetchFeishuApi(account, `/im/v1/messages/${messageId}`, {
    method: "GET",
  });

  return response;
}

/**
 * Upload image and get image_key
 */
export async function uploadFeishuImage(params: {
  account: ResolvedFeishuAccount;
  imageData: Buffer;
  imageType: "message" | "avatar";
}): Promise<string> {
  const { account, imageData, imageType } = params;

  const token = await getFeishuAccessToken(account);

  const formData = new FormData();
  const blob = new Blob([imageData]);
  formData.append("image", blob);
  formData.append("image_type", imageType);

  const response = await fetch(`${FEISHU_API_BASE}/im/v1/images`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Feishu upload image ${response.status}: ${text || response.statusText}`);
  }

  const data = (await response.json()) as {
    code: number;
    msg?: string;
    data?: { image_key?: string };
  };

  if (data.code !== 0) {
    throw new FeishuApiError(data.code, data.msg || "Upload image failed");
  }

  if (!data.data?.image_key) {
    throw new Error("Feishu upload image response missing image_key");
  }

  return data.data.image_key;
}

/**
 * Upload file and get file_key
 */
export async function uploadFeishuFile(params: {
  account: ResolvedFeishuAccount;
  fileData: Buffer;
  fileName: string;
  fileType: "opus" | "mp4" | "pdf" | "doc" | "xls" | "ppt" | "stream";
}): Promise<string> {
  const { account, fileData, fileName, fileType } = params;

  const token = await getFeishuAccessToken(account);

  const formData = new FormData();
  const blob = new Blob([fileData]);
  formData.append("file", blob, fileName);
  formData.append("file_type", fileType);
  formData.append("file_name", fileName);

  const response = await fetch(`${FEISHU_API_BASE}/im/v1/files`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Feishu upload file ${response.status}: ${text || response.statusText}`);
  }

  const data = (await response.json()) as {
    code: number;
    msg?: string;
    data?: { file_key?: string };
  };

  if (data.code !== 0) {
    throw new FeishuApiError(data.code, data.msg || "Upload file failed");
  }

  if (!data.data?.file_key) {
    throw new Error("Feishu upload file response missing file_key");
  }

  return data.data.file_key;
}

/**
 * Get bot info
 */
export async function getFeishuBotInfo(account: ResolvedFeishuAccount): Promise<any> {
  const response = await fetchFeishuApi(account, "/bot/v3/info", {
    method: "GET",
  });

  return response;
}
