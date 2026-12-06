<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { api } from '../api.js';
import { login, homeRouteForRole } from '../auth.js';
import { notify } from '../toast.js';

const router = useRouter();
const route = useRoute();

const ROLES = [
  {
    key: 'student',
    label: 'Öğrenci',
    desc: 'Yetkinlik analizi ve staj kayıtları',
    placeholder: 'ogrenci01@example.com veya 20260101',
    idLabel: 'E-posta, Kullanıcı Adı veya Öğrenci No',
    demoIdentifier: 'ogrenci01@example.com',
    demoPassword: 'Ogrenci123!',
  },
  {
    key: 'advisor',
    label: 'Koordinatör',
    desc: 'Raporlar, öğrenci takibi ve ekleme',
    placeholder: 'danisman01@example.com',
    idLabel: 'E-posta veya Kullanıcı Adı',
    demoIdentifier: 'danisman01@example.com',
    demoPassword: 'Danisman123!',
  },
  {
    key: 'admin',
    label: 'Admin',
    desc: 'Firma, pozisyon, yetkinlik ve öğrenci',
    placeholder: 'admin01@example.com',
    idLabel: 'E-posta veya Kullanıcı Adı',
    demoIdentifier: 'admin01@example.com',
    demoPassword: 'Admin123!',
  },
];

const selectedRole = ref('student');
const form = reactive({ identifier: '', password: '' });
const showPassword = ref(false);
const loading = ref(false);
const errorMsg = ref('');
const dbStatus = ref('checking');

const activeRoleMeta = computed(
  () => ROLES.find((r) => r.key === selectedRole.value) || ROLES[0]
);

onMounted(async () => {
  try {
    const res = await api.get('/api/health');
    dbStatus.value = res?.database === 'connected' ? 'ok' : 'error';
  } catch {
    dbStatus.value = 'error';
  }
});

function selectRole(roleKey) {
  selectedRole.value = roleKey;
  errorMsg.value = '';
}

function fillDemo(roleMeta) {
  selectedRole.value = roleMeta.key;
  form.identifier = roleMeta.demoIdentifier;
  form.password = roleMeta.demoPassword;
  errorMsg.value = '';
}

async function submit() {
  errorMsg.value = '';
  const identifier = form.identifier.trim();
  const password = form.password.trim();

  if (!identifier || !password) {
    errorMsg.value = 'Lütfen kullanıcı bilgisi ve şifre alanlarını doldurun.';
    return;
  }

  loading.value = true;
  try {
    const user = await login({
      identifier,
      password,
      role: selectedRole.value,
    });
    notify(`Hoş geldiniz, ${user.full_name}.`);
    const redirectPath = typeof route.query.redirect === 'string' ? route.query.redirect : '';
    let resolved = homeRouteForRole(user.role);
    if (redirectPath.startsWith('/') && !redirectPath.startsWith('//') && redirectPath !== '/login') {
      const targetRoute = router.resolve(redirectPath);
      const allowedRoles = targetRoute?.meta?.roles;
      if (!Array.isArray(allowedRoles) || allowedRoles.includes(user.role)) {
        resolved = redirectPath;
      }
    }
    await router.replace(resolved);
  } catch (err) {
    errorMsg.value = err?.message || 'Giriş yapılamadı.';
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="auth-page">
    <div class="auth-shell">
      <div class="auth-brand">
        <img
          src="/assets/images/brand-logo.png"
          alt="Staj ve Sektör Yetkinlik Haritası"
          class="brand-logo auth-logo"
        />
        <div>
          <h1>Staj ve Sektör Yetkinlik Haritası</h1>
          <p>Rol bazlı oturum açarak çalışma alanınıza devam edin.</p>
        </div>
        <span :class="['topbar-pill', dbStatus]" style="margin-left:auto">
          {{
            dbStatus === 'ok'
              ? 'PostgreSQL · Bağlı'
              : dbStatus === 'error'
                ? 'Sunucu Bağlantısı Yok'
                : 'Bağlantı kontrol ediliyor...'
          }}
        </span>
      </div>

      <div class="card auth-card">
        <div class="role-tabs" role="tablist" aria-label="Kullanıcı rolü seçimi">
          <button
            v-for="r in ROLES"
            :key="r.key"
            type="button"
            role="tab"
            :aria-selected="selectedRole === r.key"
            :class="['role-tab', { active: selectedRole === r.key }]"
            @click="selectRole(r.key)"
          >
            <span class="role-tab-head">
              <svg v-if="r.key === 'student'" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c0 2 3 3 6 3s6-1 6-3v-5"/></svg>
              <svg v-else-if="r.key === 'advisor'" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/></svg>
              <svg v-else aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              <strong>{{ r.label }}</strong>
            </span>
            <span class="role-tab-desc">{{ r.desc }}</span>
          </button>
        </div>

        <form class="auth-form" @submit.prevent="submit" novalidate>
          <label>
            {{ activeRoleMeta.idLabel }}
            <input
              v-model="form.identifier"
              type="text"
              autocomplete="username"
              :placeholder="activeRoleMeta.placeholder"
              :disabled="loading"
            />
          </label>

          <label>
            Şifre
            <div class="password-field">
              <input
                v-model="form.password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                placeholder="••••••••"
                :disabled="loading"
              />
              <button
                type="button"
                class="secondary password-toggle"
                :aria-label="showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'"
                @click="showPassword = !showPassword"
              >
                {{ showPassword ? 'Gizle' : 'Göster' }}
              </button>
            </div>
          </label>

          <div v-if="errorMsg" class="auth-error" role="alert">
            {{ errorMsg }}
          </div>

          <button type="submit" class="auth-submit" :disabled="loading">
            {{ loading ? 'Giriş yapılıyor...' : `${activeRoleMeta.label} Olarak Giriş Yap` }}
          </button>
        </form>
      </div>

      <div class="card demo-card">
        <div class="demo-header">
          <h3>Örnek Hesaplar</h3>
        </div>
        <div class="demo-grid">
          <div
            v-for="r in ROLES"
            :key="r.key"
            :class="['demo-item', { selected: selectedRole === r.key }]"
          >
            <div class="demo-item-top">
              <span class="badge">{{ r.label }}</span>
              <button type="button" class="secondary btn-sm" @click="fillDemo(r)">
                Doldur
              </button>
            </div>
            <div class="demo-creds">
              <code>{{ r.demoIdentifier }}</code>
              <code>{{ r.demoPassword }}</code>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
