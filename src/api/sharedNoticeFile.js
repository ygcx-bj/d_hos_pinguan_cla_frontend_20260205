import request from '@/utils/request'

export function getSharedNoticeFiles() {
  return request({
    url: '/shared-notice-files',
    method: 'get'
  })
}

export function uploadSharedNoticeFile(file, title) {
  const formData = new FormData()
  formData.append('file', file)
  if (title) formData.append('title', title)
  return request({
    url: '/shared-notice-files',
    method: 'post',
    data: formData,
    headers: { 'Content-Type': 'multipart/form-data' }
  })
}

export function updateSharedNoticeFileTitle(fileId, title) {
  return request({
    url: `/shared-notice-files/${fileId}`,
    method: 'put',
    params: { title }
  })
}

export function deleteSharedNoticeFile(fileId) {
  return request({
    url: `/shared-notice-files/${fileId}`,
    method: 'delete'
  })
}

export function downloadSharedNoticeFile(fileId, inline = false) {
  return request({
    url: `/shared-notice-files/${fileId}/download`,
    method: 'get',
    params: { inline },
    responseType: 'blob'
  })
}
