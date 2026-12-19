<!-- BACKLOG.MD GUIDELINES START -->
<!-- backlog.md-instructions-version: 1.53.0 -->

<CRITICAL_INSTRUCTION>

## Backlog.md Workflow

This project uses Backlog.md for task and project management.

**At the beginning of each conversation in this project, run `backlog instructions overview` before answering or taking action. Re-read it only if you have not read it yet in the current conversation.**

Use the overview to decide whether to search, read, create, or update Backlog tasks.

Before task lifecycle actions, read the matching detailed guide:

- `backlog instructions task-creation` before creating or splitting tasks
- `backlog instructions task-execution` before planning, changing status or assignee, adding a plan or implementation notes, or implementing task work
- `backlog instructions task-finalization` before checking acceptance criteria, writing final summaries, or moving tasks to terminal statuses

Use `backlog <command> --help` before running unfamiliar commands. Help shows options, fields, and examples.

Do not edit Backlog task, draft, document, decision, or milestone markdown files directly. Use the `backlog` CLI so metadata, relationships, and history stay consistent.

</CRITICAL_INSTRUCTION>
<!-- BACKLOG.MD GUIDELINES END -->

## Starter engineering rules

- Use the project-scoped mise setup documented in README (`mise install`, then `mise exec -- pnpm <command>`). Keep mise.toml and CI runtime versions aligned with package.json engines.node and packageManager. pnpm must report version mismatches instead of downloading or switching tools; do not inject `.toolchain/bin` into PATH or change global defaults. Shared dependency versions use the pnpm catalog.
- Keep apps in `apps/*`, reusable modules in `packages/*`; use package names, public exports and `workspace:*`. Packages cannot import apps or form cycles.
- Use `vp run` for orchestration. `pnpm verify` is the final local acceptance entry; final CI runs without task cache. Tests must exist and must execute.
- Keep TypeScript strict and root `typeAware`/`typeCheck` enabled. Never replace package boundaries with TS paths or source aliases.
- Use Backlog CLI lifecycle instructions; auto commit and remote operations stay disabled. The web UI remains on localhost.
- Use small Conventional Commits after verified stages. A local commit does not authorize push, publishing or deployment.
- Prefer native tool configuration over custom scripts or controllers. Renovate proposes dependency and lockfile updates; GitHub Actions runs `pnpm verify`.
- Never print/store credentials in source, logs, prompts or evidence. PR verification runs with read-only permissions and no model credentials.
- Pi CI assistance is an optional, manually triggered diagnosis of failed logs. Disable tools and project resources in that workflow; keep its credentials confined to the diagnosis step. It does not decide CI success or write back to PRs.
- Enable remote integrations only after their repository settings are configured. Keep Renovate automerge disabled by default; when enabling it, require both platform CI checks in GitHub branch protection.

## 介面文字

- 新增或修改頁面、元件、工具功能中任何使用者看得到的文字（標題、標籤、按鈕、說明、提示、錯誤訊息、空狀態）之前，必須先載入並遵循 `ux-writing` skill，再讀 [`docs/tool-page-copy.md`](docs/tool-page-copy.md)（工具頁文案規格：固定頁面結構、各元素寫法、禁用句型、改前改後範例）。`ux-writing` 的英文專屬規則（每行字元數、sentence case、閱讀年級）不適用於正體中文，改用規格第 5 節的替代規則。
- 工具頁只放完成操作需要的文字：標題、欄位標籤、按鈕、必要說明與錯誤訊息。
- 不寫標語、口號、價值主張、行銷形容詞（例如「輕鬆」「一鍵」「強大」「專業級」「全方位」）。
- 標題用名詞，按鈕用「動詞＋受詞」；說明文字一句話講完，能用標籤表達就不要另寫段落。
- `thinkwithblack-marketing` skill 只用於行銷分析，不用來撰寫工具頁介面文字。
