<template>
  <div class="page-container">
    <van-nav-bar title="我的申请" left-arrow @click-left="$router.back()" fixed placeholder />

    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <van-list v-model:loading="loading" :finished="finished" finished-text="没有更多了" @load="loadMore">
        <ApprovalCard
          v-for="item in list"
          :key="item.orderId"
          :data="item"
          @click="$router.push(`/approval/${item.orderId}`)"
        />
        <div v-if="list.length === 0 && !loading" class="empty-state">
          <div class="empty-state__icon">📝</div>
          <div class="empty-state__text">暂无申请记录</div>
        </div>
      </van-list>
    </van-pull-refresh>

    <van-tabbar v-model="activeTab" route>
      <van-tabbar-item to="/" icon="home-o">首页</van-tabbar-item>
      <van-tabbar-item to="/pending" icon="todo-list-o">待审批</van-tabbar-item>
      <van-tabbar-item to="/mine" icon="records">我的</van-tabbar-item>
    </van-tabbar>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { getMyApplications } from '@/api'
import ApprovalCard from '@/components/ApprovalCard.vue'

const activeTab = ref(2)
const list = ref([])
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)
const page = ref(1)

async function loadData(isRefresh = false) {
  if (isRefresh) {
    page.value = 1
    finished.value = false
  }
  try {
    const { data } = await getMyApplications({ page: page.value, size: 10 })
    if (isRefresh) {
      list.value = data.list || []
    } else {
      list.value = [...list.value, ...(data.list || [])]
    }
    if (list.value.length >= data.total) finished.value = true
    page.value++
  } catch (err) {
    finished.value = true
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

function loadMore() { loadData() }
function onRefresh() { loadData(true) }
</script>
