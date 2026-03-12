# MotoLend

**MotoLend** — Bitcoin L1 原生借贷协议，基于 [MotoSwap](https://motoswap.org) / [OP_NET](https://opnet.org) 生态构建。

## 功能特性

- **借贷市场 (Markets)** — 支持 WBTC、MOTO、USDT、PILL、OTIS 等 OP_20 代币的存借
- **投资组合 (Portfolio)** — 实时查看供应/借款头寸、健康因子、清算风险
- **Staking** — LEND 代币质押，赚取协议收入分成
- **OP_WALLET 集成** — 直接连接 OP_NET 钱包扩展程序（基于 UniSat 分叉）

## 技术栈

- **前端**: React 18 + TypeScript + Vite + Tailwind CSS + shadcn/ui
- **后端**: Express.js (模拟 API 数据)
- **区块链**: OP_NET SDK (`opnet`, `@btc-vision/transaction`, `@btc-vision/bitcoin`)
- **钱包**: 自定义 OP_WALLET hook（兼容 React 18，绕过 `@btc-vision/walletconnect` 的 React 19 依赖）

## 安装运行

```bash
# 安装依赖
npm install --legacy-peer-deps

# 开发模式
npm run dev

# 生产构建
npm run build
NODE_ENV=production node dist/index.cjs
```

## OP_WALLET 连接

本项目通过 `window.opnet` 直接与 OP_WALLET 浏览器扩展交互。请确保：

1. 已安装 [OP_WALLET Chrome 扩展](https://chromewebstore.google.com/detail/op-wallet/opcgacpaimkaedhmagdmfjplacmhcafg)
2. 扩展已启用且钱包已解锁
3. 页面加载后等待约 2-3 秒让扩展注入完成

打开浏览器开发者工具 (F12) 查看 `[MotoLend]` 前缀的日志进行调试。

## 项目结构

```
client/
  src/
    hooks/
      useOPWallet.tsx    # OP_WALLET 钱包连接 hook
      useOnChainData.ts  # 链上数据查询 hook
    lib/
      opnet.ts           # OP_NET 合约交互层
    pages/
      dashboard.tsx      # 仪表盘
      markets.tsx        # 借贷市场
      portfolio.tsx      # 投资组合
      staking.tsx        # 质押
    components/
      Layout.tsx         # 主布局 + 钱包按钮
server/
  routes.ts              # Express API 路由
  storage.ts             # 数据存储层
shared/
  schema.ts              # 数据模型定义
```

## 许可证

MIT

## 致谢

- [MotoSwap](https://motoswap.org) — Bitcoin L1 DEX
- [OP_NET](https://opnet.org) — Bitcoin 智能合约平台
- Built with [Perplexity Computer](https://www.perplexity.ai/computer)
