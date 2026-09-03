<template>
  <div class="login-container">
    <div class="login-brand">
      <div class="brand-mark">QCC</div>
      <h1>浙江省医院品管大赛平台</h1>
    </div>
    <div class="login-panel">
      <div class="login-box">
        <div class="login-header">
          <h2>账号登录</h2>
          <p>请使用手机号和密码登录</p>
        </div>
        
        <el-form
          ref="formRef"
          :model="form"
          :rules="rules"
          class="login-form"
          label-width="0"
        >
          <el-form-item prop="phone">
            <el-input
              ref="phoneInputRef"
              v-model="form.phone"
              placeholder="请输入手机号"
              size="large"
              prefix-icon="Phone"
              maxlength="11"
            />
          </el-form-item>
          
          <el-form-item prop="password">
            <el-input
              v-model="form.password"
              type="password"
              placeholder="请输入密码"
              size="large"
              prefix-icon="Lock"
              show-password
              @keyup.enter="handleLogin"
            />
          </el-form-item>

          <div class="login-options">
            <el-checkbox v-model="rememberPhone">记住账号</el-checkbox>
          </div>
          
          <el-form-item>
            <el-button
              type="primary"
              size="large"
              style="width: 100%"
              :loading="loading"
              @click="handleLogin"
            >
              登录
            </el-button>
          </el-form-item>

          <div class="login-footer">
            <el-link type="primary" @click="goToRegister">
              还没有账号？立即注册
            </el-link>
            <el-link type="info" @click="handleForgotPassword">
              忘记密码？
            </el-link>
          </div>

          <div class="login-extra">
            <el-link type="primary" underline="never" @click="showGuidePdf = true">
              报名系统操作说明
            </el-link>
          </div>
        </el-form>
      </div>
    </div>
  </div>

  <!-- 报名系统操作说明 PDF 预览弹窗 -->
  <el-dialog
    v-model="showGuidePdf"
    title="报名系统操作说明"
    width="80%"
    top="5vh"
    destroy-on-close
  >
    <template #header>
      <div style="display:flex; align-items:center; justify-content:space-between; width:100%;">
        <span style="font-size:16px; font-weight:600;">报名系统操作说明</span>
        <el-button type="primary" size="small" :icon="Download" @click="downloadGuidePdf">
          下载 PDF
        </el-button>
      </div>
    </template>
    <div class="pdf-scroll-wrap">
      <div v-if="guidePdfLoading" class="pdf-loading">加载中...</div>
      <VuePdfEmbed
        :source="guidePdfUrl"
        @loaded="guidePdfLoading = false"
        @loading-failed="guidePdfLoading = false"
      />
    </div>
  </el-dialog>

  <!-- 移动端扫码入口弹窗 -->
  <el-dialog v-model="showQrDialog" title="面谈评审专家请扫码登录" width="340px" align-center>
    <div style="display:flex; flex-direction:column; align-items:center; gap:16px; padding:8px 0;">
      <qrcode-vue :value="mobileLoginUrl" :size="220" level="H" />
      <div style="font-size:13px; color:#909399;">扫码后使用专家账号登录即可打分</div>
      <el-button size="small" @click="openFullscreen">全屏投屏</el-button>
    </div>
  </el-dialog>

  <!-- 决赛须知强制阅读弹窗 -->
  <el-dialog
    v-model="showNoticeDialog"
    title="2026年专家评审纪律及评审要求"
    width="760px"
    :show-close="false"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    align-center
  >
    <div class="notice-pdf-wrap">
      <div v-if="noticePdfLoading" class="pdf-loading">加载中...</div>
      <VuePdfEmbed
        :source="noticePdfUrl"
        @loaded="noticePdfLoading = false"
        @loading-failed="noticePdfLoading = false"
      />
    </div>
    <template #footer>
      <div class="notice-footer">
        <span class="notice-hint">请仔细阅读以上内容，阅读完毕后点击确认</span>
        <el-button type="primary" :loading="confirmingNotice" @click="handleConfirmNotice">
          我已阅读并同意遵守
        </el-button>
      </div>
    </template>
  </el-dialog>

</template>

