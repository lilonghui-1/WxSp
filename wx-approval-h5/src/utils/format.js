/**
 * 通用格式化工具函数
 */

/**
 * 格式化金额
 * @param {number} amount
 * @returns {string}
 */
export function formatAmount(amount) {
  return Number(amount || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/**
 * 格式化日期（YYYY-MM-DD）
 * @param {string|Date} dateStr
 * @returns {string}
 */
export function formatDate(dateStr) {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return '-'
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/**
 * 格式化日期时间（YYYY-MM-DD HH:mm）
 * @param {string|Date} dateStr
 * @returns {string}
 */
export function formatDateTime(dateStr) {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return '-'
  return `${formatDate(dateStr)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/**
 * 格式化短日期（M/D HH:mm）
 * @param {string|Date} dateStr
 * @returns {string}
 */
export function formatShortDate(dateStr) {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return '-'
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/**
 * 手机号脱敏
 * @param {string} phone
 * @returns {string}
 */
export function maskPhone(phone) {
  if (!phone || phone.length < 7) return phone || '-'
  return phone.substring(0, 3) + '****' + phone.substring(phone.length - 4)
}

/**
 * 获取状态标签样式类名
 * @param {string} status
 * @returns {string}
 */
export function getStatusClass(status) {
  const map = {
    pending: 'status-tag--pending',
    approved: 'status-tag--approved',
    rejected: 'status-tag--rejected',
    cancelled: 'status-tag--cancelled',
  }
  return map[status?.toLowerCase()] || 'status-tag--pending'
}

/**
 * 获取紧急程度标签样式类名
 * @param {string} urgency
 * @returns {string}
 */
export function getUrgencyClass(urgency) {
  const map = {
    normal: 'urgency-tag--normal',
    urgent: 'urgency-tag--urgent',
    critical: 'urgency-tag--critical',
  }
  return map[urgency] || 'urgency-tag--normal'
}

/**
 * 获取紧急程度文本
 * @param {string} urgency
 * @returns {string}
 */
export function getUrgencyLabel(urgency) {
  const map = { normal: '普通', urgent: '紧急', critical: '特急' }
  return map[urgency] || '普通'
}
