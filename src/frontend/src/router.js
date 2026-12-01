import { createRouter, createWebHistory } from 'vue-router';
import RolesView from './views/RolesView.vue';
import InternshipsView from './views/InternshipsView.vue';
import SkillsView from './views/SkillsView.vue';
import CompaniesView from './views/CompaniesView.vue';
import GapView from './views/GapView.vue';
import ReportsView from './views/ReportsView.vue';
import ExploreView from './views/ExploreView.vue';

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/ogrenci/kiyasla' },
    // Öğrenci
    { path: '/ogrenci/kiyasla', component: GapView },
    { path: '/ogrenci/pozisyonlar', component: RolesView, props: { mode: 'browse' } },
    { path: '/ogrenci/stajlar', component: InternshipsView, props: { mode: 'student' } },
    // Admin (Katalog)
    { path: '/firma/firmalar', component: CompaniesView },
    { path: '/firma/pozisyonlar', component: RolesView, props: { mode: 'manage' } },
    { path: '/firma/yetkinlikler', component: SkillsView },
    // Danışman / Koordinatör
    { path: '/koordinator/raporlar', component: ReportsView },
    { path: '/koordinator/stajlar', component: InternshipsView, props: { mode: 'all' } },
    // Çoklu tablo sorgu & filtreleme (JOIN)
    { path: '/kesfet/sorgular', component: ExploreView },
  ],
});
