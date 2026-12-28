<template>
  <div class="page-fill ops-registrations-page">
    <el-card class="page-fill-card">
      <template #header>
        <div class="card-header">
          <span>报名列表管理</span>
        </div>
      </template>
      
      <div class="page-fill-toolbar">
      <el-form :inline="true" :model="filters" class="filter-form">
        <el-form-item label="赛事">
          <el-select v-model="filters.competitionId" placeholder="全部" clearable style="width: 200px" @change="loadRegistrations">
            <el-option
              v-for="comp in competitions"
              :key="comp.id"
              :label="comp.name"
              :value="comp.id"
            />
          </el-select>
        </el-form-item>
        
        <el-form-item label="状态">
          <el-select v-model="filters.status" placeholder="全部" clearable style="width: 140px">
            <el-option label="草稿" value="DRAFT" />
            <el-option label="已提交" value="SUBMITTED" />
            <el-option label="已退回" value="RETURNED" />
          </el-select>
        </el-form-item>
        
        <el-form-item label="医疗机构">
          <el-input
            v-model="filters.institutionName"
            placeholder="请输入机构名称"
            clearable
            style="width: 200px"
          />
        </el-form-item>
        
        <el-form-item label="竞赛组别">
          <el-select v-model="filters.groupType" placeholder="全部" clearable style="width: 140px">
            <el-option label="基层组" value="BASIC" />
            <el-option label="综合组" value="COMPREHENSIVE" />
            <el-option label="进阶组" value="ADVANCED" />
          </el-select>
        </el-form-item>
        
        <el-form-item label="项目名称">
          <el-input
            v-model="filters.projectName"
            placeholder="请输入项目名称"
            clearable
            style="width: 200px"
          />
        </el-form-item>

        <el-form-item label="项目编号">
          <el-input
            v-model="filters.registrationCode"
            placeholder="请输入项目编号"
            clearable
            style="width: 160px"
          />
        </el-form-item>

        <el-form-item label="缴费回执">
          <el-select v-model="filters.hasPaymentProof" placeholder="全部" clearable style="width: 130px">
            <el-option label="已提交" :value="true" />
            <el-option label="未提交" :value="false" />
          </el-select>
        </el-form-item>
        
        <el-form-item>
          <el-button type="primary" @click="loadRegistrations">
            查询
          </el-button>
          <el-button @click="resetFilters">
            重置
          </el-button>
          <el-button
            type="success"
            :loading="exportingSummaries"
            :disabled="!filters.competitionId"
            @click="handleExportSummaries"
          >
            批量下载项目摘要
          </el-button>
          <el-button
            type="primary"
            plain
            :loading="exportingActivity"
            :disabled="!filters.competitionId"
            @click="handleExportActivityDetails"
          >
            批量导出报名详情
          </el-button>
        </el-form-item>
      </el-form>
      
      <!-- 已选筛选条件展示 -->
      <div v-if="hasActiveFilters" class="active-filters">
        <span class="filter-label">当前筛选：</span>
        <el-tag
          v-if="filters.competitionId"
          closable
          @close="filters.competitionId = null; loadRegistrations()"
          type="primary"
          style="margin-right: 8px"
        >
          赛事：{{ getCompetitionName(filters.competitionId) }}
        </el-tag>
        <el-tag
          v-if="filters.status"
          closable
          @close="filters.status = ''; loadRegistrations()"
          type="success"
          style="margin-right: 8px"
        >
          状态：{{ getStatusText(filters.status) }}
        </el-tag>
        <el-tag
          v-if="filters.institutionName"
          closable
          @close="filters.institutionName = ''; loadRegistrations()"
          style="margin-right: 8px"
        >
          医疗机构：{{ filters.institutionName }}
        </el-tag>
        <el-tag
          v-if="filters.groupType"
          closable
          @close="filters.groupType = ''; loadRegistrations()"
          type="warning"
          style="margin-right: 8px"
        >
          竞赛组别：{{ getGroupTypeText(filters.groupType) }}
        </el-tag>
        <el-tag
          v-if="filters.projectName"
          closable
          @close="filters.projectName = ''; loadRegistrations()"
          style="margin-right: 8px"
        >
          项目名称：{{ filters.projectName }}
        </el-tag>
        <el-tag
          v-if="filters.registrationCode"
          closable
          @close="filters.registrationCode = ''; loadRegistrations()"
          type="info"
          style="margin-right: 8px"
        >
          项目编号：{{ filters.registrationCode }}
        </el-tag>
        <el-tag
          v-if="filters.hasPaymentProof !== null && filters.hasPaymentProof !== undefined && filters.hasPaymentProof !== ''"
          closable
          @close="filters.hasPaymentProof = null; loadRegistrations()"
          type="warning"
          style="margin-right: 8px"
        >
          缴费回执：{{ filters.hasPaymentProof ? '已提交' : '未提交' }}
        </el-tag>
      </div>
      
      <el-alert
        v-if="competitions.length === 0 && !loading"
        title="暂无赛事"
        type="warning"
        :closable="false"
        style="margin: 20px 0"
      >
        系统中还没有创建赛事，请先创建赛事后再查看报名列表
      </el-alert>
      
      <el-alert
        v-else-if="registrations.length === 0 && !loading && filters.competitionId"
        title="暂无报名数据"
        type="info"
        :closable="false"
        style="margin: 20px 0"
      >
        当前赛事暂无报名数据，请检查：1) 是否有参赛者报名 2) 筛选条件是否正确
      </el-alert>

      </div>

      <FillTableArea v-slot="{ height }">
      <el-table
        v-loading="loading"
        :data="registrations"
        border
        :height="height"
        style="width: 100%"
        @selection-change="handleSelectionChange"
      >
        <el-table-column type="selection" width="48" align="center" fixed="left" />
        <el-table-column prop="id" label="项目编号" width="100" align="center" />
        <el-table-column prop="projectName" label="项目名称" min-width="200" />
        <el-table-column prop="institutionName" label="医疗机构" min-width="160" />
        <el-table-column prop="institutionLevel" label="机构等级" width="120">
          <template #default="{ row }">
            <el-tag v-if="row.institutionLevel" type="success" size="small">
              {{ row.institutionLevel }}
            </el-tag>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column prop="hospitalType" label="医院类型" width="140">
          <template #default="{ row }">
            <el-tag v-if="row.hospitalType" type="info" size="small">
              {{ row.hospitalType }}
            </el-tag>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column prop="groupType" label="竞赛组别" width="100">
          <template #default="{ row }">
            {{ getGroupTypeText(row.groupType) }}
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status)" size="small">
              {{ getStatusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="applicantName" label="报名人" width="100" />
        <el-table-column prop="submittedAt" label="提交时间" width="170">
          <template #default="{ row }">
            {{ formatDay(row.submittedAt) }}
          </template>
        </el-table-column>
        <el-table-column label="材料" width="160">
          <template #default="{ row }">
            <div style="display:flex;flex-direction:column;gap:4px">
              <!-- 报名材料 -->
              <div>
                <span style="color:#909399;font-size:12px">报名材料：</span>
                <template v-if="row.materials && row.materials.length > 0">
                  <el-tag type="success" size="small">{{ row.materials.length }}个</el-tag>
                  <el-button type="primary" size="small" link @click="viewMaterials(row)" style="margin-left:4px">查看</el-button>
                </template>
                <el-tag v-else type="info" size="small">无</el-tag>
              </div>
              <!-- 缴费凭证 -->
              <div>
                <span style="color:#909399;font-size:12px">缴费凭证：</span>
                <template v-if="row.paymentProofs && row.paymentProofs.length > 0">
                  <el-tag type="warning" size="small">{{ row.paymentProofs.length }}张</el-tag>
                  <el-button type="warning" size="small" link @click="viewPaymentProof(row)" style="margin-left:4px">查看</el-button>
                </template>
                <el-tag v-else type="info" size="small">未上传</el-tag>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" size="small" @click="viewDetail(row)">
              详情
            </el-button>
            <el-button
              v-if="row.status === 'SUBMITTED'"
              type="warning"
              size="small"
              @click="openReturnDialog(row)"
            >
              驳回
            </el-button>
            <el-button type="danger" size="small" @click="handleDelete(row)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      </FillTableArea>

      <div v-if="total > 0" class="page-fill-footer">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :total="total"
        :page-sizes="[10, 20, 50, 100]"
        layout="total, sizes, prev, pager, next, jumper"
        @size-change="currentPage = 1; loadRegistrations()"
        @current-change="loadRegistrations"
      />
      </div>
    </el-card>
    
    <!-- 详情弹窗 -->
    <el-dialog
      v-model="detailDialogVisible"
      title="报名详情"
      width="90%"
      :close-on-click-modal="false"
    >
      <div v-loading="detailLoading">
        <el-descriptions v-if="currentDetail" :column="2" border>
          <el-descriptions-item label="项目编号">
            {{ currentDetail.registration?.id || currentDetail.id }}
          </el-descriptions-item>
          <el-descriptions-item label="项目名称">
            {{ currentDetail.registration?.projectName || currentDetail.projectName }}
          </el-descriptions-item>
          <el-descriptions-item label="医疗机构">
            {{ currentDetail.institution?.name || '-' }}
          </el-descriptions-item>
          <el-descriptions-item label="机构等级">
            <el-tag v-if="displayInstitutionLevel" type="success" size="small">
              {{ displayInstitutionLevel }}
            </el-tag>
            <span v-else>-</span>
          </el-descriptions-item>
          <el-descriptions-item label="医院类型">
            <el-tag v-if="displayHospitalType" type="info" size="small">
              {{ displayHospitalType }}
            </el-tag>
            <span v-else>-</span>
          </el-descriptions-item>
          <el-descriptions-item label="竞赛组别">
            {{ getGroupTypeText(currentDetail.registration?.groupType || currentDetail.groupType) }}
          </el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="getStatusType(currentDetail.registration?.status || currentDetail.status)" size="small">
              {{ getStatusText(currentDetail.registration?.status || currentDetail.status) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="项目负责人">
            {{ displayProjectLeaderName }}
          </el-descriptions-item>
          <el-descriptions-item label="联系方式">
            {{ displayProjectLeaderPhone }}
          </el-descriptions-item>
          <el-descriptions-item label="项目负责人职称">
            {{ displayProjectLeaderTitle }}
          </el-descriptions-item>
          <el-descriptions-item label="报名人">
            {{ displayApplicantName }}
          </el-descriptions-item>
          <el-descriptions-item label="提交时间">
            {{ formatDay(currentDetail.registration?.submittedAt || currentDetail.submittedAt) }}
          </el-descriptions-item>
        </el-descriptions>
        
        <!-- 活动信息 -->
        <template v-if="currentDetail?.activityInfo">
          <el-divider content-position="left">活动信息</el-divider>
          <el-descriptions :column="2" border size="small">
            <el-descriptions-item label="活动主题" :span="2">
              {{ currentDetail.activityInfo.theme || '-' }}
            </el-descriptions-item>
            <el-descriptions-item label="关键词" :span="2">
              {{ currentDetail.activityInfo.keywords || '-' }}
            </el-descriptions-item>
            <el-descriptions-item label="主题类型">
              {{ currentDetail.activityInfo.subjectTypeLabel || currentDetail.activityInfo.subjectTypeCode || '未填写' }}
            </el-descriptions-item>
            <el-descriptions-item label="运用手法">
              {{ currentDetail.activityInfo.methodLabel || currentDetail.activityInfo.methodCode || '未填写' }}
            </el-descriptions-item>
            <el-descriptions-item label="改善就医感受">
              {{ getExperienceImproveDisplay(currentDetail.activityInfo) }}
            </el-descriptions-item>
            <el-descriptions-item label="医疗质量安全主题">
              {{ getQualityTopicDisplay(currentDetail.activityInfo) }}
            </el-descriptions-item>
            <el-descriptions-item label="平均工作年限">
              {{ currentDetail.activityInfo.avgWorkYears ?? '-' }} 年
            </el-descriptions-item>
            <el-descriptions-item label="平均年龄">
              {{ currentDetail.activityInfo.avgAge ?? '-' }} 岁
            </el-descriptions-item>
            <el-descriptions-item label="是否跨部门">
              <el-tag :type="currentDetail.activityInfo.crossDepartment ? 'success' : 'info'" size="small">
                {{ currentDetail.activityInfo.crossDepartment ? '是' : '否' }}
              </el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="是否与人工智能应用相关">
              <el-tag :type="currentDetail.activityInfo.relatedToDigitalAi ? 'success' : 'info'" size="small">
                {{ currentDetail.activityInfo.relatedToDigitalAi ? '是' : '否' }}
              </el-tag>
            </el-descriptions-item>
          </el-descriptions>
        </template>

        <!-- 项目摘要 -->
        <template v-if="currentDetail?.projectSummary">
          <el-divider content-position="left">项目摘要</el-divider>
          <el-descriptions :column="1" border size="small">
            <el-descriptions-item v-if="currentDetail.projectSummary.theme" label="主题">
              <div style="white-space:pre-wrap;line-height:1.7">{{ currentDetail.projectSummary.theme }}</div>
            </el-descriptions-item>
            <el-descriptions-item v-if="currentDetail.projectSummary.plan" label="计划">
              <div style="white-space:pre-wrap;line-height:1.7">{{ currentDetail.projectSummary.plan }}</div>
            </el-descriptions-item>
            <el-descriptions-item v-if="currentDetail.projectSummary.problem" label="问题结构与对策措施探讨">
              <div style="white-space:pre-wrap;line-height:1.7">{{ currentDetail.projectSummary.problem }}</div>
            </el-descriptions-item>
            <el-descriptions-item v-if="currentDetail.projectSummary.action" label="对策行动过程">
              <div style="white-space:pre-wrap;line-height:1.7">{{ currentDetail.projectSummary.action }}</div>
            </el-descriptions-item>
            <el-descriptions-item v-if="currentDetail.projectSummary.success" label="成果表现">
              <div style="white-space:pre-wrap;line-height:1.7">{{ currentDetail.projectSummary.success }}</div>
            </el-descriptions-item>
            <el-descriptions-item v-if="currentDetail.projectSummary.discussion" label="讨论总结">
              <div style="white-space:pre-wrap;line-height:1.7">{{ currentDetail.projectSummary.discussion }}</div>
            </el-descriptions-item>
            <el-descriptions-item v-if="currentDetail.projectSummary.operation" label="运作">
              <div style="white-space:pre-wrap;line-height:1.7">{{ currentDetail.projectSummary.operation }}</div>
            </el-descriptions-item>
            <el-descriptions-item v-if="currentDetail.projectSummary.presentation" label="展示">
              <div style="white-space:pre-wrap;line-height:1.7">{{ currentDetail.projectSummary.presentation }}</div>
            </el-descriptions-item>
          </el-descriptions>
        </template>

        <!-- 成员信息 -->
        <el-divider content-position="left">团队成员</el-divider>
        <el-table v-if="currentDetail?.members && currentDetail.members.length > 0" :data="currentDetail.members" border>
          <el-table-column prop="name" label="姓名" />
          <el-table-column prop="role" label="角色" width="100">
            <template #default="{ row }">
              {{ getMemberRoleLabel(row.role) }}
            </template>
          </el-table-column>
          <el-table-column prop="sortOrder" label="排序" width="80">
            <template #default="{ row }">
              {{ row.role === 'PARTICIPANT' ? (row.sortOrder ?? '—') : '—' }}
            </template>
          </el-table-column>
          <el-table-column prop="title" label="职称" />
          <el-table-column prop="department" label="科室" />
        </el-table>
        <el-empty v-else description="暂无成员信息" :image-size="80" />
        
        <!-- 材料文件 -->
        <el-divider content-position="left">材料文件</el-divider>
        <div v-if="currentDetail?.materials && currentDetail.materials.length > 0">
          <el-table :data="currentDetail.materials" border>
            <el-table-column prop="fileName" label="文件名" min-width="200" />
            <el-table-column prop="type" label="类型" width="120">
              <template #default="{ row }">
                {{ getMaterialTypeName(row.type) }}
              </template>
            </el-table-column>
            <el-table-column prop="fileSize" label="大小" width="100">
              <template #default="{ row }">
                {{ formatFileSize(row.fileSize) }}
              </template>
            </el-table-column>
            <el-table-column label="操作" width="160">
              <template #default="{ row }">
                <el-button 
                  v-if="canPreview(row.fileName)"
                  type="primary" 
                  size="small" 
                  @click="previewFile(row)"
                >
                  预览
                </el-button>
                <el-button 
                  type="success" 
                  size="small" 
                  @click="downloadFile(row)"
                >
                  下载
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
        <el-empty v-else description="暂无材料文件" :image-size="80" />
      </div>
      
      <template #footer>
        <el-button
          type="success"
          plain
          :loading="exportingDetailActivity"
          @click="handleExportDetailActivity"
        >
          导出活动信息 Excel
        </el-button>
        <el-button
          v-if="(currentDetail?.registration?.status || currentDetail?.status) === 'SUBMITTED'"
          type="warning"
          @click="openReturnDialogFromDetail"
        >
          驳回此项目
        </el-button>
        <el-button @click="detailDialogVisible = false">关闭</el-button>
      </template>
    </el-dialog>
    
    <!-- 文件预览 -->
    <FilePreviewDialog
      v-model="filePreviewVisible"
      :material-id="previewMaterialId"
      :file-name="previewFileName"
    />

    <!-- 驳回对话框 -->
    <el-dialog
      v-model="returnDialogVisible"
      title="驳回报名"
      width="500px"
      :close-on-click-modal="false"
    >
      <div>
        <p style="margin-bottom:12px;color:#606266">
          项目：<strong>{{ returnTarget?.projectName }}</strong>
        </p>
        <el-form label-width="80px">
          <el-form-item label="驳回原因">
            <el-input
              v-model="returnReason"
              type="textarea"
              :rows="4"
              placeholder="请填写驳回原因（将通知参赛用户）"
              maxlength="500"
              show-word-limit
            />
          </el-form-item>
        </el-form>
      </div>
      <template #footer>
        <el-button @click="returnDialogVisible = false">取消</el-button>
        <el-button type="warning" :loading="returning" @click="confirmReturn">确认驳回</el-button>
      </template>
    </el-dialog>

    <!-- 缴费凭证弹窗 -->
    <el-dialog
      v-model="proofDialogVisible"
      :title="`缴费凭证 (${currentProofList.length} 张) — ${currentProofReg?.projectName || ''}`"
      width="600px"
    >
      <el-empty v-if="currentProofList.length === 0" description="暂无缴费凭证" />
      <el-table v-else :data="currentProofList" border>
        <el-table-column type="index" label="#" width="50" align="center" />
        <el-table-column prop="fileName" label="文件名" min-width="220" show-overflow-tooltip />
        <el-table-column prop="uploadedAt" label="上传时间" width="160" align="center">
          <template #default="{ row }">
            {{ formatDate(row.uploadedAt) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="130" align="center">
          <template #default="{ row }">
            <el-button v-if="canPreview(row.fileName)" type="success" size="small" link @click="previewFile(row)">预览</el-button>
            <el-button type="primary" size="small" link @click="downloadProof(row)">下载</el-button>
          </template>
        </el-table-column>
      </el-table>
      <template #footer>
        <el-button @click="proofDialogVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  filterRegistrations,
  deleteRegistration,
  exportRegistrationSummaries,
  exportRegistrationActivityDetails
} from '@/api/admin'
import { getRegistration, returnRegistration } from '@/api/registration'
import { downloadMaterial } from '@/api/material'
import FilePreviewDialog from '@/components/FilePreviewDialog.vue'
import FillTableArea from '@/components/FillTableArea.vue'
import { getCompetitions } from '@/api/competition'
import { getCurrentCompetitionId } from '@/utils/competition'
import dayjs from 'dayjs'

const loading = ref(false)
const detailLoading = ref(false)
const registrations = ref([])
const competitions = ref([])
const currentDetail = ref(null)

const detailRegistration = computed(() => {
  const d = currentDetail.value
  if (!d) return {}
  return d.registration || d
})

/** 报名时自选的机构等级（与 RegisterForm 字典 registration_institution_level 一致） */
const displayInstitutionLevel = computed(() => {
  const d = currentDetail.value
  if (!d) return ''
  return d.institutionLevelLabel || ''
})

/** 报名时自选的医院类型（与 RegisterForm 字典 hospital_type 一致） */
const displayHospitalType = computed(() => {
  const d = currentDetail.value
  if (!d) return ''
  return d.hospitalTypeLabel || ''
})

/** 报名人（详情接口不含时由列表行 _applicantName 补全） */
const displayApplicantName = computed(() => {
  const d = currentDetail.value
  if (!d) return '-'
  return d.applicantName || d.registration?.applicantName || d._applicantName || '-'
})

/** 团队成员中的圈长（旧数据可能没有 projectLeader* 字段） */
const leaderMember = computed(() => {
  const members = currentDetail.value?.members || []
  return members.find(m => m.role === 'LEADER') || null
})

/**
 * 项目负责人姓名：新字段优先；旧数据回退到报名人姓名（fa42bcb 之前即如此展示）
 */
const displayProjectLeaderName = computed(() => {
  const reg = detailRegistration.value
  if (reg?.projectLeaderName) return reg.projectLeaderName
  const applicant = displayApplicantName.value
  if (applicant && applicant !== '-') return applicant
  if (leaderMember.value?.name) return leaderMember.value.name
  return '-'
})

const displayProjectLeaderPhone = computed(() => {
  const phone = detailRegistration.value?.projectLeaderPhone
  return phone || '-'
})

const displayProjectLeaderTitle = computed(() => {
  const reg = detailRegistration.value
  if (reg?.projectLeaderTitle) return reg.projectLeaderTitle
  if (leaderMember.value?.title) return leaderMember.value.title
  return '-'
})
const selectedRows = ref([])
const exportingSummaries = ref(false)
const exportingActivity = ref(false)
const exportingDetailActivity = ref(false)

const detailDialogVisible = ref(false)
const filePreviewVisible = ref(false)
const previewMaterialId = ref(null)
const previewFileName = ref('')

const currentPage = ref(1)
const pageSize = ref(20)
const total = ref(0)

const filters = reactive({
  competitionId: null,
  status: '',
  institutionName: '',
  groupType: '',
  projectName: '',
  registrationCode: '',
  hasPaymentProof: null
})

const hasActiveFilters = computed(() => {
  return filters.competitionId || filters.status || filters.institutionName ||
         filters.groupType || filters.projectName || filters.registrationCode ||
         (filters.hasPaymentProof !== null && filters.hasPaymentProof !== undefined && filters.hasPaymentProof !== '')
})

const loadCompetitions = async () => {
  try {
    const res = await getCompetitions()
    if (res.success) {
      competitions.value = res.data || []
      
      // 优先使用后端全局当前赛事
      if (!filters.competitionId) {
        const currentCompetitionId = await getCurrentCompetitionId()
        if (currentCompetitionId) {
          filters.competitionId = currentCompetitionId
          console.log('✅ 使用全局当前赛事ID:', currentCompetitionId)
        } else if (competitions.value.length > 0) {
          // 如果没有全局当前赛事，选择第一个
          filters.competitionId = competitions.value[0].id
          console.log('✅ 自动选择第一个赛事:', competitions.value[0].name)
        }
      }
    }
  } catch (error) {
    console.error('加载赛事失败:', error)
  }
}

const loadRegistrations = async () => {
  // 如果没有选择赛事，不加载
  if (!filters.competitionId) {
    console.log('⚠️ 未选择赛事，跳过加载')
    return
  }
  
  loading.value = true
  try {
    const params = {
      competitionId: filters.competitionId,
      page: currentPage.value - 1,
      size: pageSize.value
    }
    if (filters.status) params.status = filters.status
    if (filters.institutionName) params.institutionName = filters.institutionName
    if (filters.groupType) params.groupType = filters.groupType
    if (filters.projectName) params.projectName = filters.projectName
    if (filters.registrationCode) params.registrationCode = filters.registrationCode
    if (filters.hasPaymentProof !== null && filters.hasPaymentProof !== undefined && filters.hasPaymentProof !== '') {
      params.hasPaymentProof = filters.hasPaymentProof
    }

    const res = await filterRegistrations(params)
    if (res.success) {
      registrations.value = res.data?.content || []
      total.value = res.data?.totalElements || 0
      console.log('✅ 报名列表 第', currentPage.value, '页，共', total.value, '条')
    } else {
      ElMessage.error('加载失败')
    }
  } catch (error) {
    console.error('加载报名列表失败:', error)
    ElMessage.error('加载失败')
  } finally {
    loading.value = false
  }
}

const resetFilters = () => {
  filters.competitionId = null
  filters.status = ''
  filters.institutionName = ''
  filters.groupType = ''
  filters.projectName = ''
  filters.registrationCode = ''
  filters.hasPaymentProof = null
  currentPage.value = 1
  loadRegistrations()
}

const handleSelectionChange = (rows) => {
  selectedRows.value = rows || []
}

const resolveExportIds = () => {
  if (selectedRows.value.length > 0) {
    return selectedRows.value.map(r => r.registrationId || r.id).filter(Boolean)
  }
  return undefined
}

const parseBlobError = async (blob) => {
  if (!blob || blob.type === 'application/json' || (blob.type && blob.type.includes('json'))) {
    try {
      const text = await blob.text()
      const json = JSON.parse(text)
      return json.message || json.error || '导出失败'
    } catch {
      return null
    }
  }
  return null
}

const downloadBlobFile = (blob, filename) => {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

const handleExportSummaries = async () => {
  if (!filters.competitionId) {
    ElMessage.warning('请先选择赛事')
    return
  }
  exportingSummaries.value = true
  try {
    const ids = resolveExportIds()
    const blob = await exportRegistrationSummaries(filters.competitionId, ids)
    const errMsg = await parseBlobError(blob)
    if (errMsg) {
      ElMessage.error(errMsg)
      return
    }
    const ts = dayjs().format('YYYYMMDD_HHmm')
    downloadBlobFile(blob, `项目摘要_${ts}.xlsx`)
    ElMessage.success('项目摘要导出成功')
  } catch (error) {
    console.error('导出项目摘要失败:', error)
    ElMessage.error('导出项目摘要失败')
  } finally {
    exportingSummaries.value = false
  }
}

const handleExportActivityDetails = async () => {
  if (!filters.competitionId) {
    ElMessage.warning('请先选择赛事')
    return
  }
  exportingActivity.value = true
  try {
    const ids = resolveExportIds()
    const blob = await exportRegistrationActivityDetails(filters.competitionId, ids)
    const errMsg = await parseBlobError(blob)
    if (errMsg) {
      ElMessage.error(errMsg)
      return
    }
    const ts = dayjs().format('YYYYMMDD_HHmm')
    downloadBlobFile(blob, `报名活动信息_${ts}.xlsx`)
    ElMessage.success('活动信息导出成功')
  } catch (error) {
    console.error('导出活动信息失败:', error)
    ElMessage.error('导出活动信息失败')
  } finally {
    exportingActivity.value = false
  }
}

const handleExportDetailActivity = async () => {
  const regId = currentDetail.value?.registration?.id || currentDetail.value?.id
  const competitionId = filters.competitionId || currentDetail.value?.competitionId
  if (!regId || !competitionId) {
    ElMessage.warning('无法获取项目信息')
    return
  }
  exportingDetailActivity.value = true
  try {
    const blob = await exportRegistrationActivityDetails(competitionId, [regId])
    const errMsg = await parseBlobError(blob)
    if (errMsg) {
      ElMessage.error(errMsg)
      return
    }
    const name = currentDetail.value?.registration?.projectName
      || currentDetail.value?.projectName
      || regId
    const ts = dayjs().format('YYYYMMDD_HHmm')
    downloadBlobFile(blob, `活动信息_${name}_${ts}.xlsx`)
    ElMessage.success('导出成功')
  } catch (error) {
    console.error('导出详情活动信息失败:', error)
    ElMessage.error('导出失败')
  } finally {
    exportingDetailActivity.value = false
  }
}

const viewDetail = async (row) => {
  detailDialogVisible.value = true
  detailLoading.value = true
  
  try {
    const id = row.registrationId || row.id
    const res = await getRegistration(id)
    if (res.success) {
      currentDetail.value = res.data
      // 详情接口不含 applicantName，从列表行补充
      if (!currentDetail.value.applicantName && !currentDetail.value.registration?.applicantName) {
        currentDetail.value._applicantName = row.applicantName
      }
    } else {
      ElMessage.error('加载详情失败')
    }
  } catch (error) {
    console.error('加载详情失败:', error)
    ElMessage.error('加载详情失败')
  } finally {
    detailLoading.value = false
  }
}

const viewMaterials = async (row) => {
  await viewDetail(row)
}

// 缴费凭证弹窗
const proofDialogVisible = ref(false)
const currentProofList = ref([])
const currentProofReg = ref(null)

const viewPaymentProof = (row) => {
  currentProofReg.value = row
  currentProofList.value = row.paymentProofs || []
  proofDialogVisible.value = true
}

const downloadProof = async (material) => {
  try {
    const blob = await downloadMaterial(material.id)
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = material.fileName || '缴费凭证'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    window.URL.revokeObjectURL(url)
    ElMessage.success('下载成功')
  } catch (error) {
    console.error('下载失败:', error)
    ElMessage.error('下载失败')
  }
}

const canPreview = (fileName) => {
  if (!fileName) return false
  const ext = fileName.split('.').pop().toLowerCase()
  return ['jpg', 'jpeg', 'png', 'gif', 'webp', 'pdf', 'docx', 'xlsx', 'xls'].includes(ext)
}

// 预览文件
const previewFile = (material) => {
  previewMaterialId.value = material.id
  previewFileName.value = material.fileName || '文件预览'
  filePreviewVisible.value = true
}

// 下载文件
const downloadFile = async (material) => {
  try {
    const blob = await downloadMaterial(material.id)
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = material.fileName || '材料文件'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)
    ElMessage.success('下载成功')
  } catch (error) {
    console.error('下载文件失败:', error)
    ElMessage.error('下载失败')
  }
}

// 驳回报名
const returnDialogVisible = ref(false)
const returnTarget = ref(null)
const returnReason = ref('')
const returning = ref(false)

const openReturnDialog = (row) => {
  returnTarget.value = { registrationId: row.registrationId || row.id, projectName: row.projectName }
  returnReason.value = ''
  returnDialogVisible.value = true
}

const openReturnDialogFromDetail = () => {
  const id = currentDetail.value?.registration?.id || currentDetail.value?.id
  const name = currentDetail.value?.registration?.projectName || currentDetail.value?.projectName
  returnTarget.value = { registrationId: id, projectName: name }
  returnReason.value = ''
  returnDialogVisible.value = true
}

const confirmReturn = async () => {
  if (!returnReason.value.trim()) {
    ElMessage.warning('请填写驳回原因')
    return
  }
  returning.value = true
  try {
    const res = await returnRegistration(returnTarget.value.registrationId, { reason: returnReason.value.trim() })
    if (res.success) {
      ElMessage.success('已驳回，参赛用户可重新编辑后提交')
      returnDialogVisible.value = false
      detailDialogVisible.value = false
      loadRegistrations()
    } else {
      ElMessage.error(res.message || '驳回失败')
    }
  } catch (error) {
    console.error('驳回失败:', error)
    ElMessage.error(error.response?.data?.message || '驳回失败')
  } finally {
    returning.value = false
  }
}

// 删除报名
const handleDelete = async (row) => {
  try {
    await ElMessageBox.confirm(
      `确认删除报名【${row.projectName}】？此操作将级联删除所有相关数据（评审任务、评分、材料文件等），且不可恢复！`,
      '危险操作',
      {
        confirmButtonText: '确认删除',
        cancelButtonText: '取消',
        type: 'error',
        confirmButtonClass: 'el-button--danger'
      }
    )

    const registrationId = row.registrationId || row.id
    const res = await deleteRegistration(registrationId)

    if (res.success) {
      ElMessage.success('删除成功')
      loadRegistrations()
    } else {
      ElMessage.error(res.message || '删除失败')
    }
  } catch (error) {
    if (error !== 'cancel') {
      console.error('删除报名失败:', error)
      const message = error.response?.data?.message || error.message || '删除失败'
      ElMessage.error(message)
    }
  }
}

const getCompetitionName = (id) => {
  const comp = competitions.value.find(c => c.id === id)
  return comp ? comp.name : ''
}

const getGroupTypeText = (type) => {
  const map = {
    'BASIC': '基层组',
    'COMPREHENSIVE': '综合组',
    'ADVANCED': '进阶组'
  }
  return map[type] || type
}

const getStatusText = (status) => {
  const map = {
    'DRAFT': '草稿',
    'SUBMITTED': '已提交',
    'RETURNED': '已退回',
    'APPROVED': '已批准'
  }
  return map[status] || status
}

const getStatusType = (status) => {
  const map = {
    'DRAFT': 'info',
    'SUBMITTED': 'success',
    'RETURNED': 'warning',
    'APPROVED': 'primary'
  }
  return map[status] || ''
}

const getExperienceImproveDisplay = (activityInfo) => {
  if (!activityInfo) return '未填写'
  if (activityInfo.experienceImproveCode === 'other') {
    return activityInfo.experienceImproveOther || '其他'
  }
  return activityInfo.experienceImproveLabel || '未填写'
}

const getQualityTopicDisplay = (activityInfo) => {
  if (!activityInfo) return '未填写'
  if (activityInfo.qualityTopicCode === 'other') {
    return activityInfo.qualityTopicOther || '其他'
  }
  return activityInfo.qualityTopicLabel || '未填写'
}

const getMemberRoleLabel = (role) => {
  const map = {
    LEADER: '项目负责人（圈长）',
    PARTICIPANT: '参与人员',
    MENTOR: '辅导员'
  }
  return map[role] || role
}

const getMaterialTypeName = (type) => {
  const map = {
    REGISTRATION_FORM_DOC: '报名表 Word',
    REGISTRATION_FORM_PDF: '报名表 PDF',
    REPORT_DOC: '成果报告书 Word',
    REPORT_PDF: '成果报告书 PDF',
    REPORT: '成果报告书',
    EVIDENCE: '佐证材料',
    payment_proof: '缴费凭证',
    registration_form: '报名表',
    result_report: '成果报告书',
    evidence: '佐证材料'
  }
  return map[type] || type
}

const formatFileSize = (bytes) => {
  if (!bytes) return '-'
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB'
  return (bytes / 1024 / 1024).toFixed(2) + ' MB'
}

const formatDay = (date) => date ? dayjs(date).format('YYYY-MM-DD') : '-'

const formatDate = (date) => {
  if (!date) return '-'
  return dayjs(date).format('YYYY-MM-DD HH:mm:ss')
}

onMounted(async () => {
  // 先加载赛事列表，再加载报名列表
  await loadCompetitions()
  // loadCompetitions会自动选择第一个赛事，然后才加载报名
  if (filters.competitionId) {
    loadRegistrations()
  }
})
</script>

<style scoped lang="scss">
.ops-registrations-page {
  .card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 18px;
    font-weight: 600;
  }
  
  .filter-form {
    margin-bottom: 20px;
  }

  .active-filters {
    margin-bottom: 20px;
    padding: 10px;
    background-color: #f5f7fa;
    border-radius: 4px;
    
    .filter-label {
      font-weight: 600;
      margin-right: 10px;
    }
  }
}
</style>
