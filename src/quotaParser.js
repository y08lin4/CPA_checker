// Codex / CPA 额度响应解析工具。
//
// 这个模块从 index.html 中拆出，保持和单文件版同一套语义：
// - secondary_window 映射为 5h / short 窗口。
// - primary_window 映射为 weekly / main 窗口。
// - 旧字段 planType、shortRemaining、remaining、resetLabel 继续保留，避免 UI 调用方迁移成本过高。

export const UNKNOWN_PLAN = "Unknown";

const PLAN_ALIASES = new Map([
  ["free", "Free"],
  ["plus", "Plus"],
  ["pro", "Pro"],
  ["team", "Team"],
  ["enterprise", "Enterprise"],
  ["unknown", UNKNOWN_PLAN],
]);

function firstPresent(source, keys, fallback = null) {
  if (!source || typeof source !== "object") return fallback;
  for (const key of keys) {
    if (source[key] !== undefined && source[key] !== null) return source[key];
  }
  return fallback;
}

export function toNumberOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function clampPercent(value) {
  const number = toNumberOrNull(value);
  if (number === null) return null;
  return Math.max(0, Math.min(100, number));
}

export function normalizePlanType(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const normalized = PLAN_ALIASES.get(raw.toLowerCase());
  return normalized || raw;
}

export function parseResetAt(raw) {
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw === "number") {
    // 秒级 Unix 时间戳较常见；毫秒级时间戳也兼容。
    const ms = raw > 10_000_000_000 ? raw : raw * 1000;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatReset(raw, { now = new Date() } = {}) {
  const date = parseResetAt(raw);
  if (!date) return "";
  const diff = date - now;
  if (diff < 0) return "已重置";
  const pad = (n) => String(n).padStart(2, "0");
  const label = `${date.getMonth() + 1}/${date.getDate()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  const hours = Math.floor(diff / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  return `${label} (${hours > 0 ? `${hours}h` : ""}${minutes}m后)`;
}

export function parseWindowRemaining(windowData, blocked = false) {
  if (!windowData) return blocked ? 0 : null;

  const explicitRemaining = clampPercent(
    firstPresent(windowData, [
      "remaining_percent",
      "remainingPercent",
      "percent_left",
      "percentLeft",
    ]),
  );
  if (explicitRemaining !== null) return explicitRemaining;

  const usedPercent = clampPercent(
    firstPresent(windowData, ["used_percent", "usedPercent"]),
  );
  const value = usedPercent !== null ? usedPercent : blocked ? 100 : null;
  return value !== null ? clampPercent(100 - value) : null;
}

export function parseUsageWindow(windowData, blocked = false) {
  const remaining = parseWindowRemaining(windowData, blocked);
  const usedPercent = (() => {
    const explicitUsed = clampPercent(
      firstPresent(windowData, ["used_percent", "usedPercent"]),
    );
    if (explicitUsed !== null) return explicitUsed;
    return remaining !== null ? clampPercent(100 - remaining) : null;
  })();

  const resetAtRaw = firstPresent(windowData, [
    "reset_at",
    "resetAt",
    "resets_at",
    "resetsAt",
  ]);
  const resetAfterSeconds = toNumberOrNull(
    firstPresent(windowData, [
      "reset_after_seconds",
      "resetAfterSeconds",
      "retry_after_seconds",
      "retryAfterSeconds",
    ]),
  );

  return {
    usedPercent,
    remaining,
    resetAt: parseResetAt(resetAtRaw)?.toISOString() ?? null,
    resetAfterSeconds,
    windowStartedAt:
      parseResetAt(
        firstPresent(windowData, [
          "window_started_at",
          "windowStartedAt",
          "started_at",
          "startedAt",
        ]),
      )?.toISOString() ?? null,
    windowMinutes: toNumberOrNull(
      firstPresent(windowData, [
        "window_minutes",
        "windowMinutes",
        "limit_window_minutes",
        "limitWindowMinutes",
      ]),
    ),
    resetLabel: formatReset(resetAtRaw),
    raw: windowData || null,
  };
}

export function parseWeeklyQuota(payload) {
  const empty = {
    planType: null,
    shortRemaining: null,
    remaining: null,
    resetLabel: "",
    shortWindow: null,
    weeklyWindow: null,
    rateLimit: null,
  };
  if (!payload) return empty;

  const planType = normalizePlanType(
    firstPresent(payload, ["plan_type", "planType"]),
  );
  const rateLimit = firstPresent(payload, ["rate_limit", "rateLimit"]);
  if (!rateLimit) return { ...empty, planType };

  const shortSource = firstPresent(rateLimit, [
    "secondary_window",
    "secondaryWindow",
    "short_window",
    "shortWindow",
  ]);
  const weeklySource = firstPresent(rateLimit, [
    "primary_window",
    "primaryWindow",
    "weekly_window",
    "weeklyWindow",
  ]);
  const limitReached = firstPresent(rateLimit, [
    "limit_reached",
    "limitReached",
  ]);
  const allowed = rateLimit.allowed;
  const isBlocked = Boolean(limitReached) || allowed === false;

  const shortWindow = parseUsageWindow(shortSource, isBlocked);
  const weeklyWindow = parseUsageWindow(weeklySource, isBlocked);

  return {
    planType,
    shortRemaining: shortWindow.remaining,
    remaining: weeklyWindow.remaining,
    resetLabel: weeklyWindow.resetLabel,
    shortWindow,
    weeklyWindow,
    rateLimit,
    blocked: isBlocked,
  };
}

export function planBadge(planType) {
  const normalized = normalizePlanType(planType);
  if (!normalized) return { cls: "badge-unknown", label: "未知" };
  const lower = normalized.toLowerCase();
  if (lower === "free") return { cls: "badge-free", label: "Free" };
  if (lower === "plus") return { cls: "badge-plus", label: "Plus" };
  if (lower === "pro") return { cls: "badge-pro", label: "Pro" };
  if (lower === "team") return { cls: "badge-team", label: "Team" };
  if (lower === "enterprise") {
    return { cls: "badge-enterprise", label: "Enterprise" };
  }
  if (lower === "unknown") return { cls: "badge-unknown", label: "未知" };
  return { cls: "badge-unknown", label: normalized };
}

export function pctClass(percent) {
  if (percent === null || percent === undefined) return "pct-none";
  const value = Number(percent);
  if (!Number.isFinite(value)) return "pct-none";
  if (value >= 60) return "pct-high";
  if (value >= 30) return "pct-medium";
  return "pct-low";
}
