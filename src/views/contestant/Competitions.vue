<template>
  <div class="competitions-page">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>赛事列表</span>
        </div>
      </template>
      
      <div v-if="loading" class="loading-container">
        <el-skeleton :rows="5" animated />
      </div>
      
      <div v-else-if="competitions.length === 0" class="empty-container">
        <el-empty description="暂无可报名的赛事" />
      </div>
      
      <div v-else class="competitions-list">
        <el-card
          v-for="item in competitions"
          :key="item.id"
          class="competition-card"
          shadow="hover"
        >
          <div class="card-content">
          <div class="competition-info">
            <h3>{{ item.name }}</h3>
            <el-tag :type="getStageType(item.stage)">
              {{ getStageText(item.stage) }}
            </el-tag>
          </div>
          
          <div class="meta-info">
            <div class="meta-item">
              <span class="label">报名时间：</span>
              <span>{{ formatDateRange(item.registerStart, item.registerEnd) }}</span>
            </div>
            <div class="meta-item">
              <span class="label">当前阶段：</span>
              <span>{{ getStageText(item.stage) }}</span>
            </div>
          </div>
            
            <div class="actions">
              <el-button
                :type="isRegistered(item.id) ? 'default' : 'primary'"
                :disabled="!canRegister(item) && !isRegistered(item.id)"
                @click="handleButtonClick(item)"
              >
                {{ getButtonText(item) }}
              </el-button>
            </div>
          </div>
        </el-card>

        <div v-if="sharedNoticeFiles.length" class="shared-notice-files">
          <el-link
            v-for="file in sharedNoticeFiles"
            :key="file.id"
            underline="never"
            class="notice-link"
            @click="openSharedNoticeFile(file)"
          >
            {{ noticeFileIcon(file.fileName) }} {{ file.title }}
          </el-link>
        </div>
      </div>
    </el-card>

    <FilePreviewDialog
      v-model="filePreviewVisible"
      :file-url="previewFileUrl"
      :file-name="previewFileName"
      :show-download="true"
    />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getCompetitions } from '@/api/competition'
import { getSharedNoticeFiles, downloadSharedNoticeFile } from '@/api/sharedNoticeFile'
import { getMyRegistrations } from '@/api/registration'
import FilePreviewDialog from '@/components/FilePreviewDialog.vue'
import dayjs from 'dayjs'
import { contestantRegistrationPath } from '@/utils/registrationDisplay'
import { canPreviewNoticeFile, noticeFileIcon } from '@/utils/noticeFile'

const router = useRouter()

const loading = ref(false)
const competitions = ref([])
const myRegistrations = ref([])
const sharedNoticeFiles = ref([])

const filePreviewVisible = ref(false)
const previewFileUrl = ref(null)
const previewFileName = ref('')

const loadSharedNoticeFiles = async () => {
  try {
    const res = await getSharedNoticeFiles()
    sharedNoticeFiles.value = res.success ? (res.data || []) : []
  } catch (error) {
    console.error('加载赛事列表文件失败:', error)
    sharedNoticeFiles.value = []
  }
}

const loadData = async () => {
  try {
    loading.value = true
    const [competitionsRes, myRegsRes] = await Promise.all([
      getCompetitions(),
      getMyRegistrations(),
      loadSharedNoticeFiles()
    ])

    if (competitionsRes.success) {
      competitions.value = (competitionsRes.data || []).filter(c => c.status === 'ACTIVE')
    }

    if (myRegsRes.success) {
      myRegistrations.value = myRegsRes.data || []
    }
  } catch (error) {
    console.error('加载数据失败:', error)
  } finally {
    loading.value = false
  }
}

const getStageType = (stage) => {
  const map = {
    REGISTER: 'success',
    REGISTRATION: 'success',
    BOOK: 'warning',
    BOOK_REVIEW: 'warning',
    INTERVIEW: 'warning',
    INTERVIEW_REVIEW: 'warning',
    FINAL: 'danger'
  }
  return map[stage] || 'info'
}

const getStageText = (stage) => {
  const map = {
    REGISTER: '报名中',
    REGISTRATION: '报名中',
    BOOK: '书审中',
    BOOK_REVIEW: '书审中',
    INTERVIEW: '面谈中',
    INTERVIEW_REVIEW: '面谈中',
    FINAL: '决赛中'
  }
  return map[stage] || stage
}

const formatDateRange = (start, end) => {
  if (!start || !end) return '-'
  return `${dayjs(start).format('YYYY-MM-DD')} 至 ${dayjs(end).format('YYYY-MM-DD')}`
}

// 判断是否已报名该赛事
const isRegistered = (competitionId) => {
  return myRegistrations.value.some(
    reg => reg.competitionId === competitionId
  )
}

// 获取已报名的记录
const getMyRegistration = (competitionId) => {
  return myRegistrations.value.find(
    reg => reg.competitionId === competitionId
  )
}

const canRegister = (item) => {
  // 只有报名阶段且未报名的才能报名
  return item.stage === 'REGISTER' && !isRegistered(item.id)
}

const getButtonText = (item) => {
  if (isRegistered(item.id)) {
    return '查看报名'
  }
  return canRegister(item) ? '立即报名' : '报名已结束'
}

const handleButtonClick = (item) => {
  if (isRegistered(item.id)) {
    // 跳转到报名详情
    const myReg = getMyRegistration(item.id)
    if (myReg) {
      router.push(contestantRegistrationPath(myReg))
    }
  } else {
    // 跳转到新建报名页面，通过query参数传递赛事ID
    router.push({
      path: '/contestant/register/new',
      query: { competitionId: item.id }
    })
  }
}

const openSharedNoticeFile = async (file) => {
  try {
    const blob = await downloadSharedNoticeFile(file.id, canPreviewNoticeFile(file.fileName))
    const url = URL.createObjectURL(blob)
    if (canPreviewNoticeFile(file.fileName)) {
      previewFileUrl.value = url
      previewFileName.value = file.fileName || file.title
      filePreviewVisible.value = true
      return
    }
    const a = document.createElement('a')
    a.href = url
    a.download = file.fileName || file.title
    a.click()
    URL.revokeObjectURL(url)
  } catch (error) {
    console.error('打开通知文件失败:', error)
    ElMessage.error('打开文件失败')
  }
}

onMounted(() => {
  loadData()
})
</script>

<style scoped lang="scss">
.competitions-page {
  padding: 20px;
  
  .card-header {
    font-size: 18px;
    font-weight: 600;
  }
  
  .loading-container,
  .empty-container {
    padding: 40px 0;
  }
  
  .competitions-list {
    .competition-card {
      margin-bottom: 16px;
      
      &:last-child {
        margin-bottom: 0;
      }
      
      .card-content {
        .competition-info {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
          
          h3 {
            margin: 0;
            font-size: 18px;
            font-weight: 600;
          }
        }
        
        .meta-info {
          margin-bottom: 16px;
          
          .meta-item {
            margin-bottom: 8px;
            color: #666;
            
            .label {
              color: #999;
            }
          }
        }
        
        .actions {
          display: flex;
          justify-content: flex-end;
        }
      }
    }

    .shared-notice-files {
      margin-top: 12px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;

      .notice-link {
        color: #67b3e8;
        line-height: 1.9;
      }
    }
  }
}
</style>
