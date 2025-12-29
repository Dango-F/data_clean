<template>
  <div class="page">
    <header class="hero">
      <div>
        <p class="eyebrow">工业缺陷数据清洗</p>
        <h1>基于降维 + 聚类的可视化挑选工作台</h1>
        <p class="sub">
          支持 PCA / t-SNE / UMAP 多算法降维，结合 KMeans 与 DBSCAN 聚类，点击或框选散点即可预览图片、标记保留/删除并导出清洗结果。
        </p>
        <div class="tags">
          <span class="tag">降维：{{ methodLabel(drMethod) }}</span>
          <span class="tag">聚类：{{ methodLabel(clusterMethod) }}</span>
          <span class="tag">数据源：{{ dataSource }}</span>
        </div>
      </div>
      <div class="hero-actions">
        <button class="btn primary" :disabled="isBusy" @click="runPipeline">
          {{ isBusy ? '处理中...' : '一键运行' }}
        </button>
        <button class="btn ghost" :disabled="!reducedPoints.length" @click="exportCleaned">
          导出清洗结果
        </button>
        <div class="status-chip" :class="{ danger: lastError }">
          {{ lastError || processingMessage }}
        </div>
      </div>
    </header>

    <section class="stat-grid">
      <div class="stat-card">
        <p>样本总数</p>
        <h2>{{ summary.total }}</h2>
        <small>{{ dataSource }}</small>
      </div>
      <div class="stat-card">
        <p>已完成降维</p>
        <h2>{{ summary.projected }}</h2>
        <small>{{ methodLabel(drMethod) }}</small>
      </div>
      <div class="stat-card">
        <p>聚类分组</p>
        <h2>{{ summary.clusterCount }}</h2>
        <small>{{ methodLabel(clusterMethod) }}</small>
      </div>
      <div class="stat-card">
        <p>清洗进度</p>
        <h2>{{ summary.progress }}%</h2>
        <small>保留 {{ summary.keep }} · 删除 {{ summary.drop }}</small>
      </div>
      <div class="stat-card">
        <p>当前选中</p>
        <h2>{{ selectedPoints.length }}</h2>
        <small>点击或框选散点即可选择</small>
      </div>
    </section>

    <section class="layout">
      <div class="panel controls">
        <div class="panel-header">
          <div>
            <p class="eyebrow">数据与算法</p>
            <h3>上传/选择数据并配置降维 & 聚类</h3>
          </div>
          <div class="inline-actions">
            <label class="btn outline upload">
              选择文件夹
              <input type="file" multiple webkitdirectory directory @change="onFolderChange" />
            </label>
            <label class="btn outline upload">
              选择图片
              <input type="file" multiple accept="image/*" @change="onImagesChange" />
            </label>
            <label class="btn outline upload">
              导入 CSV
              <input type="file" accept=".csv" @change="onFileChange" />
            </label>
          </div>
        </div>

        <div class="control-group">
          <h4>降维算法</h4>
          <div class="button-row">
            <button
              v-for="method in drOptions"
              :key="method.value"
              class="pill"
              :class="{ active: drMethod === method.value }"
              @click="drMethod = method.value"
            >
              {{ method.label }}
            </button>
          </div>
          <div class="param-grid">
            <label>
              维度
              <input v-model.number="drParams.components" min="2" max="3" type="number" />
            </label>
            <label>
              t-SNE Perplexity
              <input v-model.number="drParams.perplexity" min="5" max="60" type="number" />
            </label>
            <label>
              t-SNE 迭代
              <input v-model.number="drParams.iterations" min="200" max="800" type="number" />
            </label>
            <label>
              UMAP 邻居数
              <input v-model.number="drParams.neighbors" min="5" max="50" type="number" />
            </label>
            <label>
              UMAP minDist
              <input v-model.number="drParams.minDist" step="0.01" min="0.01" max="0.99" type="number" />
            </label>
          </div>
        </div>

        <div class="control-group">
          <h4>聚类算法</h4>
          <div class="button-row">
            <button
              v-for="method in clusterOptions"
              :key="method.value"
              class="pill"
              :class="{ active: clusterMethod === method.value }"
              @click="clusterMethod = method.value"
            >
              {{ method.label }}
            </button>
          </div>
          <div class="param-grid">
            <label>
              KMeans k
              <input v-model.number="clusterParams.k" min="2" max="12" type="number" />
            </label>
            <label>
              DBSCAN eps
              <input v-model.number="clusterParams.eps" step="0.05" min="0.05" max="2" type="number" />
            </label>
            <label>
              DBSCAN minPts
              <input v-model.number="clusterParams.minPts" min="2" max="20" type="number" />
            </label>
          </div>
        </div>

        <div class="control-group">
          <h4>展示筛选</h4>
          <div class="button-row">
            <button class="pill" :class="{ active: statusFilter === 'all' }" @click="setStatusFilter('all')">
              全部
            </button>
            <button class="pill" :class="{ active: statusFilter === 'unreviewed' }" @click="setStatusFilter('unreviewed')">
              待确认
            </button>
            <button class="pill" :class="{ active: statusFilter === 'keep' }" @click="setStatusFilter('keep')">
              保留
            </button>
            <button class="pill" :class="{ active: statusFilter === 'drop' }" @click="setStatusFilter('drop')">
              删除
            </button>
          </div>
          <div class="cluster-filter">
            <label>聚类过滤</label>
            <select v-model="clusterFilter">
              <option value="all">全部</option>
              <option v-for="cluster in clusterList" :key="cluster" :value="cluster">
                {{ cluster }}
              </option>
            </select>
          </div>
          <div class="inline-actions">
            <button class="btn outline" :disabled="isBusy" @click="runDimensionality">
              仅运行降维
            </button>
            <button class="btn outline" :disabled="isBusy" @click="runClustering">
              仅运行聚类
            </button>
          </div>
        </div>
      </div>

      <div class="panel viz">
        <div class="panel-header">
          <div>
            <p class="eyebrow">降维/聚类分布</p>
            <h3>交互式散点图（点击或框选）</h3>
          </div>
          <div class="inline-actions">
            <button class="btn ghost" @click="resetSelection">清空选中</button>
          </div>
        </div>
        <div ref="chartEl" class="chart"></div>
        <div class="legend">
          <div class="chip" v-for="cluster in clusterList" :key="cluster">
            <span class="dot" :style="{ background: clusterColors[cluster] || '#7c8db5' }"></span>
            {{ cluster }}
          </div>
          <div class="chip muted">
            <span class="dot dot-outline" style="border-color: #12b76a"></span>保留
          </div>
          <div class="chip muted">
            <span class="dot dot-outline" style="border-color: #ef4444"></span>删除
          </div>
        </div>
      </div>
    </section>

    <section class="panel data-panel">
      <div class="panel-header">
        <div>
          <p class="eyebrow">挑选记录</p>
          <h3>已选样本：预览、标记并导出</h3>
        </div>
        <div class="inline-actions">
          <button class="btn primary" :disabled="!selectedPoints.length" @click="markSelected('keep')">
            标记为保留
          </button>
          <button class="btn danger" :disabled="!selectedPoints.length" @click="markSelected('drop')">
            标记为删除
          </button>
          <button class="btn outline" :disabled="!selectedPoints.length" @click="markSelected('unreviewed')">
            取消标记
          </button>
        </div>
      </div>

      <div v-if="!selectedPoints.length" class="empty-state">
        <div class="empty-title">暂无挑选记录</div>
        <div class="empty-sub">在上方散点图中点击/框选样本后，这里才会显示记录。</div>
        <div class="empty-actions">
          <button class="btn ghost" @click="resetSelection">清空选中</button>
        </div>
      </div>

      <div v-else class="selection-grid">
        <article
          v-for="point in selectedPoints"
          :key="point.id"
          class="sample-card"
          :class="{ selected: selectedIds.has(point.id) }"
        >
          <div class="thumb">
            <img v-if="point.imageUrl" :src="point.imageUrl" :alt="point.imageName || point.label" loading="lazy" />
            <div v-else class="thumb-placeholder">无图片</div>
            <span class="status" :class="point.status">{{ statusLabel(point.status) }}</span>
          </div>
          <div class="meta">
            <div class="title-row">
              <h4>{{ point.imageName || point.id }}</h4>
              <span class="badge">{{ point.cluster || '未聚类' }}</span>
            </div>
            <p class="muted">类别：{{ point.label }} | 算法：{{ methodLabel(point.drMethod) }}</p>
            <p class="muted">
              坐标：{{ point.x.toFixed(2) }}, {{ point.y.toFixed(2) }}
              <span v-if="point.outlier" class="badge danger">疑似噪声</span>
            </p>
            <div class="pill-row">
              <button class="pill small" @click="toggleSelection(point.id)">
                {{ selectedIds.has(point.id) ? '取消选中' : '选中' }}
              </button>
              <button class="pill small" @click="markSingle(point.id, 'keep')">保留</button>
              <button class="pill small danger" @click="markSingle(point.id, 'drop')">删除</button>
              <button class="pill small" @click="markSingle(point.id, 'unreviewed')">取消标记</button>
            </div>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import * as Papa from 'papaparse'
