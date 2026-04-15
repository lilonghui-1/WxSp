<template>
  <div class="page-container" :class="{ 'has-action-bar': detail?.status === 'PENDING' }">
    <van-nav-bar
      title="审批详情"
      left-arrow
      @click-left="$router.back()"
      fixed
      placeholder
    />

    <div v-if="detail" class="detail-content">
      <!-- 下拉刷新 -->
      <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
        <!-- 状态栏 -->
        <div class="status-bar" :class="`status-bar--${detail.status?.toLowerCase()}`">
          <div class="status-bar__text">{{ detail.statusName }}</div>
          <div class="status-bar__sub" v-if="detail.status === 'PENDING'">等待您审批</div>
        </div>

        <!-- 基本信息 -->
        <div class="card">
          <div class="section-title">基本信息</div>
          <van-cell-group :border="false">
            <van-cell title="单号" :value="detail.orderNo" />
            <van-cell title="类型" :value="detail.typeName" />
            <van-cell title="申请人" :value="detail.requesterName" />
            <van-cell title="申请部门" :value="detail.requesterDept" />
            <van-cell title="申请日期" :value="formatDate(detail.requestDate)" />
            <van-cell title="紧急程度">
              <template #value>
                <span :class="`urgency-tag urgency-tag--${detail.urgency}`">
                  {{ getUrgencyLabel(detail.urgency) }}
                </span>
              </template>
            </van-cell>
            <van-cell title="申请说明" :value="detail.description" />
            <van-cell title="合计金额">
              <template #value>
                <span class="amount">¥{{ formatAmount(detail.amount) }}</span>
              </template>
            </van-cell>
          </van-cell-group>
        </div>

        <!-- 采购明细 -->
        <div class="card" v-if="detail.details && detail.details.length > 0">
          <div class="section-title">采购明细</div>
          <div class="detail-table">
            <div class="detail-table__header">
              <span>物品名称</span>
              <span>规格</span>
              <span>数量</span>
              <span>单价</span>
              <span>金额</span>
            </div>
            <div
              class="detail-table__row"
              v-for="(item, index) in detail.details"
              :key="index"
            >
              <span>{{ item.itemName }}</span>
              <span>{{ item.specification || '-' }}</span>
              <span>{{ item.quantity }}{{ item.unit }}</span>
              <span>¥{{ item.unitPrice }}</span>
              <span class="amount">¥{{ item.totalAmount }}</span>
            </div>
          </div>
        </div>

        <!-- 审批历史 -->
        <div class="card" v-if="detail.history && detail.history.length > 0">
          <div class="section-title">审批记录</div>
          <van-steps direction="vertical" :active="detail.history.length - 1">
            <van-step v-for="(item, index) in detail.history" :key="index">
              <template #active-icon>
                <van-icon :name="item.action === 'approve' ? 'success' : 'cross'" :color="item.action === 'approve' ? '#07c160' : '#ee0a24'" />
              </template>
              <div class="history-item">
                <div class="history-item__action">
                  {{ item.action === 'approve' ? '通过' : '驳回' }}
                  <span class="history-item__time">{{ formatDateTime(item.time) }}</span>
                </div>
                <div class="history-item__operator">{{ item.operatorName }}</div>
                <div class="history-item__comment" v-if="item.comment">审批意见：{{ item.comment }}</div>
              </div>
            </van-step>
          </van-steps>
        </div>
      </van-pull-refresh>

      <!-- 审批操作区 -->
      <div class="action-bar safe-area-bottom" v-if="detail.status === 'PENDING'">
        <van-field
          v-model="comment"
          rows="2"
          autosize
          type="textarea"
          maxlength="200"
          placeholder="请输入审批意见（驳回时必填）"
          show-word-limit
          class="action-bar__input"
        />
        <div class="action-bar__buttons">
          <van-button type="danger" round @click="onProcess('reject')" :loading="processing" :disabled="processing">
            驳回
          </van-button>
          <van-button type="primary" round @click="onProcess('approve')" :loading="processing" :disabled="processing">
            通过
          </van-button>
        </div>
      </div>
    </div>

    <!-- 加载中 -->
    <div v-else-if="loading" class="loading-wrapper">
      <van-loading size="36px" vertical>加载中...</van-loading>
    </div>

    <!-- 加载失败 -->
    <div v-else class="error-wrapper">
      <div class="empty-state">
        <div class="empty-state__icon">😞</div>
        <div class="empty-state__text">加载失败</div>
        <van-button type="primary" size="small" round @click="loadDetail">重试</van-button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast, showDialog } from 'vant'
