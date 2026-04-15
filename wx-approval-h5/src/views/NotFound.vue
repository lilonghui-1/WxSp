<template>
  <div class="not-found-page">
    <div class="not-found-page__icon">😕</div>
    <div class="not-found-page__title">页面不存在</div>
    <div class="not-found-page__desc">您访问的页面不存在或已被移除</div>
    <van-button type="primary" round @click="$router.replace('/')">返回首页</van-button>
  </div>
</template>

<style lang="scss" scoped>
.not-found-page {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 20px;
  text-align: center;

  &__icon {
    font-size: 64px;
    margin-bottom: 16px;
  }
  &__title {
    font-size: 18px;
    font-weight: 600;
    color: #333;
    margin-bottom: 8px;
  }
  &__desc {
    font-size: 14px;
    color: #999;
    margin-bottom: 24px;
  }
}
</style>
