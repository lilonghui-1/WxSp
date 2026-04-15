import { ref, onMounted } from 'vue'
import { getJsSdkConfig } from '@/api'

/**
 * 微信JS-SDK封装
 */
export function useWxSdk() {
  const isReady = ref(false)

  async function initWxConfig() {
    // 检查是否在微信环境中
    if (!isWechat()) return

    try {
      const url = window.location.href.split('#')[0]
      const { data } = await getJsSdkConfig(url)

      if (window.wx) {
        window.wx.config({
          debug: false,
          appId: data.appId,
          timestamp: data.timestamp,
          nonceStr: data.nonceStr,
          signature: data.signature,
          jsApiList: data.jsApiList || [],
          openTagList: ['wx-open-subscribe'],
        })

        window.wx.ready(() => {
          isReady.value = true
        })

        window.wx.error((err) => {
          console.error('wx.config失败:', err)
        })
      }
    } catch (err) {
      console.error('获取JS-SDK配置失败:', err)
    }
  }

  // 暴露刷新方法供路由守卫调用
  window.refreshWxConfig = initWxConfig

  return { isReady, initWxConfig }
}

/**
 * 判断是否在微信浏览器中
 */
export function isWechat() {
  const ua = navigator.userAgent.toLowerCase()
  return ua.indexOf('micromessenger') !== -1
}