import { getApprovalDetail, processApproval } from '@/api'
import { formatDate, formatDateTime, formatAmount, getUrgencyLabel } from '@/utils/format'

const route = useRoute()
const router = useRouter()

const detail = ref(null)
const comment = ref('')
const processing = ref(false)
const loading = ref(true)
const refreshing = ref(false)

onMounted(() => {
  loadDetail()
})

async function loadDetail() {
  loading.value = true
  try {
    const { data } = await getApprovalDetail(route.params.id)
    detail.value = data
  } catch (err) {
    if (!refreshing.value) {
      showToast('加载审批详情失败')
    }
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

function onRefresh() {
  loadDetail()
}

async function onProcess(action) {
  const actionLabel = action === 'approve' ? '通过' : '驳回'

  // 驳回时强制要求填写原因
  if (action === 'reject' && !comment.value.trim()) {
    showToast('请填写驳回原因')
    return
  }

  const confirmed = await showDialog({
    title: '确认操作',
    message: `确认${actionLabel}该审批单？`,
    showCancelButton: true,
    confirmButtonText: `确认${actionLabel}`,
    cancelButtonText: '取消',
  }).catch(() => false)

  if (!confirmed) return

  processing.value = true
  try {
    await processApproval({
      orderId: detail.value.orderId,
      action,
      comment: comment.value,
      type: 'purchase',
    })

    showToast(`${actionLabel}成功`)
    setTimeout(() => {
      router.back()
    }, 1000)
  } catch (err) {
    // 错误已在拦截器中处理
  } finally {
    processing.value = false
  }
}
</script>

<style lang="scss" scoped>
.status-bar {
  padding: 20px 16px;
  color: #fff;
  text-align: center;

  &--pending { background: linear-gradient(135deg, #fa8c16, #faad14); }
  &--approved { background: linear-gradient(135deg, #52c41a, #73d13d); }
  &--rejected { background: linear-gradient(135deg, #f5222d, #ff4d4f); }

  &__text { font-size: 20px; font-weight: 600; }
  &__sub { font-size: 13px; margin-top: 4px; opacity: 0.85; }
}

.section-title {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 12px;
}

.detail-table {
  font-size: 12px;
  overflow-x: auto;

  &__header {
    display: flex; padding: 8px 0; border-bottom: 1px solid #eee;
    font-weight: 600; color: #666;
    span { flex: 1; text-align: center; }
  }
  &__row {
    display: flex; padding: 10px 0; border-bottom: 1px solid #f5f5f5;
    span { flex: 1; text-align: center; }
  }
}

.history-item {
  &__action { font-weight: 500; }
  &__time { font-size: 12px; color: #999; margin-left: 8px; font-weight: normal; }
  &__operator { font-size: 13px; color: #666; margin-top: 2px; }
  &__comment { font-size: 13px; color: #999; margin-top: 4px; }
}

.page-container.has-action-bar {
  padding-bottom: 140px;
}

.action-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: #fff;
  box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.08);
  padding: 12px 16px;
  z-index: 100;

  &__input {
    margin-bottom: 8px;
    background: #f5f5f5;
    border-radius: 8px;
  }
  &__buttons {
    display: flex;
    gap: 12px;
    .van-button { flex: 1; }
  }
}

.loading-wrapper, .error-wrapper {
  display: flex;
  justify-content: center;
  padding: 60px 0;
}
</style>
