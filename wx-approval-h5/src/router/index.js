import { createRouter, createWebHistory } from 'vue-router'
import { getToken, removeToken } from '@/utils/auth'

const routes = [
  {
    path: '/',
    name: 'Home',
    component: () => import('@/views/Home.vue'),
    meta: { title: '审批中心', requireAuth: true },
  },
  {
    path: '/bind',
    name: 'BindPhone',
    component: () => import('@/views/BindPhone.vue'),
    meta: { title: '绑定手机号', requireAuth: false },
  },
  {
    path: '/pending',
    name: 'PendingList',
    component: () => import('@/views/PendingList.vue'),
    meta: { title: '待审批', requireAuth: true },
  },
  {
    path: '/approval/:id',
    name: 'ApprovalDetail',
    component: () => import('@/views/ApprovalDetail.vue'),
    meta: { title: '审批详情', requireAuth: true },
  },
  {
    path: '/history',
    name: 'HistoryList',
    component: () => import('@/views/HistoryList.vue'),
    meta: { title: '已审批', requireAuth: true },
  },
  {
    path: '/mine',
    name: 'MyApplications',
    component: () => import('@/views/MyApplications.vue'),
    meta: { title: '我的申请', requireAuth: true },
  },
  {
    path: '/subscribe',
    name: 'SubscribeGuide',
    component: () => import('@/views/SubscribeGuide.vue'),
    meta: { title: '通知设置', requireAuth: true },
  },
  {
    path: '/profile',
    name: 'Profile',
    component: () => import('@/views/Profile.vue'),
    meta: { title: '个人中心', requireAuth: true },
  },
  // 404兜底路由
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('@/views/NotFound.vue'),
    meta: { title: '页面不存在', requireAuth: false },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    return { top: 0 }
  },
})

// 401重定向防抖标志
let isRedirecting = false

// 路由守卫
router.beforeEach((to, from, next) => {
  // 设置页面标题
  document.title = to.meta.title || '审批中心'

  // 检查是否需要鉴权
  if (to.meta.requireAuth) {
    const token = getToken()
    if (!token) {
      // 跳转到微信授权
      window.location.href = '/api/v1/wechat/auth?scope=snsapi_base&state=approval'
      return
    }
  }

  next()
})

// 路由变化时刷新微信JS-SDK签名
router.afterEach(() => {
  if (window.wx && window.wx.config) {
    setTimeout(() => {
      if (window.refreshWxConfig) {
        window.refreshWxConfig()
      }
    }, 100)
  }
})

// 处理chunk加载失败
router.onError((error) => {
  if (error.message.includes('Failed to fetch dynamically imported module')) {
    const to = router.currentRoute.value
    if (to) {
      router.replace({
        ...to,
        query: { ...to.query, _t: Date.now() },
      })
    }
  }
})

/**
 * 执行401重定向（带防抖）
 */
export function handleUnauthorized() {
  if (isRedirecting) return
  isRedirecting = true
  removeToken()
  window.location.href = '/api/v1/wechat/auth?scope=snsapi_base&state=approval'
}

export default router
