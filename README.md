# MiMiX

自助转发面板。管理员分配账号与线路，客户在授权范围内配置转发规则、查询用量。

[源码变更说明](NOTICE.md)

## 构建与维护

本版以 2.3.311 为兼容版本，配套 Agent 2.2.220。保留现有数据目录结构、节点接口和协议标识。面板由管理员手动更新，节点安装程序优先使用面板提供的文件。

也可以下载[离线镜像并校验](docs/guide/upgrade-backup.md)。在要发布的 Git 提交上，从干净的工作目录构建。请勿在构建目录存放数据库、密钥或用户上传的文件。

~~~sh
REVISION=$(git rev-parse HEAD)
docker build --build-arg VITE_MIMIX_REVISION="$REVISION" --build-arg FORWARDX_VERSION=2.3.311 -t "mimix:$REVISION" .
~~~

部署前备份现有编排文件及数据并验证可恢复性。检查新镜像的登录、版本、节点资源和权限后，沿用原服务的挂载、端口和环境配置，只切换面板镜像。旧版通用安装器的默认项目和数据目录与自定义实例可能不同。维护者需自行跟进依赖和安全修复。

## 源码与许可

本仓库使用 [GNU AGPL v3](LICENSE)。从面板的「MiMiX 源码与许可」进入对应版本，点击 Code 菜单中的 Download ZIP 即可免费下载源代码。第三方许可及变更见 [第三方声明](THIRD_PARTY_NOTICES.md) 和 [变更说明](NOTICE.md)。本软件按许可所述提供，不附带担保。
