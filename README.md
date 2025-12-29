# 工业缺陷数据清洗 · 可视化工作台（Frontend）

一个基于 **降维（PCA / t-SNE / UMAP）+ 聚类（KMeans / DBSCAN）** 的前端可视化挑选工具：将样本投影到 2D 散点图中，支持点击/框选样本预览图片并标记 **保留 / 删除**，最后导出清洗结果 CSV。

> 项目名来自 `package.json`：`industrial-clean-ui`（Vue 3 + Vite + TypeScript）。

## 功能

- 多算法降维：PCA / t-SNE / UMAP（可调核心参数）
- 多算法聚类：KMeans / DBSCAN（可调核心参数）
- Plotly 交互散点图：点击选中、框选/套索选中、滚轮缩放、拖拽平移
- 样本预览面板：展示选中样本缩略图、类别、聚类簇、状态
- 清洗标注：对选中样本批量标记 `keep` / `drop` / `unreviewed`
- 过滤查看：按“状态”和“聚类簇”过滤散点与样本列表
- 导出结果：导出包含降维坐标/聚类/状态的 `cleaned_dataset.csv`

## 技术栈

- 框架：Vue 3（`<script setup>`） + TypeScript
- 构建：Vite
- 可视化：Plotly（`plotly.js-dist-min`）
- CSV：PapaParse
- 算法：
  - PCA：`ml-pca`
  - KMeans：`ml-kmeans`
  - DBSCAN：`density-clustering`
  - t-SNE：`tsne`
  - UMAP：`umap-js`

## 快速开始

> 默认开发端口在 `vite.config.ts` 中固定为 `127.0.0.1:51730`。

1. 安装依赖

```bash
npm install
```

2. 启动开发服务器

```bash
npm run dev
```

3. 构建与本地预览

```bash
npm run build
npm run preview
```

4. 类型检查

```bash
npm run typecheck
```

## 使用指南

### 1. 数据输入（3 种方式）

#### A. 内置样本

- 页面加载后会自动 `loadSample()` 并执行 `runPipeline()`。
- 内置图片来自 `imgs/all/`（优先）或 `imgs/`（兜底），由 `src/utils/sampleData.ts` 通过 `import.meta.glob` 打包进来。

#### B. 选择文件夹 / 选择图片

- 入口：页面左上控制区
  - “选择文件夹”：`<input webkitdirectory>`，浏览器会返回目录下的文件列表
  - “选择图片”：直接选择多张图片
- 处理逻辑：`src/utils/fileData.ts`
  - `extractImageFiles()`：只保留 `file.type` 以 `image/` 开头的文件
  - `buildDatasetFromFiles()`：把每张图片转成 `RawPoint`

**标签（label）规则**

- 默认取文件名按 `_` 分割后的第一段，例如：`A_001.png -> label = A`。
- 若文件名不含 `_`，则显示为 `未标注`。

**重要说明：图片导入时的“特征”是占位生成**

- `buildDatasetFromFiles()` 会基于文件名/大小/修改时间生成一组“伪随机但可复现”的数值向量（`seededVector()`）。
- 这能让你在没有特征文件的情况下先跑通可视化与标注流程，但它 **不代表真实图像特征**。
- 如果你希望聚类/降维反映真实相似度，请使用 CSV 导入真实数值特征（见下一节）。

#### C. 导入 CSV（推荐用于真实特征）

- 入口：“导入 CSV”
- 解析：`Papa.parse({ header: true, skipEmptyLines: true })`
- 清洗/映射：`normalizeCsv()`（在 `src/App.vue`）

**推荐 CSV 格式**

- 必填：至少 1 列数值特征（建议多列）
- 建议列：
  - `id`：样本唯一 ID（字符串或数字均可）
  - `label`：类别/缺陷类型
  - `image`：图片文件名或 URL（可选，用于预览）
  - `f1, f2, ...`：数值特征列

示例：

```csv
id,label,image,f1,f2,f3
1,A,0_0_1575697372_0d.png,0.12,3.4,9
2,B,0_1_1575697275_0d.png,0.08,3.1,8
```

**特征列识别规则（按代码实际行为）**

