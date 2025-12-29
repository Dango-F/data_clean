export type CleanStatus = 'unreviewed' | 'keep' | 'drop'

export interface RawPoint {
  id: string
  label: string
  features: number[]
  imageName?: string
  imageUrl?: string
  status?: CleanStatus
  meta?: Record<string, unknown>
}

export interface ReducedPoint extends RawPoint {
  x: number
  y: number
  z?: number
  cluster?: string
  color?: string
  outlier?: boolean
  drMethod: 'pca' | 'tsne' | 'umap'
}

export type DRMethod = 'pca' | 'tsne' | 'umap'
export type ClusterMethod = 'kmeans' | 'dbscan'
