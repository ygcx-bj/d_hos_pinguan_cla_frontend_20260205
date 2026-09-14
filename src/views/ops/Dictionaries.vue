<template>
  <div class="page-fill dictionaries-page">
    <el-card class="page-fill-card">
      <template #header>
        <div class="card-header">
          <div>
            <span>字典配置</span>
            <p class="card-desc">维护报名、评审等业务下拉选项，修改后立即对新建数据生效</p>
          </div>
          <el-button type="primary" @click="createDictionary">
            新建字典项
          </el-button>
        </div>
      </template>

      <div class="page-fill-toolbar">
        <el-tabs v-model="activeType" @tab-change="loadData">
          <el-tab-pane
            v-for="item in dictTypes"
            :key="item.value"
            :label="item.label"
            :name="item.value"
          />
        </el-tabs>
      </div>

      <FillTableArea v-slot="{ height }">
        <el-table v-loading="loading" :data="dictionaries" border :height="height" style="width: 100%">
          <el-table-column prop="code" label="编码" min-width="140" show-overflow-tooltip />
          <el-table-column prop="label" label="名称" min-width="180" show-overflow-tooltip />
          <el-table-column prop="type" label="类型" width="160">
            <template #default="{ row }">{{ typeLabel(row.type) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="180" fixed="right">
            <template #default="{ row }">
              <el-button type="primary" link size="small" @click="editDictionary(row)">编辑</el-button>
              <el-button type="danger" link size="small" @click="deleteDictionary(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </FillTableArea>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="560px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="类型" prop="type">
          <el-select v-model="form.type" :disabled="!!editingId" style="width: 100%">
            <el-option
              v-for="item in dictTypes"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="编码" prop="code">
          <el-input v-model="form.code" :disabled="!!editingId" placeholder="英文或数字编码，创建后不可修改" />
        </el-form-item>

        <el-form-item label="名称" prop="label">
          <el-input v-model="form.label" placeholder="前台展示名称" />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitForm">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import FillTableArea from '@/components/FillTableArea.vue'
import {
  getDictionaryByType,
  createDictionary as createDictionaryApi,
  updateDictionary,
  deleteDictionary as deleteDictionaryApi
} from '@/api/dictionary'

const dictTypes = [
  { value: 'subject_type', label: '主题类型' },
  { value: 'method', label: '运用手法' },
  { value: 'experience_improve', label: '改善就医感受' },
  { value: 'quality_topic', label: '医疗质量安全' },
  { value: 'recuse_reason', label: '规避原因' },
  { value: 'institution_level', label: '机构等级（机构档案）' },
  { value: 'registration_institution_level', label: '报名机构等级' },
  { value: 'hospital_type', label: '医院类型' },
  { value: 'group_type', label: '竞赛组别' }
]

const activeType = ref('subject_type')
const dictionaries = ref([])
const loading = ref(false)
const dialogVisible = ref(false)
const dialogTitle = ref('新建字典项')
const formRef = ref(null)
const submitting = ref(false)
const editingId = ref(null)

const form = reactive({
  type: 'subject_type',
  code: '',
  label: ''
})

const rules = {
  type: [{ required: true, message: '请选择类型', trigger: 'change' }],
  code: [{ required: true, message: '请输入编码', trigger: 'blur' }],
  label: [{ required: true, message: '请输入名称', trigger: 'blur' }]
}

const typeLabel = (type) => dictTypes.find(item => item.value === type)?.label || type

const loadData = async () => {
  loading.value = true
  try {
    const res = await getDictionaryByType(activeType.value)
    if (res.success) {
      dictionaries.value = res.data || []
    } else {
      ElMessage.error(res.message || '加载字典失败')
    }
  } catch (error) {
    console.error('加载字典失败:', error)
    ElMessage.error(error?.response?.data?.message || '加载字典失败')
  } finally {
    loading.value = false
  }
}

const createDictionary = () => {
  dialogTitle.value = '新建字典项'
  editingId.value = null
  form.type = activeType.value
  form.code = ''
  form.label = ''
  dialogVisible.value = true
}

const editDictionary = (row) => {
  dialogTitle.value = '编辑字典项'
  editingId.value = row.id
  form.type = row.type
  form.code = row.code
  form.label = row.label
  dialogVisible.value = true
}

const submitForm = async () => {
  try {
    await formRef.value.validate()
    submitting.value = true

    if (editingId.value) {
      const res = await updateDictionary(editingId.value, { label: form.label })
      if (res.success === false) {
        ElMessage.error(res.message || '更新失败')
        return
      }
      ElMessage.success('更新成功')
    } else {
      const res = await createDictionaryApi({
        type: form.type,
        code: form.code.trim(),
        label: form.label.trim(),
        active: true
      })
      if (res.success === false) {
        ElMessage.error(res.message || '创建失败')
        return
      }
      ElMessage.success('创建成功')
    }

    dialogVisible.value = false
    loadData()
  } catch (error) {
    if (error !== false) {
      console.error('提交失败:', error)
      ElMessage.error(error?.response?.data?.message || '提交失败')
    }
  } finally {
    submitting.value = false
  }
}

const deleteDictionary = (row) => {
  ElMessageBox.confirm(`确定删除「${row.label}」吗？删除后前台将不再展示该选项。`, '删除字典项', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    try {
      const res = await deleteDictionaryApi(row.id)
      if (res.success === false) {
        ElMessage.error(res.message || '删除失败')
        return
      }
      ElMessage.success('删除成功')
      loadData()
    } catch (error) {
      console.error('删除失败:', error)
      ElMessage.error(error?.response?.data?.message || '删除失败')
    }
  }).catch(() => {})
}

onMounted(() => {
  loadData()
})
</script>

<style scoped lang="scss">
.dictionaries-page {
  .card-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
    font-size: 18px;
    font-weight: 600;

    .card-desc {
      margin: 6px 0 0;
      font-size: 13px;
      font-weight: 400;
      color: #909399;
      line-height: 1.5;
    }
  }
}
</style>
