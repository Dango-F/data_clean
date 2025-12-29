/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<{}, {}, any>
  export default component
}

declare module 'density-clustering'
declare module 'tsne'
declare module 'plotly.js-dist-min' {
  import Plotly from 'plotly.js'
  export * from 'plotly.js'
  export default Plotly
}
declare module 'ml-kmeans'
declare module 'ml-pca'
