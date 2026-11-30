# 实施记录
原计划见 original-plan.md。独立 D 盘工程，无需修改原聊天目录。
- [x] Android WebView 横屏外壳、离线资源与本地签名构建
- [x] 确定性规则、卡牌与敌人数据
- [x] 横屏战斗界面、敌人意图、能量/格挡/状态、牌堆查看
- [x] 八层选路、商店、休息、事件、奖励与胜负结算
- [x] 自动存档、重开、牌谱与首次通关解锁
- [x] 浏览器实际点击完整八层通关与重开
- [x] 美术提示词文档
- [ ] 安卓真机安装、断网触控、系统返回键与退出重进（无设备连接）
## 平台兼容修正
目标 SDK36 的返回键退出确认采用 Manifest 的兼容开关。横屏游戏使用 appCategory=game。
依据：[Android16 官方行为变更](https://developer.android.com/about/versions/16/behavior-changes-16#predictive-back)。

