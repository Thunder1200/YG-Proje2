<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from './api.js';
import { authState, currentRole, isAuthenticated, logout, roleLabel } from './auth.js';
import { closeAddStudentModal, isAddStudentOpen, openAddStudentModal } from './studentModal.js';
import AddStudentModal from './components/AddStudentModal.vue';
import { userAvatar } from './lib.js';
import { notify, toastState, clearToast } from './toast.js';

const route = useRoute();
const router = useRouter();
const dbStatus = ref('checking'); // checking | ok | error

const showShell = computed(() => authState.initialized && isAuthenticated.value && !route.meta?.public);
const isStudent = computed(() => currentRole.value === 'student');
const isAdmin = computed(() => currentRole.value === 'admin');
const isStaff = computed(() => currentRole.value === 'advisor' || currentRole.value === 'admin');

function handleLogout() {
  closeAddStudentModal();
  logout();
  notify('Oturum kapatıldı.');
  router.replace('/login');
}

async function checkHealth() {
  try {
    const res = await api.get('/api/health');
    dbStatus.value = res?.database === 'connected' ? 'ok' : 'error';
  } catch {
    dbStatus.value = 'error';
  }
}

watch(showShell, (visible) => {
  if (visible) checkHealth();
  else closeAddStudentModal();
});

onMounted(() => {
  if (showShell.value) checkHealth();
});
</script>

<template>
  <template v-if="showShell">
    <div class="layout">
      <nav class="sidebar" aria-label="Ana menü">
        <div class="sidebar-brand">
          <img
            src="/assets/images/brand-logo.png"
            alt="Staj ve Sektör Yetkinlik Haritası"
            class="brand-logo"
          />
          <h1>Staj ve Sektör<br />Yetkinlik Haritası</h1>
        </div>

        <template v-if="isStudent">
          <h2>Öğrenci</h2>
          <router-link to="/ogrenci/kiyasla">
            <svg class="nav-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>
            Pozisyonla Kıyasla
          </router-link>
          <router-link to="/ogrenci/pozisyonlar">
            <svg class="nav-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>
            Pozisyonları Keşfet
          </router-link>
          <router-link to="/ogrenci/stajlar">
            <svg class="nav-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
            Staj Kayıtlarım
          </router-link>
        </template>

        <template v-if="isAdmin">
          <h2>Admin (Katalog)</h2>
          <router-link to="/firma/firmalar">
            <svg class="nav-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4"/><path d="M9 9v.01M9 12v.01M9 15v.01M9 18v.01"/></svg>
            Firmalar
          </router-link>
          <router-link to="/firma/pozisyonlar">
            <svg class="nav-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 9 4.5-9 4.5-9-4.5Z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 16.5 9 4.5 9-4.5"/></svg>
            Pozisyonlar
          </router-link>
          <router-link to="/firma/yetkinlikler">
            <svg class="nav-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2H2v10l9.29 9.29a1 1 0 0 0 1.41 0l6.59-6.59a1 1 0 0 0 0-1.41Z"/><circle cx="7" cy="7" r="1.5"/></svg>
            Yetkinlik Sözlüğü
          </router-link>
        </template>

        <template v-if="isStaff">
          <h2>Danışman / Koordinatör</h2>
          <router-link to="/koordinator/raporlar">
            <svg class="nav-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/></svg>
            Raporlar
          </router-link>
          <router-link to="/koordinator/stajlar">
            <svg class="nav-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12h6M9 16h6"/></svg>
            Tüm Stajlar
          </router-link>
          <router-link to="/kesfet/sorgular">
            <svg class="nav-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
            Çoklu Filtreleme (JOIN)
          </router-link>
        </template>

        <div class="sidebar-footer">
          <div class="sidebar-user">
            <img
              :src="userAvatar()"
              :alt="authState.user?.full_name || 'Kullanıcı'"
              class="entity-avatar"
              @error="(e) => (e.target.style.display = 'none')"
            />
            <div class="sidebar-user-meta">
              <div class="sidebar-user-name">{{ authState.user?.full_name }}</div>
              <div class="sidebar-user-role">{{ roleLabel(currentRole) }}</div>
            </div>
          </div>
          <button type="button" class="sidebar-logout" @click="handleLogout">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
            Çıkış Yap
          </button>
        </div>
      </nav>
      <div class="main-shell">
        <header class="topbar">
          <div class="topbar-crumb">
            <span>{{ route.meta?.section || 'YG-Proje2' }}</span>
            <span>/</span>
            <strong>{{ route.meta?.title || 'Staj ve Sektör Yetkinlik Haritası' }}</strong>
          </div>
          <div class="topbar-actions">
            <button
              v-if="isStaff && !route.meta?.hasPageAddStudent"
              type="button"
              class="btn-sm"
              @click="openAddStudentModal"
            >
              + Yeni Öğrenci Ekle
            </button>
            <span class="badge">{{ roleLabel(currentRole) }}</span>
            <span :class="['topbar-pill', dbStatus]">
              {{
                dbStatus === 'ok'
                  ? 'PostgreSQL · Bağlı'
                  : dbStatus === 'error'
                    ? 'Sunucu Bağlantısı Yok'
                    : 'Bağlantı kontrol ediliyor...'
              }}
            </span>
            <button type="button" class="secondary btn-sm" @click="handleLogout">Çıkış Yap</button>
          </div>
        </header>
        <main>
          <div class="page-container">
            <router-view />
          </div>
        </main>
      </div>
    </div>
    <AddStudentModal v-if="isStaff" :open="isAddStudentOpen" />
  </template>
  <template v-else>
    <router-view />
  </template>

  <div
    v-if="toastState.message"
    :class="['toast', toastState.type]"
    role="status"
    aria-live="polite"
  >
    <span>{{ toastState.message }}</span>
    <button type="button" class="toast-close" aria-label="Bildirimi kapat" @click="clearToast">&times;</button>
  </div>
</template>
