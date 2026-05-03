# CPA_checker 通用模块说明

`src/` 目录保存从 `index.html` 中拆出的通用逻辑，供后续构建版 CPA_checker 和 Number-Pool-Manager 的 C# 实现对齐语义。

## 模块

```text
cpaClient.js       CPA 管理 API 客户端封装
quotaParser.js     Codex / CPA 额度响应解析
authFileUtils.js   认证文件识别、账号 ID 提取和状态判断
```

## 保持单文件版可执行

当前 `index.html` 仍然保留内联 JavaScript，可以继续直接用浏览器打开，不依赖 `src/` 文件。

维护规则：

1. 修改 `index.html` 里的 CPA 请求、额度解析、认证文件识别逻辑时，需要同步更新 `src/` 对应模块。
2. 修改 `src/` 模块时，需要确认单文件版 `index.html` 的行为没有偏离。
3. Number-Pool-Manager 后续实现 C# 版 `CpaClient`、`QuotaParser`、`AuthFileUtils` 时，以这里的接口语义为参考。

## 语义约定

额度窗口：

```text
secondary_window -> 5h / short 窗口
primary_window   -> weekly / main 窗口
```

`parseWeeklyQuota()` 保留旧字段：

```text
planType
shortRemaining
remaining
resetLabel
```

同时额外返回结构化窗口：

```text
shortWindow
weeklyWindow
```

用于后续恢复周期图示和 Number-Pool-Manager 快照落库。
