// 通用 CPA 管理接口封装。
//
// 这个模块从 index.html 中拆出，供后续构建版 CPA_checker 和
// Number-Pool-Manager 的 C# 实现对齐接口语义。

export const CODEX_USAGE_URL = "https://chatgpt.com/backend-api/wham/usage";
export const DEFAULT_CODEX_USER_AGENT =
  "codex_cli_rs/0.76.0 (Debian 13.0.0; x86_64) WindowsTerminal";

export function normalizeManagementBase(server) {
  let value = String(server || "").trim().replace(/\/+$/, "");
  if (!value) return "";
  if (!/^https?:\/\//i.test(value)) value = `http://${value}`;
  if (/\/v0\/management$/i.test(value)) return value;
  return `${value}/v0/management`;
}

export function buildManagementHeaders(token) {
  const headers = { "Content-Type": "application/json" };
  const value = String(token || "").trim();
  if (value) headers.Authorization = `Bearer ${value}`;
  return headers;
}

async function readErrorMessage(resp, fallback) {
  let detail = "";
  try {
    const payload = await resp.json();
    detail = payload?.error || payload?.message || "";
  } catch {}
  return `${fallback}: HTTP ${resp.status}${detail ? ` – ${detail}` : ""}`;
}

export async function fetchAuthFiles(base, headers) {
  const resp = await fetch(`${base}/auth-files`, { headers });
  if (!resp.ok) {
    throw new Error(await readErrorMessage(resp, "获取认证文件失败"));
  }
  const data = await resp.json();
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.files)) return data.files;
  return [];
}

export async function toggleAuthStatus(base, headers, name, disabled) {
  const resp = await fetch(`${base}/auth-files/status`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ name, disabled }),
  });
  if (!resp.ok) {
    throw new Error(await readErrorMessage(resp, "操作失败"));
  }
}

export async function deleteAuthFile(base, headers, name) {
  const resp = await fetch(`${base}/auth-files?name=${encodeURIComponent(name)}`, {
    method: "DELETE",
    headers,
  });
  if (!resp.ok) {
    throw new Error(await readErrorMessage(resp, "删除失败"));
  }
}

export async function apiCall(base, headers, payload) {
  const resp = await fetch(`${base}/api-call`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  if (!resp.ok) {
    throw new Error(await readErrorMessage(resp, "api-call 失败"));
  }
  return resp.json();
}

export async function fetchCodexQuota(base, headers, file, { usageUrl, accountId, userAgent } = {}) {
  const authIndex = file?.auth_index;
  if (authIndex == null) throw new Error("缺少 auth_index");
  if (!accountId) throw new Error("无法获取 Chatgpt-Account-Id");

  const result = await apiCall(base, headers, {
    auth_index: String(authIndex),
    method: "GET",
    url: usageUrl || CODEX_USAGE_URL,
    header: {
      Authorization: "Bearer $TOKEN$",
      "Content-Type": "application/json",
      "User-Agent": userAgent || DEFAULT_CODEX_USER_AGENT,
      "Chatgpt-Account-Id": accountId,
    },
  });

  const statusCode = result.status_code ?? result.statusCode ?? 0;
  if (statusCode < 200 || statusCode >= 300) {
    let message = `上游返回 ${statusCode}`;
    try {
      const body = typeof result.body === "string" ? JSON.parse(result.body) : result.body;
      const error = body?.error;
      message = (typeof error === "object" ? error?.message : error) || body?.message || message;
    } catch {}
    throw new Error(message);
  }

  if (typeof result.body !== "string") return result.body;
  try {
    return JSON.parse(result.body);
  } catch {
    return result.body;
  }
}
