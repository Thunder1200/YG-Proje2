import { reactive, computed } from 'vue';
import { api } from './api.js';
import { resetStudentModalState } from './studentModal.js';

const TOKEN_KEY = 'yg_auth_token';
const USER_KEY = 'yg_auth_user';

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export const authState = reactive({
  token: localStorage.getItem(TOKEN_KEY) || '',
  user: readStoredUser(),
  initialized: false,
});

export const isAuthenticated = computed(() => Boolean(authState.token && authState.user?.role));
export const currentUser = computed(() => authState.user);
export const currentRole = computed(() => authState.user?.role || '');

const ROLE_LABELS = {
  student: 'Öğrenci',
  advisor: 'Koordinatör',
  admin: 'Admin',
};

export function roleLabel(role) {
  return ROLE_LABELS[role] || role || '-';
}

export function homeRouteForRole(role) {
  if (role === 'student') return '/ogrenci/kiyasla';
  if (role === 'advisor') return '/koordinator/raporlar';
  if (role === 'admin') return '/firma/firmalar';
  return '/login';
}

function setSession(token, user) {
  authState.token = token;
  authState.user = user;
  authState.initialized = true;
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  localStorage.removeItem('studentId');
}

export function clearSession() {
  authState.token = '';
  authState.user = null;
  authState.initialized = true;
  resetStudentModalState();
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem('studentId');
}

let initPromise = null;

/**
 * Uygulama açılışında mevcut JWT token'ı /api/auth/me ile doğrular.
 * Token geçersiz veya süresi dolmuşsa oturumu temizler.
 */
export async function initAuth() {
  if (authState.initialized) return authState.user;
  if (initPromise) return initPromise;

  if (!authState.token) {
    clearSession();
    return null;
  }

  initPromise = (async () => {
    try {
      const res = await api.get('/api/auth/me');
      const user = res?.user || res?.data;
      if (!user || !user.role) {
        clearSession();
        return null;
      }
      authState.user = user;
      authState.initialized = true;
      localStorage.setItem(USER_KEY, JSON.stringify(user));
      return user;
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        clearSession();
        return null;
      }
      // Ağ / sunucu geçici olarak kapalıysa mevcut kullanıcıyı koru, ama doğrulamayı kalıcı kilitleme
      return authState.user;
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

export async function login({ identifier, password, role }) {
  const res = await api.post('/api/auth/login', { identifier, password, role });
  const token = res?.token || res?.data?.token;
  const user = res?.user || res?.data?.user;
  if (!token || !user) {
    throw new Error('Sunucudan geçerli oturum bilgisi alınamadı.');
  }
  setSession(token, user);
  return user;
}

export function logout() {
  clearSession();
}
