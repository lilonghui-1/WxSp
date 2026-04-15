import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'

// 导入Vant组件
import { Lazyload } from 'vant'
import 'vant/lib/index.css'

// 导入全局样式
import './styles/global.scss'

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.use(Lazyload, {
  lazyComponent: true,
  preload: 1.3,
})

// 全局错误处理
app.config.errorHandler = (err, instance, info) => {
  console.error('[Vue Error]:', err)
  console.error('[Error Info]:', info)
}

// 捕获未处理的Promise拒绝
window.addEventListener('unhandledrejection', (event) => {
  console.error('[Unhandled Rejection]:', event.reason)
})

app.mount('#app')
