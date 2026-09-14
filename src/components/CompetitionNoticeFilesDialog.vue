<template>
  <el-dialog
    :model-value="modelValue"
    :title="`赛事通知管理 - ${competitionName || ''}`"
    width="720px"
    destroy-on-close
    @close="emit('update:modelValue', false)"
  >
    <el-alert
      type="info"
      :closable="false"
      show-icon
      style="margin-bottom: 16px"
    >
      此处文件与当前赛事绑定，展示于参赛者「我的报名」页面的通知区。
    </el-alert>

    <div class="toolbar">
      <el-input
        v-model="uploadTitle"
        placeholder="展示名称（可选，默认取文件名）"
        clearable
        style="flex: 1; min-width: 220px"
      />
      <el-upload
        :show-file-list="false"
        :http-request="handleUpload"
        :disabled="uploading"
      >
        <el-button type="primary" :loading="uploading">上传文件</el-button>
      </el-upload>
    </div>

    <el-table v-loading="loading" :data="files" border style="margin-top: 16px">
      <el-table-column prop="title" label="展示名称" min-width="220" show-overflow-tooltip />
      <el-table-column prop="fileName" label="文件名" min-width="180" show-overflow-tooltip />
      <el-table-column prop="uploadedAt" label="上传时间" width="160">
        <template #default="{ row }">
          {{ formatDate(row.uploadedAt) }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="180" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link size="small" @click="editTitle(row)">改名</el-button>
          <el-button type="danger" link size="small" @click="removeFile(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-empty v-if="!loading && files.length === 0" description="暂无通知文件，请上传" />

    <template #footer>
      <el-button @click="emit('update:modelValue', false)">关闭</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import dayjs from 'dayjs'
import {
  getCompetitionNoticeFiles,
  uploadCompetitionNoticeFile,
  updateCompetitionNoticeFileTitle,
  deleteCompetitionNoticeFile
} from '@/api/competition'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  competitionId: { type: [Number, String], default: null },
  competitionName: { type: String, default: '' }
})

const emit = defineEmits(['update:modelValue', 'changed'])

const loading = ref(false)
const uploading = ref(false)
const files = ref([])
const uploadTitle = ref('')

const formatDate = (value) => (value ? dayjs(value).format('YYYY-MM-DD HH:mm') : '-')

const loadFiles = async () => {
  if (!props.competitionId) return
  loading.value = true
  try {
    const res = await getCompetitionNoticeFiles(props.competitionId)
    files.value = res.success ? (res.data || []) : []
  } catch (error) {
    console.error('加载通知文件失败:', error)
    files.value = []
  } finally {
    loading.value = false
  }
}

const handleUpload = async ({ file }) => {
  uploading.value = true
  try {
    const res = await uploadCompetitionNoticeFile(
      props.competitionId,
      file,
      uploadTitle.value?.trim() || undefined
    )
    if (res.success === false) {
      ElMessage.error(res.message || '上传失败')
      return
    }
    ElMessage.success('上传成功')
    uploadTitle.value = ''
    await loadFiles()
    emit('changed')
  } catch (error) {
    ElMessage.error(error?.response?.data?.message || '上传失败')
  } finally {
    uploading.value = false
  }
}

const editTitle = async (row) => {
  try {
    const { value } = await ElMessageBox.prompt('请输入前台展示名称', '修改名称', {
      confirmButtonText: '保存',
      cancelButtonText: '取消',
      inputValue: row.title,
      inputValidator: (val) => !!(val && val.trim()) || '名称不能为空'
    })
    const res = await updateCompetitionNoticeFileTitle(props.competitionId, row.id, value.trim())
    if (res.success === false) {
      ElMessage.error(res.message || '保存失败')
      return
    }
    ElMessage.success('已更新')
    await loadFiles()
    emit('changed')
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error(error?.response?.data?.message || '保存失败')
    }
  }
}

const removeFile = async (row) => {
  try {
    await ElMessageBox.confirm(`确定删除「${row.title}」吗？`, '删除通知文件', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    })
    const res = await deleteCompetitionNoticeFile(props.competitionId, row.id)
    if (res.success === false) {
      ElMessage.error(res.message || '删除失败')
      return
    }
    ElMessage.success('已删除')
    await loadFiles()
    emit('changed')
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error(error?.response?.data?.message || '删除失败')
    }
  }
}

watch(
  () => [props.modelValue, props.competitionId],
  ([visible]) => {
    if (visible) loadFiles()
  }
)
</script>

<style scoped lang="scss">
.toolbar {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
}
</style>
