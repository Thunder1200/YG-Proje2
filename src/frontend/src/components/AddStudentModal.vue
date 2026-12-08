<script setup>
import { reactive, ref, watch, onMounted, onBeforeUnmount } from 'vue';
import { api } from '../api.js';
import { notify } from '../toast.js';
import { closeAddStudentModal, notifyStudentCreated } from '../studentModal.js';

const props = defineProps({
  open: { type: Boolean, default: false },
});

const DEPARTMENTS = [
  'Bilgisayar Mühendisliği',
  'Yazılım Mühendisliği',
  'Elektrik-Elektronik Mühendisliği',
  'Yönetim Bilişim Sistemleri',
  'Siber Güvenlik Mühendisliği',
  'Endüstri Mühendisliği',
];

const emptyForm = () => ({
  full_name: '',
  email: '',
  student_number: '',
  username: '',
  password: '',
  department: '',
  grade_level: '',
});

const form = reactive(emptyForm());
const errors = reactive({});
const serverError = ref('');
const saving = ref(false);
const showPassword = ref(false);
const firstInput = ref(null);
const modalCard = ref(null);
let previousBodyOverflow = '';
let scrollLocked = false;
let openerEl = null;
let rafId = 0;

function setBodyScrollLocked(locked) {
  if (locked === scrollLocked) return;
  scrollLocked = locked;
  if (locked) {
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  } else {
    document.body.style.overflow = previousBodyOverflow;
  }
}

function clearErrors() {
  Object.keys(errors).forEach((k) => delete errors[k]);
  serverError.value = '';
}

function reset() {
  Object.assign(form, emptyForm());
  showPassword.value = false;
  clearErrors();
}

function close() {
  if (saving.value) return;
  reset();
  closeAddStudentModal();
}

watch(
  () => props.open,
  (isOpen) => {
    setBodyScrollLocked(isOpen);
    if (isOpen) {
      openerEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      reset();
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        firstInput.value?.focus();
      });
    } else {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (openerEl && openerEl.isConnected) {
        openerEl.focus();
      }
      openerEl = null;
    }
  },
  { immediate: true }
);

function getFocusableElements() {
  if (!modalCard.value) return [];
  return [...modalCard.value.querySelectorAll(
    'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]):not([disabled])'
  )];
}

function onKeydown(e) {
  if (!props.open) return;
  if (e.key === 'Escape') {
    close();
    return;
  }
  if (e.key === 'Tab') {
    const focusables = getFocusableElements();
    if (!focusables.length) {
      e.preventDefault();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && (document.activeElement === first || !modalCard.value?.contains(document.activeElement))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (document.activeElement === last || !modalCard.value?.contains(document.activeElement))) {
      e.preventDefault();
      first.focus();
    }
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
  window.removeEventListener('keydown', onKeydown);
  setBodyScrollLocked(false);
  openerEl = null;
});

function validate() {
  clearErrors();

  const fullName = form.full_name.trim();
  const email = form.email.trim();
  const studentNumber = form.student_number.trim();
  const username = form.username.trim();
  const password = form.password.trim();

  if (!fullName) {
    errors.full_name = 'Ad soyad alanı zorunludur.';
  } else if (fullName.length > 120) {
    errors.full_name = 'Ad soyad en fazla 120 karakter olabilir.';
  }

  if (!email) {
    errors.email = 'E-posta adresi zorunludur.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Geçerli bir e-posta adresi giriniz.';
  }

  if (!studentNumber) {
    errors.student_number = 'Öğrenci numarası zorunludur.';
  } else if (studentNumber.length > 30) {
    errors.student_number = 'Öğrenci numarası en fazla 30 karakter olabilir.';
  }

  if (username && !/^[a-zA-Z0-9._-]+$/.test(username)) {
    errors.username = 'Kullanıcı adı yalnızca harf, rakam ve . _ - içerebilir.';
  }

  if (!password) {
    errors.password = 'Şifre alanı zorunludur.';
  } else if (password.length < 6) {
    errors.password = 'Şifre en az 6 karakter olmalıdır.';
  }

  return Object.keys(errors).length === 0;
}

function applyServerError(err) {
  const status = err?.status;
  const field = String(err?.data?.field || '').toLowerCase();
  const constraint = String(err?.data?.constraint || '').toLowerCase();

  if (status === 409) {
    if (field === 'email' || constraint.includes('email')) {
      errors.email = 'Bu e-posta adresi zaten başka bir kullanıcıya ait.';
    } else if (field === 'student_number' || constraint.includes('student_number')) {
      errors.student_number = 'Bu öğrenci numarası zaten sistemde kayıtlı.';
    } else if (field === 'username' || constraint.includes('username')) {
      errors.username = 'Bu kullanıcı adı zaten kullanılıyor.';
    }
    serverError.value =
      err.message && err.message !== 'Aynı benzersiz değere sahip bir kayıt zaten mevcut.'
        ? err.message
        : 'Tekrarlı kayıt: Bu e-posta, öğrenci numarası veya kullanıcı adı sistemde zaten kayıtlı.';
    return;
  }

  if (status === 404) {
    serverError.value =
      'Öğrenci ekleme uç noktası (POST /api/students) sunucuda henüz tanımlı değil.';
    return;
  }

  serverError.value = err?.message || 'Öğrenci kaydedilirken bir hata oluştu.';
}