import Plotly, { type Config, type Layout } from 'plotly.js-dist-min'
import type { CleanStatus, ClusterMethod, DRMethod, RawPoint, ReducedPoint } from './types'
import { buildSampleDataset, resolveImageUrl, sampleSourceLabel } from './utils/sampleData'
import { reduceDimensions } from './utils/dimensionality'
import { clusterPoints } from './utils/clustering'
import { buildDatasetFromFiles, extractImageFiles, revokeBlobUrls } from './utils/fileData'

const rawData = ref<RawPoint[]>([])
const reducedPoints = ref<ReducedPoint[]>([])
const dataSource = ref('内置样本')
const drMethod = ref<DRMethod>('pca')
const clusterMethod = ref<ClusterMethod>('kmeans')
const drParams = reactive({
  components: 2,
  perplexity: 28,
  iterations: 350,
  learningRate: 180,
  neighbors: 12,
  minDist: 0.08
})
const clusterParams = reactive({
  k: 5,
  eps: 0.45,
  minPts: 6
})
const clusterFilter = ref<string>('all')
const statusFilter = ref<CleanStatus | 'all'>('all')
const selectedIds = ref<Set<string>>(new Set())
const chartEl = ref<HTMLDivElement | null>(null)
const processingMessage = ref('等待处理')
const lastError = ref('')
const isBusy = ref(false)
const selectionRevision = ref(0)
const plotInitialized = ref(false)
let plotInFlight = false
let plotQueued = false
let domDoubleClickHandler: ((event: MouseEvent) => void) | null = null

