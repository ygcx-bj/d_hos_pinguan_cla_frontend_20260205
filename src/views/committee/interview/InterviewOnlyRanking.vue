<template>
  <div class="page-fill interview-only-ranking">
    <div class="page-fill-toolbar">
    <StageProgress />

    <el-card class="toolbar-card" shadow="never">
      <el-form inline class="toolbar-form">
        <el-form-item>
          <el-button type="primary" :loading="computing" @click="handleCompute">
            计算排名
          </el-button>
        </el-form-item>
        <el-form-item v-if="computing" class="toolbar-progress">
          <el-progress
            :percentage="computeProgress"
            :striped="true"
            :striped-flow="true"
            :duration="10"
            style="width: 180px;"
          />
          <el-text type="primary" size="small">{{ computeProgressMsg || computeStatusText }}</el-text>
        </el-form-item>
        <el-form-item v-else class="toolbar-snapshot">
          <el-text v-if="snapshotTime" type="info" size="small">
            最近快照：{{ snapshotTime }}
          </el-text>
          <el-text v-else type="warning" size="small">
            暂无快照
          </el-text>
        </el-form-item>
        <el-form-item label="组别">
          <el-select v-model="filterGroupType" clearable placeholder="全部组别" style="width: 130px" @change="applyFilter">
            <el-option label="基层组" value="BASIC" />
            <el-option label="综合组" value="COMPREHENSIVE" />
            <el-option label="进阶组" value="ADVANCED" />
          </el-select>
        </el-form-item>
        <el-form-item label="项目编号">
          <el-input
            v-model="filterRegistrationId"
            clearable
            placeholder="请输入项目编号"
            style="width: 140px"
            @clear="applyFilter"
            @keyup.enter="applyFilter"
          />
        </el-form-item>
        <el-form-item label="搜索">
          <el-input v-model="filterKeyword" clearable placeholder="项目名称" style="width: 180px" @clear="applyFilter" @keyup.enter="applyFilter" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="applyFilter">查询</el-button>
          <el-button @click="resetFilter">重置</el-button>
          <el-button type="success" plain :loading="exporting" :disabled="filteredRows.length === 0" @click="exportScores">
            导出标化得分
          </el-button>
        </el-form-item>
      </el-form>
    </el-card>
    </div>

    <!-- 排名列表 -->
    <el-card shadow="hover" class="page-fill-card">
      <template #header>
        <div class="card-header">
          <span class="card-title">面谈标化得分 · 调整分列表</span>
          <el-button type="primary" link @click="ruleDialogVisible = true">
            <el-icon style="margin-right: 4px"><QuestionFilled /></el-icon>
            评分调整说明（An / B / Cn / D）
          </el-button>
        </div>
      </template>

      <FillTableArea v-slot="{ height }">
      <el-table
        :data="pagedRows"
        v-loading="loading"
        border
        stripe
        :height="height"
        style="width: 100%"
      >
        <!-- 排名 -->
        <el-table-column width="60" align="center" label="排名">
          <template #default="{ row }">
            <el-tag
              v-if="row.irank && row.irank <= 3"
              :type="rankTagType(row.irank)"
              effect="dark"
              size="large"
            >
              🏅 {{ row.irank }}
            </el-tag>
            <span v-else-if="row.irank != null" style="font-weight: bold; font-size: 15px">{{ row.irank }}</span>
            <span v-else style="color: #909399">-</span>
          </template>
        </el-table-column>

        <el-table-column prop="registrationId" label="项目编号" width="90" align="center" />
        <el-table-column prop="projectName" label="项目名称" min-width="200" show-overflow-tooltip />
        <el-table-column prop="institutionName" label="医疗机构" min-width="180" show-overflow-tooltip />

        <el-table-column prop="groupType" label="组别" width="70" align="center">
          <template #default="{ row }">
            <el-tag :type="groupTagType(row.groupType)" size="small">{{ groupLabel(row.groupType) }}</el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="groupCode" label="分组" width="80" align="center" />

        <!-- 原始均分 / 调整分 -->
        <el-table-column width="120" align="center">
          <template #header>
            <span>原始均分 / 调整分</span>
            <el-tooltip placement="top">
              <template #content>
                <div style="max-width: 260px; line-height: 1.5">
                  <div>原始均分 (avgTotal)：评委打分平均值。</div>
                  <div>调整分 (D)：原始均分 ÷ 系数 Cn，排名依据。</div>
                </div>
              </template>
              <el-icon style="margin-left: 4px; cursor: help"><QuestionFilled /></el-icon>
            </el-tooltip>
          </template>
          <template #default="{ row }">
            <div class="score-cell">
              <div class="score-row">
                <span class="score-label">均分</span>
                <span class="score-val" :style="{ color: scoreColor(row.avgTotal) }">
                  {{ fmt1(row.avgTotal) }}
                </span>
              </div>
              <div class="score-row">
                <span class="score-label">调整</span>
                <span class="score-val" :style="{ color: scoreColor(row.adjustedScore) }">
                  {{ fmt1(row.adjustedScore) }}
                </span>
              </div>
            </div>
          </template>
        </el-table-column>

        <!-- 系数 / 均值 -->
        <el-table-column width="130" align="center">
          <template #header>
            <span>系数 / 均值</span>
            <el-tooltip placement="top">
              <template #content>
                <div style="max-width: 300px; line-height: 1.5">
                  <div>Cn = An ÷ B（小组系数）</div>
                  <div>An：小组均分（去极值）</div>
                  <div>B：全组别均分（去极值）</div>
                </div>
              </template>
              <el-icon style="margin-left: 4px; cursor: help"><QuestionFilled /></el-icon>
            </el-tooltip>
          </template>
          <template #default="{ row }">
            <div class="score-cell">
              <div class="score-row">
                <span class="score-label">Cn</span>
                <span class="score-val">{{ row.coefficient != null ? Number(row.coefficient).toFixed(4) : '-' }}</span>
              </div>
              <div class="score-row">
                <span class="score-label">An/B</span>
                <span class="score-val" style="font-size: 12px">{{ fmtAnB(row.groupAvg, row.overallAvg) }}</span>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column prop="calculatedAt" label="快照时间" width="160" align="center">
          <template #default="{ row }">
            <span style="font-size: 12px; color: #909399">
              {{ row.calculatedAt ? new Date(row.calculatedAt).toLocaleString('zh-CN') : '-' }}
            </span>
          </template>
        </el-table-column>
      </el-table>
      </FillTableArea>

      <div v-if="!loading && filteredRows.length === 0" style="padding: 20px 0">
        <el-empty description="暂无排名数据，请先触发算分计算" />
      </div>
      <div v-if="filteredRows.length > 0" class="page-fill-footer list-footer">
        <span>共 {{ filteredRows.length }} 条</span>
        <el-pagination
          v-model:current-page="currentPage"
          v-model:page-size="pageSize"
          :total="filteredRows.length"
          :page-sizes="pageSizes"
          :background="true"
          layout="total, sizes, prev, pager, next, jumper"
        />
      </div>
    </el-card>

    <el-dialog v-model="ruleDialogVisible" title="评分调整说明（An / B / Cn / D）" width="560px">
      <div class="rule-content">
        <ol>
          <li>评分以 <strong>80 分</strong>为基准。</li>
          <li>同组别内：小组均分 <strong>An</strong>，全组均分 <strong>B</strong>，系数 <strong>Cn = An ÷ B</strong>，调整分 <strong>D = 原始均分 ÷ Cn</strong>；按 D 排名。</li>
          <li><strong>去极值</strong>：计算 An、B 时去掉 65 分以下与 95 分以上。</li>
          <li>本路径与合分排名（书审 + 面谈）完全隔离，两路快照互不覆盖。</li>
        </ol>
      </div>
      <template #footer>
        <el-button type="primary" @click="ruleDialogVisible = false">知道了</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import FillTableArea from '@/components/FillTableArea.vue'
