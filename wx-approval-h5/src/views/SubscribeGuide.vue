<template>
  <div class="page-container">
    <van-nav-bar title="通知设置" left-arrow @click-left="$router.back()" fixed placeholder />

    <div class="card">
      <div class="section-title">审批通知</div>
      <div class="notify-desc">
        开启通知后，当有新的审批待办或审批结果时，您将第一时间收到微信消息提醒。
      </div>

      <div class="notify-guide">
        <div class="notify-guide__step">
          <div class="notify-guide__num">1</div>
          <div class="notify-guide__text">点击下方按钮，授权接收审批通知</div>
        </div>
        <div class="notify-guide__step">
          <div class="notify-guide__num">2</div>
          <div class="notify-guide__text">授权成功后，审批消息将通过微信服务通知推送</div>
        </div>
      </div>

      <!-- 微信订阅通知开放标签（需在微信环境中使用） -->
      <div class="subscribe-btn-wrapper" v-if="isWxEnv">
        <wx-open-subscribe
          :template="templateIds"
          @success="onSubscribeSuccess"
          @fail="onSubscribeFail"
          id="subscribe-btn"
        >
          <template #style>
            <style>
              .subscribe-btn {
                width: 100%;
                padding: 12px;
                background: linear-gradient(135deg, #1989fa, #07c160);
                color: #fff;
                border: none;
                border-radius: 24px;
                font-size: 16px;
                font-weight: 500;
                cursor: pointer;
              }
            </style>
          </template>
          <template #default>
            <button class="subscribe-btn">开启审批通知</button>
          </template>
        </wx-open-subscribe>
      </div>

      <div v-else class="subscribe-btn-wrapper">
        <van-button round block type="primary" disabled>
          请在微信中打开
        </van-button>
      </div>
    </div>

    <div class="card">
      <div class="section-title">通知状态</div>
      <van-cell title="新审批待办" label="有新的审批需要您处理时通知">
        <template #right-icon>
          <van-tag :type="subscribed ? 'success' : 'default'">
            {{ subscribed ? '已开启' : '未开启' }}
          </van-tag>
        </template>
      </van-cell>
      <van-cell title="审批结果" label="您提交的审批有结果时通知">
        <template #right-icon>
          <van-tag :type="subscribed ? 'success' : 'default'">
            {{ subscribed ? '已开启' : '未开启' }}
          </van-tag>
        </template>
      </van-cell>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { showToast } from 'vant'
import { recordSubscribe } from '@/api'
import { isWechat } from '@/composables/useWxSdk'

const isWxEnv = isWechat()
const subscribed = ref(false)

// TODO: 替换为实际申请的模板ID
const templateIds = 'your_template_id_1,your_template_id_2'

onMounted(() => {
  // 检查订阅状态
  checkSubscribeStatus()
})

function checkSubscribeStatus() {
  // TODO: 从后端查询当前用户的订阅状态
}

function onSubscribeSuccess(e) {
  console.log('订阅成功:', e)
  subscribed.value = true
  showToast('通知已开启')

  // 记录订阅回调
  try {
    const detail = e.detail || {}
    recordSubscribe({
      openid: '', // 从用户信息获取
      template_id: detail.templateId || '',
      action: 'confirm',
      scene: 1001,
    })
  } catch (err) {
    console.error('记录订阅失败:', err)
  }
}

function onSubscribeFail(e) {
  console.log('订阅失败:', e)
  if (e.detail && e.detail.errMsg && e.detail.errMsg.indexOf('cancel') === -1) {
    showToast('订阅失败，请重试')
  }
}
</script>

<style lang="scss" scoped>
.notify-desc {
  font-size: 13px;
  color: #666;
  line-height: 1.6;
  margin-bottom: 16px;
}

.notify-guide {
  margin-bottom: 20px;

  &__step {
    display: flex;
    align-items: flex-start;
    margin-bottom: 12px;
  }
  &__num {
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #1989fa;
    color: #fff;
    text-align: center;
    line-height: 20px;
    font-size: 12px;
    margin-right: 10px;
    flex-shrink: 0;
  }
  &__text {
    font-size: 13px;
    color: #666;
    line-height: 20px;
  }
}

.subscribe-btn-wrapper {
  margin-top: 16px;
}
</style>
