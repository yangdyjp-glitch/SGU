# SGU 换电脑开发交接

更新日期：2026-11-18（北京时间）。供另一台电脑上的 Codex 接续现有项目。

**先完整克隆 GitHub 仓库，再开始修改。此后每次完成本地修改和验证，都同步到 GitHub `main` 并发布到现有 Railway 服务，核实线上结果。** 不另建网站、仓库或正式数据库。

## 0. 当前状态与接续原则

| 项目 | 已核对信息 |
| --- | --- |
| Git 仓库 | <https://github.com/yangdyjp-glitch/SGU.git> |
| 发布分支 | `main` |
| 正式网站 | <https://sgu.up.railway.app/> |
| 旧电脑代码位置 | `D:\AI-Yang.cn\SGU`；新电脑可选择其他目录，以实际克隆位置为准 |
| 应用运行 | Railway，使用仓库的 `Dockerfile` |
| 正式数据库 | Supabase 项目 `dkpzaecmawtgclynqjrv`，私有 `sgu` schema |
| Supabase 项目地址 | <https://dkpzaecmawtgclynqjrv.supabase.co>；这是 HTTPS 地址，不能填作 `DATABASE_URL` |
| 技术栈 | Node.js 24.15+、原生 HTTP、`pg`／PostgreSQL、浏览器 ES 模块与 CSS；没有前端打包步骤 |
| 交接编写前的代码基线 | `ce93d3760544df6639ccdffc1ce2b536ba3dcb69`（2026-11-04，专业词组全量审查） |
| 该基线的线上状态 | 2026-11-18 查询 Railway 为 `SUCCESS`，部署 ID `c08a2d83-067c-4fb5-9e1b-3a14412f82ef` |

上述提交是编写交接前的参考，不是要求新电脑回退到它。**新电脑始终取得最新 `origin/main`，包含本交接及之后的提交。** 项目数量、文档状态和规则版本应从线上读取，历史审查报告中的数字不是当前数据库的固定值。

### 本地与线上如何同步

- 本地保存完整代码并进行开发、测试和必要的页面预览；GitHub 保存提交；Railway 运行同一提交的正式版本。
- 正式业务数据只有 Supabase 这一份来源。代码同步不等于把本机 SQLite 上传覆盖正式库，也不需要从旧电脑复制 `.data` 才能继续使用线上账号。
- 浏览器登录正式网站即可继续使用已有账号、项目、学生和上传资料。仅修改代码或运行隔离测试，不必先取得生产数据库密码或模型密钥。
- 每次工作开始先拉取远端，完成后提交、推送、部署、核验。两台电脑交替使用时，都先确认本机工作已保留，再更新；不要同时在两台电脑的过期版本上发布。
- 用户已持续授权常规提交、推送和发布，不再逐次询问是否上线。线上解析和整理必须能独立运行，不依赖任何个人电脑开机。
- 本次换机是恢复开发环境，不重新执行旧的数据库迁移、初始化或学生清理。

执行约定见 [AGENTS.md](AGENTS.md)。本文已替换旧交接中的本机自启动、复制 SQLite 和早期项目数量说明；那些内容仅可在 Git 历史中追溯，不作为换机步骤。

## 0A. 已确认功能与不能丢失的边界

### 学校、项目与统一排版

- 学校页按年度、专业及“申请项目／编入项目”统一筛选所有分区。默认申请项目为绿色，编入项目为蓝色；底层原始招生通道仍参与身份匹配和版本管理，但不再单独作为浏览筛选。
- 全部项目逐列展示，超过可见宽度时在表格内部横向滚动，左侧字段和表头固定；不能因项目超过 8 个而隐藏或合并记录。
- 学历资格矩阵与课程成绩矩阵共用标题列、项目列宽。长成绩只扩展相应项目列，两张表同步；成绩表右侧余白延续表头底色和逐行单元格。
- 项目简称、签证、年级等按完整词组换行，例如 `SCOPE` 与 `一般签证` 分行，不能把“一般签证”拆开，也不能把 `A-Level` 拆断。
- 有明确简称的项目使用简称，总览同时给全称；其他项目优先用简洁中文名，保留区分所必需的专业、语言、签证和年级信息。简写仅改变展示，不改原始 `name`、`code`、`channel`、ID 或历史快照。
- 语言考试表按连续的适用项目组交替浅色，同组同色；多项目名单收起时不增加行高。核对疑点的高亮优先于背景分组。
- 上述规则适用于所有学校、年度、申请／编入项目、详情与共用核对页面。优先修改共用组件，不能为个别学校复制一套样式。

