import { kmeans } from 'ml-kmeans'
import DensityClustering from 'density-clustering'
import type { ClusterMethod, ReducedPoint } from '@/types'

type ClusterParams = {
  k?: number
  eps?: number
  minPts?: number
}

const palette = [
  '#2563eb', // blue
  '#7c3aed', // purple
  '#f59e0b', // amber
  '#0ea5e9', // sky
  '#a855f7', // violet
  '#f97316', // orange
  '#64748b', // slate
  '#06b6d4', // cyan
  '#d946ef', // fuchsia
  '#4f46e5', // indigo
  '#8b5cf6', // purple-2
  '#0891b2', // cyan-2
  '#ea580c', // orange-2
  '#1d4ed8', // blue-2
  '#eab308' // yellow
]

function getColor(index: number): string {
  return palette[index % palette.length]
}

export function clusterPoints(
  points: ReducedPoint[],
  method: ClusterMethod,
  params: ClusterParams = {}
): ReducedPoint[] {
  if (!points.length) return points

  const xy = points.map((p) => [p.x ?? 0, p.y ?? 0])

  if (method === 'kmeans') {
    const k = params.k && params.k > 1 ? params.k : Math.min(4, points.length)
    const result = kmeans(xy, k, { initialization: 'kmeans++' } as any)
    return points.map((point, idx) => ({
      ...point,
      cluster: `Cluster-${result.clusters[idx] + 1}`,
      outlier: false,
      color: getColor(result.clusters[idx])
    }))
  }

  if (method === 'dbscan') {
    const dbscan = new DensityClustering.DBSCAN()
    const eps = params.eps ?? 0.35
    const minPts = params.minPts ?? 5
    const clusters = dbscan.run(xy, eps, minPts) as number[][]
    const noise = new Set(dbscan.noise)
    const clusterLookup: Record<number, number> = {}
    clusters.forEach((indexes: number[], clusterIndex: number) => {
      indexes.forEach((row: number) => {
        clusterLookup[row] = clusterIndex
      })
    })

    return points.map((point, idx) => ({
      ...point,
      cluster: typeof clusterLookup[idx] === 'number' ? `Cluster-${clusterLookup[idx] + 1}` : 'Noise',
      outlier: noise.has(idx),
      color: typeof clusterLookup[idx] === 'number' ? getColor(clusterLookup[idx]) : '#9ca3af'
    }))
  }

  return points
}