async function submit() {
  if (saving.value || !validate()) return;

  saving.value = true;
  serverError.value = '';
  try {
    const body = {
      full_name: form.full_name.trim(),
      email: form.email.trim(),
      student_number: form.student_number.trim(),
      username: form.username.trim() || null,
      password: form.password.trim(),
      department: form.department.trim() || null,
      grade_level: form.grade_level ? Number(form.grade_level) : null,
    };

    const res = await api.post('/api/students', body);
    const created = res?.data || res?.user || res;
    notify(`${created?.full_name || body.full_name} başarıyla eklendi.`);
    notifyStudentCreated(created);
    reset();
    closeAddStudentModal();
  } catch (err) {
    applyServerError(err);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div
    v-if="open"
    class="modal-backdrop"
    role="dialog"
    aria-modal="true"
    aria-labelledby="add-student-title"
    @click.self="close"
  >
    <div ref="modalCard" class="modal-card">
      <div class="modal-head">
        <div>
          <h3 id="add-student-title">Yeni Öğrenci Ekle</h3>
          <p class="cell-sub" style="margin:0">
            Eklenen öğrenci kendi e-posta veya öğrenci numarası ve şifresiyle giriş yapabilir.
          </p>
        </div>
        <button
          type="button"
          class="secondary modal-close"
          aria-label="Pencereyi kapat"
          :disabled="saving"
          @click="close"
        >
          &times;
        </button>
      </div>

      <div v-if="serverError" class="auth-error" role="alert" style="margin-bottom:14px">
        {{ serverError }}
      </div>

      <form class="form-grid" @submit.prevent="submit" novalidate>
        <label>
          Ad Soyad *
          <input
            ref="firstInput"
            v-model="form.full_name"
            type="text"
            maxlength="120"
            placeholder="Örn. Ayşe Yılmaz"
            :class="{ invalid: errors.full_name }"
            :disabled="saving"
          />
          <span class="field-error">{{ errors.full_name }}</span>
        </label>

        <label>
          Öğrenci Numarası *
          <input
            v-model="form.student_number"
            type="text"
            maxlength="30"
            placeholder="Örn. 20260111"
            :class="{ invalid: errors.student_number }"
            :disabled="saving"
          />
          <span class="field-error">{{ errors.student_number }}</span>
        </label>

        <label>
          E-posta *
          <input
            v-model="form.email"
            type="email"
            maxlength="160"
            placeholder="ogrenci11@example.com"
            :class="{ invalid: errors.email }"
            :disabled="saving"
          />
          <span class="field-error">{{ errors.email }}</span>
        </label>

        <label>
          Kullanıcı Adı (opsiyonel)
          <input
            v-model="form.username"
            type="text"
            maxlength="60"
            placeholder="Örn. ogrenci11"
            :class="{ invalid: errors.username }"
            :disabled="saving"
          />
          <span class="field-error">{{ errors.username }}</span>
        </label>

        <label class="span-2">
          Giriş Şifresi *
          <div class="password-field">
            <input
              v-model="form.password"
              :type="showPassword ? 'text' : 'password'"
              maxlength="128"
              placeholder="En az 6 karakter"
              :class="{ invalid: errors.password }"
              :disabled="saving"
            />
            <button
              type="button"
              class="secondary password-toggle"
              :disabled="saving"
              @click="showPassword = !showPassword"
            >
              {{ showPassword ? 'Gizle' : 'Göster' }}
            </button>
          </div>
          <span class="field-error">{{ errors.password }}</span>
        </label>

        <label>
          Bölüm
          <input
            v-model="form.department"
            type="text"
            maxlength="120"
            list="department-suggestions"
            placeholder="Örn. Bilgisayar Mühendisliği"
            :disabled="saving"
          />
          <datalist id="department-suggestions">
            <option v-for="dept in DEPARTMENTS" :key="dept" :value="dept" />
          </datalist>
        </label>

        <label>
          Sınıf
          <select v-model="form.grade_level" :disabled="saving">
            <option value="">Belirtilmedi</option>
            <option v-for="g in [1, 2, 3, 4]" :key="g" :value="g">{{ g }}. Sınıf</option>
          </select>
        </label>

        <div class="modal-actions span-2" style="grid-column: 1 / -1">
          <button type="button" class="secondary" :disabled="saving" @click="close">
            Vazgeç
          </button>
          <button type="submit" :disabled="saving">
            {{ saving ? 'Kaydediliyor...' : 'Öğrenciyi Kaydet' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
