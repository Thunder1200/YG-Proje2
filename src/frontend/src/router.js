import { createRouter, createWebHistory } from 'vue-router';
import StudentProfileView from './views/StudentProfileView.vue';
import StudentsView from './views/StudentsView.vue';
import SkillsView from './views/SkillsView.vue';
import CompaniesView from './views/CompaniesView.vue';
import PositionsView from './views/PositionsView.vue';
import GapView from './views/GapView.vue';
import ReportsView from './views/ReportsView.vue';

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/ogrenci/profil' },
    // Öğrenci
    { path: '/ogrenci/profil', component: StudentProfileView },
    { path: '/ogrenci/pozisyonlar', component: PositionsView, props: { mode: 'browse' } },
    { path: '/gap', component: GapView },
    // Firma / Sektör
    { path: '/firma/firmalar', component: CompaniesView },
    { path: '/firma/pozisyonlar', component: PositionsView, props: { mode: 'manage' } },
    { path: '/firma/yetkinlikler', component: SkillsView },
    // Staj koordinatörü
    { path: '/koordinator/raporlar', component: ReportsView },
    { path: '/koordinator/ogrenciler', component: StudentsView },
  ],
});

