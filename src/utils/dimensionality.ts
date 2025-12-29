import { PCA } from 'ml-pca'
import { UMAP } from 'umap-js'
import type { DRMethod, RawPoint, ReducedPoint } from '@/types'

type DRParams = {
  components?: number
  perplexity?: number
  iterations?: number
  learningRate?: number
  neighbors?: number
  minDist?: number
}

const DEFAULT_COMPONENTS = 2

function buildBasePoints(points: RawPoint[]): RawPoint[] {
  return points.map((point) => ({
    ...point,
    status: point.status ?? 'unreviewed'
  }))
}

function ensureFeatureMatrix(points: RawPoint[]): number[][] {
  return points.map((point) => point.features.map((v) => Number(v) || 0))
}

export async function reduceDimensions(
  points: RawPoint[],
  method: DRMethod,
  params: DRParams = {}
): Promise<ReducedPoint[]> {
  const matrix = ensureFeatureMatrix(points)
  const basePoints = buildBasePoints(points)

  if (!matrix.length || !matrix[0]?.length) {
    throw new Error('缺少数值特征，无法进行降维')
  }

  switch (method) {
    case 'pca': {
      const pca = new PCA(matrix, { center: true, scale: true })
      const result = pca.predict(matrix, { nComponents: params.components ?? DEFAULT_COMPONENTS })
      const data = result.to2DArray()
      return basePoints.map((point, idx) => ({
        ...point,
        x: data[idx][0],
        y: data[idx][1],
        z: data[idx][2],
        drMethod: 'pca'
      }))
    }
    case 'tsne': {
      const tsneModule = (await import('tsne')) as any
      const TSNEClass = (tsneModule?.tSNE || tsneModule?.default || tsneModule) as any
      const tsne = new TSNEClass({
        dim: params.components ?? DEFAULT_COMPONENTS,
        perplexity: params.perplexity ?? 25,
        eta: params.learningRate ?? 150,
        iterations: params.iterations ?? 300
      })

      if (typeof tsne.initDataRaw === 'function') {
        tsne.initDataRaw(matrix)
      } else if (typeof tsne.init === 'function') {
        tsne.init({ data: matrix, type: 'dense' })
      } else {
        throw new Error('t-SNE 初始化失败：不支持的库实现')
      }

      const iterations = params.iterations ?? 300
      for (let i = 0; i < iterations; i += 1) {
        if (typeof tsne.step === 'function') tsne.step()
      }

      const solution = typeof tsne.getSolution === 'function' ? tsne.getSolution() : tsne.getOutputScaled?.() ?? []
      return basePoints.map((point, idx) => ({
        ...point,
        x: solution[idx][0],
        y: solution[idx][1],
        drMethod: 'tsne'
      }))
    }
    case 'umap': {
      const umap = new UMAP({
        nComponents: params.components ?? DEFAULT_COMPONENTS,
        nNeighbors: params.neighbors ?? 10,
        minDist: params.minDist ?? 0.1
      })
      const embedding = umap.fit(matrix)
      return basePoints.map((point, idx) => ({
        ...point,
        x: embedding[idx][0],
        y: embedding[idx][1],
        drMethod: 'umap'
      }))
    }
    default:
      return []
  }
}
