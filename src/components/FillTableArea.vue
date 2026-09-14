<template>
  <div ref="areaRef" class="page-table-area">
    <slot :height="tableHeight" />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useFillTableHeight } from '@/composables/useFillTableHeight'

const areaRef = ref(null)
const { tableHeight, refreshTableHeight } = useFillTableHeight(areaRef)

defineExpose({ refreshTableHeight })
</script>
