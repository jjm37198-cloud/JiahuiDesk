# 佳慧个人工作台 2.0.0 Beta 3

Windows x64 融合试用版，含个人工作、团队、工程管理、财务核算、双表核对与异常转待办。沿用 Beta 2 的 %LOCALAPPDATA%\JMAccountingDesk-Trial18。新库首次创建时可选择空白库或从 Trial17、Trial16、正式库中首个可用来源复制。升级前先手动备份并导出 JSON。示例数据与个人库隔离。

数据备份页提供整体备份与恢复。工程数据与导入页只处理工程 JSON。用缺少工程字段的旧版完整备份恢复会清空当前工程数据。工程附件随台账保存在 SQLite 中。工程账龄只作提示。逐笔付款分配、操作日志和逐行余额核查详见 [操作与验收](QA.md)。请先用脱敏数据试用，独立保留原始凭证和备份。

推送或手动运行 Windows installer 后，在 Actions 运行结果下载 AccountingDesk-Windows-x64。安装包未签名。preview 中为历史独立 HTML 预览。