- 程序会从首行字段中筛出“在任意一行能转成数字”的列，作为特征列集合。
- 也就是说：所有看起来像数值的列都会被当成特征输入（包括可能的 `id` 列）。

**图片预览解析**

- `image`（或 `img` / `url`）字段用于图片预览：
  - 若是内置样本文件名，会在 `imgs/all/`（或 `imgs/`）中匹配并显示；
  - 否则会直接把该值当作 URL 使用（例如 `https://...` 或相对路径）。

### 2. 一键运行（降维 -> 聚类）

- “一键运行”按钮触发 `runPipeline()`：
  1. `runDimensionality()`：`reduceDimensions(rawData, drMethod, drParams)`
  2. `runClustering()`：`clusterPoints(reducedPoints, clusterMethod, clusterParams)`

### 3. 交互与标注

- 选中样本
  - 单击散点：切换选中/取消选中
  - 框选/套索：批量选中
  - 双击空白区域：清空当前选择（不会影响标注状态）
- 标注状态
  - `keep`：保留
  - `drop`：删除
  - `unreviewed`：待确认
- 批量操作
  - 对当前选择批量“保留/删除/取消标记”
- 过滤查看
  - 按“聚类簇”筛选（包含 `Noise`）
  - 按“标注状态”筛选

### 4. 导出清洗结果

- 点击“导出清洗结果”会生成并下载 `cleaned_dataset.csv`，字段包括：
  - `id,label,cluster,status,x,y,dr,image`

## 参数说明

### 降维（`src/utils/dimensionality.ts`）

- 通用
  - `components`：输出维度（UI 允许 2~3；但散点图仅展示 x/y）
- PCA
  - 使用 `ml-pca`，默认 `center: true, scale: true`
- t-SNE
  - `perplexity`：默认 25（UI 默认 28）
  - `iterations`：默认 300（UI 默认 350）
  - `learningRate`：默认 150（UI 默认 180）
- UMAP
  - `neighbors`：默认 10（UI 默认 12）
  - `minDist`：默认 0.1（UI 默认 0.08）

### 聚类（`src/utils/clustering.ts`）

- KMeans
  - `k`：默认 `min(4, N)`；UI 默认 5
  - 使用 `kmeans++` 初始化
- DBSCAN
  - `eps`：默认 0.35；UI 默认 0.45
  - `minPts`：默认 5；UI 默认 6
  - 噪声点标记为 `Noise`，并设置 `outlier: true`

## 目录结构

```text
frontend/
  index.html
  vite.config.ts
  package.json
  public/
  imgs/                 # 内置样本图片（默认从 imgs/all 读取）
  src/
    main.ts
    App.vue             # 主页面：数据导入/流程控制/绘图/标注/导出
    style.css
    types.ts            # RawPoint / ReducedPoint / CleanStatus 等
    utils/
      dimensionality.ts # PCA / t-SNE / UMAP
      clustering.ts     # KMeans / DBSCAN + 配色
      fileData.ts       # 图片导入 -> RawPoint（含占位特征）
      sampleData.ts     # 内置样本图片映射与数据集构造
```

## 数据模型（核心类型）

- `RawPoint`（`src/types.ts`）
  - `id,label,features[]` 必备
  - `imageName,imageUrl,status,meta` 可选
- `ReducedPoint`
  - 在 `RawPoint` 基础上增加 `x,y(,z),cluster,color,outlier,drMethod`

## 常见问题

- 报错：`缺少数值特征，无法进行降维`
  - 说明输入数据没有可用的数值特征列（CSV）或特征向量为空。
- t-SNE 很慢/页面卡顿
  - t-SNE 是迭代算法，样本多时会明显变慢；可先减少样本量或降低 `iterations`。
- CSV 导入后图片不显示
  - `image` 字段如果是文件名，只能在 `imgs/all` 或 `imgs` 中找到才会映射到内置资源；否则需要提供可访问的 URL。

## 开发提示

- 主要逻辑集中在 `src/App.vue`：如果要接入“真实图像特征”，建议将特征提取放在后端/离线流程，前端通过 CSV/接口拿到数值特征即可。