const drOptions: { value: DRMethod; label: string }[] = [
  { value: 'pca', label: 'PCA' },
  { value: 'tsne', label: 't-SNE' },
  { value: 'umap', label: 'UMAP' }
]

const clusterOptions: { value: ClusterMethod; label: string }[] = [
  { value: 'kmeans', label: 'KMeans' },
  { value: 'dbscan', label: 'DBSCAN' }
]

const summary = computed(() => {
  const keep = reducedPoints.value.filter((p) => p.status === 'keep').length
  const drop = reducedPoints.value.filter((p) => p.status === 'drop').length
  const progress = rawData.value.length ? Math.round(((keep + drop) / rawData.value.length) * 100) : 0
  const clusterSet = new Set(reducedPoints.value.map((p) => p.cluster || '未聚类'))

  return {
    total: rawData.value.length,
    projected: reducedPoints.value.length,
    keep,
    drop,
    progress,
    clusterCount: clusterSet.size
  }
})

const clusterColors = computed<Record<string, string>>(() => {
  const colors: Record<string, string> = {}
  const palette = [
    '#2563eb',
    '#7c3aed',
    '#f59e0b',
    '#0ea5e9',
    '#a855f7',
    '#f97316',
    '#64748b',
    '#06b6d4',
    '#d946ef',
    '#4f46e5',
    '#8b5cf6',
    '#0891b2',
    '#ea580c',
    '#1d4ed8',
    '#eab308'
  ]
  let idx = 0
  reducedPoints.value.forEach((point) => {
    const key = point.cluster || '未聚类'
    if (!colors[key]) {
      colors[key] = point.color || palette[idx % palette.length]
      idx += 1
    }
  })
  return colors
})

