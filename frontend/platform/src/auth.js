// Platforma egasi autentifikatsiyasi — JWT token brauzerda saqlanadi (restoran admin panelidan alohida).
const KEY = "qozon_platform_auth";

export function getAuth() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved?.access && saved?.user) return saved;
  } catch {
    /* buzuq saqlangan ma'lumot */
  }
  return null;
}

export function setAuth(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export function clearAuth() {
  localStorage.removeItem(KEY);
}
