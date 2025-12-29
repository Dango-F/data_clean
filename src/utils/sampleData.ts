import type { RawPoint } from '@/types'

const allFolderModules = import.meta.glob('../../imgs/all/*.{png,jpg,jpeg,webp}', {
  eager: true,
  query: '?url',
  import: 'default'
})

const rootFolderModules = import.meta.glob('../../imgs/*.{png,jpg,jpeg,webp}', {
  eager: true,
  query: '?url',
  import: 'default'
})

const imageModules = Object.keys(allFolderModules).length ? allFolderModules : rootFolderModules

const imageMap: Record<string, string> = Object.entries(imageModules).reduce(
  (acc, [path, url]) => {
    const name = path.split('/').pop()
    if (name) {
      acc[name] = url as string
    }
    return acc
  },
  {} as Record<string, string>
)

function seededVector(seedString: string, dims = 6): number[] {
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

export function buildSampleDataset(): RawPoint[] {
  return Object.keys(imageMap).map((name, index) => {
    const label = name.split('_')[0] ?? '0'
    return {
      id: `sample-${index}`,
      label,
      imageName: name,
      imageUrl: imageMap[name],
      features: seededVector(name, 8),
      status: 'unreviewed',
      meta: { source: 'built-in' }
    }
  })
}

export function sampleSourceLabel(): string {
  return Object.keys(allFolderModules).length ? 'imgs/all' : 'imgs'
}

export function resolveImageUrl(imageName?: string): string | undefined {
  if (!imageName) return undefined
  return imageMap[imageName]
}
