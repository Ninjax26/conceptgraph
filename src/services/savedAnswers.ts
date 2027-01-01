import { API_BASE_URL, fetchJson, fetchWithTimeout, type QueryResponse } from "@/services/api";

export interface SavedQuestion { id: string; question: string; course_id: string; course_name: string; saved_at: string; documents: number }
export interface SavedList { saving: boolean; limit: number; answers: SavedQuestion[] }
export interface SavedAnswer { id: string; question: string; course_id: string; saved_at: string; response: QueryResponse }

const url = `${API_BASE_URL}/answers`;

export const listAnswers = (): Promise<SavedList> => fetchJson<SavedList>(url, { cache: "no-store", timeout: 15000 });
export const readAnswer = (id: string): Promise<SavedAnswer> => fetchJson<SavedAnswer>(`${url}/${encodeURIComponent(id)}`, { cache: "no-store", timeout: 15000 });
export const removeAnswer = async (id: string): Promise<void> => { await fetchWithTimeout(`${url}/${encodeURIComponent(id)}`, { method: "DELETE", timeout: 15000 }); };
export const clearAnswers = async (): Promise<void> => { await fetchWithTimeout(url, { method: "DELETE", timeout: 15000 }); };
export const setSaving = async (saving: boolean): Promise<void> => {
  await fetchWithTimeout(`${url}/settings`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ saving }), timeout: 15000 });
};
