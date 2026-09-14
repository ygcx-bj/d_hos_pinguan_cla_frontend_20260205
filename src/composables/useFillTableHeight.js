import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue'

/**
 * 根据表格容器剩余高度计算 el-table 的 height，实现框内滚动。
 */
export function useFillTableHeight(containerRef, options = {}) {
  const { minHeight = 200 } = options
  const tableHeight = ref(minHeight)
  let resizeObserver = null

  const refreshTableHeight = () => {
    const el = containerRef.value
    if (!el) return
    tableHeight.value = Math.max(minHeight, el.clientHeight)
  }

  onMounted(async () => {
    await nextTick()
    refreshTableHeight()
    requestAnimationFrame(() => {
      refreshTableHeight()
      requestAnimationFrame(refreshTableHeight)
    })
    window.addEventListener('resize', refreshTableHeight)

    if (typeof ResizeObserver !== 'undefined' && containerRef.value) {
      resizeObserver = new ResizeObserver(refreshTableHeight)
      resizeObserver.observe(containerRef.value)
      const cardBody = containerRef.value.closest('.el-card__body')
      if (cardBody) resizeObserver.observe(cardBody)
      const card = containerRef.value.closest('.page-fill-card')
      if (card) resizeObserver.observe(card)
    }
  })

  onBeforeUnmount(() => {
    window.removeEventListener('resize', refreshTableHeight)
    resizeObserver?.disconnect()
  })

  return { tableHeight, refreshTableHeight }
}
