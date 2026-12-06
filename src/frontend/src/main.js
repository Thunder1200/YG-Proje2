import { createApp } from 'vue';
import App from './App.vue';
import router from './router.js';
import { setUnauthorizedHandler } from './api.js';
import { authState, clearSession } from './auth.js';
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

const app = createApp(App).use(router);
router.isReady().then(() => app.mount('#app'));