import { QuestionFilled } from '@element-plus/icons-vue'
import { getRankings } from '@/api/shortlist'
import { useComputeRanking } from '@/composables/useComputeRanking'
import { getCurrentCompetitionIdSync } from '@/utils/competition'
import { exportReviewScores } from '@/api/admin'
import dayjs from 'dayjs'

const competitionId = ref(getCurrentCompetitionIdSync())
const loading = ref(false)
const exporting = ref(false)

const exportScores = async () => {
  if (!competitionId.value) { ElMessage.warning('请先选择赛事'); return }
  exporting.value = true
  try {
    const blob = await exportReviewScores(competitionId.value, 'INTERVIEW_ONLY')
    const url = URL.createObjectURL(blob instanceof Blob ? blob : new Blob([blob]))
    const a = document.createElement('a')
    a.href = url
    a.download = `纯面谈标化得分_${dayjs().format('YYYYMMDD_HHmm')}.xlsx`
    a.click()
    URL.revokeObjectURL(url)
    ElMessage.success('导出成功')
  } catch {
    ElMessage.error('导出失败，请检查网络')
  } finally {
    exporting.value = false
  }
}

const { computing, statusText: computeStatusText, progress: computeProgress, progressMsg: computeProgressMsg, triggerCompute } = useComputeRanking(
  async () => { await loadData() },
  (err) => { ElMessage.error(err || '计算失败') }
)
const rows = ref([])
const filterGroupType = ref('')
const filterRegistrationId = ref('')
const filterKeyword = ref('')
const ruleDialogVisible = ref(false)

