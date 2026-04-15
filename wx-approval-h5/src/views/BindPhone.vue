<template>
  <div class="page-container bind-page">
    <div class="bind-header">
      <div class="bind-header__icon">🔐</div>
      <div class="bind-header__title">绑定手机号</div>
      <div class="bind-header__desc">为了验证您的审批权限，请绑定ERP系统注册的手机号</div>
    </div>

    <div class="card">
      <van-form @submit="onBind" ref="formRef">
        <van-cell-group inset>
          <van-field
            v-model="form.phone"
            name="phone"
            label="手机号"
            placeholder="请输入手机号"
            type="tel"
            maxlength="11"
            :rules="[
              { required: true, message: '请输入手机号' },
              { pattern: /^1\d{10}$/, message: '手机号格式不正确' },
            ]"
          />
          <van-field
            v-model="form.code"
            name="code"
            label="验证码"
            placeholder="请输入验证码"
            type="digit"
            maxlength="6"
            :rules="[
              { required: true, message: '请输入验证码' },
              { pattern: /^\d{6}$/, message: '验证码为6位数字' },
            ]"
          >
            <template #button>
              <van-button
                size="small"
                type="primary"
                :disabled="countdown > 0"
                @click="onSendCode"
                :loading="sendingCode"
              >
                {{ countdown > 0 ? `${countdown}s后重发` : '获取验证码' }}
              </van-button>
            </template>
          </van-field>
        </van-cell-group>

        <div class="bind-submit">
          <van-button round block type="primary" native-type="submit" :loading="binding">
            绑定并登录
          </van-button>
        </div>
      </van-form>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, onUnmounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { showToast, showDialog } from 'vant'
import { sendSms, bindPhone } from '@/api'

const router = useRouter()
const route = useRoute()

const form = reactive({
  phone: '',
  code: '',
})

const sendingCode = ref(false)
const binding = ref(false)
const countdown = ref(0)
let countdownTimer = null

// 安全解码URL参数
function safeDecode(str) {
  if (!str) return ''
  try { return decodeURIComponent(str) } catch { return str }
}

// 从URL参数获取微信授权信息
const openid = route.query.openid || ''
const unionid = route.query.unionid || ''
const nickname = safeDecode(route.query.nickname)
const avatar = safeDecode(route.query.avatar)

onMounted(() => {
  if (!openid) {
    showDialog({
      title: '提示',
      message: '授权信息缺失，请重新进入',
    }).then(() => {
      window.location.href = '/api/v1/wechat/auth?scope=snsapi_base'
    })
  }
})

// 组件卸载时清除定时器
onUnmounted(() => {
  if (countdownTimer) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
})

async function onSendCode() {
  if (!form.phone || !/^1\d{10}$/.test(form.phone)) {
    showToast('请输入正确的手机号')
    return
  }

  sendingCode.value = true
  try {
    await sendSms(form.phone)
    showToast('验证码已发送')
    startCountdown()
  } catch (err) {
    // 错误已在拦截器中处理
  } finally {
    sendingCode.value = false
  }
}

function startCountdown() {
  countdown.value = 60
  countdownTimer = setInterval(() => {
    countdown.value--
    if (countdown.value <= 0) {
      clearInterval(countdownTimer)
    }
  }, 1000)
}

async function onBind() {
  binding.value = true
  try {
    const { data } = await bindPhone({
      phone: form.phone,
      code: form.code,
      openid,
      unionid,
      nickname,
      avatarUrl: avatar,
    })

    // 保存Token
    if (data.token) {
      localStorage.setItem('wx_token', data.token)
    }

    showToast('绑定成功')
    setTimeout(() => {
      router.replace('/')
    }, 1000)
  } catch (err) {
    // 错误已在拦截器中处理
  } finally {
    binding.value = false
  }
}
</script>

<style lang="scss" scoped>
.bind-page {
  background: linear-gradient(180deg, #1989fa 0%, #f5f5f5 30%);
}

.bind-header {
  text-align: center;
  padding: 40px 20px 30px;
  color: #fff;

  &__icon {
    font-size: 48px;
    margin-bottom: 12px;
  }
  &__title {
    font-size: 20px;
    font-weight: 600;
  }
  &__desc {
    font-size: 13px;
    margin-top: 8px;
    opacity: 0.85;
  }
}

.bind-submit {
  margin: 24px 16px;
}
</style>
