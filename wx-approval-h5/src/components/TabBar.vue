<template>
  <van-tabbar v-model="currentTab" route safe-area-inset-bottom>
    <van-tabbar-item to="/" icon="home-o">首页</van-tabbar-item>
    <van-tabbar-item to="/pending" icon="todo-list-o" :badge="pendingCount > 0 ? pendingCount : ''">待审批</van-tabbar-item>
    <van-tabbar-item to="/profile" icon="contact">我的</van-tabbar-item>
  </van-tabbar>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useUserStore } from '@/stores/user'

defineProps({
  activeTab: { type: Number, default: 0 },
})

const currentTab = ref(0)
const pendingCount = ref(0)
const userStore = useUserStore()

onMounted(() => {
  currentTab.value = 0 // 默认值，会被route覆盖
})
</script>