### 学历资格、成绩与匹配

- 三个并行分类固定为“学历与教育经历”“课程体系与毕业资格”“学校认证与其他资格”，不是三个同时必需的条件。语言考试仍独立。
- 所有学校共用目录。教育经历按高中与预科、MEXT 课程、副学士、大学学习与学位归组；课程资格优先映射已有标准名称，原始表述与成立条件继续独立保存。
- WASC、NEASC、Cognia、COBIS、CIS、ACSI 合为“认证机构”；六种之外的机构按明确原文单列。认证名称本身不证明入学资格，必须核对实际学校、课程、年限、完成状态及认可范围。
- 新资料先匹配标准类型与别名。不明表述进入共用待归类组，保留原文、完整条件及来源，不因每次上传无限新增同义字段，也不按名称相似扩大认可范围。
- 资格显示“可／N 项可／否／待核”；“否”用暗红色，仅表示明确排除。备注尽量单行，完整说明由名称、状态或行尾提示展开，具体可用／不可用／待核类型必须可查。
- 学生可有多条资格路径：路径之间通常是“或”，同一路径必要条件是“且”。日本一般入学资格与具体项目资格分别判断；仅 AS 不自动满足完整 A-Level，未完成个别审查保持待核实。
- 课程成绩表使用所有项目共用词条，课程分最低分／奖学金分两行，项目为列。按已确认的页面口径，没有列出分数线显示“无要求”；**这只是展示文案，不能把原规则的“未注明”改成校方明确不要求，也不能据此自动通过匹配。** 科目、等级、年份与奖学金附加条件保留在详情及原文中。
- 不同考试日期、版本、量表和单项不能拼接；预计毕业、材料准备、申请窗口及录取后要求与资格结论分开。缺信息与硬性不符必须区分。

### 最近增加的专业筛选（2026-11-03／04）

- `majors` 是项目的专业名称数组，允许多项与人工自定义。显式空数组表示待确认，不能自动补填。
- 旧项目缺字段时只从本项目名称、英文名及方向生成待核标签，保留 `majorsInferred:true`；不能把考试科目、上级学院或语言要求当专业。
- 词组优先识别，避免“文化学”误中“化学”、“天文学”误中“文学”；自动推断不冒充人工确认。专业筛选、问答及项目详情共用同一词表。
- 专业条件同组内为“或”，与其他查询条件为“且”；未识别的明确条件不能静默丢弃后查询全库。
- 最近审查与回归依据见 [专业审查记录](docs/major-classification-audit.md)。报告中的 177 项是当时审查快照。

### 资料与历史保护

- 正式流程是上传 → 在线解析与整理 → 集中核对疑点 → 用户整体确认入库。不能代用户确认正式资料。
- 同项目新文件先提示更新现有项目；不同年份、编入、申请类别和不明确归属不随意合并。删除上传资料须遵循已有引用检查。
- 与出愿无关的截图细字等不应制造阻挡性疑点；有实质归属、日期或条件冲突的问题仍须提示，不能为让按钮可点而跳过校验。
- 编辑、整体确认与回档沿用事务、版本和审计；回档产生新版本。匹配历史保留原学生及规则快照。
- 不清空学生，不替换人工规则，不删除版本、上传原文件或匹配历史，不执行 `npm run students:clear`。修改 seed 不会也不应自动覆盖已存在的正式规则。

## 1. 新电脑第一步：完整取得仓库

