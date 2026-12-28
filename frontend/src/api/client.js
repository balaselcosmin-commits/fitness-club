// Clientul HTTP: adaugă tokenul JWT și transformă erorile într-un format unitar.
import axios from 'axios';

const TOKEN_KEY = 'fitness-club-token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 60_000, // serverele gratuite pot avea nevoie de câteva zeci de secunde la prima cerere
});

let onUnauthorized = () => {};
/** AuthContext își înregistrează aici funcția de deconectare. */
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

/** Execută o cerere și întoarce câmpul `data` din răspuns sau aruncă o eroare cu mesaj pentru utilizator. */
export async function call(method, url, { data, params } = {}) {
  const token = tokenStore.get();
  try {
    const response = await http.request({
      method,
      url,
      data,
      params,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return response.data?.data; // la 204 răspunsul nu are corp
  } catch (err) {
    const body = err.response?.data;
    if (err.response?.status === 401 && token) onUnauthorized();
    const error = new Error(
      body?.message ||
        (import.meta.env.DEV
          ? 'Serverul nu este pornit. Rulează „npm start” în folderul principal și lasă terminalul deschis.'
          : 'Serverul nu răspunde. Verifică conexiunea și încearcă din nou.'),
    );
    error.code = body?.code;
    error.details = body?.details; // erorile de validare, pe câmpuri
    error.status = err.response?.status;
    throw error;
  }
}
