// CPA 认证文件识别和过滤工具。

export function isCodexFile(file) {
  const type = String(file?.type || file?.provider || "").toLowerCase();
  if (type === "codex") return true;
  const name = String(file?.name || "").toLowerCase();
  return name.startsWith("token_oc") || name.includes("codex");
}

export function resolveCodexAccountId(file) {
  const parsed = file?.id_token;
  if (parsed && typeof parsed === "object") {
    const id = parsed.chatgpt_account_id || parsed.chatgptAccountId;
    if (id) return String(id).trim();
  }

  for (const key of ["chatgpt_account_id", "chatgptAccountId", "account_id", "accountId"]) {
    if (file?.[key]) return String(file[key]).trim();
  }
  return null;
}

export function hasErrorCode(row, code) {
  if (!row || row.status !== "error") return false;
  const message = String(row.error || "");
  return new RegExp(`(^|\\D)${code}(\\D|$)`).test(message);
}

export function authFileIdentity(file) {
  return {
    name: String(file?.name || file?.id || "").trim(),
    email: String(file?.email || file?.account || "").trim(),
    authIndex: file?.auth_index == null ? "" : String(file.auth_index),
    provider: String(file?.provider || file?.type || "").trim(),
  };
}
