import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getUserInfo } from '@/api'

export const useUserStore = defineStore('user', () => {
  const userInfo = ref(null)
  const isLoggedIn = ref(false)

  async function fetchUserInfo() {
    try {
      const { data } = await getUserInfo()
      userInfo.value = data
      isLoggedIn.value = true
      return data
    } catch (err) {
      isLoggedIn.value = false
      throw err
    }
  }

  function logout() {
    userInfo.value = null
    isLoggedIn.value = false
    localStorage.removeItem('wx_token')
  }

  return {
    userInfo,
    isLoggedIn,
    fetchUserInfo,
    logout,
  }
})
