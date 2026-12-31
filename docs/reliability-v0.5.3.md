# v0.5.3：去重分词、审批批次、抽取容错与工程健壮性修复

本次迭代保持五个管理工具接口与存储 schema v6 不变，聚焦修复代码审查中发现的可靠性缺陷，并补齐工具反馈与 TypeScript 静态类型检查。

## 修复内容

### 1. 去重与分词准确性
- **避免短旧记忆误吞更具体的新规则**（`src/store.ts`）：原去重逻辑仅判断单向包含率 `inter / min(|A|, |B|) >= 0.65`，导致如「使用 pnpm」等短条目会吞掉包含相同关键词的更具体或否定规则（如「禁止使用 pnpm link，改用 workspace 协议」）。现改为区分方向与最小词项下限：token 数少于 3 的条目仅做精确规范化去重；候选被已有条目高覆盖时合并，否则需同时满足包含率（`>= 0.65`）与对称 Dice 相似度（`>= 0.55`）。
- **修复中英文无空格混排分词**（`src/store.ts`）：`tokenize` 改为按拉丁字母/数字段与汉字段分别切分（`/[a-z0-9]+|[\u4e00-\u9fff]+/g`），使「用pnpm管理依赖」「部署在D盘」能正确抽出 `pnpm` 等词项，与带空格查询匹配。

### 2. 审批替换批次与生命周期容错
- **整批批准后彻底清理批次元数据并支持叠加冲突**（`src/store.ts`）：修复多候选替换批次中先批准条目长期残留 `supersedes` / `replacementIds` 的问题；若待审批条目在第二次冲突抽取中被合并并追加新的替代目标，同批全部获准后一并退役旧记录并清理整批元数据；非冲突合并不再写入空数组 `supersedes: []`。
- **轮末抽取失败不再占用节流窗口**（`src/index.ts`）：`lastExtractAt` 改为仅在 `settle('turn-end', ...)` 成功后更新，避免失败后被默认 90 秒 `autoExtractMinIntervalMs` 阻挡重试。
- **空缓冲调用 `memory_extract` 不计入全局熔断**（`src/index.ts`）：空对话提前返回错误提示，不再递增 `failStreak` 误触发全局 10 分钟自动抽取冷却。
- **JSON 容错提取与非 JSON 输出重试**（`src/parse.ts`、`src/extractor.ts`）：`parseExtraction` 优先提取 fenced code block 并用字符串感知的括号平衡扫描跳过前置说明中的 `{...}` / `[...]`；新增 `parseExtractionResult` 区分合法空 JSON 与不可解析文本，模型返回纯非 JSON 时视作抽取失败保留游标供下次重试，而非静默截断对话缓冲。
- **抽取上下文优先保留持久与相关记忆**（`src/index.ts`）：向抽取模型提供已有记忆（上限 50 条）时，按 `pinned` 优先、与当前对话词项重合次之、再按时间排序，避免项目记忆超过 50 条后早期持久规则被截断而无法触发 `supersede`。
- **提示注入面与防御性边界加固**（`src/parse.ts`、`src/store.ts`、`src/index.ts`）：解析与渲染时将记忆文本换行折叠为空格，防止单条记忆伪造新 Markdown 标题；卸载清理对 `ready` 增加容错避免存储打开失败时二次抛错；`attachPrompt` 统一对 `agent.session?.id` 使用可选链；`normalizeWorkspace` 支持去除多个尾斜杠并保留根目录 `/` 与盘符根路径；`forget` 对 `keyword` 去空白。

### 3. 可用性、性能与工程化完善
- **`memory_list` 展示衰减状态**（`src/index.ts`）：对有效置信度显著衰减或已低于注入阈值 `0.15` 的活跃普通记忆，明确标注有效分值与「已衰减暂停注入」。
- **管理工具区分未找到、歧义匹配与状态不符**（`src/index.ts`、`src/store.ts`）：`memory_pin`、`memory_approve`、`memory_forget` 遇到多条前缀/关键词匹配或待审批/已退役条目时返回明确提示，减少模型误判。
- **注入排序单遍过滤与单次重合计算**（`src/store.ts`）：`rankForInjection` 改为单次遍历表项过滤并仅计算一次 `overlap`，避免全表二次排序。
- **严格 TypeScript 类型检查与死代码清理**：新增 `tsconfig.json`、`types/dsh-peers.d.ts`（可选宿主 peer 的最小环境声明）和 `npm run typecheck`，接入 `.github/workflows/test.yml` 与 `prepublishOnly`；移除 `src/extractor.ts` 未使用导入/常量并修正提示词中旧版「数组」措辞；`evaluation/host.mjs` 必需工具校验补齐 `memory_pin`；`package.json` 发布文件列表补齐 `README.en.md`。

## 验证

- 新增 **15 项**单元测试与生命周期回归测试，覆盖上述全部修复点。
- 已在当前环境通过以下检查：
  - `npm ci`
  - `npm run typecheck`（`tsc --noEmit` 严格模式 0 错误）
  - `npm test`（Vitest **82/82** 通过）
  - `npm run test:eval`（评测器自检 **19/19** 通过）
  - `npm run build`（生成 `dist/index.js` 与 `dist/cordis.patch.yml`）
  - `npm pack` 验证打包产物（`dist/index.js`、`cordis.patch.yml`、`dist/cordis.patch.yml`、`README.md`、`README.en.md`、`LICENSE`、`package.json`）
  - Git 安装构建验证由 GitHub Actions `test.yml` 自动执行（`npm install git+file://...`）

## 边界说明

- 本次验证均使用确定性夹具与离线测试，**未**运行真实模型 API 评测，也未在本环境运行依赖本地已安装 `dsh 0.2.0-rc.2` 宿主的 `scripts/verify-host.mjs` / `scripts/verify-hot-install.mjs`。
- 仓库中的三组正式对照评测数据仍保持 **v0.4.1** 原始结果（306 请求、89,057 tokens、5.73 倍主组用量比），不作替换或外推。
