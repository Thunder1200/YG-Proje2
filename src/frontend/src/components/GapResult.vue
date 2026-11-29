<script setup>
// Gap analizi sonucunu gösterir (GapView ve profil sayfasında ortak kullanılır)
defineProps({ result: { type: Object, required: true } });
</script>

<template>
  <div class="card">
    <h3>{{ result.student.full_name }} → {{ result.position.title }} ({{ result.position.company_name }})</h3>
    <div class="grid3" style="margin-bottom:14px">
      <div><div class="stat">%{{ result.summary.match_percent }}<small>Uyum ({{ result.summary.matched_count }}/{{ result.summary.total_required }} yetkinlik)</small></div>
        <div class="bar"><span :style="{ width: result.summary.match_percent + '%' }"></span></div></div>
      <div class="stat" style="color:var(--warn)">{{ result.summary.insufficient_count }}<small>Seviye eksiği olan</small></div>
      <div class="stat" style="color:var(--danger)">{{ result.summary.missing_count }}<small>Tamamen eksik</small></div>
    </div>

    <h3>✅ Eşleşen yetkinlikler</h3>
    <table v-if="result.matched.length">
      <thead><tr><th>Yetkinlik</th><th>Kategori</th><th>Seviyen</th><th>Beklenen</th></tr></thead>
      <tbody><tr v-for="r in result.matched" :key="r.skill_id"><td>{{ r.name }}</td><td>{{ r.category }}</td><td><span class="badge ok">{{ r.student_level }}</span></td><td>{{ r.required_level }}</td></tr></tbody>
    </table>
    <p v-else class="empty">Eşleşen yetkinlik yok.</p>

    <h3 style="margin-top:18px">⚠️ Seviye eksiği olanlar</h3>
    <table v-if="result.insufficient.length">
      <thead><tr><th>Yetkinlik</th><th>Mevcut</th><th>Beklenen</th><th>Eksik seviye</th></tr></thead>
      <tbody><tr v-for="r in result.insufficient" :key="r.skill_id"><td>{{ r.name }}</td><td><span class="badge warn">{{ r.student_level }}</span></td><td>{{ r.required_level }}</td><td>+{{ r.gap }}</td></tr></tbody>
    </table>
    <p v-else class="empty">Seviye eksiği yok.</p>

    <h3 style="margin-top:18px">❌ Tamamen eksik yetkinlikler</h3>
    <table v-if="result.missing.length">
      <thead><tr><th>Yetkinlik</th><th>Kategori</th><th>Beklenen seviye</th></tr></thead>
      <tbody><tr v-for="r in result.missing" :key="r.skill_id"><td>{{ r.name }}</td><td>{{ r.category }}</td><td><span class="badge bad">{{ r.required_level }}</span></td></tr></tbody>
    </table>
    <p v-else class="empty">Eksik yetkinlik yok.</p>
  </div>
</template>

