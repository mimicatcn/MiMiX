# MiMiX Docker 部署

参见[源码构建](https://github.com/mimicatcn/MiMiX#构建与维护)和[升级与备份](./upgrade-backup.md)。本版按 Git 提交选择镜像。对已部署实例，务必沿用既有项目和数据目录。

新部署时选择独立容器名称、本机端口和数据目录。将容器 3000 端口绑定到本机回环地址，数据目录挂载到容器内 /data。设置独立的随机 JWT_SECRET。完成受保护的初始化后，再通过配有 HTTPS 的反向代理接入。

## 手动 Compose 部署

为每个实例明确指定项目名称和配置文件。将 image 指向已验证的 MiMiX 镜像，再检查挂载、监听地址和重启策略。使用 docker compose config --quiet 验证配置。

## GitHub 下载加速

节点文件由面板提供，面板镜像可离线传输。不要向第三方镜像站提供访问令牌。

已安装管理脚本的节点可参考 [SSH 管理](./ssh-management.md)。
