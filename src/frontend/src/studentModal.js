import { ref } from 'vue';
import { api } from './api.js';

export const isAddStudentOpen = ref(false);
export const studentsRevision = ref(0);
export const lastCreatedStudent = ref(null);

export function openAddStudentModal() {
  isAddStudentOpen.value = true;
}

export function closeAddStudentModal() {
  isAddStudentOpen.value = false;
}

export function resetStudentModalState() {
  isAddStudentOpen.value = false;
  lastCreatedStudent.value = null;
}

export function notifyStudentCreated(student) {
  lastCreatedStudent.value = student || null;
  studentsRevision.value += 1;
}

/**
 * Öğrenci listesini /api/reports/options üzerinden tazeler ve yeni eklenen
 * kaydın henüz listede görünmemesi ihtimaline karşı yerel listeye ekler.
 */
export async function fetchUpdatedStudents() {
  const res = await api.get('/api/reports/options');
  const fetched = res?.data?.students || [];
  const created = lastCreatedStudent.value;
  if (created?.id && !fetched.some((s) => Number(s.id) === Number(created.id))) {
    return [...fetched, created];
  }
  return fetched;
}
