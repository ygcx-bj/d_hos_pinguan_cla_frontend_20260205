<template>
  <div class="page-fill shortlist-management">
    <div class="page-fill-toolbar">
    <!-- 赛事进度条 -->
    <StageProgress />

    <el-card class="toolbar-card" shadow="never">
      <el-form inline class="toolbar-form">
        <el-form-item>
          <el-radio-group v-model="rankStage" size="default" @change="onRankStageChange">
            <el-radio-button value="BOOK">书审入围</el-radio-button>
            <el-radio-button value="INTERVIEW">面谈入围</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="computing" @click="handleComputeRanking">
            计算排名
          </el-button>
        </el-form-item>
        <el-form-item v-if="computing" class="toolbar-progress">
          <el-progress
            :percentage="computeProgress"
            :striped="true"
            :striped-flow="true"
            :duration="10"
            style="width: 160px;"
          />
          <el-text type="primary" size="small">{{ computeProgressMsg || computeStatusText }}</el-text>
        </el-form-item>
        <el-form-item v-else class="toolbar-snapshot">
          <el-text v-if="snapshotTimeText" type="info" size="small">快照 {{ snapshotTimeText }}</el-text>
          <el-text v-else type="warning" size="small">暂无快照</el-text>
        </el-form-item>
        <el-form-item>
          <el-tooltip
            :content="canExportScoreSheet ? '下载当前场景打分明细（.xlsx）' : '请先计算排名后再导出'"
            placement="top"
          >
            <span style="display: inline-block">
              <el-button
                :disabled="!canExportScoreSheet"
                :loading="exportingScoreSheet"
                @click="handleExportScoreSheet"
              >
                导出打分
              </el-button>
            </span>
          </el-tooltip>
        </el-form-item>
        <el-form-item>
          <el-button @click="configDialogVisible = true">入围配置</el-button>
        </el-form-item>
        <el-form-item label="组别">
          <el-select
            v-model="filters.groupType"
            placeholder="全部组别"
            clearable
            style="width: 120px"
            @change="loadData"
          >
            <el-option
              v-for="opt in groupFilterOptions"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="项目编号">
          <el-input
            v-model="filters.registrationId"
            placeholder="请输入项目编号"
            clearable
            style="width: 140px"
          />
        </el-form-item>
        <el-form-item label="搜索">
          <el-input
            v-model="filters.projectName"
            placeholder="项目名称"
            clearable
            style="width: 160px"
          >
            <template #prefix>
              <el-icon><Search /></el-icon>
            </template>
          </el-input>
        </el-form-item>
        <el-form-item label="状态">
          <el-select
            v-model="filters.shortlistStatus"
            placeholder="全部状态"
            clearable
            style="width: 130px"
          >
            <el-option label="已入围" value="shortlisted" />
            <el-option label="未入围" value="not-shortlisted" />
            <el-option label="待评分/待面谈" value="pending-interview" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button @click="resetFilters">重置</el-button>
          <el-button :loading="loading" icon="Refresh" @click="loadData">刷新</el-button>
          <el-button :disabled="projects.length === 0" icon="Download" @click="exportList">导出名单</el-button>
        </el-form-item>
      </el-form>
    </el-card>
    </div>

    <!-- 项目列表 -->
    <el-card shadow="hover" class="page-fill-card">
      <template #header>
        <div class="card-header">
          <span class="card-title">{{ stageShortlistTitle }} · 调整分与操作</span>
          <div class="card-header-actions">
            <el-button type="primary" link @click="statsDialogVisible = true">
              入围统计 · {{ rankStage === 'BOOK' ? '基层+综合' : '进阶组' }}
            </el-button>
            <el-button type="primary" link @click="ruleDialogVisible = true">
              <el-icon style="margin-right: 4px"><QuestionFilled /></el-icon>
              规则说明（An / B / Cn / D）
            </el-button>
          </div>
        </div>
      </template>

      <FillTableArea v-slot="{ height }">
      <el-table
        :data="pagedProjects"
        border
        stripe
        v-loading="loading"
        :row-class-name="getRowClassName"
        style="width: 100%"
        :height="height"
      >
        <!-- 排名 irank -->
        <el-table-column width="90" align="center" fixed>
          <template #header>
            <span>排名</span>
            <el-tooltip
              placement="top"
              content="按当前阶段快照中的调整分（D）排序；需先「计算当前场景排名」生成快照。"
            >
              <el-icon class="col-header-tip"><QuestionFilled /></el-icon>
            </el-tooltip>
          </template>
          <template #default="{ row }">
            <el-tag
              v-if="row.irank && row.irank <= 3"
              :type="getRankTagType(row.irank)"
              effect="dark"
              size="large"
            >
              🏅 {{ row.irank }}
            </el-tag>
            <span v-else-if="row.irank != null" style="font-weight: bold; font-size: 16px">
              {{ row.irank }}
            </span>
            <span v-else style="color: #909399">-</span>
          </template>
        </el-table-column>

        <el-table-column prop="registrationId" label="项目编号" width="90" align="center" />

        <el-table-column prop="projectName" label="项目名称" min-width="200" show-overflow-tooltip />

        <el-table-column label="书审/面谈" width="130" align="center">
          <template #default="{ row }">
            <div class="score-detail">
              <div class="score-item">
                <span class="score-label">书审</span>
                <span
                  class="score-value"
                  :style="{ color: getScoreColor(row.bookScore) }"
                >
                  {{ row.bookScore != null ? row.bookScore.toFixed(1) : '-' }}
                </span>
              </div>
              <div class="score-item">
                <span class="score-label">面谈</span>
                <span
                  class="score-value"
                  :style="{ color: getScoreColor(row.interviewScore) }"
                >
                  {{ row.interviewScore != null ? row.interviewScore.toFixed(1) : '-' }}
                </span>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column
          prop="institutionName"
          label="医疗机构"
          min-width="180"
          show-overflow-tooltip
        />

        <el-table-column width="150" align="center">
          <template #header>
            <span>原始/调整分</span>
            <el-tooltip placement="top">
              <template #content>
                <div style="max-width: 280px; line-height: 1.5">
                  <div>原始均分：专家对该项目的打分平均。</div>
                  <div>调整分（D）：原始均分 ÷ 小组系数 Cn，用于公平比较与排名。</div>
                </div>
              </template>
              <el-icon class="col-header-tip"><QuestionFilled /></el-icon>
            </el-tooltip>
          </template>
          <template #default="{ row }">
            <div class="score-detail">
              <div class="score-item">
                <span class="score-label">原始均分</span>
                <span class="score-value" :style="{ color: getScoreColor(row.rawAvg) }">
                  {{ row.rawAvg != null ? Number(row.rawAvg).toFixed(1) : '-' }}
                </span>
              </div>
              <div class="score-item">
                <span class="score-label">调整分</span>
                <span class="score-value" :style="{ color: getScoreColor(row.adjustedScore) }">
                  {{ row.adjustedScore != null ? Number(row.adjustedScore).toFixed(1) : '-' }}
                </span>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column width="150" align="center">
          <template #header>
            <span>系数/均值</span>
            <el-tooltip placement="top">
              <template #content>
                <div style="max-width: 300px; line-height: 1.5">
                  <div>Cn：小组系数，Cn = An÷B。</div>
                  <div>An：该小组均分；B：该组别全组均分（计算 An、B 时去掉 65 以下与 95 以上）。</div>
                </div>
              </template>
              <el-icon class="col-header-tip"><QuestionFilled /></el-icon>
            </el-tooltip>
          </template>
          <template #default="{ row }">
            <div class="score-detail">
              <div class="score-item">
                <span class="score-label">Cn</span>
                <span class="score-value">{{ row.coefficient != null ? Number(row.coefficient).toFixed(4) : '-' }}</span>
              </div>
              <div class="score-item">
                <span class="score-label">小组/全组</span>
                <span class="score-value" style="font-size: 12px">
                  {{ formatAnB(row.groupAvg, row.overallAvg) }}
                </span>
              </div>
            </div>
          </template>
        </el-table-column>

        <!-- 组别 -->
        <el-table-column prop="groupType" label="组别" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="getGroupTypeTagType(row.groupType)">
              {{ getGroupTypeLabel(row.groupType) }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="入围线内" width="100" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.withinLine === true" type="success" size="small">是</el-tag>
            <el-tag v-else-if="row.withinLine === false" type="info" size="small">否</el-tag>
            <span v-else style="color: #909399">-</span>
          </template>
        </el-table-column>

        <!-- 入围状态 -->
        <el-table-column label="入围状态" width="140" align="center">
          <template #default="{ row }">
            <el-tag :type="getShortlistTagType(row)" effect="dark" size="large">
              {{ getShortlistLabel(row) }}
            </el-tag>
          </template>
        </el-table-column>

        <!-- 操作 -->
        <el-table-column label="操作" width="260" align="center" fixed="right">
          <template #default="{ row }">
            <el-button size="small" @click="viewDetail(row)" icon="View">查看详情</el-button>
            <el-button
              v-if="row.shortlistOverride"
              size="small"
              type="info"
              link
              @click="clearOverride(row)"
            >
              撤销人工
            </el-button>
            <el-button
              v-if="row.shortlisted"
              size="small"
              type="warning"
              @click="toggleShortlist(row, false)"
            >
              取消入围
            </el-button>
            <el-button
              v-else
              size="small"
              type="success"
              @click="toggleShortlist(row, true)"
            >
              增补入围
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      </FillTableArea>

      <div class="page-fill-footer pagination-container">
        <el-pagination
          v-model:current-page="currentPage"
          v-model:page-size="pageSize"
          :total="filteredProjects.length"
          :page-sizes="pageSizes"
          layout="total, sizes, prev, pager, next, jumper"
          background
        />
      </div>
    </el-card>

    <!-- 入围配置弹窗 -->
    <el-dialog
      v-model="configDialogVisible"
      :title="'入围规则配置 · ' + stageShortlistTitle"
      width="720px"
      destroy-on-close
      class="config-dialog"
    >
      <el-form label-width="100px" class="config-dialog-form">
        <template v-if="rankStage === 'BOOK'">
          <el-form-item label="书审范围">
            <div v-loading="bookScopeLoading" class="book-scope-box book-scope-box--compact">
              <div class="book-scope-row">
                <el-radio-group v-model="bookScopeForm.scope" size="default">
                  <el-radio value="PER_GROUP">各组独立</el-radio>
                  <el-radio value="UNIFIED">统一入围</el-radio>
                </el-radio-group>
                <template v-if="bookScopeForm.scope === 'UNIFIED'">
                  <el-select v-model="bookScopeForm.unifiedMode" style="width: 100px; margin-left: 8px">
                    <el-option label="比例" value="RATIO" />
                    <el-option label="人数" value="COUNT" />
                  </el-select>
                  <el-input-number
                    v-model="bookScopeForm.unifiedValue"
                    :min="bookScopeForm.unifiedMode === 'RATIO' ? 0.01 : 1"
                    :max="bookScopeForm.unifiedMode === 'RATIO' ? 1 : 99999"
                    :step="bookScopeForm.unifiedMode === 'RATIO' ? 0.01 : 1"
                    :precision="bookScopeForm.unifiedMode === 'RATIO' ? 2 : 0"
                    style="width: 120px; margin-left: 8px"
                  />
                </template>
                <el-button
                  type="primary"
                  :loading="bookScopeSaving"
                  style="margin-left: 12px"
                  @click="handleSaveBookScope"
                >
                  保存
                </el-button>
              </div>
            </div>
          </el-form-item>

          <el-form-item v-if="bookScopeForm.scope === 'PER_GROUP'" label="分组入围">
            <el-table
              v-loading="configLoading"
              :data="configRowsBookPerGroup"
              border
              size="small"
              class="config-table"
            >
              <el-table-column label="组别" width="100">
                <template #default="{ row }">{{ getGroupTypeLabel(row.groupType) }}</template>
              </el-table-column>
              <el-table-column label="模式" width="130">
                <template #default="{ row }">
                  <el-select v-model="row.mode" size="small" style="width: 118px">
                    <el-option label="比例" value="RATIO" />
                    <el-option label="前N名" value="COUNT" />
                  </el-select>
                </template>
              </el-table-column>
              <el-table-column label="值" min-width="180">
                <template #default="{ row }">
                  <el-input-number
                    v-model="row.value"
                    :min="0"
                    :max="row.mode === 'RATIO' ? 1 : 9999"
                    :step="row.mode === 'RATIO' ? 0.01 : 1"
                    :precision="row.mode === 'RATIO' ? 2 : 0"
                    size="small"
                    style="width: 120px"
                  />
                  <span v-if="row.mode === 'RATIO'" class="table-cell-hint">0～1</span>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="88" align="center">
                <template #default="{ row }">
                  <el-button type="primary" link size="small" @click="saveGroupConfig(row)">保存</el-button>
                </template>
              </el-table-column>
            </el-table>
          </el-form-item>
        </template>

        <template v-else>
          <el-form-item label="组合分">
            <div v-loading="advancedConfigLoading" class="advanced-ranking-box advanced-ranking-box--compact">
              <div class="interview-config-row">
                <span class="inline-label">书审</span>
                <el-input-number
                  v-model="advancedRankingForm.bookWeight"
                  :min="0"
                  :max="1"
                  :step="0.05"
                  :precision="2"
                  size="small"
                  style="width: 110px"
                />
                <span class="inline-label">面谈</span>
                <el-input-number
                  v-model="advancedRankingForm.interviewWeight"
                  :min="0"
                  :max="1"
                  :step="0.05"
                  :precision="2"
                  size="small"
                  style="width: 110px"
                />
                <el-select
                  v-model="advancedRankingForm.rankingMode"
                  size="small"
                  style="width: 200px; margin-left: 8px"
                >
                  <el-option label="先调整后加权（推荐）" value="ADJUST_THEN_WEIGHT" />
                  <el-option label="先加权后调整" value="WEIGHT_THEN_ADJUST" />
                </el-select>
                <el-button
                  type="primary"
                  size="small"
                  :loading="advancedConfigSaving"
                  style="margin-left: 8px"
                  @click="handleSaveAdvancedRankingConfig"
                >
                  保存
                </el-button>
                <el-text v-if="advancedWeightSumOk" type="success" size="small" style="margin-left: 8px">
                  权重合计=1
                </el-text>
                <el-text v-else type="warning" size="small" style="margin-left: 8px">
                  权重需合计为 1
                </el-text>
              </div>
            </div>
          </el-form-item>

          <el-form-item label="进阶入围">
            <el-table
              v-loading="configLoading"
              :data="configRowsInterview"
              border
              size="small"
              class="config-table"
            >
              <el-table-column label="组别" width="100">
                <template #default="{ row }">{{ getGroupTypeLabel(row.groupType) }}</template>
              </el-table-column>
              <el-table-column label="模式" width="130">
                <template #default="{ row }">
                  <el-select v-model="row.mode" size="small" style="width: 118px">
                    <el-option label="比例" value="RATIO" />
                    <el-option label="前N名" value="COUNT" />
                  </el-select>
                </template>
              </el-table-column>
              <el-table-column label="值" min-width="180">
                <template #default="{ row }">
                  <el-input-number
                    v-model="row.value"
                    :min="0"
                    :max="row.mode === 'RATIO' ? 1 : 9999"
                    :step="row.mode === 'RATIO' ? 0.01 : 1"
                    :precision="row.mode === 'RATIO' ? 2 : 0"
                    size="small"
                    style="width: 120px"
                  />
                  <span v-if="row.mode === 'RATIO'" class="table-cell-hint">0～1</span>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="88" align="center">
                <template #default="{ row }">
                  <el-button type="primary" link size="small" @click="saveGroupConfig(row)">保存</el-button>
                </template>
              </el-table-column>
            </el-table>
          </el-form-item>
        </template>
      </el-form>
      <template #footer>
        <el-text type="info" size="small">修改配置后请点击工具栏「刷新」更新列表</el-text>
        <el-button type="primary" @click="configDialogVisible = false">关闭</el-button>
      </template>
    </el-dialog>

    <!-- 入围统计弹窗 -->
    <el-dialog
      v-model="statsDialogVisible"
      :title="'入围统计 · ' + (rankStage === 'BOOK' ? '基层+综合' : '进阶组')"
      width="820px"
      destroy-on-close
    >
      <div v-if="shortlistSnapshotMeta" class="stats-snapshot-block stats-snapshot-block--dialog">
        <div class="stats-snapshot-line1">
          <el-tag size="small" type="primary">{{ shortlistSnapshotStageLine }}</el-tag>
          <span v-if="snapshotTimeText" class="stats-snapshot-time">快照 {{ snapshotTimeText }}</span>
          <span v-if="shortlistSnapshotAggregateLine" class="stats-snapshot-agg">{{
            shortlistSnapshotAggregateLine
          }}</span>
        </div>
        <div v-if="shortlistRuleSummaryText" class="stats-snapshot-line2">
          {{ shortlistRuleSummaryText }}
        </div>
      </div>
      <el-text
        v-else-if="snapshotTimeText"
        type="info"
        size="small"
        class="stats-snapshot-legacy"
      >
        最近快照：{{ snapshotTimeText }}
      </el-text>

      <div v-show="rankStage === 'BOOK'" class="stats-segment-box stats-segment--plain">
        <div class="stats-segment-title">基层组 + 综合组</div>
        <div class="stat-grid">
          <div class="stat-cell">
            <div class="stat-label">总项目数</div>
            <div class="stat-value">{{ statsNonAdvanced.total }}</div>
          </div>
          <div class="stat-cell">
            <div class="stat-label">总入围数 & 比例</div>
            <div class="stat-value">
              {{ statsNonAdvanced.shortlistedCount }}
              <span class="stat-sub">({{ statsNonAdvanced.ratio }}%)</span>
            </div>
          </div>
          <div class="stat-cell">
            <div class="stat-label">增补入围</div>
            <div class="stat-value accent">{{ statsNonAdvanced.includeShortlistedCount }}</div>
            <div class="stat-hint">线内增补</div>
          </div>
          <div class="stat-cell">
            <div class="stat-label">手动增补</div>
            <div class="stat-value warn">{{ statsNonAdvanced.manualAddCount }}</div>
            <div class="stat-hint">人工</div>
          </div>
          <div class="stat-cell">
            <div class="stat-label">手动取消</div>
            <div class="stat-value danger">{{ statsNonAdvanced.manualRemoveCount }}</div>
            <div class="stat-hint">人工</div>
          </div>
        </div>
        <div class="stats-segment-foot">
          书审进度：{{ statsNonAdvanced.bookDone }} / {{ statsNonAdvanced.total }}
        </div>
      </div>

      <div v-show="rankStage === 'INTERVIEW'" class="stats-segment-box stats-segment--advanced">
        <div class="stats-segment-title">进阶组</div>
        <div class="stat-grid">
          <div class="stat-cell">
            <div class="stat-label">总项目数</div>
            <div class="stat-value">{{ statsAdvanced.total }}</div>
          </div>
          <div class="stat-cell">
            <div class="stat-label">总入围数 & 比例</div>
            <div class="stat-value">
              {{ statsAdvanced.shortlistedCount }}
              <span class="stat-sub">({{ statsAdvanced.ratio }}%)</span>
            </div>
          </div>
          <div class="stat-cell">
            <div class="stat-label">增补入围</div>
            <div class="stat-value accent">{{ statsAdvanced.includeShortlistedCount }}</div>
            <div class="stat-hint">线内增补</div>
          </div>
          <div class="stat-cell">
            <div class="stat-label">手动增补</div>
            <div class="stat-value warn">{{ statsAdvanced.manualAddCount }}</div>
            <div class="stat-hint">人工</div>
          </div>
          <div class="stat-cell">
            <div class="stat-label">手动取消</div>
            <div class="stat-value danger">{{ statsAdvanced.manualRemoveCount }}</div>
            <div class="stat-hint">人工</div>
          </div>
        </div>
        <div class="stats-segment-foot">
          书审/面谈：{{ statsAdvanced.bookDone }} / {{ statsAdvanced.interviewDone }} / {{ statsAdvanced.total }}
        </div>
      </div>
    </el-dialog>

    <!-- 规则说明弹窗 -->
    <el-dialog
      v-model="ruleDialogVisible"
      title="评分调整与入围规则说明（An / B / Cn / D）"
      width="640px"
      destroy-on-close
    >
      <div class="rule-doc">
        <p class="rule-lead">
          专家对项目打分后，系统按小组做系数调整得到<strong>调整分</strong>再排名；本页列表可直接查看，不必仅依赖导出。
        </p>
        <ol class="rule-ol">
          <li>评分以 <strong>80 分</strong>为基准。</li>
          <li>
            同组别内：小组均分 <strong>An</strong>，全组均分 <strong>B</strong>，系数 <strong>Cn = An÷B</strong>，项目调整分 <strong>D</strong> = 项目均分÷Cn；按 D 排名并结合入围规则定线。
          </li>
          <li><strong>去极值</strong>：算 An、B 时去掉 65 分以下与 95 分以上（后台执行）。</li>
        </ol>
        <p class="rule-map-title">列表列含义</p>
        <ul class="rule-map">
          <li><strong>原始均分 / 调整分</strong>；<strong>Cn</strong>；<strong>小组/全组</strong>（An/B）；<strong>排名</strong>。</li>
          <li>入围线由上方场景中的配置与后台规则共同决定。</li>
        </ul>
      </div>
    </el-dialog>

    <!-- 详情对话框 -->
    <el-dialog
      v-model="detailDialogVisible"
      title="项目详细评分"
      width="85%"
      :close-on-click-modal="false"
    >
      <div v-if="selectedProject" v-loading="detailLoading">
        <h3 style="margin-bottom: 20px">{{ selectedProject.projectName }}</h3>
        
        <el-descriptions :column="2" border style="margin-bottom: 30px">
          <el-descriptions-item label="排名" label-class-name="detail-label">
            <el-tag
              v-if="displayRank(selectedProject) && displayRank(selectedProject) <= 3"
              :type="getRankTagType(displayRank(selectedProject))"
              size="large"
            >
              第 {{ displayRank(selectedProject) }} 名
            </el-tag>
            <span v-else-if="displayRank(selectedProject)" style="font-size: 16px; font-weight: bold">
              第 {{ displayRank(selectedProject) }} 名
            </span>
            <span v-else style="color: #909399">-</span>
          </el-descriptions-item>
          <el-descriptions-item label="调整分" label-class-name="detail-label">
            <span
              v-if="selectedProject.adjustedScore != null"
              style="color: #409eff; font-size: 20px; font-weight: bold"
            >
              {{ Number(selectedProject.adjustedScore).toFixed(1) }} 分
            </span>
            <span v-else style="color: #909399">暂无快照</span>
          </el-descriptions-item>
          <el-descriptions-item label="书审得分" label-class-name="detail-label">
            <span style="font-size: 16px">
              {{ selectedProject.bookScore !== null ? selectedProject.bookScore.toFixed(1) + ' 分' : '-' }}
            </span>
          </el-descriptions-item>
          <el-descriptions-item label="面谈得分" label-class-name="detail-label">
            <span style="font-size: 16px">
              {{ selectedProject.interviewScore !== null ? selectedProject.interviewScore.toFixed(1) + ' 分' : '-' }}
            </span>
          </el-descriptions-item>
          <el-descriptions-item label="组别" label-class-name="detail-label">
            <el-tag :type="getGroupTypeTagType(selectedProject.groupType)" size="large">
              {{ getGroupTypeLabel(selectedProject.groupType) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="医疗机构" label-class-name="detail-label">
            {{ selectedProject.institutionName }}
          </el-descriptions-item>
          <el-descriptions-item label="入围状态" label-class-name="detail-label" :span="2">
            <el-tag :type="getShortlistTagType(selectedProject)" size="large">
              {{ getShortlistLabel(selectedProject) }}
            </el-tag>
          </el-descriptions-item>
        </el-descriptions>

        <!-- 详细评分Tab -->
        <el-tabs v-model="activeTab" type="border-card">
          <!-- 书审评分 -->
          <el-tab-pane label="书审评分" name="BOOK">
            <div v-if="bookDetail && bookDetail.avgTotal !== null">
              <h4 style="margin-bottom: 15px">分项得分</h4>
              <el-table :data="[bookDetail]" border style="margin-bottom: 30px">
                <el-table-column prop="avgPlan" label="计划" align="center" width="90">
                  <template #default="{ row }">
                    {{ row.avgPlan !== null ? row.avgPlan.toFixed(1) : '-' }}
                  </template>
                </el-table-column>
                <el-table-column prop="avgProblem" label="问题" align="center" width="90">
                  <template #default="{ row }">
                    {{ row.avgProblem !== null ? row.avgProblem.toFixed(1) : '-' }}
                  </template>
                </el-table-column>
                <el-table-column prop="avgAction" label="行动" align="center" width="90">
                  <template #default="{ row }">
                    {{ row.avgAction !== null ? row.avgAction.toFixed(1) : '-' }}
                  </template>
                </el-table-column>
                <el-table-column prop="avgSuccess" label="成效" align="center" width="90">
                  <template #default="{ row }">
                    {{ row.avgSuccess !== null ? row.avgSuccess.toFixed(1) : '-' }}
                  </template>
                </el-table-column>
                <el-table-column prop="avgReview" label="回顾" align="center" width="90">
                  <template #default="{ row }">
                    {{ row.avgReview !== null ? row.avgReview.toFixed(1) : '-' }}
                  </template>
                </el-table-column>
                <el-table-column prop="avgOperation" label="运作" align="center" width="90">
                  <template #default="{ row }">
                    {{ row.avgOperation !== null ? row.avgOperation.toFixed(1) : '-' }}
                  </template>
                </el-table-column>
                <el-table-column prop="avgPresentation" label="展示" align="center" width="90">
                  <template #default="{ row }">
                    {{ row.avgPresentation !== null ? row.avgPresentation.toFixed(1) : '-' }}
                  </template>
                </el-table-column>
                <el-table-column prop="avgTotal" label="总分" align="center" width="100">
                  <template #default="{ row }">
                    <strong style="color: #409eff; font-size: 16px">
                      {{ row.avgTotal !== null ? row.avgTotal.toFixed(1) : '-' }}
                    </strong>
                  </template>
                </el-table-column>
              </el-table>

              <h4 style="margin-bottom: 15px">评委意见汇总</h4>
              <el-row :gutter="20" style="margin-bottom: 30px">
                <el-col :span="12">
                  <el-card header="✨ 亮点" shadow="never">
                    <ul v-if="bookDetail.highlights && bookDetail.highlights.length > 0" class="opinion-list">
                      <li v-for="(h, i) in bookDetail.highlights" :key="i">{{ h }}</li>
                    </ul>
                    <el-empty v-else description="暂无亮点" :image-size="80" />
                  </el-card>
                </el-col>
                <el-col :span="12">
                  <el-card header="💡 改进建议" shadow="never">
                    <ul v-if="bookDetail.weaknesses && bookDetail.weaknesses.length > 0" class="opinion-list">
                      <li v-for="(w, i) in bookDetail.weaknesses" :key="i">{{ w }}</li>
                    </ul>
                    <el-empty v-else description="暂无改进建议" :image-size="80" />
                  </el-card>
                </el-col>
              </el-row>

              <!-- 评委详细评分（含未打分：与 review-details 段 reviewerScores 对齐） -->
              <h4 style="margin-bottom: 15px">评委详细评分（共 {{ bookReviewers.length }} 位评委）</h4>
              <div v-if="bookReviewers.length > 0">
                <el-card 
                  v-for="(reviewer, index) in bookReviewers" 
                  :key="reviewer.reviewTaskId ?? `b-${reviewer.reviewerId}-${index}`"
                  shadow="hover" 
                  style="margin-bottom: 20px"
                >
                  <template #header>
                    <div style="display: flex; justify-content: space-between; align-items: center">
                      <span style="font-weight: 600; font-size: 16px">
                        评委 {{ index + 1 }}: {{ reviewer.reviewerName }}
                      </span>
                      <div>
                        <el-tag size="small" :type="reviewerStatusTag(reviewer.status).type" style="margin-right: 8px">
                          {{ reviewerStatusTag(reviewer.status).label }}
                        </el-tag>
                        <el-tag v-if="reviewer.reviewerTitle && reviewer.reviewerTitle !== '-'" size="small" type="info">{{ reviewer.reviewerTitle }}</el-tag>
                        <el-tag v-if="reviewer.reviewerInstitutionLevel && reviewer.reviewerInstitutionLevel !== '-'" size="small" type="success" style="margin-left: 8px">{{ reviewer.reviewerInstitutionLevel }}</el-tag>
                      </div>
                    </div>
                    <div style="color: #909399; font-size: 13px; margin-top: 5px">
                      {{ reviewer.reviewerInstitutionName !== '-' ? reviewer.reviewerInstitutionName : '' }}
                      {{ reviewer.reviewerInstitutionName !== '-' ? ' | ' : '' }}
                      评审时间: {{ reviewer.submittedAt ? new Date(reviewer.submittedAt).toLocaleString('zh-CN') : '-' }}
                    </div>
                  </template>
                  
                  <!-- 分项评分 -->
                  <el-descriptions :column="4" border size="small" style="margin-bottom: 15px">
                    <el-descriptions-item label="计划">{{ formatScoreOrDashUnit(reviewer.scores.plan) }}</el-descriptions-item>
                    <el-descriptions-item label="问题">{{ formatScoreOrDashUnit(reviewer.scores.problem) }}</el-descriptions-item>
                    <el-descriptions-item label="行动">{{ formatScoreOrDashUnit(reviewer.scores.action) }}</el-descriptions-item>
                    <el-descriptions-item label="成效">{{ formatScoreOrDashUnit(reviewer.scores.success) }}</el-descriptions-item>
                    <el-descriptions-item label="回顾">{{ formatScoreOrDashUnit(reviewer.scores.review) }}</el-descriptions-item>
                    <el-descriptions-item label="运作">{{ formatScoreOrDashUnit(reviewer.scores.operation) }}</el-descriptions-item>
                    <el-descriptions-item label="展示">{{ formatScoreOrDashUnit(reviewer.scores.presentation) }}</el-descriptions-item>
                    <el-descriptions-item label="总分">
                      <strong style="color: #409eff; font-size: 16px">{{ formatScoreOrDashUnit(reviewer.scores.total) }}</strong>
                    </el-descriptions-item>
                  </el-descriptions>
                  
                  <!-- 评语 -->
                  <el-row :gutter="15">
                    <el-col :span="12">
                      <div style="background: #e8f5e9; padding: 12px; border-radius: 4px">
                        <div style="font-weight: 600; margin-bottom: 8px; color: #2e7d32">✨ 亮点</div>
                        <div style="color: #2e7d32; line-height: 1.6">{{ reviewer.highlight || '暂无' }}</div>
                      </div>
                    </el-col>
                    <el-col :span="12">
                      <div style="background: #fff3e0; padding: 12px; border-radius: 4px">
                        <div style="font-weight: 600; margin-bottom: 8px; color: #f57c00">💡 改进建议</div>
                        <div style="color: #f57c00; line-height: 1.6">{{ reviewer.weakness || '暂无' }}</div>
                      </div>
                    </el-col>
                  </el-row>
                </el-card>
              </div>
              <el-empty v-else description="暂无评委评分记录" :image-size="100" />
            </div>
            <el-empty v-else :description="getBookReviewEmptyText()" :image-size="120" />
          </el-tab-pane>

          <!-- 面谈评分（汇总来自 interview_scores，字段与书审段分离） -->
          <el-tab-pane label="面谈评分" name="INTERVIEW">
            <div v-if="interviewDetail && hasInterviewAggregate(interviewDetail)">
              <p
                v-if="interviewDetail.taskCount != null"
                style="margin-bottom: 12px; color: #606266; font-size: 14px"
              >
                {{ interviewDetail.scoredCount ?? 0 }} / {{ interviewDetail.taskCount }} 位评委已打分
              </p>
              <h4 style="margin-bottom: 15px">分项得分</h4>
              <el-table :data="[interviewDetail]" border style="margin-bottom: 30px">
                <el-table-column label="选题（满分10）" align="center" min-width="200">
                  <template #default="{ row }">
                    {{ formatAvgDim(row.avgTopic) }}
                  </template>
                </el-table-column>
                <el-table-column label="改善过程（满分40）" align="center" min-width="140">
                  <template #default="{ row }">
                    {{ formatAvgDim(row.avgProcess) }}
                  </template>
                </el-table-column>
                <el-table-column label="整体运作（满分20）" align="center" min-width="130">
                  <template #default="{ row }">
                    {{ formatAvgDim(row.avgInterviewOperation) }}
                  </template>
                </el-table-column>
                <el-table-column label="改善成果（满分30）" align="center" min-width="130">
                  <template #default="{ row }">
                    {{ formatAvgDim(row.avgResult) }}
                  </template>
                </el-table-column>
                <el-table-column label="合计" align="center" width="100">
                  <template #default="{ row }">
                    <strong style="color: #409eff; font-size: 16px">
                      {{ formatAvgDim(row.avgTotal) }}
                    </strong>
                  </template>
                </el-table-column>
              </el-table>

              <h4 style="margin-bottom: 15px">评委意见汇总</h4>
              <el-row :gutter="20" style="margin-bottom: 30px">
                <el-col :span="12">
                  <el-card header="✨ 亮点" shadow="never">
                    <ul v-if="interviewDetail.highlights && interviewDetail.highlights.length > 0" class="opinion-list">
                      <li v-for="(h, i) in interviewDetail.highlights" :key="i">{{ h }}</li>
                    </ul>
                    <el-empty v-else description="暂无亮点" :image-size="80" />
                  </el-card>
                </el-col>
                <el-col :span="12">
                  <el-card header="💡 改进建议" shadow="never">
                    <ul v-if="interviewDetail.weaknesses && interviewDetail.weaknesses.length > 0" class="opinion-list">
                      <li v-for="(w, i) in interviewDetail.weaknesses" :key="i">{{ w }}</li>
                    </ul>
                    <el-empty v-else description="暂无改进建议" :image-size="80" />
                  </el-card>
                </el-col>
              </el-row>

              <!-- 评委详细评分：N = reviewerScores.length（含 PENDING/RETURNED）；已打分数见 scoredCount -->
              <h4 style="margin-bottom: 15px">评委详细评分（共 {{ interviewReviewers.length }} 位评委）</h4>
              <div v-if="interviewReviewers.length > 0">
                <el-card 
                  v-for="(reviewer, index) in interviewReviewers" 
                  :key="reviewer.reviewTaskId ?? `i-${reviewer.reviewerId}-${index}`"
                  shadow="hover" 
                  style="margin-bottom: 20px"
                >
                  <template #header>
                    <div style="display: flex; justify-content: space-between; align-items: center">
                      <span style="font-weight: 600; font-size: 16px">
                        评委 {{ index + 1 }}: {{ reviewer.reviewerName }}
                      </span>
                      <div>
                        <el-tag size="small" :type="reviewerStatusTag(reviewer.status).type" style="margin-right: 8px">
                          {{ reviewerStatusTag(reviewer.status).label }}
                        </el-tag>
                        <el-tag v-if="reviewer.reviewerTitle && reviewer.reviewerTitle !== '-'" size="small" type="info">{{ reviewer.reviewerTitle }}</el-tag>
                        <el-tag v-if="reviewer.reviewerInstitutionLevel && reviewer.reviewerInstitutionLevel !== '-'" size="small" type="success" style="margin-left: 8px">{{ reviewer.reviewerInstitutionLevel }}</el-tag>
                      </div>
                    </div>
                    <div style="color: #909399; font-size: 13px; margin-top: 5px">
                      {{ reviewer.reviewerInstitutionName !== '-' ? reviewer.reviewerInstitutionName : '' }}
                      {{ reviewer.reviewerInstitutionName !== '-' ? ' | ' : '' }}
                      评审时间: {{ reviewer.submittedAt ? new Date(reviewer.submittedAt).toLocaleString('zh-CN') : '-' }}
                    </div>
                  </template>
                  
                  <!-- 分项评分（面谈四维；null 表示未打分） -->
                  <el-descriptions :column="4" border size="small" style="margin-bottom: 15px">
                    <el-descriptions-item label="选题（满分10）">{{ formatScoreOrDashUnit(reviewer.scores.topic) }}</el-descriptions-item>
                    <el-descriptions-item label="改善过程（满分40）">{{ formatScoreOrDashUnit(reviewer.scores.process) }}</el-descriptions-item>
                    <el-descriptions-item label="整体运作（满分20）">{{ formatScoreOrDashUnit(reviewer.scores.interviewOperation) }}</el-descriptions-item>
                    <el-descriptions-item label="改善成果（满分30）">{{ formatScoreOrDashUnit(reviewer.scores.result) }}</el-descriptions-item>
                    <el-descriptions-item label="总分">
                      <strong style="color: #409eff; font-size: 16px">{{ formatScoreOrDashUnit(reviewer.scores.total) }}</strong>
                    </el-descriptions-item>
                  </el-descriptions>
                  
                  <!-- 评语 -->
                  <el-row :gutter="15">
                    <el-col :span="12">
                      <div style="background: #e8f5e9; padding: 12px; border-radius: 4px">
                        <div style="font-weight: 600; margin-bottom: 8px; color: #2e7d32">✨ 亮点</div>
                        <div style="color: #2e7d32; line-height: 1.6">{{ reviewer.highlight || '暂无' }}</div>
                      </div>
                    </el-col>
                    <el-col :span="12">
                      <div style="background: #fff3e0; padding: 12px; border-radius: 4px">
                        <div style="font-weight: 600; margin-bottom: 8px; color: #f57c00">💡 改进建议</div>
                        <div style="color: #f57c00; line-height: 1.6">{{ reviewer.weakness || '暂无' }}</div>
                      </div>
                    </el-col>
                  </el-row>
                </el-card>
              </div>
              <el-empty v-else description="暂无评委评分记录" :image-size="100" />
            </div>
            <el-empty v-else :description="getInterviewEmptyText()" :image-size="120" />
          </el-tab-pane>
        </el-tabs>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, reactive, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import FillTableArea from '@/components/FillTableArea.vue'
import { Search, QuestionFilled } from '@element-plus/icons-vue'
import {
  getRankings,
  getAdminShortlist,
  getShortlistConfig,
  getBookScope,
  saveBookScope,
  getAdvancedRankingConfig,
  saveAdvancedRankingConfig,
  saveShortlistConfig,
  exportScoreSheet,
  setShortlistOverride,
  deleteShortlistOverride
} from '@/api/shortlist'
import { useComputeRanking } from '@/composables/useComputeRanking'
import { getRegistrationReviewDetails } from '@/api/registration'
import { getAdminReviewTasks } from '@/api/admin'
import { getReviewScore } from '@/api/review'
import { getCurrentCompetitionId, getCurrentCompetitionIdSync } from '@/utils/competition'

const competitionId = ref(getCurrentCompetitionIdSync())
const statsDialogVisible = ref(false)
const ruleDialogVisible = ref(false)
const configDialogVisible = ref(false)

/** 排名快照阶段：与后台 stage 一致 */
const rankStage = ref('BOOK')

const exportingScoreSheet = ref(false)

const { computing, statusText: computeStatusText, progress: computeProgress, progressMsg: computeProgressMsg, triggerCompute } = useComputeRanking(
  async () => { await loadData() },
  (err) => { ElMessage.error(err || '计算失败') }
)
const configLoading = ref(false)
const serverConfig = ref([])

/** 书审入围范围：GET/PUT book-scope */
const bookScopeLoading = ref(false)
const bookScopeSaving = ref(false)
const bookScopeForm = reactive({
  scope: 'PER_GROUP',
  unifiedMode: 'RATIO',
  unifiedValue: 0.55
})

/** 进阶组合分：与 GET/PUT advanced-ranking-config 对齐 */
const advancedConfigLoading = ref(false)
const advancedConfigSaving = ref(false)
const advancedRankingForm = reactive({
  bookWeight: 0.4,
  interviewWeight: 0.6,
  rankingMode: 'ADJUST_THEN_WEIGHT'
})

const advancedWeightSumOk = computed(() => {
  const s =
    Number(advancedRankingForm.bookWeight) +
    Number(advancedRankingForm.interviewWeight)
  return Math.abs(s - 1) <= 0.001
})

const filters = ref({
  groupType: '',
  registrationId: '',
  projectName: '',
  shortlistStatus: ''
})

const currentPage = ref(1)
const pageSize = ref(20)
const pageSizes = [10, 20, 50, 100]

const projects = ref([])
const loading = ref(false)

/** GET /admin/shortlist 包装层元数据（与列表 items 同源） */
const shortlistSnapshotMeta = ref(null)

/** 有排名快照才可导出（与 GET /admin/shortlist 返回的 snapshotAt 一致；未计算排名则为空表） */
const canExportScoreSheet = computed(() => {
  const m = shortlistSnapshotMeta.value
  return !!(m && m.snapshotAt)
})

const GROUP_TYPE_LABEL = {
  BASIC: '基层组',
  COMPREHENSIVE: '综合组',
  ADVANCED: '进阶组'
}

function parseShortlistResponse(raw) {
  if (raw == null) {
    return { items: [], meta: null }
  }
  if (Array.isArray(raw)) {
    return { items: raw, meta: null }
  }
  if (typeof raw === 'object' && Array.isArray(raw.items)) {
    return {
      items: raw.items,
      meta: {
        stage: raw.stage,
        snapshotAt: raw.snapshotAt,
        totalCount: raw.totalCount,
        shortlistCount: raw.shortlistCount,
        shortlistRatio: raw.shortlistRatio,
        scope: raw.scope,
        unifiedMode: raw.unifiedMode,
        unifiedValue: raw.unifiedValue,
        unifiedCutoff: raw.unifiedCutoff,
        groupConfigs: raw.groupConfigs
      }
    }
  }
  return { items: [], meta: null }
}

function formatShortlistRuleSummary(meta) {
  if (!meta) return ''
  if (meta.stage === 'BOOK') {
    if (meta.scope === 'UNIFIED') {
      const isRatio = meta.unifiedMode === 'RATIO'
      const valStr = isRatio
        ? `${(Number(meta.unifiedValue) * 100).toFixed(0)}%`
        : `前 ${Math.round(Number(meta.unifiedValue))} 名`
      const cut =
        meta.unifiedCutoff != null ? ` · 截止名次 ${meta.unifiedCutoff}` : ''
      return `统一 · ${isRatio ? '按比例' : '按人数'} ${valStr}${cut}`
    }
    if (meta.scope === 'PER_GROUP' && Array.isArray(meta.groupConfigs)) {
      return meta.groupConfigs
        .map(g => {
          const name = GROUP_TYPE_LABEL[g.groupType] || g.groupType
          const rule =
            g.mode === 'RATIO'
              ? `${(Number(g.value) * 100).toFixed(0)}%`
              : `前 ${Math.round(Number(g.value))} 名`
          const cut = g.cutoff != null ? ` 线${g.cutoff}` : ''
          const w =
            g.withinLineCount != null ? ` 规则内${g.withinLineCount}` : ''
          return `${name} ${rule}${cut}${w}`
        })
        .join(' · ')
    }
  }
  if (meta.stage === 'INTERVIEW' && Array.isArray(meta.groupConfigs)) {
    return meta.groupConfigs
      .map(g => {
        const name = GROUP_TYPE_LABEL[g.groupType] || g.groupType
        const rule =
          g.mode === 'RATIO'
            ? `${(Number(g.value) * 100).toFixed(0)}%`
            : `前 ${Math.round(Number(g.value))} 名`
        const cut = g.cutoff != null ? ` 线${g.cutoff}` : ''
        const w =
          g.withinLineCount != null ? ` 规则内${g.withinLineCount}` : ''
        return `${name} ${rule}${cut}${w}`
      })
      .join(' · ')
  }
  return ''
}

// 详情
const detailDialogVisible = ref(false)
const selectedProject = ref(null)
const bookDetail = ref(null)
const interviewDetail = ref(null)
const bookReviewers = ref([])  // 书审评委详细评分
const interviewReviewers = ref([])  // 面谈评委详细评分
const detailLoading = ref(false)
const activeTab = ref('BOOK')

const stageLabel = computed(() => {
  const m = { BOOK: '书审', INTERVIEW: '面谈', FINAL: '决赛' }
  return m[rankStage.value] || rankStage.value
})

/** 顶部场景与表头文案：与 rankStage 一致 */
const stageShortlistTitle = computed(() => {
  const m = {
    BOOK: '书审入围',
    INTERVIEW: '面谈入围',
    FINAL: '决赛入围'
  }
  return m[rankStage.value] || '入围'
})

const groupFilterOptions = computed(() => {
  if (rankStage.value === 'BOOK') {
    return [
      { label: '基层组', value: 'BASIC' },
      { label: '综合组', value: 'COMPREHENSIVE' }
    ]
  }
  return [{ label: '进阶组', value: 'ADVANCED' }]
})

/** 书审·各组独立：仅基层+综合配置行 */
const configRowsBookPerGroup = computed(() =>
  serverConfig.value.filter(
    r => r.groupType === 'BASIC' || r.groupType === 'COMPREHENSIVE'
  )
)

/** 面谈：仅进阶组配置行 */
const configRowsInterview = computed(() =>
  serverConfig.value.filter(r => r.groupType === 'ADVANCED')
)

function onRankStageChange() {
  const gt = filters.value.groupType
  if (rankStage.value === 'BOOK' && gt === 'ADVANCED') {
    filters.value.groupType = ''
  }
  if (rankStage.value === 'INTERVIEW' && gt && gt !== 'ADVANCED') {
    filters.value.groupType = ''
  }
  loadData()
}

const snapshotTimeText = computed(() => {
  const m = shortlistSnapshotMeta.value
  if (m?.snapshotAt) {
    try {
      return new Date(m.snapshotAt).toLocaleString('zh-CN')
    } catch {
      return String(m.snapshotAt)
    }
  }
  const t = projects.value.map(p => p.calculatedAt).filter(Boolean)
  if (!t.length) return ''
  const latest = t.sort().slice(-1)[0]
  try {
    return new Date(latest).toLocaleString('zh-CN')
  } catch {
    return String(latest)
  }
})

const shortlistSnapshotStageLine = computed(() => {
  const m = shortlistSnapshotMeta.value
  const st = m?.stage || rankStage.value
  if (st === 'BOOK') return '书审入围'
  if (st === 'INTERVIEW') return '面谈入围'
  return st || ''
})

const shortlistSnapshotAggregateLine = computed(() => {
  const m = shortlistSnapshotMeta.value
  if (!m || m.totalCount == null) return ''
  const pct =
    m.shortlistRatio != null
      ? `（${(Number(m.shortlistRatio) * 100).toFixed(1)}%）`
      : ''
  return `共 ${m.totalCount} 项 · 规则内入围 ${m.shortlistCount ?? '-'}${pct}`
})

const shortlistRuleSummaryText = computed(() =>
  formatShortlistRuleSummary(shortlistSnapshotMeta.value)
)

const filteredProjects = computed(() => {
  let list = projects.value

  if (filters.value.groupType) {
    list = list.filter(p => p.groupType === filters.value.groupType)
  }

  if (filters.value.registrationId?.trim()) {
    const idKw = filters.value.registrationId.trim()
    list = list.filter(p => String(p.registrationId ?? '').includes(idKw))
  }

  if (filters.value.projectName) {
    const keyword = filters.value.projectName.toLowerCase()
    list = list.filter(p => (p.projectName || '').toLowerCase().includes(keyword))
  }

  if (filters.value.shortlistStatus) {
    if (filters.value.shortlistStatus === 'shortlisted') {
      list = list.filter(p => p.shortlisted)
    } else if (filters.value.shortlistStatus === 'not-shortlisted') {
      list = list.filter(p => !p.shortlisted && p.adjustedScore != null)
    } else if (filters.value.shortlistStatus === 'pending-interview') {
      list = list.filter(p => p.adjustedScore == null && p.rawAvg == null)
    }
  }

  return list
})

const pagedProjects = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  return filteredProjects.value.slice(start, start + pageSize.value)
})

watch(
  () => [filters.value.groupType, filters.value.registrationId, filters.value.projectName, filters.value.shortlistStatus, rankStage.value],
  () => { currentPage.value = 1 }
)

watch(filteredProjects, (list) => {
  const maxPage = Math.max(1, Math.ceil(list.length / pageSize.value) || 1)
  if (currentPage.value > maxPage) currentPage.value = maxPage
})

function resetFilters() {
  filters.value = {
    groupType: '',
    registrationId: '',
    projectName: '',
    shortlistStatus: ''
  }
  currentPage.value = 1
  loadData()
}

function buildSegmentStats(list) {
  const eligible = list.filter(p => p.adjustedScore != null)
  const shortlisted = list.filter(p => p.shortlisted)
  const manualAdd = list.filter(p => p.shortlistOverride === 'INCLUDE')
  const manualRemove = list.filter(p => p.shortlistOverride === 'EXCLUDE')
  const includeShortlisted = list.filter(
    p => p.shortlisted && p.shortlistOverride === 'INCLUDE'
  )
  const ratio =
    eligible.length > 0
      ? ((shortlisted.length / eligible.length) * 100).toFixed(1)
      : '0'
  return {
    total: list.length,
    shortlistedCount: shortlisted.length,
    ratio,
    includeShortlistedCount: includeShortlisted.length,
    manualAddCount: manualAdd.length,
    manualRemoveCount: manualRemove.length,
    bookDone: list.filter(p => p.bookScore != null).length,
    interviewDone: list.filter(p => p.interviewScore != null).length
  }
}

const statsNonAdvanced = computed(() => {
  const list = projects.value.filter(
    p => p.groupType === 'BASIC' || p.groupType === 'COMPREHENSIVE'
  )
  return buildSegmentStats(list)
})

const statsAdvanced = computed(() => {
  const list = projects.value.filter(p => p.groupType === 'ADVANCED')
  return buildSegmentStats(list)
})

function formatAnB(an, b) {
  if (an == null && b == null) return '-'
  const a = an != null ? Number(an).toFixed(1) : '-'
  const bb = b != null ? Number(b).toFixed(1) : '-'
  return `${a} / ${bb}`
}

function displayRank(project) {
  if (!project) return null
  return project.irank != null ? project.irank : project.rank
}

async function loadShortlistConfig() {
  configLoading.value = true
  try {
    const res = await getShortlistConfig()
    if (res.success && Array.isArray(res.data)) {
      serverConfig.value = res.data.map(r => ({ ...r }))
    }
  } catch (e) {
    console.error(e)
  } finally {
    configLoading.value = false
  }
}

async function loadBookScope() {
  bookScopeLoading.value = true
  try {
    const res = await getBookScope()
    if (res.success && res.data) {
      const d = res.data
      if (d.scope) {
        bookScopeForm.scope = d.scope
      }
      if (d.unifiedMode) {
        bookScopeForm.unifiedMode = d.unifiedMode
      }
      if (d.unifiedValue != null) {
        bookScopeForm.unifiedValue = Number(d.unifiedValue)
      }
    }
  } catch (e) {
    console.error(e)
  } finally {
    bookScopeLoading.value = false
  }
}

async function handleSaveBookScope() {
  if (bookScopeForm.scope === 'PER_GROUP') {
    bookScopeSaving.value = true
    try {
      const res = await saveBookScope({ scope: 'PER_GROUP' })
      if (res.success) {
        ElMessage.success('书审入围范围已保存（各组独立）')
        await loadBookScope()
        await loadData()
      } else {
        ElMessage.error(res.message || '保存失败')
      }
    } catch (e) {
      ElMessage.error('保存失败')
    } finally {
      bookScopeSaving.value = false
    }
    return
  }

  const { unifiedMode, unifiedValue } = bookScopeForm
  if (!unifiedMode || unifiedValue == null) {
    ElMessage.warning('统一模式下须选择比例/人数并填写数值')
    return
  }
  const v = Number(unifiedValue)
  if (unifiedMode === 'RATIO' && (v <= 0 || v > 1)) {
    ElMessage.warning('比例须在 0～1 之间（如 0.55 表示 55%）')
    return
  }
  if (unifiedMode === 'COUNT' && (v < 1 || !Number.isInteger(v))) {
    ElMessage.warning('人数须为正整数')
    return
  }

  bookScopeSaving.value = true
  try {
    const res = await saveBookScope({
      scope: 'UNIFIED',
      unifiedMode,
      unifiedValue: v
    })
    if (res.success) {
      ElMessage.success('书审入围范围已保存（统一入围）')
      await loadBookScope()
      await loadData()
    } else {
      ElMessage.error(res.message || '保存失败')
    }
  } catch (e) {
    ElMessage.error('保存失败')
  } finally {
    bookScopeSaving.value = false
  }
}

async function loadAdvancedRankingConfig() {
  advancedConfigLoading.value = true
  try {
    const res = await getAdvancedRankingConfig()
    if (res.success && res.data) {
      const d = res.data
      if (d.bookWeight != null) {
        advancedRankingForm.bookWeight = Number(d.bookWeight)
      }
      if (d.interviewWeight != null) {
        advancedRankingForm.interviewWeight = Number(d.interviewWeight)
      }
      if (d.rankingMode) {
        advancedRankingForm.rankingMode = d.rankingMode
      }
    }
  } catch (e) {
    console.error(e)
  } finally {
    advancedConfigLoading.value = false
  }
}

async function handleSaveAdvancedRankingConfig() {
  const { bookWeight, interviewWeight, rankingMode } = advancedRankingForm
  if (
    bookWeight == null ||
    interviewWeight == null ||
    rankingMode == null ||
    rankingMode === ''
  ) {
    ElMessage.warning('书审权重、面谈权重、合分模式均为必填')
    return
  }
  if (Math.abs(Number(bookWeight) + Number(interviewWeight) - 1) > 0.001) {
    ElMessage.warning('书审权重与面谈权重之和应为 1')
    return
  }
  advancedConfigSaving.value = true
  try {
    const res = await saveAdvancedRankingConfig({
      bookWeight: Number(bookWeight),
      interviewWeight: Number(interviewWeight),
      rankingMode
    })
    if (res.success) {
      ElMessage.success('进阶组合分配置已保存')
      await loadAdvancedRankingConfig()
    } else {
      ElMessage.error(res.message || '保存失败')
    }
  } catch (e) {
    ElMessage.error('保存失败')
  } finally {
    advancedConfigSaving.value = false
  }
}

async function saveGroupConfig(row) {
  try {
    const res = await saveShortlistConfig({
      groupType: row.groupType,
      mode: row.mode,
      value: row.value
    })
    if (res.success) {
      ElMessage.success('入围配置已保存，已刷新列表')
      await loadShortlistConfig()
      await loadData()
    } else {
      ElMessage.error(res.message || '保存失败')
    }
  } catch (e) {
    ElMessage.error('保存失败')
  }
}

function handleComputeRanking() {
  triggerCompute({
    competitionId: competitionId.value,
    stage: rankStage.value
  })
}

async function handleExportScoreSheet() {
  if (!canExportScoreSheet.value || !competitionId.value) return
  exportingScoreSheet.value = true
  const stage = rankStage.value
  const fileName =
    stage === 'BOOK' ? '打分数据-书审.xlsx' : '打分数据-面谈.xlsx'
  try {
    const blob = await exportScoreSheet({
      competitionId: competitionId.value,
      stage
    })
    if (!(blob instanceof Blob) || blob.size === 0) {
      ElMessage.warning('导出文件为空，请先「计算排名」生成快照')
      return
    }
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    window.URL.revokeObjectURL(url)
    ElMessage.success('已开始下载')
  } catch (e) {
    console.error(e)
    ElMessage.error(e?.response?.data?.message || '导出失败')
  } finally {
    exportingScoreSheet.value = false
  }
}

function normalizeRow(item, bookMap, interviewMap) {
  const bookScore = bookMap.get(item.registrationId)
  const interviewScore = interviewMap.get(item.registrationId)
  let status = 'normal'
  if (bookScore == null && interviewScore == null) status = 'pending_book_review'
  else if (item.groupType === 'ADVANCED' && interviewScore == null) status = 'pending_interview'

  return {
    ...item,
    institutionLevel: item.institutionLevel,
    bookScore: bookScore ?? null,
    interviewScore: interviewScore ?? null,
    shortlistType:
      item.shortlistOverride === 'INCLUDE'
        ? 'manual_add'
        : item.shortlistOverride === 'EXCLUDE'
          ? 'manual_remove'
          : item.shortlisted
            ? 'auto'
            : null,
    status
  }
}

async function loadData() {
  loading.value = true
  try {
    const params = {
      competitionId: competitionId.value,
      stage: rankStage.value
    }
    if (filters.value.groupType) {
      params.groupType = filters.value.groupType
    }

    const [slRes, bookRes, intRes] = await Promise.all([
      getAdminShortlist(params),
      getRankings({ competitionId: competitionId.value, stage: 'BOOK' }),
      getRankings({ competitionId: competitionId.value, stage: 'INTERVIEW' })
    ])

    const bookMap = new Map()
    if (bookRes.success && Array.isArray(bookRes.data)) {
      bookRes.data.forEach(r => {
        bookMap.set(r.registrationId, r.avgTotal != null ? Number(r.avgTotal) : null)
      })
    }
    const interviewMap = new Map()
    if (intRes.success && Array.isArray(intRes.data)) {
      intRes.data.forEach(r => {
        interviewMap.set(r.registrationId, r.avgTotal != null ? Number(r.avgTotal) : null)
      })
    }
    if (!slRes.success) {
      ElMessage.error(slRes.message || '加载入围名单失败')
      projects.value = []
      shortlistSnapshotMeta.value = null
      return
    }

    const { items: rows, meta } = parseShortlistResponse(slRes.data)
    shortlistSnapshotMeta.value = meta

    projects.value = rows.map(item => normalizeRow(item, bookMap, interviewMap))

    if (rows.length === 0) {
      ElMessage.warning('暂无入围快照数据，请先点击「计算排名」')
    } else {
      const n = meta?.totalCount ?? projects.value.length
      ElMessage.success(`加载成功，共 ${n} 条`)
    }
  } catch (error) {
    console.error('加载数据失败:', error)
    ElMessage.error('加载数据失败，请稍后重试')
  } finally {
    loading.value = false
  }
}

async function clearOverride(project) {
  try {
    await ElMessageBox.confirm('撤销后该项目按系统入围规则重新判定，是否继续？', '撤销人工干预', {
      type: 'warning'
    })
    const res = await deleteShortlistOverride(project.registrationId)
    if (res.success) {
      ElMessage.success('已撤销')
      await loadData()
    } else {
      ElMessage.error(res.message || '操作失败')
    }
  } catch {
    /* cancel */
  }
}

async function toggleShortlist(project, isAdd) {
  try {
    if (isAdd) {
      await ElMessageBox.confirm(`确认将「${project.projectName}」增补为入围？`, '增补入围', {
        type: 'success'
      })
      const res = await setShortlistOverride({
        registrationId: project.registrationId,
        override: 'INCLUDE',
        note: '组委会增补'
      })
      if (res.success) {
        ElMessage.success('已增补')
        await loadData()
      } else {
        ElMessage.error(res.message || '操作失败')
      }
    } else {
      await ElMessageBox.confirm(`确认取消「${project.projectName}」的入围资格？`, '取消入围', {
        type: 'warning'
      })
      const res = await setShortlistOverride({
        registrationId: project.registrationId,
        override: 'EXCLUDE',
        note: '组委会取消'
      })
      if (res.success) {
        ElMessage.success('已取消入围')
        await loadData()
      } else {
        ElMessage.error(res.message || '操作失败')
      }
    }
  } catch {
    /* cancel */
  }
}

function taskMatchesRegistration(task, registrationId) {
  const rid = task.registrationId ?? task.registration_id
  return Number(rid) === Number(registrationId)
}

/** 与 Dashboard/Tasks 一致：部分环境已评分任务为 COMPLETED 而非 SCORED */
function isReviewTaskScored(task) {
  return task.status === 'SCORED' || task.status === 'COMPLETED'
}

async function loadBookReviewersViaTasks(registrationId) {
  const bookTasksRes = await getAdminReviewTasks({
    competitionId: competitionId.value,
    stage: 'BOOK'
  })
  if (!bookTasksRes.success || !bookTasksRes.data) return []
  const projectBookTasks = bookTasksRes.data.filter(
    (t) => taskMatchesRegistration(t, registrationId) && isReviewTaskScored(t)
  )
  const bookScoresPromises = projectBookTasks.map(async (task) => {
    try {
      const scoreRes = await getReviewScore(task.id)
      if (scoreRes.success && scoreRes.data) {
        const d = scoreRes.data
        return {
          reviewTaskId: task.id,
          reviewerId: task.reviewerId,
          reviewerName: task.reviewerName,
          reviewerTitle: task.reviewerTitle,
          reviewerInstitutionName: task.reviewerInstitutionName,
          reviewerInstitutionLevel: task.institutionLevel || '-',
          status: 'SCORED',
          scores: {
            plan: d.plan,
            problem: d.problem,
            action: d.action,
            success: d.success,
            review: d.review,
            operation: d.operation,
            presentation: d.presentation,
            total: d.total
          },
          highlight: d.highlight,
          weakness: d.weakness,
          submittedAt: d.submittedAt
        }
      }
    } catch (err) {
      console.warn(`获取书审任务${task.id}的评分失败:`, err)
    }
    return null
  })
  return (await Promise.all(bookScoresPromises)).filter((s) => s !== null)
}

async function loadInterviewReviewersViaTasks(registrationId) {
  const interviewTasksRes = await getAdminReviewTasks({
    competitionId: competitionId.value,
    stage: 'INTERVIEW'
  })
  if (!interviewTasksRes.success || !interviewTasksRes.data) return []
  const projectInterviewTasks = interviewTasksRes.data.filter(
    (t) => taskMatchesRegistration(t, registrationId) && isReviewTaskScored(t)
  )
  const interviewScoresPromises = projectInterviewTasks.map(async (task) => {
    try {
      const scoreRes = await getReviewScore(task.id)
      if (scoreRes.success && scoreRes.data) {
        const d = scoreRes.data
        return {
          reviewTaskId: task.id,
          reviewerId: task.reviewerId,
          reviewerName: task.reviewerName,
          reviewerTitle: task.reviewerTitle,
          reviewerInstitutionName: task.reviewerInstitutionName,
          reviewerInstitutionLevel: task.institutionLevel || '-',
          status: 'SCORED',
          scores: {
            topic: d.topic ?? d.plan,
            process: d.process ?? d.problem,
            interviewOperation: d.interviewOperation ?? d.operation,
            result: d.result ?? d.success,
            total: d.total
          },
          highlight: d.highlight,
          weakness: d.weakness,
          submittedAt: d.submittedAt
        }
      }
    } catch (err) {
      console.warn(`获取面谈任务${task.id}的评分失败:`, err)
    }
    return null
  })
  return (await Promise.all(interviewScoresPromises)).filter((s) => s !== null)
}

/**
 * 评委明细：仅用 review-details 段内嵌 reviewerScores，或任务列表 + GET /reviews/scores/{taskId}。
 * （不请求 GET /registrations/{id}/reviewer-scores，避免无此接口的环境反复 404）
 */
async function loadReviewerScores(
  registrationId,
  embeddedBook = [],
  embeddedInterview = [],
  options = {}
) {
  const { skipBookFallback = false, skipInterviewFallback = false } = options
  try {
    bookReviewers.value = embeddedBook.length ? [...embeddedBook] : []
    interviewReviewers.value = embeddedInterview.length ? [...embeddedInterview] : []

    if (bookReviewers.value.length === 0 && !skipBookFallback) {
      bookReviewers.value = await loadBookReviewersViaTasks(registrationId)
    }
    if (interviewReviewers.value.length === 0 && !skipInterviewFallback) {
      interviewReviewers.value = await loadInterviewReviewersViaTasks(registrationId)
    }

    console.log('✅ 书审评委详细评分:', bookReviewers.value.length, '位')
    console.log('✅ 面谈评委详细评分:', interviewReviewers.value.length, '位')
  } catch (error) {
    console.error('❌ 加载评委详细评分失败:', error)
    bookReviewers.value = embeddedBook.length ? [...embeddedBook] : []
    interviewReviewers.value = embeddedInterview.length ? [...embeddedInterview] : []
  }
}

// 查看项目详情
async function viewDetail(project) {
  selectedProject.value = project
  detailDialogVisible.value = true
  detailLoading.value = true
  activeTab.value = 'BOOK'
  bookReviewers.value = []
  interviewReviewers.value = []

  try {
    // 调用评审详情API获取汇总平均分（INTERVIEW/BOOK 段可含 reviewerScores[]）
    const detailsResponse = await getRegistrationReviewDetails(project.registrationId)

    let embeddedBookReviewers = []
    let embeddedInterviewReviewers = []
    let skipBookFallback = false
    let skipInterviewFallback = false

    // 处理汇总平均分
    if (detailsResponse.success && detailsResponse.data) {
      const details = detailsResponse.data // data是一个数组

      const bookSeg = details.find(d => d.stage === 'BOOK')
      const intSeg = details.find(d => d.stage === 'INTERVIEW')

      bookDetail.value = bookSeg || {
        stage: 'BOOK',
        avgTotal: project.bookScore || 0,
        avgPlan: null,
        avgProblem: null,
        avgAction: null,
        avgSuccess: null,
        avgReview: null,
        avgOperation: null,
        avgPresentation: null,
        highlights: [],
        weaknesses: []
      }

      interviewDetail.value = intSeg || {
        stage: 'INTERVIEW',
        avgTotal: project.interviewScore ?? null,
        avgTopic: null,
        avgProcess: null,
        avgInterviewOperation: null,
        avgResult: null,
        taskCount: null,
        scoredCount: null,
        highlights: [],
        weaknesses: []
      }

      if (Array.isArray(bookSeg?.reviewerScores)) {
        embeddedBookReviewers = bookSeg.reviewerScores.map(mapBookReviewerFromReviewDetailsRow)
        skipBookFallback = true
      }
      if (Array.isArray(intSeg?.reviewerScores)) {
        embeddedInterviewReviewers = intSeg.reviewerScores.map(mapInterviewReviewerFromReviewDetailsRow)
        skipInterviewFallback = true
      }
    }

    await loadReviewerScores(project.registrationId, embeddedBookReviewers, embeddedInterviewReviewers, {
      skipBookFallback,
      skipInterviewFallback
    })

  } catch (error) {
    console.error('加载详情失败:', error)
    ElMessage.error('加载详情失败')
  } finally {
    detailLoading.value = false
  }
}

function exportList() {
  const csvContent = [
    [
      '排名',
      '项目编号',
      '项目名称',
      '医疗机构',
      '组别',
      '原始均分',
      '调整分',
      '书审参考',
      '面谈参考',
      '入围线内',
      '最终入围',
      '状态说明'
    ].join(','),
    ...filteredProjects.value.map(p => {
      return [
        p.irank != null ? p.irank : '-',
        p.registrationId ?? '-',
        p.projectName,
        p.institutionName,
        getGroupTypeLabel(p.groupType),
        p.rawAvg != null ? Number(p.rawAvg).toFixed(1) : '-',
        p.adjustedScore != null ? Number(p.adjustedScore).toFixed(1) : '-',
        p.bookScore != null ? p.bookScore.toFixed(1) : '-',
        p.interviewScore != null ? p.interviewScore.toFixed(1) : '-',
        p.withinLine === true ? '是' : p.withinLine === false ? '否' : '-',
        p.shortlisted ? '是' : '否',
        getShortlistLabel(p)
      ].join(',')
    })
  ].join('\n')

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `${stageShortlistTitle.value}_${rankStage.value}_${new Date().toISOString().slice(0, 10)}.csv`
  link.click()

  ElMessage.success('导出成功')
}

// 辅助函数 - 组别标签
function getGroupTypeLabel(groupType) {
  const map = {
    'BASIC': '基层组',
    'ADVANCED': '进阶组',
    'COMPREHENSIVE': '综合组'
  }
  return map[groupType] || groupType
}

// 辅助函数 - 组别Tag类型
function getGroupTypeTagType(groupType) {
  const map = {
    'BASIC': '',
    'ADVANCED': 'success',
    'COMPREHENSIVE': 'warning'
  }
  return map[groupType] || ''
}

// 辅助函数 - 分数颜色
function getScoreColor(score) {
  if (!score) return '#909399'
  if (score >= 90) return '#67c23a'
  if (score >= 80) return '#409eff'
  if (score >= 70) return '#e6a23c'
  return '#f56c6c'
}

// 辅助函数 - 排名Tag类型
function getRankTagType(rank) {
  if (rank === 1) return 'danger'
  if (rank === 2) return 'warning'
  if (rank === 3) return 'success'
  return ''
}

/** 面谈汇总行是否有可展示数据（兼容仅分项或仅总分） */
function hasInterviewAggregate(item) {
  if (!item) return false
  if (item.avgTotal != null && item.avgTotal !== '') return true
  return [item.avgTopic, item.avgProcess, item.avgInterviewOperation, item.avgResult].some(
    (x) => x != null && x !== ''
  )
}

function formatAvgDim(v) {
  if (v === null || v === undefined || v === '') return '-'
  return Number(v).toFixed(1)
}

/** 评委行分项：null/未填显示为「-」，已打分显示「x.x分」 */
function formatScoreOrDashUnit(v) {
  if (v === null || v === undefined || v === '') return '-'
  return `${Number(v).toFixed(1)}分`
}

function reviewerStatusTag(status) {
  const s = status || 'PENDING'
  const map = {
    SCORED: { type: 'success', label: '已打分' },
    COMPLETED: { type: 'success', label: '已打分' },
    PENDING: { type: 'warning', label: '待打分' },
    RETURNED: { type: 'danger', label: '已退回' }
  }
  return map[s] || { type: 'info', label: String(s) }
}

/** GET review-details 段内嵌 reviewerScores（扁平字段）→ 组件内统一结构 */
function mapBookReviewerFromReviewDetailsRow(r) {
  return {
    reviewTaskId: r.reviewTaskId,
    reviewerId: r.reviewerId,
    reviewerName: r.reviewerName,
    reviewerTitle: r.reviewerTitle || '-',
    reviewerInstitutionName: r.reviewerInstitutionName || '-',
    reviewerInstitutionLevel: r.reviewerInstitutionLevel || '-',
    status: r.status != null ? r.status : 'SCORED',
    scores: {
      plan: r.plan,
      problem: r.problem,
      action: r.action,
      success: r.success,
      review: r.review,
      operation: r.operation,
      presentation: r.presentation,
      total: r.total
    },
    highlight: r.highlight,
    weakness: r.weakness,
    submittedAt: r.submittedAt
  }
}

function mapInterviewReviewerFromReviewDetailsRow(r) {
  return {
    reviewTaskId: r.reviewTaskId,
    reviewerId: r.reviewerId,
    reviewerName: r.reviewerName,
    reviewerTitle: r.reviewerTitle || '-',
    reviewerInstitutionName: r.reviewerInstitutionName || '-',
    reviewerInstitutionLevel: r.reviewerInstitutionLevel || '-',
    status: r.status != null ? r.status : 'SCORED',
    scores: {
      topic: r.topic,
      process: r.process,
      interviewOperation: r.interviewOperation,
      result: r.result,
      total: r.total
    },
    highlight: r.highlight,
    weakness: r.weakness,
    submittedAt: r.submittedAt
  }
}

// 辅助函数 - 书审评分空状态提示
function getBookReviewEmptyText() {
  if (!selectedProject.value) return '暂无书审评分数据'
  
  // 检查项目状态
  if (selectedProject.value.status === 'pending_book_review') {
    return '⏳ 待书审评分，请等候'
  }
  
  return '暂无书审评分数据'
}

// 辅助函数 - 面谈评分空状态提示
function getInterviewEmptyText() {
  if (!selectedProject.value) return '暂无面谈评分数据'
  
  const groupType = selectedProject.value.groupType
  const status = selectedProject.value.status
  
  // 基层组和综合组不需要面谈
  if (groupType === 'BASIC' || groupType === 'COMPREHENSIVE') {
    return 'ℹ️ 该组别无需面谈评审'
  }
  
  // 进阶组待面谈
  if (status === 'pending_interview') {
    return '⏳ 待面谈评分，请等候'
  }
  
  return '暂无面谈评分数据'
}

function getShortlistLabel(project) {
  if (project.shortlisted) {
    if (project.shortlistOverride === 'INCLUDE') return '✅入围（增补）'
    return '✅入围'
  }
  if (project.shortlistOverride === 'EXCLUDE') return '❌未入围（强制）'
  if (project.status === 'pending_book_review') return '⚠️待书审'
  if (project.status === 'pending_interview' && project.groupType === 'ADVANCED') {
    return '⚠️待面谈'
  }
  return '❌未入围'
}

function getShortlistTagType(project) {
  if (project.shortlisted) return 'success'
  if (project.shortlistOverride === 'EXCLUDE') return 'danger'
  if (project.status === 'pending_book_review' || project.status === 'pending_interview') {
    return 'warning'
  }
  return 'info'
}

function getRowClassName({ row }) {
  if (row.shortlisted) {
    if (row.shortlistOverride === 'INCLUDE') return 'manual-add-row'
    return 'shortlisted-row'
  }
  if (row.shortlistOverride === 'EXCLUDE') return 'manual-remove-row'
  if (row.status === 'pending_book_review') return 'pending-book-review-row'
  if (row.status === 'pending_interview') return 'pending-row'
  return ''
}

onMounted(async () => {
  const currentCompetitionId = await getCurrentCompetitionId()
  if (currentCompetitionId) {
    competitionId.value = currentCompetitionId
  }
  await Promise.all([
    loadShortlistConfig(),
    loadBookScope(),
    loadAdvancedRankingConfig()
  ])
  await loadData()
})
</script>

<style scoped>
.shortlist-management {
}

.toolbar-card :deep(.el-card__body) {
  padding: 12px 16px;
}

.toolbar-form {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 0;
}

.toolbar-form :deep(.el-form-item) {
  margin-bottom: 0;
  margin-right: 12px;
}

.toolbar-progress {
  display: flex;
  align-items: center;
  gap: 8px;
}

.toolbar-snapshot :deep(.el-form-item__content) {
  line-height: 32px;
}

.card-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.config-dialog-form :deep(.el-form-item:last-child) {
  margin-bottom: 0;
}

.rule-doc {
  font-size: 14px;
  color: var(--el-text-color-regular);
  line-height: 1.65;
  padding: 0 4px 4px;
}

.rule-lead {
  margin: 0 0 12px;
}

.rule-ol {
  margin: 0 0 12px 1.2em;
  padding: 0;
}

.rule-ul {
  margin: 8px 0 0 1em;
}

.rule-map-title {
  font-weight: 600;
  margin: 12px 0 8px;
  color: var(--el-text-color-primary);
}

.rule-map {
  margin: 0;
  padding-left: 1.2em;
}

.col-header-tip {
  margin-left: 4px;
  vertical-align: -2px;
  cursor: help;
  color: var(--el-text-color-secondary);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.pagination-container {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}

.stats-snapshot-block {
  margin-top: 8px;
  width: 100%;
}

.stats-snapshot-block--dialog {
  margin: 0 0 16px;
}

.stats-snapshot-line1 {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  font-size: 13px;
}

.stats-snapshot-time,
.stats-snapshot-agg {
  color: var(--el-text-color-secondary);
}

.stats-snapshot-line2 {
  margin-top: 6px;
  font-size: 12px;
  color: var(--el-text-color-regular);
  line-height: 1.5;
}

.stats-snapshot-legacy {
  display: block;
  margin-top: 6px;
}

.card-title {
  font-size: 16px;
  font-weight: bold;
}

.weight-config {
  display: flex;
  align-items: center;
}

.score-detail {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.score-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 10px;
}

.score-label {
  font-size: 12px;
  color: #909399;
  margin-right: 8px;
}

.score-value {
  font-weight: bold;
  font-size: 15px;
}

.opinion-list {
  padding-left: 20px;
  line-height: 1.8;
}

.opinion-list li {
  margin-bottom: 10px;
}

/* 分组统计框 */
.stats-segment-box {
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  padding: 14px 14px 10px;
  background: var(--el-fill-color-blank);
  height: 100%;
}

.stats-segment--plain {
  border-left: 4px solid var(--el-color-primary);
}

.stats-segment--advanced {
  border-left: 4px solid var(--el-color-success);
}

.stats-segment-title {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 12px;
  color: var(--el-text-color-primary);
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 10px;
}

@media (max-width: 1200px) {
  .stat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.stat-cell {
  background: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  padding: 10px 8px;
  text-align: center;
  min-height: 76px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
}

.stat-label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  line-height: 1.3;
  margin-bottom: 4px;
}

.stat-value {
  font-size: 20px;
  font-weight: 700;
  color: var(--el-text-color-primary);
  line-height: 1.2;
}

.stat-value.accent {
  color: var(--el-color-primary);
}

.stat-value.warn {
  color: var(--el-color-warning);
}

.stat-value.danger {
  color: var(--el-color-danger);
}

.stat-sub {
  font-size: 13px;
  font-weight: 500;
  color: var(--el-text-color-secondary);
  margin-left: 2px;
}

.stat-hint {
  font-size: 11px;
  color: var(--el-text-color-placeholder);
  margin-top: 4px;
  line-height: 1.2;
}

.stats-segment-foot {
  margin-top: 10px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.book-scope-box {
  width: 100%;
  max-width: 720px;
  padding: 10px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-blank);
}

.book-scope-box--compact {
  padding-bottom: 8px;
}

.book-scope-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 0;
}

.book-scope-one-line {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  line-height: 1.45;
}

.config-table {
  width: 100%;
  max-width: 640px;
}

.form-footnote {
  display: block;
  margin-top: 8px;
  line-height: 1.45;
}

.table-cell-hint {
  margin-left: 6px;
  color: var(--el-text-color-placeholder);
  font-size: 12px;
}

.advanced-ranking-box {
  width: 100%;
  max-width: 900px;
  padding: 10px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-blank);
}

.advanced-ranking-box--compact {
  padding-bottom: 6px;
}

.interview-config-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 4px;
}

.interview-config-row .inline-label {
  font-size: 13px;
  color: var(--el-text-color-secondary);
  margin-right: 2px;
}

.advanced-one-line {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  line-height: 1.45;
}

/* 行样式 */
:deep(.shortlisted-row) {
  background-color: #e1f3d8 !important;
}

:deep(.manual-add-row) {
  background-color: #d9ecff !important;
}

:deep(.manual-remove-row) {
  background-color: #fef0f0 !important;
}

:deep(.pending-row) {
  background-color: #fdf6ec !important;
}

:deep(.pending-book-review-row) {
  background-color: #fef0f0 !important;
}

:deep(.detail-label) {
  font-weight: bold;
}
</style>
