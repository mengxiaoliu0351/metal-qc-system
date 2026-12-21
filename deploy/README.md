# 云端部署

公网演示默认使用 [metalqc.online](https://metalqc.online/) 和对应的 `www` 域名。Caddy 自动签发证书并将 HTTP 跳转到 HTTPS。公网访客可进行单件检测、使用 AI 助手以及在同一浏览器下载自己的报告。检验档案、批次、人工复核、产品配置和模型管理通过 SSH 管理入口访问。

## 配置与启动

服务器部署目录为 `/opt/metalqc`。在 `runtime.env` 中维护 `METALQC_DOMAIN`、`INSPECTION_ADMIN_TOKEN` 和可选的 `DASHSCOPE_API_KEY`。域名填裸域名，令牌至少 32 个字符，并将文件权限设为 `600`。默认每日公开体验额度为全站 60 次、每个网络地址 20 次。可配置全站 `PUBLIC_DAILY_LIMIT`。云端模型迭代默认关闭，需要管理员在资源充足的实例上按需启用 `CLOUD_ALLOW_TRAINING=1`。

服务器公网地址变化时更新域名的 `@` 和 `www` 两条 DNS 记录。公网转发会去掉请求中的管理头，管理端口 `18000` 仅绑定环回地址。保留 `caddy_data` 数据卷以便证书续期。

新部署先用 `build_bundle.py` 打包程序、模型参数与配置，用 `build_benchmark_bundle.py` 打包已有的评估资料，并单独传输 CLIP 权重。服务器首次执行 `bootstrap.sh` 时会生成管理令牌。更新部署前备份 `results`、`runtime.env` 和 Caddy 数据卷，保留云端已有复核记录。

```bash
cd /opt/metalqc
docker compose -f deploy/compose.yaml up -d --build
docker compose -f deploy/compose.yaml ps
```

## 管理与验收

已配置项目 SSH 密钥的 Windows 工作站可运行 `powershell -File deploy/open-admin.ps1`。其他工作站可用自己的服务器账号和密钥建立 SSH 转发。

```bash
ssh -N -L 127.0.0.1:18000:127.0.0.1:18000 admin@metalqc.online
```

将 `admin` 换成实际 SSH 用户，然后打开 [本机管理入口](http://127.0.0.1:18000/)。后台可核对检验记录、提交复核、评估候选及应用或回退版本。

本地运行 `python deploy/verify_unified.py` 可只读核对 HTTPS 入口、工件是否就绪和后台权限边界。服务器按需开启与停止的步骤见 [演示服务器按需运行](按需运行.md)。