<script setup>
import { ref, reactive, computed, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { ElMessage } from 'element-plus'
import { Download } from '@element-plus/icons-vue'
import QrcodeVue from 'qrcode.vue'
import VuePdfEmbed from 'vue-pdf-embed'
import { loginWithPassword, confirmIntegrityNotice } from '@/api/auth'
import { ensureCurrentCompetition } from '@/utils/competition'

const router = useRouter()
const userStore = useUserStore()

// 页面加载时检查token是否过期
const REMEMBER_PHONE_KEY = 'login_remembered_phone'

onMounted(() => {
  if (userStore.isLoggedIn && userStore.isTokenExpired()) {
    console.warn('⚠️ 检测到token已过期，清除登录状态')
    userStore.logout()
    ElMessage.warning('登录已过期，请重新登录')
  }
  const saved = localStorage.getItem(REMEMBER_PHONE_KEY)
  if (saved) {
    form.phone = saved
    rememberPhone.value = true
  }
  nextTick(() => phoneInputRef.value?.focus?.())
})

const formRef = ref(null)
const phoneInputRef = ref(null)
const loading = ref(false)
const rememberPhone = ref(true)

const form = reactive({
  phone: '',
  password: ''
})

const rules = {
  phone: [
    { required: true, message: '请输入手机号', trigger: 'blur' },
    { pattern: /^1[3-9]\d{9}$/, message: '手机号格式不正确', trigger: 'blur' }
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' }
  ]
}

// ── 决赛须知 ──────────────────────────────────────────────────────
const showNoticeDialog = ref(false)
const confirmingNotice = ref(false)
const noticePdfLoading = ref(true)
const noticePdfUrl = `${import.meta.env.BASE_URL}reviewer_discipline.pdf`

const handleConfirmNotice = async () => {
  confirmingNotice.value = true
  try {
    await confirmIntegrityNotice({ noticeKey: 'FINAL' })
  } catch {
    // 幂等，忽略错误
  } finally {
    confirmingNotice.value = false
  }
  showNoticeDialog.value = false
  await navigateAfterLogin(userStore.role)
}

const navigateAfterLogin = async (role) => {
  if (role === 'CONTESTANT') {
    router.push('/contestant/dashboard')
  } else if (role === 'REVIEWER') {
    router.push('/reviewer/dashboard')
  } else if (role === 'COMMITTEE_ADMIN') {
    await initializeCompetitionForAdmin()
    router.push('/committee/book-stage/registration')
  } else if (role === 'OPS') {
    router.push('/ops/institutions')
  } else {
    router.push('/dashboard')
  }
}

const handleLogin = async () => {
  try {
    await formRef.value.validate()
    loading.value = true

    const res = await loginWithPassword({ phone: form.phone, password: form.password })

    if (res.success && res.data) {
      if (rememberPhone.value) {
        localStorage.setItem(REMEMBER_PHONE_KEY, form.phone)
      } else {
        localStorage.removeItem(REMEMBER_PHONE_KEY)
      }
      userStore.setUserInfo(res.data)
      ElMessage.success('登录成功')

      const pendingKeys = res.data?.pendingIntegrityNoticeKeys || []
      if (userStore.role === 'REVIEWER' && pendingKeys.includes('FINAL')) {
        noticePdfLoading.value = true
        showNoticeDialog.value = true
      } else {
        await navigateAfterLogin(userStore.role)
      }
    } else {
      ElMessage.error(res.message || '手机号或密码错误')
    }
  } catch (error) {
    console.error('登录失败:', error)
    const message = error.response?.data?.message || error.message || '登录失败'
    ElMessage.error(message)
  } finally {
    loading.value = false
  }
}

// 为赛事管理者自动初始化当前赛事
const initializeCompetitionForAdmin = async () => {
  console.log('⏳ 正在为赛事管理者初始化赛事...')
  await ensureCurrentCompetition()
}

const goToRegister = () => {
  router.push('/register')
}

const handleForgotPassword = () => {
  ElMessage.info('密码重置功能开发中，请联系管理员')
}

// 移动端扫码二维码
const showQrDialog = ref(false)
const mobileLoginUrl = `${window.location.origin}${import.meta.env.BASE_URL}login`
const openFullscreen = () => {
  window.open(`${import.meta.env.BASE_URL}mobile-qr`, '_blank')
}

// 报名系统操作说明 PDF
const showGuidePdf = ref(false)
const guidePdfLoading = ref(true)
const guidePdfUrl = `${import.meta.env.BASE_URL}registration_guide.pdf`
const downloadGuidePdf = () => {
  const a = document.createElement('a')
  a.href = guidePdfUrl
  a.download = '报名系统操作说明.pdf'
  a.click()
}
</script>

<style scoped lang="scss">
.login-container {
  display: flex;
  min-height: 100vh;
  background: var(--color-bg-page);

  .login-brand {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 64px 56px;
    background: linear-gradient(160deg, var(--color-primary) 0%, var(--color-hover) 100%);
    color: #fff;

    .brand-mark {
      width: 56px;
      height: 56px;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.16);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      font-weight: 700;
      letter-spacing: 1px;
      margin-bottom: 24px;
    }

    h1 {
      font-size: 28px;
      font-weight: 700;
      color: #fff;
      margin: 0;
      line-height: 1.3;
    }
  }

  .login-panel {
    width: 520px;
    max-width: 100%;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 48px 56px;
    background: var(--color-bg-card);
  }

  .login-box {
    width: 100%;

    .login-header {
      margin-bottom: 32px;

      h2 {
        font-size: 20px;
        font-weight: 700;
        color: var(--color-text-primary);
        margin: 0 0 8px;
      }

      p {
        margin: 0;
        font-size: 13px;
        color: var(--color-text-secondary);
      }
    }

    .login-options {
      margin: -8px 0 16px;
    }

    .login-form {
      .login-footer {
        display: flex;
        justify-content: space-between;
        margin-top: 8px;
      }
      .login-extra {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        margin-top: 16px;
      }
    }
  }

}

.pdf-scroll-wrap {
  max-height: 72vh;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  border: 1px solid #ebeef5;
  border-radius: 4px;
}

.pdf-loading {
  text-align: center;
  padding: 40px 0;
  color: #909399;
  font-size: 14px;
}

@media (max-width: 900px) {
  .login-container {
    flex-direction: column;

    .login-brand {
      padding: 32px 24px;
      min-height: 180px;

      h1 {
        font-size: 20px;
      }
    }

    .login-panel {
      width: 100%;
      padding: 32px 24px 24px;
    }
  }
}

.notice-pdf-wrap {
  max-height: 480px;
  overflow-y: auto;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  background: #f5f5f5;
  padding: 8px;

  .pdf-loading {
    text-align: center;
    padding: 40px 0;
    color: #909399;
    font-size: 14px;
  }
}

.notice-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;

  .notice-hint {
    font-size: 13px;
    color: #909399;
  }
}
</style>
