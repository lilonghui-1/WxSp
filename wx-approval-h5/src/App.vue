<template>
  <router-view />
</template>

<script setup>
import { onMounted } from 'vue'
import { useWxSdk } from '@/composables/useWxSdk'

// 初始化微信JS-SDK
const { initWxConfig } = useWxSdk()

onMounted(() => {
  initWxConfig()
})
</script>

<style lang="scss">
#app {
  width: 100%;
  min-height: 100vh;
  background-color: #f5f5f5;
}
</style>
