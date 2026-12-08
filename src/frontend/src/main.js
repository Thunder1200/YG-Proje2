import { createApp } from 'vue';
import App from './App.vue';
import router from './router.js';
import { setUnauthorizedHandler } from './api.js';
import { authState, clearSession, homeRouteForRole } from './auth.js';
import { resetStudentModalState } from './studentModal.js';
import { notify } from './toast.js';
import './style.css';

let handlingUnauthorized = false;

setUnauthorizedHandler(() => {
  if (handlingUnauthorized || !authState.token) return;
  handlingUnauthorized = true;
  clearSession();
  if (router.currentRoute.value.path !== '/login') {
    notify('Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.', 'error');
    router
      .replace({
        path: '/login',
        query:
          router.currentRoute.value.fullPath && router.currentRoute.value.fullPath !== '/'
            ? { redirect: router.currentRoute.value.fullPath }
            : undefined,
      })
      .finally(() => {
        handlingUnauthorized = false;
      });
  } else {
    handlingUnauthorized = false;
  }
});

window.addEventListener('storage', (event) => {
  if (event.key !== null && event.key !== 'yg_auth_token' && event.key !== 'yg_auth_user') return;
  const nextToken = localStorage.getItem('yg_auth_token') || '';
  let nextUser = null;
  try {
    const raw = localStorage.getItem('yg_auth_user');
    nextUser = raw ? JSON.parse(raw) : null;
  } catch {
    nextUser = null;
  }

  if (!nextToken || !nextUser?.role) {
    if (authState.token || authState.user) {
      clearSession();
      if (router.currentRoute.value.path !== '/login') {
        router.replace('/login');
      }
    }
    return;
  }

  const userChanged =
    String(authState.user?.id || '') !== String(nextUser.id || '') ||
    authState.user?.role !== nextUser.role;
  authState.token = nextToken;
  authState.user = nextUser;
  authState.initialized = true;

  if (userChanged) {
    resetStudentModalState();
    const allowedRoles = router.currentRoute.value.meta?.roles;
    if (
      router.currentRoute.value.path === '/login' ||
      (Array.isArray(allowedRoles) && !allowedRoles.includes(nextUser.role))
    ) {
      router.replace(homeRouteForRole(nextUser.role));
    } else {
      router.replace(homeRouteForRole(nextUser.role));
    }
  }
});

const app = createApp(App).use(router);
router.isReady().then(() => app.mount('#app'));

