# MiMiX 升级与备份

MiMiX 由管理员选择版本并部署。更新前记录当前镜像标识，备份当前编排文件和数据。SQLite 应在停止对应面板后复制整个数据目录，或用 SQLite 在线备份工具生成一致快照。请在隔离环境中验证快照，保持备份私有。

## 获取镜像

在本仓库的 Actions 中选择目标提交对应的 MiMiX offline image，核实任务成功后下载 mimix-linux-amd64 并解压。在下载目录执行以下命令。

~~~sh
sha256sum -c mimix.sha256
docker load -i mimix.tar.gz
~~~

镜像名为 mimix 加冒号和完整 Git 提交号。使用空白数据目录和本地临时端口验证。保留原有面板的挂载、用户配置、监听地址和端口，替换对应服务的镜像。仅对这个服务执行 Docker Compose 更新。检查登录、节点、账户和转发规则。旧镜像和备份在验证完毕前应妥善保留。

## 回退

恢复此前的镜像和编排配置。如果升级包含不兼容的数据迁移，应先停止该面板，保留故障现场，在管理员确认后再还原快照。还原会覆盖快照之后写入的数据。

## GitHub 加速升级

使用已验证的离线镜像，无需为升级配置代理。

## Agent 插件清单

升级前记录已启用插件、版本和配置。先在独立测试主机核实兼容性，避免批量更新已在使用的节点。

## 浏览器未保存已生成的加密备份

Safari 等浏览器可能在服务器已经完成加密导出后，因站点下载权限或浏览器策略阻止本地保存。这种情况不会导致服务器持续生成备份，也不需要重新开始导出：

1. 保持当前“系统设置 → 备份恢复”页面打开。
2. 允许该站点下载文件。
3. 点击页面中的“再次保存已生成备份”。

只有页面明确提示服务器导出失败时才重新导出。导出期间 CPU 短时升高通常来自数据库读取、裁剪和加密；浏览器保存失败发生在生成完成之后，不会让服务器继续加密。若任务结束后面板宿主机仍持续满载，使用 `docker stats forwardx-panel` 和 `ps -eo pid,comm,%cpu,%mem --sort=-%cpu | head` 确认实际占用，再结合面板日志排查。

## 跨兼容边界升级

ForwardX 后续版本只读取当前数据格式，不在面板和 Agent 的日常运行路径中长期保留旧格式分支。跨越兼容边界升级时，先使用一次性迁移工具转换旧数据；迁移不会随面板启动或安装脚本自动执行。

当前迁移工具会处理：

- 隧道中的旧 Nginx 模式名称，转换为当前 Nginx Stream。
- 转发协议设置中的旧 Nginx 键；如果新旧键同时存在，保留新键的值。
- 用户表中无法按当前格式读取的旧会话缓存；auth_sessions 中的当前有效登录记录不受影响。
- Agent 插件清单中的旧 pluginVersion 字段，原子转换为 version。

默认命令仅预检并显示待迁移数量。只有显式增加 **--apply** 才会写入；重复执行是安全的。执行写入前必须停止面板并备份数据库。

### Docker 面板

先升级到包含迁移工具的目标镜像，然后执行：

~~~bash
cd /opt/forwardx-docker
docker compose stop forwardx
docker compose run --rm --no-deps forwardx node dist/migrate-legacy.js
docker compose run --rm --no-deps forwardx node dist/migrate-legacy.js --apply
docker compose up -d forwardx
~~~

使用旧版 docker-compose 命令的环境，将上面的 **docker compose** 替换为 **docker-compose**。脚本会读取容器原有的数据库配置和数据卷，支持 SQLite、MySQL、PostgreSQL。

### systemd 面板

~~~bash
sudo systemctl stop forwardx-panel
cd /opt/forwardx-panel
SQLITE_PATH=/opt/forwardx-panel/data/forwardx.db node dist/migrate-legacy.js --config /opt/forwardx-panel/data/database.json
SQLITE_PATH=/opt/forwardx-panel/data/forwardx.db node dist/migrate-legacy.js --config /opt/forwardx-panel/data/database.json --apply
sudo systemctl start forwardx-panel
~~~

数据库设置损坏、表结构缺失或迁移未完成时，写入命令会失败且事务回滚，不会写入完成标记。处理提示的问题后可直接重试。

以上本地命令适用于安装器将数据库连接保存到 `database.json` 的部署，不把 `.env` 当作 Shell 脚本执行。若原部署通过进程环境强制指定数据库，请使用相同的可信环境、实际配置路径和 SQLite 路径，避免操作另一套数据库。

### Agent 插件清单

在安装过插件的 Agent 主机先预检，再确认执行：

~~~bash
curl -fsSL https://raw.githubusercontent.com/mimicatcn/MiMiX/main/scripts/migrate-agent-legacy.sh | bash
curl -fsSL https://raw.githubusercontent.com/mimicatcn/MiMiX/main/scripts/migrate-agent-legacy.sh | bash -s -- --apply
~~~

该脚本不会升级或重启 Agent。迁移后仍需把 Agent 升级到 2.2.151 或更高版本，并在插件管理中重新同步 Agent；损坏或完全缺少版本的清单必须通过重新同步恢复。

## 在线迁移面板

完整操作、接管验证及失败恢复见 [迁移到新面板](./migration.md)。

### 无缝模式（默认选择）

Agent 保持旧面板 URL，旧面板转交请求；迁移不主动停止或重建业务转发。要求同版本、同数据库类型和单实例，必须持续保留旧地址与转交服务，不能迁移后直接卸载旧面板。此模式不承诺主机或网络故障时连接不断。

### 普通模式（关闭无缝开关）

会切换 Agent 的面板地址，可能重建运行时，不保证现有连接不中断。旧数据保留，接管成功并验证稳定后再处理旧服务。