const clusterList = computed(() => Object.keys(clusterColors.value))

const displayPoints = computed<ReducedPoint[]>(() => {
  let items = [...reducedPoints.value]
  if (statusFilter.value !== 'all') {
    items = items.filter((p) => (p.status ?? 'unreviewed') === statusFilter.value)
  }
  if (clusterFilter.value !== 'all') {
    items = items.filter((p) => (p.cluster || '未聚类') === clusterFilter.value)
  }
  return items
})

const selectedPoints = computed(() => reducedPoints.value.filter((p) => selectedIds.value.has(p.id)))

// “挑选记录”只展示已选中的样本，避免误以为已经产生记录

function methodLabel(method: string | undefined) {
  if (!method) return '-'
  const map: Record<string, string> = {
    pca: 'PCA',
    tsne: 't-SNE',
    umap: 'UMAP',
    kmeans: 'KMeans',
    dbscan: 'DBSCAN'
  }
  return map[method] || method
}

function statusLabel(status?: CleanStatus) {
  if (!status || status === 'unreviewed') return '待确认'
  return status === 'keep' ? '保留' : '删除'
}

function setStatusFilter(status: CleanStatus | 'all') {
  statusFilter.value = status
}

function syncStatusFromRaw(points: ReducedPoint[]): ReducedPoint[] {
  const lookup = new Map(rawData.value.map((p) => [p.id, p.status ?? 'unreviewed']))
  return points.map((p) => ({
    ...p,
    status: lookup.get(p.id) ?? 'unreviewed'
  }))
}

async function loadSample() {
  revokeBlobUrls(rawData.value)
  rawData.value = buildSampleDataset()
  dataSource.value = sampleSourceLabel()
  processingMessage.value = `已载入 ${rawData.value.length} 张图片（${dataSource.value}）`
}

async function loadFromFiles(files: File[], sourceLabel: string) {
  revokeBlobUrls(rawData.value)
  rawData.value = buildDatasetFromFiles(files, sourceLabel)
  dataSource.value = sourceLabel
  processingMessage.value = `已载入 ${rawData.value.length} 张图片`
  selectedIds.value = new Set()
  await runPipeline()
}

async function onImagesChange(event: Event) {
  const input = event.target as HTMLInputElement
  const files = extractImageFiles(input.files)
  if (!files.length) return
  await loadFromFiles(files, `图片选择 (${files.length})`)
  input.value = ''
}

async function onFolderChange(event: Event) {
  const input = event.target as HTMLInputElement
  const files = extractImageFiles(input.files)
  if (!files.length) return
  await loadFromFiles(files, `文件夹导入 (${files.length})`)
  input.value = ''
}

