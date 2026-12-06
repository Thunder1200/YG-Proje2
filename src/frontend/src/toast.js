import { reactive } from 'vue';

export const toastState = reactive({ message: '', type: 'success' });
let timer;

export function notify(message, type = 'success') {
  toastState.message = message;
  toastState.type = type;
  clearTimeout(timer);
  timer = setTimeout(() => (toastState.message = ''), 4000);
}

export function clearToast() {
  clearTimeout(timer);
  toastState.message = '';
}

export const notifyError = (e) => {
  if (e?.handledAuth) return;
  notify(e?.message || String(e), 'error');
};
