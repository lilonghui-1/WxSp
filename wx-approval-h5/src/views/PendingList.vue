<template>
  <div class="page-container">
    <div class="page-header">待审批</div>

    <!-- 搜索栏 -->
    <div class="search-bar">
      <van-search
        v-model="keyword"
        placeholder="搜索单号/描述/申请人"
        shape="round"
        @search="onSearch"
        @clear="onSearch"
      />
    </div>

    <!-- 骨架屏 -->
    <template v-if="firstLoading">
      <div class="card" v-for="i in 3" :key="i">
        <van-skeleton title :row="2" />
      </div>
    </template>

    <!-- 列表 -->
    <van-pull-refresh v-else v-model="refreshing" @refresh="onRefresh">
      <van-list
        v-model:loading="loading"
        :finished="finished"
        finished-text="没有更多了"
        :error="loadError"
        error-text="加载失败，点击重试"
        @load="loadMore"
      >
        <ApprovalCard
          v-for="item in list"
          :key="item.orderId"
          :data="item"
          @click="$router.push(`/approval/${item.orderId}`)"
        />
        <div v-if="list.length === 0 && !loading" class="empty-state">
          <div class="empty-state__icon">📋</div>
          <div class="empty-state__text">暂无待审批事项</div>
        </div>
      </van-list>
    </van-pull-refresh>

    <TabBar />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { getPendingList } from '@/api'
import ApprovalCard from '@/components/ApprovalCard.vue'
import TabBar from '@/components/TabBar.vue'

const list = ref([])
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)
const firstLoading = ref(true)
const loadError = ref(false)
const keyword = ref('')
const page = ref(1)

async function loadData(isRefresh = false) {
  if (isRefresh) {
    page.value = 1
    finished.value = false
    loadError.value = false
  }

  try {
    const { data } = await getPendingList({
      page: page.value,
      size: 10,
      keyword: keyword.value,
    })

    if (isRefresh) {
      list.value = data.list || []
    } else {
      list.value = [...list.value, ...(data.list || [])]
    }

    if (list.value.length >= data.total) {
      finished.value = true
    }
    page.value++
  } catch (err) {
    loadError.value = true
  } finally {
    loading.value = false
    refreshing.value = false
    firstLoading.value = false
  }
}

function loadMore() { loadData() }
function onRefresh() { loadData(true) }
function onSearch() { list.value = []; firstLoading.value = false; loadData(true) }
</script>

<style lang="scss" scoped>
.search-bar {
  background: #fff;
  padding: 4px 0;
}
</style>
