# SGU 项目工作约定

## 修改与线上发布

用户于 2026-11-18 补充换机要求：新电脑先完整克隆 GitHub 仓库并取得最新 `main`，再进行本地开发与线上同步更新；保留完整受 Git 管理的文件和历史，不另建平行实现。每次修改后，本地代码、GitHub `main` 与 Railway 已部署版本须对应同一提交，确认线上结果。延续 2026-10-24 的线上运行约定：正式业务以 Railway／Supabase 为准，本地用于开发、隔离测试和必要预览，不要求个人电脑持续运行，也不把本机服务重启作为上线条件。常规提交、推送和部署是持续授权，不再重复征求确认。

- 在当前项目内修改，先检查分支和未提交内容，保留其他已有工作。
- 完成与改动相关的测试和界面检查，再提交并推送 `origin/main`。
- 开发目录用于修改代码和隔离测试；正式业务数据以 Supabase 的私有 `sgu` schema 为准。调试优先在 Railway 核实，线上检查不得创建测试学生、替换已确认规则或清空数据。
- 上传、PDF解析、OpenAI整理及入库必须能由线上服务独立完成，不依赖个人电脑持续运行。保留旧本机工具只用于兼容或明确要求的恢复，不例行启动它们。
- 推送后检查该提交对应的 Railway 部署结果；如果没有自动触发，使用已有授权连接对下列现有服务发布。
- 部署成功后检查线上首页、登录状态接口，以及本次改动涉及的页面或功能。只有确认新提交已部署且线上检查通过，才能报告发布完成；仅推送成功不算完成部署。
- 无法访问部署状态或发布失败时，明确报告已完成步骤、实际阻碍与线上状态，不得把未验证的部署说成成功。
- 保留学生档案、匹配记录、上传资料、人工招生规则及历史版本。不能用本地数据库覆盖线上数据库，不在更新流程执行学生清理工具；需要迁移时保留现有数据并验证兼容性。
- 密钥、`.env`、`.data/`、`.qa/`、解析缓存及服务锁不进入 Git 或部署包。

### 已确认的发布目标

- 旧电脑目录：`D:\AI-Yang.cn\SGU`；新电脑以实际完整克隆目录为准
- Git 仓库：`https://github.com/yangdyjp-glitch/SGU.git`
- 发布分支：`main`
- 线上地址：`https://sgu.up.railway.app/`
- Railway 项目：`2073f9bd-61a9-4747-9a42-f699b7515508`
- Railway 服务：`f0f56b11-feeb-451d-884f-d77332871d96`
- Railway 环境：`4910fa33-69cf-4977-a041-10378d0093a4`
- GitHub 中的部署状态名称：`appealing-joy - SGU`
- 控制台：`https://railway.com/project/2073f9bd-61a9-4747-9a42-f699b7515508/service/f0f56b11-feeb-451d-884f-d77332871d96?environmentId=4910fa33-69cf-4977-a041-10378d0093a4`

换机与同步步骤见 `HANDOFF.md` 第 1—3 节，功能背景和数据约束见其第 0、0A 节及 `docs/architecture.md`。Git 不包含私有配置或正式业务数据；换电脑不需要重新迁移数据库。历史记录中的“未部署公网”已经失效。

## 全局展示规范

用户于 2026-10-28 明确：已确认的展示调整全局通用，适用于所有学校、申请／编入项目及对应详情页；新增学校、年份和项目自动沿用共用组件与样式。

- 学历资格表与课程成绩表共用标题列和项目列宽，保留固定字段、滚动与绿／蓝主题；成绩表右侧余白延续表头底色和逐行单元格。
- 项目简称与签证、年级等后缀按完整词组换行；较长成绩要求按实际内容扩展对应项目列，两张矩阵同步列宽，其他项目保留紧凑宽度。
- 语言考试表按连续的适用项目组交替使用浅背景色，同组考试保持同色，单项目详情视为一组；多项目名单收起时不额外增加行高。
- 核对页面的疑点高亮仍优先显示。调整共用展示规则，不为某所学校复制独立排版或改动招生条件。

<!-- fastctx:begin -->
## Local file inspection

For reading, searching, and finding local files, prefer the FastCtx MCP
tools — `mcp__fastctx__read`, `mcp__fastctx__grep`, `mcp__fastctx__glob` —
over `cat`/`Get-Content`, `rg`/`findstr`/`Select-String`, and `dir`/`ls -R`.
Read only what the task needs. When you need several files, pass them to
one read call as files=[{"path": ...}, ...] instead of one call per file.
Pass absolute paths. The last line of every result says `Complete` or
`Partial` — continue only with the exact parameters a `Partial` note
provides.

### Batch replacement

Use `mcp__fastctx__replace` for mechanical find-and-replace across files.
It preserves each file's encoding and line endings, supports dry-run previews,
and rejects concurrent changes before writing. Use apply_patch for generated
content, semantic rewrites, or small local edits.
<!-- fastctx:end -->