function normalizeCsv(rows: Record<string, string | number>[]): RawPoint[] {
  const validRows = rows.filter((row) => Object.keys(row || {}).length)
  if (!validRows.length) {
    throw new Error('CSV 内容为空')
  }
  const numericKeys = Object.keys(validRows[0]).filter((key) => validRows.some((row) => !Number.isNaN(Number(row[key]))))
  if (!numericKeys.length) {
    throw new Error('CSV 中缺少数值特征列')
  }

  return validRows.map((row, idx) => {
    const features = numericKeys.map((key) => Number(row[key]))
    const label = String((row.label as string) ?? row.Label ?? row.class ?? row.category ?? '未标注')
    const imageName = (row.image as string) ?? (row.img as string) ?? (row.url as string) ?? undefined
    return {
      id: String(row.id ?? `row-${idx}`),
      label,
      imageName,
      imageUrl: resolveImageUrl(imageName) ?? (imageName ? String(imageName) : undefined),
      features,
      status: 'unreviewed',
      meta: { source: 'csv' }
    }
  })
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  Papa.parse<Record<string, string | number>>(file, {
    header: true,
    skipEmptyLines: true,
    complete: (results: Papa.ParseResult<Record<string, string | number>>) => {
      try {
        revokeBlobUrls(rawData.value)
        rawData.value = normalizeCsv(results.data as Record<string, string | number>[])
        dataSource.value = file.name
        processingMessage.value = `已载入 ${rawData.value.length} 条 CSV 数据`
        selectedIds.value = new Set()
      } catch (err) {
        lastError.value = err instanceof Error ? err.message : 'CSV 解析失败'
      }
    },
    error: (err: Error) => {
      lastError.value = err.message
    }
  })
}

async function runDimensionality() {
  if (!rawData.value.length) {
    await loadSample()
  }
  processingMessage.value = `正在运行 ${methodLabel(drMethod.value)}...`
  lastError.value = ''
  isBusy.value = true
  try {
    const projected = await reduceDimensions(rawData.value, drMethod.value, drParams)
    reducedPoints.value = syncStatusFromRaw(projected)
    processingMessage.value = `降维完成：${methodLabel(drMethod.value)}`
    await renderPlot()
  } catch (err) {
    lastError.value = err instanceof Error ? err.message : '降维失败'
  } finally {
    isBusy.value = false
  }
}

async function runClustering() {
  if (!reducedPoints.value.length) {
    await runDimensionality()
  }
  if (!reducedPoints.value.length) return
  processingMessage.value = `正在运行 ${methodLabel(clusterMethod.value)}...`
  lastError.value = ''
  isBusy.value = true
  try {
    const clustered = clusterPoints(reducedPoints.value, clusterMethod.value, clusterParams)
    reducedPoints.value = syncStatusFromRaw(clustered)
    processingMessage.value = `聚类完成：${methodLabel(clusterMethod.value)}`
    await renderPlot()
  } catch (err) {
    lastError.value = err instanceof Error ? err.message : '聚类失败'
  } finally {
    isBusy.value = false
  }
}

async function runPipeline() {
  await runDimensionality()
  await runClustering()
}

function toggleSelection(id: string) {
  const next = new Set(selectedIds.value)
  if (next.has(id)) {
    next.delete(id)
  } else {
    next.add(id)
  }
  selectedIds.value = next
  void applySelectedIdsToPlot()
}

function resetSelection() {
  selectedIds.value = new Set()
  void applySelectedIdsToPlot()
  void clearPlotSelectionOverlay()
}

async function clearPlotSelectionOverlay() {
  const element = chartEl.value as any
  if (!element) return
  try {
    await Plotly.restyle(element, { selectedpoints: [null] } as any, [0])
  } catch {
    // ignore
  }
  selectionRevision.value += 1
  try {
    await Plotly.relayout(element, { selectionrevision: selectionRevision.value } as any)
  } catch {
    // ignore
  }
}