先准备 Git 和 Node.js **24.x、至少 24.15.0**。确认新电脑账号有仓库访问权限；GitHub 登录由用户在凭据管理器或浏览器完成，不把密码、令牌写进命令或交接文件。

在选好的开发父目录打开终端，逐步执行；某步失败先解决，不继续后面的步骤：

```powershell
git clone https://github.com/yangdyjp-glitch/SGU.git SGU
Set-Location -LiteralPath .\SGU
git fetch --all --tags --prune
git switch main
git pull --ff-only origin main
git status --short --branch
git rev-parse --is-shallow-repository
git rev-parse HEAD
git rev-parse origin/main
```

完整性标准：克隆成功，当前分支为 `main`，工作区无修改，最后两个提交号一致，浅克隆检查为 `false`。不使用 ZIP 代替 Git 克隆，不使用 `--depth`、`--filter` 或稀疏检出；这样保留全部受 Git 管理的文件、可达历史、远端分支及标签。当前仓库没有子模块或 Git LFS 配置；以后若仓库增加这些配置，须按当时文件补齐内容。

若目标目录已经存在，不覆盖它：先检查是否为这个仓库、分支和未提交修改。已有工作先妥善保存；在干净的 `main` 上 `git fetch --all --tags --prune`、`git pull --ff-only origin main`。出现分叉或冲突时核对两边改动，不能用强制推送、`reset --hard` 或 `clean -fd` 丢弃工作。已有浅克隆需先 `git fetch --unshallow --tags origin`；部分克隆或稀疏检出应补齐后再开发。

在 Codex 中打开**实际克隆目录**，依次读：

1. [AGENTS.md](AGENTS.md)：操作约定及线上发布目标。
2. 本文件第 0、0A、2、3 节：功能边界、配置、同步流程。
3. [docs/architecture.md](docs/architecture.md)：对应模块的数据与实现。
4. 本次任务涉及的实际代码和测试，再开始修改。

Windows 验证命令：

```powershell
node --version
npm.cmd ci
npm.cmd run check
npm.cmd test
```

其他系统将 `npm.cmd` 换为 `npm`，目录命令按系统调整。`npm ci` 按锁文件恢复依赖，不自行升级；本项目没有 `npm run build`。测试使用隔离数据，普通运行测试不需要生产密钥。`SGU_TEST_DATABASE_URL` 仅在需要 PostgreSQL 专项验证时指向隔离测试环境；不要设置为正式业务库来做试写。

## 2. 配置、账号与数据：不随 Git 搬家

| 内容 | 所在位置 | 新电脑如何处理 |
| --- | --- | --- |
| 程序、文档、测试、词库、内置公开 PDF | GitHub | 完整克隆；`npm ci` 恢复依赖 |
| 正式账号、学生、项目规则、版本、匹配、审计、上传记录 | Supabase 私有 `sgu` schema | 保持原库，登录正式网站继续使用 |
| 已上传原文件及提取文本 | Supabase `files`，关联 `documents` | 由线上服务读取，不从旧电脑复制缓存 |
| 文档整理模型配置 | 线上团队设置／后端私有配置 | 沿用线上配置；不导出密钥到交接、日志或 Git |
| Railway 环境变量 | 现有服务 Variables | 核对变量名称、是否已配置及目标环境；不打印其值 |
| 本地 `.env` | 各电脑私有文件 | 按必要用途从 `.env.example` 配置，不覆盖已有文件，不提交 |
| `.data/`、`.qa/`、缓存、锁、CLI 登录状态 | 原电脑私有目录 | 不属于仓库完整克隆内容；不作为换机或上线依赖 |

### 线上配置

