<template>
  <div class="page-container">
    <van-nav-bar title="个人中心" left-arrow @click-left="$router.back()" fixed placeholder />

    <div class="profile-header card" v-if="userStore.userInfo">
      <van-image round width="60px" height="60px" :src="userStore.userInfo.avatarUrl || defaultAvatar" fit="cover" />
      <div class="profile-header__info">
        <div class="profile-header__name">{{ userStore.userInfo.nickname }}</div>
        <div class="profile-header__dept">{{ userStore.userInfo.department }}</div>
        <van-tag :type="userStore.userInfo.role === 'approver' ? 'primary' : 'success'" size="medium">
          {{ userStore.userInfo.role === 'approver' ? '审批人' : userStore.userInfo.role === 'requester' ? '申请人' : '审批人/申请人' }}
        </van-tag>
      </div>
    </div>

    <div class="card">
      <van-cell-group :border="false">
        <van-cell title="我的申请" is-link to="/mine" icon="records" />
        <van-cell title="通知设置" is-link to="/subscribe" icon="bell" />
        <van-cell title="已审批记录" is-link to="/history" icon="passed" />
      </van-cell-group>
    </div>

    <div class="card">
      <van-cell-group :border="false">
        <van-cell title="关于" value="v1.0.0" />
      </van-cell-group>
    </div>

    <div class="logout-wrapper">
      <van-button round block plain type="danger" @click="onLogout">退出登录</van-button>
    </div>

    <van-tabbar v-model="activeTab" route>
      <van-tabbar-item to="/" icon="home-o">首页</van-tabbar-item>
      <van-tabbar-item to="/pending" icon="todo-list-o">待审批</van-tabbar-item>
      <van-tabbar-item to="/profile" icon="contact">我的</van-tabbar-item>
    </van-tabbar>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { showDialog, showToast } from 'vant'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const userStore = useUserStore()
const activeTab = ref(2)

const defaultAvatar = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgdmlld0JveD0iMCAwIDYwIDYwIj48cmVjdCB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHJ4PSIzMCIgZmlsbD0iI2U4ZThlOCIvPjx0ZXh0IHg9IjMwIiB5PSIzNSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZmlsbD0iI2JiYiIgZm9udC1zaXplPSIyNCI+8J+RpDwvdGV4dD48L3N2Zz4='

async function onLogout() {
  try {
    await showDialog({
      title: '确认退出',
      message: '退出后需要重新授权登录',
      showCancelButton: true,
    })
    userStore.logout()
    showToast('已退出')
    setTimeout(() => {
      window.location.href = '/api/v1/wechat/auth?scope=snsapi_base'
    }, 1000)
  } catch {
    // 用户取消
  }
}
</script>

<style lang="scss" scoped>
.profile-header {
  display: flex;
  align-items: center;
  gap: 16px;

  &__info {
    flex: 1;
  }
  &__name {
    font-size: 18px;
    font-weight: 600;
    color: #333;
  }
  &__dept {
    font-size: 13px;
    color: #999;
    margin-top: 4px;
    margin-bottom: 8px;
  }
}

.logout-wrapper {
  margin: 24px 16px;
}
</style>
