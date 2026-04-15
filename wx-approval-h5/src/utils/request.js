import axios from 'axios'
import { showToast } from 'vant'
import { getToken, removeToken } from '@/utils/auth'
import { handleUnauthorized } from '@/router'

const request = axios.create({
  baseURL: '/api/v1',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// 请求取消控制器映射
const pendingRequests = new Map()

/**
 * 生成请求唯一Key
 */
function getRequestKey(config) {
  return `${config.method}:${config.url}:${JSON.stringify(config.params || {})}:${JSON.stringify(config.data || {})}`
}

// 错误提示防抖
let lastErrorTime = 0
const ERROR_DEBOUNCE = 1000

function showError(msg) {
  const now = Date.now()
  if (now - lastErrorTime > ERROR_DEBOUNCE) {
    showToast(msg)
    lastErrorTime = now
  }
}

// 请求拦截器
request.interceptors.request.use(
  (config) => {
    const token = getToken()
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }

    // 取消重复请求（GET请求）
    if (config.method === 'get') {
      const key = getRequestKey(config)
      if (pendingRequests.has(key)) {
        config.cancelToken = new axios.CancelToken((cancel) => cancel('重复请求已取消'))
      } else {
        config.cancelToken = new axios.CancelToken((cancel) => {
          pendingRequests.set(key, cancel)
        })
      }
    }

    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// 响应拦截器
request.interceptors.response.use(
  (response) => {
    // 移除已完成的请求
    const key = getRequestKey(response.config)
    pendingRequests.delete(key)

    const { data } = response
    if (data.code === 0) {
      return data
    }
    // 业务错误
    showError(data.message || '操作失败')
    return Promise.reject(new Error(data.message))
  },
  (error) => {
    // 移除已取消的请求
    if (error.config) {
      const key = getRequestKey(error.config)
      pendingRequests.delete(key)
    }

    // 被主动取消的请求不提示
    if (axios.isCancel(error)) {
      return Promise.reject(error)
    }

    if (error.response) {
      const { status, data } = error.response
      if (status === 401) {
        handleUnauthorized()
      } else if (status === 403) {
        showError('无权限执行此操作')
      } else {
        showError(data?.message || '请求失败')
      }
    } else if (error.code === 'ECONNABORTED') {
      showError('请求超时，请稍后重试')
    } else {
      showError('网络连接异常')
    }
    return Promise.reject(error)
  }
)

/**
 * 取消所有待处理请求
 */
export function cancelAllPendingRequests() {
  for (const [, cancel] of pendingRequests) {
    cancel('页面切换，请求已取消')
  }
  pendingRequests.clear()
}

export default request