- `DATABASE_URL` 是真实 PostgreSQL 连接串，`DATABASE_SCHEMA=sgu`。继续使用 Railway 已验证的连接设置，不凭旧示例猜主机、端口或密码。
- `PDF_PARSER=cloud` 由 Docker 默认提供，镜像含 Poppler；模型通过已有线上配置使用。新电脑无需安装 MinerU 才能维护项目。
- 未显式设置 `APP_ORIGIN` 时，Railway 使用 `RAILWAY_PUBLIC_DOMAIN` 对应的 HTTPS 来源。自定义域名需核对 `APP_ORIGIN`，不能关闭来源校验、CSRF 或 Cookie 安全检查来消除错误。
- 不要新建 Railway 服务或 Supabase 项目，不重新迁移当前数据库。已有连接失败必须排查原因，不能退回空库来“恢复运行”。

### 本地预览（需要时）

先完整克隆和安装依赖，再按实际需求选择：

- **独立界面／逻辑测试**：使用隔离的本地数据或测试夹具。未配置 `DATABASE_URL` 时程序使用本地 SQLite，只包含初始规则，不能把它当作正式数据已经同步的证明。`npm.cmd start`／`npm.cmd run dev` 会加载本地 `.env`，启动前核对连接目标。
- **需要核对真实资料**：优先在 Railway 正式页面进行只读检查。若确需让本地服务读取共享库，安全配置既有连接、保持 `DATABASE_SCHEMA=sgu`，并设置 `DOCUMENT_WORKER=disabled`，让 Railway 负责队列。这个开关**不等于只读权限**；本地服务的业务写操作也会改变正式数据，禁止用于创建测试学生或试改规则。
- 本地预览默认访问 `http://127.0.0.1:3210/`。不要照抄线上 `APP_ORIGIN`、端口或主机变量；本机配置与正式域名用途不同。可用前台进程预览，不必配置开机自启或重启旧电脑服务。

如果新电脑出现“创建团队工作空间”或只有最初 5 个立命馆项目，先核对访问网址、`DATABASE_URL` 是否配置及 schema 是否正确。不要重新建管理员或把该空库同步到线上。正式数据与账号不因更换电脑而消失。

## 3. 每次修改：本地 → GitHub → Railway

### 开始前

```powershell
git status --short --branch
git remote -v
git fetch origin --prune
git pull --ff-only origin main
```

以上拉取只在已保留未提交内容、确认当前为 `main` 后执行。先检查实际文件，不按旧截图另造实现。需要临时分支时使用 `codex/` 前缀；最终发布仍需进入 `main`。

### 完成修改并验证

1. 在共用代码中完成改动，保留原始资料、既有字段和业务约束。
2. 运行与改动相关的检查；代码改动使用 `npm.cmd run check`、相关测试，业务或共用组件变更再运行 `npm.cmd test`。纯交接文档检查路径、命令、内容一致性，不机械新增测试。
3. 界面改动检查桌面、窄屏、申请／编入两种主题、完整词组换行、列宽同步、滚动及提示交互。确认招生条件没有因精简而遗漏。
4. `git diff --check` 并审阅实际差异。只暂存本次文件，核对 `git diff --cached --stat`／`git diff --cached`，确认没有凭据、数据库、缓存或别人的未完成改动。
5. 提交后 `git push origin main`。如远端先被更新，先保留当前提交、整合新提交、处理冲突并重做相关验证；不强推。

代码提交成功不表示已经上线；继续执行下面的发布核验。

### 已有发布目标

