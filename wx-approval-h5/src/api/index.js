import request from '@/utils/request'

// ========== 认证相关 ==========

/** 发送短信验证码 */
export function sendSms(phone) {
  return request.post('/auth/send-sms', { phone })
}

/** 绑定手机号 */
export function bindPhone(data) {
  return request.post('/auth/bind-phone', data)
}

/** 获取当前用户信息 */
export function getUserInfo() {
  return request.get('/auth/user-info')
}

// ========== 微信相关 ==========

/** 获取JS-SDK配置 */
export function getJsSdkConfig(url) {
  return request.get('/wechat/js-sdk-config', { params: { url } })
}

/** 记录订阅通知 */
export function recordSubscribe(data) {
  return request.post('/wechat/subscribe-callback', data)
}

// ========== 审批相关 ==========

/** 获取审批类型列表 */
export function getApprovalTypes() {
  return request.get('/approval/types')
}

/** 获取待审批列表 */
export function getPendingList(params) {
  return request.get('/approval/pending', { params })
}

/** 获取审批详情 */
export function getApprovalDetail(id, type = 'purchase') {
  return request.get(`/approval/detail/${id}`, { params: { type } })
}

/** 提交审批操作 */
export function processApproval(data) {
  return request.post('/approval/process', data)
}

/** 获取已审批历史 */
export function getApprovalHistory(params) {
  return request.get('/approval/history', { params })
}

/** 获取我的申请 */
export function getMyApplications(params) {
  return request.get('/approval/mine', { params })
}
