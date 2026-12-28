<template>
  <el-dialog
    :model-value="modelValue"
    :title="`资料模板 - ${competitionName || ''}`"
    width="680px"
    destroy-on-close
    @close="emit('update:modelValue', false)"
  >
    <el-alert type="info" :closable="false" show-icon style="margin-bottom: 16px">
      报名表 Word、成果报告书模板随赛事绑定，展示于参赛者报名第五步「材料上传」下载区。
    </el-alert>

    <el-table v-loading="loading" :data="templateRows" border>
      <el-table-column prop="label" label="模板类型" width="160" />
      <el-table-column label="当前文件" min-width="220">
        <template #default="{ row }">
          <span v-if="row.file">{{ row.file.fileName }}</span>
          <span v-else style="color: #909399">未上传</span>
        </template>
      </el-table-column>
      <el-table-column label="上传时间" width="160">
        <template #default="{ row }">
          {{ row.file ? formatDate(row.file.uploadedAt) : '—' }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="220" fixed="right">
        <template #default="{ row }">
          <el-upload
            :show-file-list="false"
            :http-request="(opt) => handleUpload(opt, row.type)"
            :disabled="uploadingType === row.type"
            style="display: inline-block; margin-right: 8px"
          >
            <el-button type="primary" link size="small" :loading="uploadingType === row.type">
              {{ row.file ? '替换' : '上传' }}
            </el-button>
          </el-upload>
          <el-button
            v-if="row.file"
            type="primary"
            link
            size="small"
            @click="handleDownload(row.file)"
          >
            下载
          </el-button>
          <el-button
            v-if="row.file"
            type="danger"
            link
            size="small"
            @click="handleDelete(row)"
          >
            删除
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <template #footer>
      <el-button @click="emit('update:modelValue', false)">关闭</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import dayjs from 'dayjs'
import {
  getCompetitionTemplates,
  uploadCompetitionTemplate,
  downloadCompetitionTemplate,
  deleteCompetitionTemplate
} from '@/api/competition'

const TEMPLATE_DEFS = [
  { type: 'registration', label: '报名表模板' },
  { type: 'report', label: '成果报告书模板' }
]

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  competitionId: { type: [Number, String], default: null },
  competitionName: { type: String, default: '' }
})

const emit = defineEmits(['update:modelValue', 'changed'])

const loading = ref(false)
const uploadingType = ref('')
const templates = ref([])

const formatDate = (value) => (value ? dayjs(value).format('YYYY-MM-DD HH:mm') : '—')

const templateRows = computed(() => {
  return TEMPLATE_DEFS.map(def => ({
    ...def,
    file: templates.value.find(t => t.type === def.type) || null
  }))
})

const loadTemplates = async () => {
  if (!props.competitionId) return
  loading.value = true
  try {
    const res = await getCompetitionTemplates(props.competitionId)
    templates.value = res.success ? (res.data || []) : []
  } catch (error) {
    console.error('加载资料模板失败:', error)
    templates.value = []
  } finally {
    loading.value = false
  }
}

const handleUpload = async ({ file }, type) => {
  if (!props.competitionId) return
  uploadingType.value = type
  try {
    const existing = templates.value.filter(t => t.type === type)
    for (const t of existing) {
      await deleteCompetitionTemplate(props.competitionId, t.id)
    }
    const res = await uploadCompetitionTemplate(props.competitionId, file, type)
    if (res.success) {
      ElMessage.success('上传成功')
      await loadTemplates()
      emit('changed')
    } else {
      ElMessage.error(res.message || '上传失败')
    }
  } catch (error) {
    console.error('上传模板失败:', error)
  } finally {
    uploadingType.value = ''
  }
}

const handleDownload = async (file) => {
  try {
    const blob = await downloadCompetitionTemplate(props.competitionId, file.id)
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = file.fileName || 'template.docx'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)
  } catch (error) {
    console.error('下载模板失败:', error)
    ElMessage.error('下载失败')
  }
}

const handleDelete = async (row) => {
  if (!row.file) return
  try {
    await ElMessageBox.confirm(`确定删除「${row.label}」：${row.file.fileName}？`, '确认删除', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  try {
    const res = await deleteCompetitionTemplate(props.competitionId, row.file.id)
    if (res && res.success === false) {
      ElMessage.error(res.message || '删除失败')
      return
    }
    ElMessage.success('已删除')
    await loadTemplates()
    emit('changed')
  } catch (error) {
    console.error('删除模板失败:', error)
  }
}

watch(
  () => [props.modelValue, props.competitionId],
  ([visible, id]) => {
    if (visible && id) loadTemplates()
  }
)
</script>
