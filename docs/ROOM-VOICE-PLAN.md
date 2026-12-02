# 四人房间语音执行计划

分支 `feature/room-voice`，基线 `develop@ff1cd603`。首要目标是保护配置较低的游戏服务器。最多四名真人自愿加入，六条 WebRTC 点对点连接承载音频。游戏 WebSocket 只传成员和协商信息。公网直连失败时使用独立 TURN。

## 当前进度

房间协议、客户端、界面和部署说明已实现。合并目标为 `develop`。接手时先看本分支的 PR 与 `git status`，判断是否已合并，再执行下面的验收。在目标主机采集数据后填写实际结果。

| 工作 | 实现入口 | 状态 |
|---|---|---|
| 协商和席位管理 | `shared/protocol.js`、`server/roomVoice.js`、`server/lobby.js` | 已实现。每人一次加入标识，定向转发 SDP，踢出、掉线和会话替换时清理 |
| 采集、通话和播放 | `public/js/roomVoice.js` | 已实现。一次采集，最多三路连接，纯音频，遇到失败可重新加入 |
| 操作入口 | `public/js/ui/roomVoice.js`、`public/js/main.js` 和房间、战斗、结算页面 | 已实现。支持关闭麦克风、调队友音量和退出，跨界面维持连接 |
| 部署 | `docs/DEPLOY.md` 第 2.5 节 | 已补充 HTTPS、直连及外部 TURN 配置。正式域名、有效证书与中继密钥由运营者提供 |
| 性能 | `server/match/Match.js`、`server/lobby.js`、`public/js/screens/game.js`、`public/js/render/app.js` | 已复用私人状态编码、按需建立快照索引，低画质备战空闲时按 30 FPS 绘制 |
| 回归和实际负载 | 以下命令与设备检查 | 功能分支完成静态检查，功能回归安排在合并后。目标主机功耗和公网通话待测 |

## 合并到 develop 后执行

在项目根目录运行 `node --test test/room-voice.test.js test/lobby.test.js test/lobby-kick.test.js`。新增协议回归覆盖四席名单、观战和跨房隔离、信令定向发送、旧加入标识、踢人与断线清理。若失败，从合并后的 develop 开 bugfix 分支修复。

在装有 Chrome 或 Edge 的开发机，用 PowerShell 运行四个独立浏览器会话的回归。将浏览器路径替换为本机实际位置。

```powershell
$env:CHROME_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:SP_E2E = '1'
node --test test/ui/room-voice.e2e.test.js
```

用四台设备在可信 HTTPS 下开一局。每人依次报出自己的座位号，另外三人确认听到；重复关闭和打开麦克风、切入战斗、切回房间、拒绝授权、关闭页面和断线重入。检查观战席无语音入口，其他人持续通话，退出后设备麦克风指示消失。用不同网络检查直连和中继的候选类型。临时使测试 TURN 不可达时，确认游戏仍然可以买棋、准备、结算，语音失败只影响相应队友。确认低画质备战、拖棋、切镜头和战斗之间的帧率切换，以及点选干员、设备时显示的快照数据。

在实际游戏服用同一阵容比较四人关闭语音、四人连续说话、集中重连、多个 AI 或掉线战场同时接管。分别记录 Node 进程 CPU、RSS、事件循环延迟、网卡流量和其他房间操作延迟。稳定直连时，游戏服的出口不应跟随讲话产生持续的音频流量。若多场接管造成明显延迟，再将普通与联防后台推演的逐场时间片改为全服共享预算，并重新记录接管完成时间。
