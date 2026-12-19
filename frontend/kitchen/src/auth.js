// Oshxona xodimi autentifikatsiyasi — JWT token + xodim ma'lumotlari brauzerda saqlanadi.
const KEY = "qozon_kitchen_auth";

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

export function initials(name) {
  return (name || "")
    .split(" ")
    .map((x) => x[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
