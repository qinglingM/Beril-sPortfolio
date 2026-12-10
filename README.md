# béril. · Personal Project Hub

一个由 GitHub 驱动的个人项目库。公开作品集位于 `/`，管理入口位于 `/dashboard`。仓库由 GitHub App 自动发现，同步后的数据无需重新部署即可更新。

## 本地预览

需要 Node.js 22.13 或更新版本。

```sh
npm ci
npm run dev
```

打开 [作品集](http://localhost:3000) 或 [管理页](http://localhost:3000/dashboard)。没有配置 Supabase 时，两页会显示标为 **Preview mode** 的示例数据。预览中的编辑只影响当前页面会话。生产构建使用 `npm run build`。

## 首次上线

1. **创建 Supabase 项目。** 在 SQL Editor 执行 [数据库迁移](supabase/migrations/20261208112336_project_hub.sql)，或将 Supabase CLI 链接到项目后运行 `supabase db push`。在 Authentication → Users 创建一个已确认的邮箱/密码用户，将其 UUID 设为 `PORTFOLIO_ADMIN_USER_ID`。不需要开启公开注册。
2. **将 GitHub 仓库导入 Vercel。** 使用 Next.js 预设。在 Production 环境配置 [.env.example](.env.example) 中的 Supabase 环境变量，并设置随机的 `CRON_SECRET`（例如在终端运行 `openssl rand -hex 32`）。取得生产域名。
3. **创建仅自己可安装的 GitHub App。** 在 [GitHub App 设置](https://github.com/settings/apps) 新建 App，填入作品集的主页地址，勾选 Active 并将 Webhook URL 设为 `https://你的域名/api/github/webhook`。为 Webhook 生成一个独立的随机 secret。授予仓库权限 **Metadata: Read-only**、**Contents: Read-only**、**Deployments: Read-only**。订阅 **Repository**、**Push** 和 **Deployment status** 事件。安装相关事件由 GitHub App 自动接收。
4. **配置并安装 GitHub App。** 把 App ID、App slug、生成的 PEM 私钥、Webhook secret 和 GitHub 用户名存入 Vercel 环境变量，再重新部署一次。选择 **All repositories** 进行安装。进入 `/dashboard` 登录并点击 **Sync now**，可立即查看首次导入的结果。

开发时可以复制 `.env.example` 到 `.env.local`，在本地手动同步。服务端密钥只放在本地环境文件或 Vercel 的环境变量中。生产环境若开启了 Vercel Deployment Protection，需要让 GitHub 的 Webhook 请求可以访问该生产 URL。

设置 `GITHUB_SYNC_LOOKBACK_DAYS=30` 可收录最近 30 天有更新或推送的仓库。设置 `GITHUB_SYNC_CREATED_LOOKBACK_DAYS=120` 可收录最近 120 天创建的仓库。设置两项时，符合任一条件即可收录。两项留空会收录所有已授权的仓库。手动同步、Webhook 和定时任务使用同一规则。仓库超出范围后会在下次完整同步时从列表隐藏，展示设置会保留。仅在本地手动同步时，将 `GITHUB_WEBHOOK_ACTIVE` 设为 `false`。

## 收录和公开规则

- 所有已授权且由 `GITHUB_OWNER` 个人账号拥有的仓库都可收录。私有仓库只在登录后的管理页查看；已移除、转出或失去授权的仓库会从列表隐藏，并保留已保存的展示配置。
- 默认使用 `PORTFOLIO_AUTO_PUBLISH=topic`。公开仓库添加 `portfolio` 或 `showcase` Topic 后会自动展示，也可在管理页逐个公开或隐藏。
- 需要全自动展示时，将 `PORTFOLIO_AUTO_PUBLISH` 设为 `public`。公开且可用的个人仓库会自动发布。Fork、归档仓库以及带有 `work`、`company`、`client`、`internal` 等标记的仓库仍默认隐藏。没有标记的公开工作仓库无法自动识别。
- 手动设置优先于同步得到的标题、描述、分类、状态、封面、体验地址和可见性。将字段留空或改回 **Automatic** 即可恢复自动值。私有、禁用或不可访问的仓库不会发布到作品集。
- Live Demo 优先使用手填地址，其次使用 GitHub Homepage，再尝试 GitHub 最近发布成功的 Production Deployment。Vercel 项目如果没有把部署状态和环境 URL 写回 GitHub，就使用 GitHub Homepage 或在管理页填写链接。封面可填写图片地址，缺省时使用本地样式；本版未启用自动截图。

## 同步行为

GitHub Webhook 对原始请求体验证 HMAC 签名，按仓库 ID 写入数据。仓库重命名不会生成重复记录，日常推送和 README 更新可触发自动刷新。Vercel 每天 19:00 UTC（北京时间次日 03:00）触发全量同步，以补上遗漏的事件。 GitHub App 的授权范围和公开规则独立运作。

管理页显示最近同步时间、导入和更新数量以及错误。Webhook 收到后会先应答，再处理 GitHub API 请求；如果后台处理失败，下一次手动或定时同步会重试。项目名称、简介、URL、创建与更新时间、README、语言、Topics 和状态来自 GitHub。系统运行不需要 AI API。

参考 [GitHub App 安装 API](https://docs.github.com/en/rest/apps/installations)、[Webhook 签名校验](https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries) 和 [Vercel Cron](https://vercel.com/docs/cron-jobs/manage-cron-jobs)。
