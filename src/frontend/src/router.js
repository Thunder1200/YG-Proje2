import { createRouter, createWebHistory } from 'vue-router';
import { authState, homeRouteForRole, initAuth, isAuthenticated } from './auth.js';
import { notify } from './toast.js';
import LoginView from './views/LoginView.vue';
import RolesView from './views/RolesView.vue';
import InternshipsView from './views/InternshipsView.vue';
import SkillsView from './views/SkillsView.vue';
import CompaniesView from './views/CompaniesView.vue';
import GapView from './views/GapView.vue';
import ReportsView from './views/ReportsView.vue';
import ExploreView from './views/ExploreView.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      component: LoginView,
      meta: { public: true, title: 'Giriş Yap' },
    },
    {
      path: '/',
      redirect: () =>
        isAuthenticated.value ? homeRouteForRole(authState.user.role) : '/login',
    },
    // Öğrenci (ve Raporlar üzerinden inceleme için Danışman / Admin)
    {
      path: '/ogrenci/kiyasla',
      component: GapView,
      meta: {
        section: 'Öğrenci',
        title: 'Pozisyonla Kıyasla',
        roles: ['student', 'advisor', 'admin'],
      },
    },
    {
      path: '/ogrenci/pozisyonlar',
      component: RolesView,
      props: { mode: 'browse' },
      meta: {
        section: 'Öğrenci',
        title: 'Pozisyonları Keşfet',
        roles: ['student'],
      },
    },
    {
      path: '/ogrenci/stajlar',
      component: InternshipsView,
      props: { mode: 'student' },
      meta: {
        section: 'Öğrenci',
        title: 'Staj Kayıtlarım',
        roles: ['student'],
      },
    },
    // Admin (Katalog)
    {
      path: '/firma/firmalar',
      component: CompaniesView,
      meta: {
        section: 'Admin (Katalog)',
        title: 'Firmalar',
        roles: ['admin'],
      },
    },
    {
      path: '/firma/pozisyonlar',
      component: RolesView,
      props: { mode: 'manage' },
      meta: {
        section: 'Admin (Katalog)',
        title: 'Pozisyonlar',
        roles: ['admin'],
      },
    },
    {
      path: '/firma/yetkinlikler',
      component: SkillsView,
      meta: {
        section: 'Admin (Katalog)',
        title: 'Yetkinlik Sözlüğü',
        roles: ['admin'],
      },
    },
    // Danışman / Koordinatör (ve Admin)
    {
      path: '/koordinator/raporlar',
      component: ReportsView,
      meta: {
        section: 'Danışman / Koordinatör',
        title: 'Raporlar',
        roles: ['advisor', 'admin'],
        hasPageAddStudent: true,
      },
    },
    {
      path: '/koordinator/stajlar',
      component: InternshipsView,
      props: { mode: 'all' },
      meta: {
        section: 'Danışman / Koordinatör',
        title: 'Tüm Stajlar',
        roles: ['advisor', 'admin'],
        hasPageAddStudent: true,
      },
    },
    // Çoklu tablo sorgu & filtreleme (JOIN)
    {
      path: '/kesfet/sorgular',
      component: ExploreView,
      meta: {
        section: 'Danışman / Koordinatör',
        title: 'Çoklu Filtreleme (JOIN)',
        roles: ['advisor', 'admin'],
      },
    },
    // Bilinmeyen yollar için kullanıcının ana ekranına veya girişe yönlendir
    {
      path: '/:pathMatch(.*)*',
      redirect: () =>
        isAuthenticated.value ? homeRouteForRole(authState.user.role) : '/login',
    },
  ],
});

router.beforeEach(async (to) => {
  await initAuth();

  if (to.meta?.public) {
    if (isAuthenticated.value) {
      return homeRouteForRole(authState.user.role);
    }
    return true;
  }

  if (!isAuthenticated.value) {
    return { path: '/login', query: { redirect: to.fullPath } };
  }

  const allowedRoles = to.meta?.roles;
  if (Array.isArray(allowedRoles) && !allowedRoles.includes(authState.user.role)) {
    notify('Bu sayfaya erişim yetkiniz bulunmamaktadır.', 'error');
    return homeRouteForRole(authState.user.role);
  }

  return true;
});

router.afterEach((to) => {
  document.title = to.meta?.title
    ? `${to.meta.title} · Staj ve Sektör Yetkinlik Haritası`
    : 'Staj ve Sektör Yetkinlik Haritası';
});

export default router;
