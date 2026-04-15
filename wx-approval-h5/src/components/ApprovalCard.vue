<template>
  <div class="approval-card" @click="$emit('click')">
    <div class="approval-card__header">
      <div class="approval-card__title">
        <span class="approval-card__type">{{ data.typeName }}</span>
        <span :class="getStatusClass(data.status)">{{ data.statusName }}</span>
        <span
          v-if="data.urgency && data.urgency !== 'normal'"
          :class="getUrgencyClass(data.urgency)"
        >{{ getUrgencyLabel(data.urgency) }}</span>
      </div>
      <div class="approval-card__no">{{ data.orderNo }}</div>
    </div>

    <div class="approval-card__body">
      <div class="approval-card__desc">{{ data.description || '-' }}</div>
      <div class="approval-card__info">
        <span>申请人：{{ data.requesterName }}</span>
        <span>{{ data.requesterDept }}</span>
      </div>
    </div>

    <div class="approval-card__footer">
      <div class="approval-card__amount">
        ¥{{ formatAmount(data.amount) }}
      </div>
      <div class="approval-card__date">{{ formatShortDate(data.requestDate) }}</div>
    </div>
  </div>
</template>

<script setup>
import { formatAmount, formatShortDate, getStatusClass, getUrgencyClass, getUrgencyLabel } from '@/utils/format'

defineProps({
  data: { type: Object, required: true },
})

defineEmits(['click'])
</script>

<style lang="scss" scoped>
.approval-card {
  background: #fff;
  border-radius: 8px;
  padding: 14px 16px;
  margin: 0 12px 10px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.05);
  transition: opacity 0.15s;

  &:active {
    opacity: 0.7;
  }

  &__header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
  }
  &__title {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  &__type {
    font-size: 14px;
    font-weight: 600;
    color: #333;
  }
  &__no {
    font-size: 12px;
    color: #999;
  }
  &__body {
    margin-bottom: 8px;
  }
  &__desc {
    font-size: 13px;
    color: #666;
    margin-bottom: 4px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  &__info {
    font-size: 12px;
    color: #999;
    display: flex;
    gap: 12px;
  }
  &__footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-top: 8px;
    border-top: 1px solid #f5f5f5;
  }
  &__amount {
    font-size: 16px;
    font-weight: 600;
    color: #ff6034;
  }
  &__date {
    font-size: 12px;
    color: #999;
  }
}
</style>
