import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../api";

const RestaurantContext = createContext(null);
const ACTIVE_KEY = "qozon_active_restaurant";

function applyFavicon(color) {
  let link = document.querySelector("link[rel='icon']");
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    document.head.appendChild(link);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="${color}"/></svg>`;
  link.href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function RestaurantProvider({ children }) {
  const [activeSlug, setActiveSlugState] = useState(() => localStorage.getItem(ACTIVE_KEY) || "");
  const [restaurant, setRestaurant] = useState(null);
  const [menu, setMenu] = useState([]);
  const [categories, setCategories] = useState([]);
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(Boolean(activeSlug));

  const setActiveSlug = (slug) => {
    localStorage.setItem(ACTIVE_KEY, slug);
    setActiveSlugState(slug);
  };

  useEffect(() => {
    if (!activeSlug) {
      setRestaurant(null);
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    api.getRestaurant(activeSlug)
      .then((data) => {
        if (cancelled) return;
        setRestaurant(data);
        setMenu(data.menu || []);
        setBanners(data.banners || []);
        const uniqueCats = [...new Set((data.menu || []).map((p) => p.category).filter(Boolean))];
        setCategories(uniqueCats);
        document.title = `${data.name} — onlayn buyurtma`;
        document.documentElement.style.setProperty("--terra", data.accentColor);
        applyFavicon(data.accentColor);
      })
      .catch(() => {
        if (!cancelled) setRestaurant(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeSlug]);

  const value = { restaurant, menu, categories, banners, loading, activeSlug, setActiveSlug };
  return <RestaurantContext.Provider value={value}>{children}</RestaurantContext.Provider>;
}

export const useRestaurant = () => useContext(RestaurantContext);
