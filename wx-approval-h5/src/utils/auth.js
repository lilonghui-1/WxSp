/**
 * Token 管理工具
 */

const TOKEN_KEY = 'wx_token'

/**
 * 获取Token（优先从URL参数获取，兼容微信授权回调）
 * @returns {string|null}
 */
export function getToken() {
  // 优先从URL参数获取（授权回调后）
  const urlParams = new URLSearchParams(window.location.search)
  const urlToken = urlParams.get('token')
  if (urlToken) {
    setToken(urlToken)
    // 清除URL中的token参数（保留其他参数）
    const url = new URL(window.location.href)
    url.searchParams.delete('token')
    window.history.replaceState({}, '', url.pathname + url.search + url.hash)
    return urlToken
  }

  return localStorage.getItem(TOKEN_KEY)
}

/**
 * 设置Token
 * @param {string} token
 */
export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token)
}

/**
 * 清除Token
 */
export function removeToken() {
  localStorage.removeItem(TOKEN_KEY)
}

/**
 * 检查是否已登录
 * @returns {boolean}
 */
export function isLoggedIn() {
  return !!getToken()
}