function computeMarkerStyle(points: ReducedPoint[]) {
  const anySelected = selectedIds.value.size > 0

  const size: number[] = []
  const opacity: number[] = []
  const symbol: string[] = []
  const lineColor: string[] = []
  const lineWidth: number[] = []
  const fillColor: string[] = []

  points.forEach((p) => {
    const clusterKey = p.cluster || '未聚类'
    const baseFill = p.color || clusterColors.value[clusterKey] || '#64748b'
    const isSelected = selectedIds.value.has(p.id)

    fillColor.push(baseFill)

    const baseOpacity = anySelected ? (isSelected ? 1 : 0.28) : 0.92
    opacity.push(p.outlier && !isSelected ? Math.min(baseOpacity, 0.55) : baseOpacity)

    let pointSize = p.outlier ? 10 : 11
    if (p.status === 'keep' || p.status === 'drop') pointSize += 1
    if (isSelected) pointSize = 14
    size.push(pointSize)

    if (p.outlier) symbol.push('x')
    else if (p.status === 'keep') symbol.push('diamond')
    else if (p.status === 'drop') symbol.push('triangle-down')
    else symbol.push('circle')

    if (isSelected) {
      lineColor.push('rgba(15, 23, 42, 0.85)')
      lineWidth.push(2.6)
    } else if (p.status === 'keep') {
      lineColor.push('#12b76a')
      lineWidth.push(2.6)
    } else if (p.status === 'drop') {
      lineColor.push('#ef4444')
      lineWidth.push(2.6)
    } else {
      lineColor.push('rgba(15, 23, 42, 0.45)')
      lineWidth.push(1.2)
    }
  })

  return { size, opacity, symbol, lineColor, lineWidth, fillColor }
}

async function applySelectedIdsToPlot() {
  const element = chartEl.value as any
  if (!element) return

  const style = computeMarkerStyle(displayPoints.value)

  try {
    await Plotly.restyle(
      element,
      {
        'marker.size': [style.size],
        'marker.opacity': [style.opacity],
        'marker.symbol': [style.symbol],
        'marker.line.color': [style.lineColor],
        'marker.line.width': [style.lineWidth],
        'marker.color': [style.fillColor]
      } as any,
      [0]
    )
  } catch {
    // ignore
  }
}

function updateStatus(ids: string[], status: CleanStatus) {
  rawData.value = rawData.value.map((point) => (ids.includes(point.id) ? { ...point, status } : point))
  reducedPoints.value = reducedPoints.value.map((point) =>
    ids.includes(point.id) ? { ...point, status } : point
  )
}

function markSelected(status: CleanStatus) {
  const ids = Array.from(selectedIds.value)
  if (!ids.length) return
  updateStatus(ids, status)
  void applySelectedIdsToPlot()
}

function markSingle(id: string, status: CleanStatus) {
  updateStatus([id], status)
  selectedIds.value = new Set([id])
  void applySelectedIdsToPlot()
}

function exportCleaned() {
  if (!reducedPoints.value.length) return
  const rows = reducedPoints.value.map((p) => ({
    id: p.id,
    label: p.label,
    cluster: p.cluster ?? '',
    status: p.status ?? 'unreviewed',
    x: p.x,
    y: p.y,
    dr: p.drMethod,
    image: p.imageName ?? ''
  }))
  const csv = Papa.unparse(rows)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'cleaned_dataset.csv'
  link.click()
  URL.revokeObjectURL(url)
}

