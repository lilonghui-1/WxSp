<template>
  <div class="page-container">
    <div class="page-header">审批中心</div>

    <!-- 骨架屏 -->
    <template v-if="pageLoading">
      <div class="card">
        <van-skeleton :row-width="['60%', '40%']" row-gap="12px" />
      </div>
      <div class="stats-row">
        <van-skeleton :row="1" :row-width="['30%']" />
      </div>
      <div class="card">
        <van-skeleton title :row="3" />
      </div>
    </template>

    <!-- 错误状态 -->
    <div v-else-if="loadError" class="error-wrapper">
      <div class="empty-state">
        <div class="empty-state__icon">⚠️</div>
        <div class="empty-state__text">数据加载失败</div>
        <van-button type="primary" size="small" round @click="loadData">重试</van-button>
      </div>
    </div>

    <!-- 正常内容 -->
    <template v-else>
      <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
        <!-- 用户信息栏 -->
        <div class="user-bar card" v-if="userStore.userInfo">
          <div class="user-bar__info">
            <div class="user-bar__name">{{ userStore.userInfo.nickname }}</div>
            <div class="user-bar__dept">{{ userStore.userInfo.department }}</div>
          </div>
          <div class="user-bar__role">
            <van-tag type="primary" size="medium">{{ roleLabel }}</van-tag>
          </div>
        </div>

        <!-- 统计卡片 -->
        <div class="stats-row">
          <div class="stats-item" @click="$router.push('/pending')">
            <div class="stats-item__num">{{ stats.pending }}</div>
            <div class="stats-item__label">待审批</div>
          </div>
          <div class="stats-item" @click="$router.push('/history')">
            <div class="stats-item__num">{{ stats.done }}</div>
            <div class="stats-item__label">已审批</div>
          </div>
          <div class="stats-item" @click="$router.push('/mine')">
            <div class="stats-item__num">{{ stats.mine }}</div>
            <div class="stats-item__label">我的申请</div>
          </div>
        </div>

        <!-- 快捷入口 -->
        <div class="card">
          <div class="section-title">快捷操作</div>
          <van-cell-group :border="false">
            <van-cell title="待审批" is-link to="/pending" icon="todo-list-o" />
            <van-cell title="已审批" is-link to="/history" icon="passed" />
            <van-cell title="我的申请" is-link to="/mine" icon="records" />
            <van-cell title="通知设置" is-link to="/subscribe" icon="bell" />
          </van-cell-group>
        </div>

        <!-- 最近待办 -->
        <div class="card" v-if="recentList.length > 0">
          <div class="section-title">最近待办</div>
          <ApprovalCard
            v-for="item in recentList"
            :key="item.orderId"
            :data="item"
            @click="$router.push(`/approval/${item.orderId}`)"
          />
        </div>
        <div v-else class="card">
          <div class="empty-state">
            <div class="empty-state__icon">🎉</div>
            <div class="empty-state__text">暂无待审批事项</div>
          </div>
        </div>
      </van-pull-refresh>
    </template>

    <TabBar />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useUserStore } from '@/stores/user'
import { getPendingList, getApprovalHistory, getMyApplications } from '@/api'
import ApprovalCard from '@/components/ApprovalCard.vue'
import TabBar from '@/components/TabBar.vue'

const userStore = useUserStore()
const recentList = ref([])
const stats = ref({ pending: 0, done: 0, mine: 0 })
const pageLoading = ref(true)
const loadError = ref(false)
const refreshing = ref(false)

const roleLabel = computed(() => {
  const role = userStore.userInfo?.role
  if (role === 'approver') return '审批人'
  if (role === 'requester') return '申请人'
  return '审批人/申请人'
})

onMounted(async () => {
  await loadData()
})

async function loadData() {
  pageLoading.value = true
  loadError.value = false
  try {
    await userStore.fetchUserInfo()
    await loadStats()
  } catch (err) {
    loadError.value = true
  } finally {
    pageLoading.value = false
    refreshing.value = false
  }
}

async function loadStats() {
  try {
    const [pendingRes, historyRes, mineRes] = await Promise.allSettled([
      getPendingList({ page: 1, size: 5 }),
      getApprovalHistory({ page: 1, size: 1 }),
      getMyApplications({ page: 1, size: 1 }),
    ])

    stats.value.pending = pendingRes.status === 'fulfilled' ? (pendingRes.value.data?.total || 0) : 0
    stats.value.done = historyRes.status === 'fulfilled' ? (historyRes.value.data?.total || 0) : 0
    stats.value.mine = mineRes.status === 'fulfilled' ? (mineRes.value.data?.total || 0) : 0
    recentList.value = pendingRes.status === 'fulfilled' ? (pendingRes.value.data?.list || []) : []
  } catch (err) {
    console.error('加载统计数据失败:', err)
  }
}

function onRefresh() {
  refreshing.value = true
  loadData()
}
</script>

<style lang="scss" scoped>
.user-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;

  &__name { font-size: 16px; font-weight: 600; }
  &__dept { font-size: 12px; color: #999; margin-top: 4px; }
}

.stats-row {
  display: flex;
  margin: 12px;
  background: #fff;
  border-radius: 8px;
  padding: 20px 0;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.05);
}

.stats-item {
  flex: 1;
  text-align: center;
  border-right: 1px solid #eee;
  &:last-child { border-right: none; }
  &__num { font-size: 24px; font-weight: 600; color: #1989fa; }
  &__label { font-size: 12px; color: #999; margin-top: 4px; }
}

.section-title {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 12px;
  color: #333;
}

.error-wrapper {
  display: flex;
  justify-content: center;
  padding: 60px 0;
}
</style>
