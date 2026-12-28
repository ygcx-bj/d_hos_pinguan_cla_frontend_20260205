export function canPreviewNoticeFile(fileName) {
  if (!fileName) return false
  const ext = fileName.split('.').pop().toLowerCase()
  return ['jpg', 'jpeg', 'png', 'gif', 'webp', 'pdf', 'docx', 'xlsx', 'xls', 'doc'].includes(ext)
}

export function noticeFileIcon(fileName) {
  if (!fileName) return '📄'
  const ext = fileName.split('.').pop().toLowerCase()
  if (['doc', 'docx'].includes(ext)) return '📝'
  if (['xls', 'xlsx'].includes(ext)) return '📊'
  return '📄'
}
