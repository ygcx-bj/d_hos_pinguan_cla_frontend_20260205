<template>
  <div class="sso-page">正在登录品管大赛...</div>
</template>

<script setup>
import { onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { ssoExchange } from '@/api/auth'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

onMounted(async () => {
  const ticket = route.query.ticket
  if (!ticket) {
    ElMessage.error('缺少登录凭证')
    router.replace('/login')
    return
  }
  try {
    const res = await ssoExchange(ticket)
    if (!res.success || !res.data) {
      throw new Error(res.message || '统一认证登录失败')
    }
    userStore.setUserInfo(res.data)
    router.replace('/dashboard')
  } catch (e) {
    ElMessage.error(e.message || '统一认证登录失败')
    router.replace('/login')
  }
})
</script>

<style scoped>
.sso-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666;
}
</style>