| 目标 | 值 |
| --- | --- |
| Railway 项目 | `2073f9bd-61a9-4747-9a42-f699b7515508` |
| Railway 服务 | `f0f56b11-feeb-451d-884f-d77332871d96` |
| Railway 环境 | `4910fa33-69cf-4977-a041-10378d0093a4` |
| GitHub 部署状态名称 | `appealing-joy - SGU` |
| Railway 控制台 | [打开现有服务](https://railway.com/project/2073f9bd-61a9-4747-9a42-f699b7515508/service/f0f56b11-feeb-451d-884f-d77332871d96?environmentId=4910fa33-69cf-4977-a041-10378d0093a4) |

新电脑须通过用户自己的账号登录 GitHub／Railway。旧电脑 `.qa` 中的 CLI、令牌及登录状态不随 Git 迁移；可以使用已登录控制台或新电脑的 Railway CLI。需要授权登录时只让用户完成官方登录，不索要聊天中的明文密钥。

### 核实部署与线上功能

1. 记录 `git rev-parse HEAD`，与 `git ls-remote origin refs/heads/main` 对照，确认远端包含本次提交。
2. 在现有 Railway 服务查看该提交的部署。自动部署应为成功／`SUCCESS`，且元数据的提交号与本次一致，不能只看较早的一次绿色记录。
3. CLI 可按以下命令查看；从多条结果中找到对应提交，不假定第一条一定是自己的部署：

```powershell
railway deployment list --project 2073f9bd-61a9-4747-9a42-f699b7515508 --service f0f56b11-feeb-451d-884f-d77332871d96 --environment 4910fa33-69cf-4977-a041-10378d0093a4 --limit 5 --json
```

4. 如果没有自动触发，使用现有服务的 GitHub 源部署最新 `main`，或从**干净且已推送的完整工作区**显式发布以下目标。先检查上传范围，不使用 `--no-gitignore`，不创建新服务：

```powershell
railway up --project 2073f9bd-61a9-4747-9a42-f699b7515508 --service f0f56b11-feeb-451d-884f-d77332871d96 --environment 4910fa33-69cf-4977-a041-10378d0093a4 --detach
```

CLI 上传返回不等于部署成功，仍须等该部署完成。若手动上传没有 Git 提交元数据，记录部署 ID、上传时的干净提交及范围，并对线上改动资源作哈希或功能核验，不能凭猜测声称提交已上线。

5. 检查正式首页、`GET /api/auth/state` 和本次涉及的页面。未登录时状态接口应正常返回且 `setup:false`；需要登录后继续核对真实数据与页面。不要输出 Cookie、CSRF 值或账号隐私。
6. 静态页面改动需确认浏览器加载了新资源，再判断排版；接口改动检查实际行为。线上检查不创建测试学生、不重新确认文档、不覆盖已确认规则。
7. 最后报告修改、相关验证、提交号和部署结果。不能访问部署状态或线上验证失败时，说清实际阻碍，不把“已推送”当作“已部署”。

## 4. 代码地图

| 任务 | 优先阅读 |
| --- | --- |
| 服务、接口、权限与来源 | [server.mjs](server.mjs)、[lib/request-origin.mjs](lib/request-origin.mjs) |
| 存储、事务与原文件 | [lib/database.mjs](lib/database.mjs)、[lib/store.mjs](lib/store.mjs)、[lib/file-store.mjs](lib/file-store.mjs) |
| 学校页、详情与按需展示 | [public/school-detail.js](public/school-detail.js)、[public/school-overview.js](public/school-overview.js)、[public/project-detail.js](public/project-detail.js) |
| 统一简称与申请／编入分组 | [public/program-presentation.js](public/program-presentation.js)、[docs/program-names.md](docs/program-names.md) |
| 专业字段、词表与筛选 | [public/program-majors.js](public/program-majors.js)、[public/major-vocabulary.js](public/major-vocabulary.js)、[public/program-majors-ui.js](public/program-majors-ui.js) |
| 资格目录、别名与学生录入 | [public/education-model.js](public/education-model.js)、[public/education-catalog.js](public/education-catalog.js)、[public/education-form.js](public/education-form.js) |
| 资格矩阵与课程成绩 | [public/qualification-matrix.js](public/qualification-matrix.js)、[public/academic-scores.js](public/academic-scores.js)、[public/academic-score-catalog.js](public/academic-score-catalog.js)、[lib/academic-scores.mjs](lib/academic-scores.mjs) |
| 共用列宽与滚动 | [public/matrix-layout.js](public/matrix-layout.js)、[public/table-scroll.js](public/table-scroll.js)、[public/school.css](public/school.css)、[public/academic-scores.css](public/academic-scores.css) |
| 语言表、材料、提示、通俗文案 | [public/score-table.js](public/score-table.js)、[public/material-presentation.js](public/material-presentation.js)、[public/detail-hints.js](public/detail-hints.js)、[public/plain-language.js](public/plain-language.js) |
| 资格匹配、条件查询 | [lib/engine.mjs](lib/engine.mjs)、[lib/education.mjs](lib/education.mjs)、[lib/query.mjs](lib/query.mjs)、[lib/llm.mjs](lib/llm.mjs) |
| 在线 PDF 提取与任务恢复 | [lib/cloud-pdf.mjs](lib/cloud-pdf.mjs)、[lib/ingest.mjs](lib/ingest.mjs)、[lib/document-workflow.mjs](lib/document-workflow.mjs) |
| 文档整理、结构、校验升级 | [lib/document-ai.mjs](lib/document-ai.mjs)、[lib/document-schema.mjs](lib/document-schema.mjs)、[lib/document-organizer.mjs](lib/document-organizer.mjs)、[lib/document-review-version.mjs](lib/document-review-version.mjs) |
| 更新关联、整体确认、重复保护 | [lib/program-association.mjs](lib/program-association.mjs)、[lib/document-publish.mjs](lib/document-publish.mjs)、[public/document-auto-review.js](public/document-auto-review.js)、[public/admissions-content.js](public/admissions-content.js) |
| 架构、成绩审查及测试 | [docs/architecture.md](docs/architecture.md)、[docs/academic-score-review.md](docs/academic-score-review.md)、`tests/` |

遇到历史文档与当前代码矛盾时，先确认版本和用户最新要求，不能照旧记录改回早期功能。原始业务逻辑见 [docs/requirements-handoff.md](docs/requirements-handoff.md) 第 0、0A 节；其中“尚未开发”等早期阶段描述已经失效。

## 5. 常见接续问题

| 现象 | 处理方向 |
| --- | --- |
| 新电脑 Git 克隆／推送失败 | 核对仓库权限、该电脑登录和网络；不复制旧电脑的代理端口或临时令牌 |
| Node 原生 SQLite 不可用 | 核对 Node 版本满足 `package.json`，并已运行 `npm ci` |
| 本地只有 5 个项目或要求创建管理员 | 多为未连接正式库的独立 SQLite；先查网址与连接目标，不重建正式工作空间 |
| 出现“不允许跨站请求” | 核对请求实际来源、`APP_ORIGIN` 和部署域名，不禁用安全校验 |
| 页面未显示新改动 | 核对远端提交、对应部署、新资源和浏览器缓存，再检查功能 |
| 待核对资料按钮不可用 | 查看明确阻挡原因、草稿结构及校验版本；保留原文和人工修改，不直接跳过校验 |
| 新资料又产生大量同义字段 | 检查共用目录的别名映射和待归类逻辑，不删除原始路径来消除重复 |
| 专业误归类 | 从完整词组及上下文修正共用词表，补易混词回归，不批量覆盖人工专业 |

## 6. 可直接粘贴给新电脑 Codex

> 请继续开发现有 SGU 选校系统。第一步必须在我选定的本地开发目录完整克隆 https://github.com/yangdyjp-glitch/SGU.git，取得最新 main 的全部受 Git 管理的文件与历史，不用浅克隆、部分下载或另建一套功能；已有仓库先保护未提交修改，再安全更新。克隆完成后读取 AGENTS.md、HANDOFF.md 和 docs/architecture.md，核对实际代码与现有 Railway 服务状态，安装锁定依赖并验证环境。之后每次修改都在本地完成相关测试，提交推送 origin/main，并部署到现有 https://sgu.up.railway.app/，核实对应提交已上线及相关页面正常，保持本地代码、GitHub 与线上版本一致。常规提交、推送和部署已获持续授权。正式数据继续使用现有 Supabase 私有 sgu schema，保留账号、学生、项目、上传资料、人工规则和历史版本；不要用本地数据库覆盖线上，也不要重新初始化或迁移正式库。新电脑缺少登录时指导我完成官方登录，不索要明文密钥。所有展示调整继续全局适用。先完成接续检查，再按我接下来提出的需求修改。
