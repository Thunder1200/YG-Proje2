<script setup>
import { ref, reactive, onMounted } from 'vue';
import { api } from '../api.js';
import { notify, notifyError } from '../toast.js';

const items = ref([]);
const departments = ref([]);
const skills = ref([]);
const categories = ref([]);
const filters = reactive({ q: '', department: '', skill_id: '', min_level: '', category: '' });
const empty = () => ({ id: null, full_name: '', email: '', department: '', grade: 1 });
const form = reactive(empty());
const errors = reactive({});

async function load() {
  try {
    items.value = (await api.get('/api/students', filters)).data;
    if (!departments.value.length || !filters.department) {
      departments.value = [...new Set(items.value.map((s) => s.department))].sort();
    }
  } catch (e) { notifyError(e); }
}
onMounted(async () => {
  try {
    skills.value = (await api.get('/api/skills')).data;
    categories.value = (await api.get('/api/skills/categories')).data;
  } catch (e) { notifyError(e); }
  load();
});

function validate() {
  errors.full_name = form.full_name.trim() ? '' : 'Ad soyad zorunludur.';
  errors.email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email) ? '' : 'Geçerli bir e-posta giriniz.';
  errors.department = form.department.trim() ? '' : 'Bölüm zorunludur.';
  errors.grade = Number.isInteger(+form.grade) && +form.grade >= 1 && +form.grade <= 6 ? '' : 'Sınıf 1-6 arasında olmalıdır.';
  return !errors.full_name && !errors.email && !errors.department && !errors.grade;
}
function edit(s) { Object.assign(form, s); }
function reset() { Object.assign(form, empty()); Object.keys(errors).forEach((k) => delete errors[k]); }

async function save() {
  if (!validate()) return;
  try {
    const body = { full_name: form.full_name, email: form.email, department: form.department, grade: +form.grade };
    if (form.id) await api.put(`/api/students/${form.id}`, body); else await api.post('/api/students', body);
    notify(form.id ? 'Öğrenci güncellendi.' : 'Öğrenci eklendi.');
    reset(); await load();
  } catch (e) { notifyError(e); }
}
async function remove(s) {
  if (!confirm(`"${s.full_name}" ve yetkinlik kayıtları silinsin mi?`)) return;
  try { await api.del(`/api/students/${s.id}`); notify('Öğrenci silindi.'); await load(); } catch (e) { notifyError(e); }
}
</script>

<template>
  <h2 class="page">Öğrenciler</h2>
  <p class="sub">Öğrenci kayıtlarını yönetin; yetkinlik ve seviyeye göre filtreleyin.</p>

  <div class="card">
    <h3>{{ form.id ? 'Öğrenciyi Düzenle' : 'Yeni Öğrenci' }}</h3>
    <form class="row" @submit.prevent="save" novalidate>
      <label>Ad soyad <input v-model="form.full_name" :class="{ invalid: errors.full_name }" /><span class="field-error">{{ errors.full_name }}</span></label>
      <label>E-posta <input v-model="form.email" type="email" :class="{ invalid: errors.email }" /><span class="field-error">{{ errors.email }}</span></label>
      <label>Bölüm <input v-model="form.department" :class="{ invalid: errors.department }" /><span class="field-error">{{ errors.department }}</span></label>
      <label>Sınıf <input v-model="form.grade" type="number" min="1" max="6" style="min-width:70px" :class="{ invalid: errors.grade }" /><span class="field-error">{{ errors.grade }}</span></label>
      <button type="submit">{{ form.id ? 'Güncelle' : 'Ekle' }}</button>
      <button v-if="form.id" type="button" class="secondary" @click="reset">Vazgeç</button>
    </form>
  </div>

  <div class="card">
    <div class="row" style="margin-bottom:12px">
      <label>Ara <input v-model="filters.q" @input="load" placeholder="ad veya e-posta" /></label>
      <label>Bölüm <select v-model="filters.department" @change="load"><option value="">Tümü</option><option v-for="d in departments" :key="d">{{ d }}</option></select></label>
      <label>Yetkinlik kategorisi <select v-model="filters.category" @change="load"><option value="">Tümü</option><option v-for="c in categories" :key="c">{{ c }}</option></select></label>
      <label>Yetkinlik <select v-model="filters.skill_id" @change="load"><option value="">Tümü</option><option v-for="k in skills" :key="k.id" :value="k.id">{{ k.name }}</option></select></label>
      <label>Min. seviye <select v-model="filters.min_level" @change="load"><option value="">-</option><option v-for="n in 5" :key="n" :value="n">{{ n }}+</option></select></label>
    </div>
    <table>
      <thead><tr><th>Ad soyad</th><th>E-posta</th><th>Bölüm</th><th>Sınıf</th><th>Yetkinlik</th><th></th></tr></thead>
      <tbody>
        <tr v-for="s in items" :key="s.id">
          <td>{{ s.full_name }}</td><td>{{ s.email }}</td><td>{{ s.department }}</td><td>{{ s.grade }}</td><td>{{ s.skill_count }}</td>
          <td class="actions"><button class="secondary" @click="edit(s)">Düzenle</button><button class="danger" @click="remove(s)">Sil</button></td>
        </tr>
        <tr v-if="!items.length"><td colspan="6" class="empty">Kayıt bulunamadı.</td></tr>
      </tbody>
    </table>
  </div>
</template>

