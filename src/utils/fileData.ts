import type { RawPoint } from '@/types'

function seededVector(seedString: string, dims = 8): number[] {
  let seed = 0
  for (const ch of seedString) {
    seed = (seed * 31 + ch.charCodeAt(0)) >>> 0
  }

  const values: number[] = []
  for (let i = 0; i < dims; i += 1) {
    seed = (1664525 * seed + 1013904223) % 0xffffffff
    values.push(((seed >>> 0) % 100000) / 100000)
  }
  return values
}

export function revokeBlobUrls(points: Array<Pick<RawPoint, 'imageUrl'>>) {
  points.forEach((point) => {
    if (point.imageUrl && point.imageUrl.startsWith('blob:')) {
      URL.revokeObjectURL(point.imageUrl)
    }
  })
}

function labelFromName(fileName: string): string {
  const first = fileName.split('_')[0]
  if (!first) return '未标注'
  return first
}

export function buildDatasetFromFiles(files: File[], source: string): RawPoint[] {
  return files.map((file, index) => {
    const url = URL.createObjectURL(file)
    const seed = `${source}|${file.name}|${file.size}|${file.lastModified}`
    return {
      id: `${file.name}-${file.lastModified}-${index}`,
      label: labelFromName(file.name),
      features: seededVector(seed, 10),
      imageName: file.name,
      imageUrl: url,
      status: 'unreviewed',
      meta: {
        source,
        size: file.size,
        lastModified: file.lastModified,
        webkitRelativePath: (file as any).webkitRelativePath || ''
      }
    }
  })
}

export function extractImageFiles(fileList?: FileList | null): File[] {
  if (!fileList) return []
  return Array.from(fileList).filter((file) => file.type.startsWith('image/'))
}

