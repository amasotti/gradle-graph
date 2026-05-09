import { onMounted } from 'vue'
import { useGraphStore } from '../stores/graph'

export function useGraphData() {
  const store = useGraphStore()
  onMounted(() => {
    if (store.graph === null && !store.loading) {
      void store.load()
    }
  })
  return store
}
