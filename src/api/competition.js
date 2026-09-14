import request from '@/utils/request'

/**
 * 获取赛事列表
 */
export function getCompetitions(params) {
  return request({
    url: '/competitions',
    method: 'get',
    params
  })
}

/**
 * 创建赛事
 */
export function createCompetition(data) {
  return request({
    url: '/competitions',
    method: 'post',
    data
  })
}

/**
 * 获取赛事详情
 */
export function getCompetition(id) {
  return request({
    url: `/competitions/${id}`,
    method: 'get'
  })
}

/**
 * 更新赛事阶段
 */
export function updateCompetitionStage(id, data) {
  return request({
    url: `/competitions/${id}/stage`,
    method: 'put',
    data
  })
}

/**
 * 更新赛事配置（任意字段可选，可组合更新）
 * @param {number|string} id
 * @param {Object} data - stage, bookReviewStart, bookReviewEnd, interviewStart, interviewEnd 等
 */
export function updateCompetitionConfig(id, data) {
  return request({
    url: `/competitions/${id}/config`,
    method: 'put',
    data
  })
}

/**
 * 上传赛事模板
 */
export function uploadCompetitionTemplate(id, file, type) {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('type', type)
  return request({
    url: `/competitions/${id}/templates`,
    method: 'post',
    data: formData,
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  })
}

/**
 * 获取赛事模板列表
 */
export function getCompetitionTemplates(id) {
  return request({
    url: `/competitions/${id}/templates`,
    method: 'get'
  })
}

/**
 * 下载赛事模板
 */
export function downloadCompetitionTemplate(competitionId, templateId) {
  return request({
    url: `/competitions/${competitionId}/templates/${templateId}/download`,
    method: 'get',
    responseType: 'blob'
  })
}

/**
 * 删除赛事模板
 */
export function deleteCompetitionTemplate(competitionId, templateId) {
  return request({
    url: `/competitions/${competitionId}/templates/${templateId}`,
    method: 'delete'
  })
}

export function getCompetitionNoticeFiles(competitionId) {
  return request({
    url: `/competitions/${competitionId}/notice-files`,
    method: 'get'
  })
}

export function uploadCompetitionNoticeFile(competitionId, file, title) {
  const formData = new FormData()
  formData.append('file', file)
  if (title) formData.append('title', title)
  return request({
    url: `/competitions/${competitionId}/notice-files`,
    method: 'post',
    data: formData,
    headers: { 'Content-Type': 'multipart/form-data' }
  })
}

export function updateCompetitionNoticeFileTitle(competitionId, fileId, title) {
  return request({
    url: `/competitions/${competitionId}/notice-files/${fileId}`,
    method: 'put',
    params: { title }
  })
}

export function deleteCompetitionNoticeFile(competitionId, fileId) {
  return request({
    url: `/competitions/${competitionId}/notice-files/${fileId}`,
    method: 'delete'
  })
}

export function downloadCompetitionNoticeFile(competitionId, fileId, inline = false) {
  return request({
    url: `/competitions/${competitionId}/notice-files/${fileId}/download`,
    method: 'get',
    params: { inline },
    responseType: 'blob'
  })
}

/**
 * 获取当前活跃赛事ID
 * 所有已登录用户可调用
 */
export function getCurrentCompetition() {
  return request({
    url: '/admin/current-competition',
    method: 'get'
  })
}

/**
 * 设置当前活跃赛事
 * 仅管理员角色可调用 (COMMITTEE_ADMIN, COMMITTEE, OPS)
 * @param {number} competitionId 赛事ID
 */
export function setCurrentCompetition(competitionId) {
  return request({
    url: '/admin/current-competition',
    method: 'post',
    params: { competitionId }
  })
}

/**
 * 激活赛事 DRAFT → ACTIVE
 */
export function activateCompetition(id) {
  return request({
    url: `/competitions/${id}/activate`,
    method: 'post'
  })
}

/**
 * 撤回激活 ACTIVE → DRAFT（前提：无报名记录）
 */
export function deactivateCompetition(id) {
  return request({
    url: `/competitions/${id}/deactivate`,
    method: 'post'
  })
}

/**
 * 删除赛事（前提：DRAFT 且无报名记录）
 */
export function deleteCompetition(id) {
  return request({
    url: `/competitions/${id}`,
    method: 'delete'
  })
}