const snapshotTime = computed(() => {
  const times = rows.value.map(r => r.calculatedAt).filter(Boolean)
  if (!times.length) return ''
  const latest = times.sort().slice(-1)[0]
  try { return new Date(latest).toLocaleString('zh-CN') } catch { return latest }
})

const filteredRows = computed(() => {
  let list = rows.value
  if (filterGroupType.value) list = list.filter(r => r.groupType === filterGroupType.value)
  if (filterRegistrationId.value.trim()) {
    const idKw = filterRegistrationId.value.trim()
    list = list.filter(r => String(r.registrationId ?? '').includes(idKw))
  }
  if (filterKeyword.value.trim()) {
    const kw = filterKeyword.value.trim().toLowerCase()
    list = list.filter(r => (r.projectName || '').toLowerCase().includes(kw))
  }
  return list
})

const currentPage = ref(1)
const pageSize = ref(20)
const pageSizes = [10, 20, 50, 100]
const pagedRows = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  return filteredRows.value.slice(start, start + pageSize.value)
})
watch(filteredRows, (list) => {
  const maxPage = Math.max(1, Math.ceil(list.length / pageSize.value) || 1)
  if (currentPage.value > maxPage) currentPage.value = maxPage
})

async function loadData() {
  if (!competitionId.value) { ElMessage.warning('请先选择赛事'); return }
  loading.value = true
  try {
    const params = { competitionId: competitionId.value, stage: 'INTERVIEW_ONLY' }
    if (filterGroupType.value) params.groupType = filterGroupType.value
    const res = await getRankings(params)
    if (res.success && Array.isArray(res.data)) {
      rows.value = res.data
    } else {
      rows.value = []
    }
    currentPage.value = 1
  } catch (e) {
    console.error(e)
    ElMessage.error('加载失败')
  } finally {
    loading.value = false
  }
}

function handleCompute() {
  if (!competitionId.value) { ElMessage.warning('请先选择赛事'); return }
  triggerCompute({
    competitionId: competitionId.value,
    stage: 'INTERVIEW',
    interviewOnly: true
  })
}

function applyFilter() {
  currentPage.value = 1
  loadData()
}
function resetFilter() {
  filterGroupType.value = ''
  filterRegistrationId.value = ''
  filterKeyword.value = ''
  currentPage.value = 1
  loadData()
}

function fmt1(v) { return v != null ? Number(v).toFixed(1) : '-' }
function fmtAnB(an, b) {
  return `${an != null ? Number(an).toFixed(1) : '-'} / ${b != null ? Number(b).toFixed(1) : '-'}`
}
function scoreColor(v) {
  if (v == null) return ''
  if (v >= 90) return '#67c23a'
  if (v >= 80) return '#409eff'
  if (v >= 70) return '#e6a23c'
  return '#f56c6c'
}
function rankTagType(rank) {
  if (rank === 1) return 'warning'
  if (rank === 2) return 'info'
  return 'success'
}
function groupLabel(gt) {
  return { BASIC: '基层组', COMPREHENSIVE: '综合组', ADVANCED: '进阶组' }[gt] || gt
}
function groupTagType(gt) {
  return { BASIC: '', COMPREHENSIVE: 'success', ADVANCED: 'warning' }[gt] || ''
}

onMounted(loadData)
</script>

<style scoped>
.interview-only-ranking { display: flex; flex-direction: column; gap: 12px; }
.card-header { display: flex; align-items: center; justify-content: space-between; }
.card-title { font-size: 15px; font-weight: 600; }
.toolbar-card :deep(.el-card__body) { padding: 12px 16px; }
.toolbar-form { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 0; }
.toolbar-form :deep(.el-form-item) { margin-bottom: 0; margin-right: 16px; }
.toolbar-progress { display: flex; align-items: center; gap: 8px; }
.toolbar-snapshot :deep(.el-form-item__content) { line-height: 32px; }
.rule-content { line-height: 1.8; color: #606266; padding: 0 4px; }
.rule-content ol { margin: 0; padding-left: 20px; }
.score-cell { display: flex; flex-direction: column; gap: 4px; }
.score-row { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 13px; }
.score-label { color: #909399; font-size: 11px; white-space: nowrap; }
.score-val { font-weight: 600; }
.list-footer {
  margin-top: 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}
</style>