async function renderPlot() {
  if (!chartEl.value) return
  if (plotInFlight) {
    plotQueued = true
    return
  }
  plotInFlight = true

  try {
    const element = chartEl.value as any
    element?.removeAllListeners?.()

    const points = displayPoints.value
    const markerStyle = computeMarkerStyle(points)

    const trace = {
      x: points.map((p) => p.x),
      y: points.map((p) => p.y),
      mode: 'markers',
      type: 'scatter',
      marker: {
        size: markerStyle.size,
        color: markerStyle.fillColor,
        opacity: markerStyle.opacity,
        symbol: markerStyle.symbol,
        line: {
          width: markerStyle.lineWidth,
          color: markerStyle.lineColor
        }
      },
      text: points.map((p) => `${p.label} | ${p.cluster || '未聚类'}`),
      customdata: points.map((p) => p.id),
      hovertemplate:
        '类别：%{text}<br>' +
        'x=%{x:.3f}<br>' +
        'y=%{y:.3f}<br>' +
        '<extra></extra>'
    } as any

    const layout: Partial<Layout> = {
      hovermode: 'closest',
      plot_bgcolor: 'transparent',
      paper_bgcolor: 'transparent',
      margin: { t: 20, r: 10, l: 40, b: 40 },
      dragmode: 'select',
      selectdirection: 'any',
      selectionrevision: selectionRevision.value,
      clickmode: 'event',
      xaxis: {
        title: { text: 'Component 1' },
        zeroline: false,
        showgrid: true,
        gridcolor: 'rgba(148, 163, 184, 0.6)',
        linecolor: 'rgba(15, 23, 42, 0.45)',
        tickcolor: 'rgba(15, 23, 42, 0.45)'
      },
      yaxis: {
        title: { text: 'Component 2' },
        zeroline: false,
        showgrid: true,
        gridcolor: 'rgba(148, 163, 184, 0.6)',
        linecolor: 'rgba(15, 23, 42, 0.45)',
        tickcolor: 'rgba(15, 23, 42, 0.45)'
      }
    }

    const config: Partial<Config> = {
      responsive: true,
      displaylogo: false,
      scrollZoom: true,
      displayModeBar: true,
      doubleClick: false,
      modeBarButtonsToAdd: ['select2d', 'lasso2d'],
      modeBarButtonsToRemove: ['toImage']
    }

    await Plotly.react(chartEl.value, [trace], layout, config)

    element?.on?.('plotly_click', (event: Plotly.PlotMouseEvent) => {
      const id = (event?.points?.[0]?.customdata as string) || ''
      if (!id) return
      toggleSelection(id)
    })
    element?.on?.('plotly_selected', (event: Plotly.PlotSelectionEvent) => {
      const selectedPoints = event?.points ?? []
      if (!Array.isArray(selectedPoints) || selectedPoints.length === 0) return
      const ids = selectedPoints.map((pt) => (pt.customdata as string) || '').filter(Boolean)
      selectedIds.value = new Set(ids)
      void applySelectedIdsToPlot()
      setTimeout(() => {
        clearPlotSelectionOverlay()
      }, 0)
    })
    element?.on?.('plotly_deselect', () => {
      // Keep current multi-selection; only clear Plotly's selection overlay.
      clearPlotSelectionOverlay()
    })

    // Double click blank area to clear selection (works for click/box/lasso selection).
    // Plotly may swallow `dblclick`, so detect by `click.detail === 2` on capture phase.
    if (domDoubleClickHandler) {
      window.removeEventListener('click', domDoubleClickHandler, true)
    }
    domDoubleClickHandler = (event: MouseEvent) => {
      if (event.button !== 0) return
      if (event.detail !== 2) return
      const container = chartEl.value
      if (!container) return
      const targetNode = event.target as Node | null
      if (!targetNode || !container.contains(targetNode)) return

      const target = event.target as Element | null
      const hitUi = target?.closest?.('.modebar, .legend, .colorbar') != null
      if (hitUi) return
      const hitPoint = target?.closest?.('.point') != null
      if (hitPoint) return
      setTimeout(() => {
        resetSelection()
      }, 0)
    }
    window.addEventListener('click', domDoubleClickHandler, true)

    if (!plotInitialized.value) {
      plotInitialized.value = true
      setTimeout(() => {
        clearPlotSelectionOverlay()
      }, 0)
    }

    // Ensure current selection is reflected even after react() redraw.
    void applySelectedIdsToPlot()
  } finally {
    plotInFlight = false
    if (plotQueued) {
      plotQueued = false
      void renderPlot()
    }
  }
}

watch([displayPoints, statusFilter, clusterFilter], () => {
  renderPlot()
})

onMounted(async () => {
  await loadSample()
  await runPipeline()
})

onBeforeUnmount(() => {
  if (domDoubleClickHandler) {
    window.removeEventListener('click', domDoubleClickHandler, true)
  }
  domDoubleClickHandler = null
  revokeBlobUrls(rawData.value)
})
</script>
