<script setup>
// /api/reports/skill-gap sonucunu gösterir (data nesnesi)
import { CATEGORIES, IMPORTANCE, label } from '../lib.js';
import { computed } from 'vue';
const props = defineProps({ result: { type: Object, required: true } });
const below = computed(() => props.result.missing_skills.filter((r) => r.status === 'below_target'));
const missing = computed(() => props.result.missing_skills.filter((r) => r.status === 'missing'));
</script>

<template>
  <div class="card">
    <h3>{{ result.student.full_name }} → {{ result.target.title || result.target.name }}
      <span style="color:var(--muted);font-weight:400">({{ result.mode === 'role' ? result.target.sector_name : 'sektör geneli, ' + result.target.role_count + ' pozisyon' }})</span></h3>
    <div class="grid3" style="margin-bottom:14px">
      <div><div class="stat">%{{ result.summary.readiness_score_pct }}<small>Hazırlık skoru</small></div>
        <div class="bar"><span :style="{ width: result.summary.readiness_score_pct + '%' }"></span></div></div>
      <div class="stat" style="color:var(--ok)">{{ result.summary.matched_count }}/{{ result.summary.total_required }}<small>Eşleşen yetkinlik</small></div>
      <div class="stat" style="color:var(--danger)">{{ result.summary.must_have_gap_count }}<small>Kritik (zorunlu) eksik</small></div>
    </div>
    <p>{{ result.summary.recommendation }}</p>

    <h3>✅ Eşleşen yetkinlikler</h3>
    <table v-if="result.matched_skills.length">
      <thead><tr><th>Yetkinlik</th><th>Kategori</th><th>Önem</th><th>Seviyen</th><th>Beklenen</th></tr></thead>
      <tbody><tr v-for="r in result.matched_skills" :key="r.skill_id">
        <td>{{ r.skill_name }}</td><td>{{ label(CATEGORIES, r.category) }}</td><td>{{ label(IMPORTANCE, r.importance) }}</td>
        <td><span class="badge ok">{{ r.current_level }}</span></td><td>{{ r.required_level }}</td></tr></tbody>
    </table>
    <p v-else class="empty">Eşleşen yetkinlik yok.</p>

    <h3 style="margin-top:18px">⚠️ Seviye eksiği olanlar</h3>
    <table v-if="below.length">
      <thead><tr><th>Yetkinlik</th><th>Önem</th><th>Mevcut</th><th>Beklenen</th><th>Eksik seviye</th></tr></thead>
      <tbody><tr v-for="r in below" :key="r.skill_id">
        <td>{{ r.skill_name }}</td><td>{{ label(IMPORTANCE, r.importance) }}</td>
        <td><span class="badge warn">{{ r.current_level }}</span></td><td>{{ r.required_level }}</td><td>+{{ r.gap_level }}</td></tr></tbody>
    </table>
    <p v-else class="empty">Seviye eksiği yok.</p>

    <h3 style="margin-top:18px">❌ Tamamen eksik yetkinlikler</h3>
    <table v-if="missing.length">
      <thead><tr><th>Yetkinlik</th><th>Kategori</th><th>Önem</th><th>Beklenen seviye</th></tr></thead>
      <tbody><tr v-for="r in missing" :key="r.skill_id">
        <td>{{ r.skill_name }}</td><td>{{ label(CATEGORIES, r.category) }}</td><td>{{ label(IMPORTANCE, r.importance) }}</td>
        <td><span class="badge bad">{{ r.required_level }}</span></td></tr></tbody>
    </table>
    <p v-else class="empty">Eksik yetkinlik yok.</p>
  </div>
</template>
