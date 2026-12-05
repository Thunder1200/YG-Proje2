import { createApp } from 'vue';
import App from './App.vue';
import router from './router.js';
import { setUnauthorizedHandler } from './api.js';
import { clearSession } from './auth.js';
import { notify } from './toast.js';
import './style.css';

setUnauthorizedHandler(() => {
  clearSession();
  if (router.currentRoute.value.path !== '/login') {
    notify('Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.', 'error');
    router.replace('/login');
  }
});

createApp(App).use(router).mount('#app');

