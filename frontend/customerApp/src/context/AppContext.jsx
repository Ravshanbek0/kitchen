import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api";
import { isFinalStatus } from "../data/orderStatus";
import { useRestaurant } from "./RestaurantContext";

const AppContext = createContext(null);
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
};

export function AppProvider({ children }) {
  const { activeSlug } = useRestaurant();
  const cartKey = `qozon_cart_${activeSlug || "none"}`;
  const ordersKey = `qozon_orders_${activeSlug || "none"}`;

  const [cart, setCart] = useState(() => read(cartKey, []));
  const [orders, setOrders] = useState(() => read(ordersKey, []));
  // Standart manzil oldindan yozib qo'yilmaydi — mijoz haqiqiy manzilini o'zi kiritishi
  // kerak, aks holda sinab ko'rilmagan "standart" manzilga yetkazib yuborilishi mumkin edi.
  const [address, setAddress] = useState(() => read("qozon_address", ""));
  const [customer, setCustomer] = useState(() => read("qozon_customer", null));
  const [toast, setToast] = useState("");

  // Restoran almashganda savat/buyurtmalar shu restoranga tegishli nusxaga o'tadi (aralashmasligi uchun).
  useEffect(() => {
    setCart(read(cartKey, []));
    setOrders(read(ordersKey, []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSlug]);

  useEffect(() => localStorage.setItem(cartKey, JSON.stringify(cart)), [cart, cartKey]);
  useEffect(() => localStorage.setItem(ordersKey, JSON.stringify(orders)), [orders, ordersKey]);
  useEffect(() => localStorage.setItem("qozon_address", JSON.stringify(address)), [address]);
  useEffect(() => localStorage.setItem("qozon_customer", JSON.stringify(customer)), [customer]);

  const notify = (message) => {
    setToast(message);
    window.clearTimeout(window.__qozonToast);
    window.__qozonToast = window.setTimeout(() => setToast(""), 2600);
  };

  const addToCart = (product, quantity = 1) => {
    setCart((current) => {
      const found = current.find((item) => item.id === product.id);
      return found
        ? current.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + quantity } : item)
        : [...current, { ...product, quantity }];
    });
    notify("Savatga qo'shildi");
  };

  const changeQuantity = (id, delta) => setCart((current) =>
    current.map((item) => item.id === id ? { ...item, quantity: item.quantity + delta } : item)
      .filter((item) => item.quantity > 0)
  );
  const removeFromCart = (id) => setCart((current) => current.filter((item) => item.id !== id));
  const subtotal = useMemo(() => cart.reduce((sum, item) => sum + item.price * item.quantity, 0), [cart]);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const customerRef = useRef(customer);

  // ---- Mijoz telefon-OTP tasdiqlashi (parolsiz, yengil hisob) ----
  const requestOtp = (phone) => api.requestOtp(phone);
  const verifyOtp = async (phone, code, name) => {
    const data = await api.verifyOtp(phone, code, name);
    // Darhol ref'ga ham yozamiz — aks holda OTP tasdiqlangandan so'ng bir zumda
    // chaqiriladigan createOrder hali React holatini yangilamagan eski "customer"ni
    // ko'rib, "Avval telefon raqamingizni tasdiqlang" xatosi bilan birinchi
    // buyurtmani bekor qilib yuborardi.
    customerRef.current = data;
    setCustomer(data);
    return data;
  };
  const logoutCustomer = () => { customerRef.current = null; setCustomer(null); };

  const createOrder = async (details) => {
    const activeCustomer = customerRef.current;
    if (!activeCustomer?.token) {
      throw new Error("Avval telefon raqamingizni tasdiqlang");
    }
    const deliveryFee = details.orderType === "delivery" ? (details.deliveryFee || 0) : 0;
    const payload = {
      restaurantSlug: activeSlug,
      customerToken: activeCustomer.token,
      orderType: details.orderType,
      paymentMethod: details.paymentMethod,
      paymentStatus: details.paymentStatus || "",
      customerName: details.customerName,
      phone: details.phone,
      address: details.orderType === "delivery" ? details.address : "",
      note: details.note || "",
      items: cart,
      subtotal,
      deliveryFee,
      total: subtotal + deliveryFee,
    };
    const order = await api.createOrder(payload);
    setOrders((current) => [order, ...current]);
    setCart([]);
    return order;
  };
  useEffect(() => { customerRef.current = customer; }, [customer]);

  // Backend'dan bitta buyurtmaning so'nggi holatini olib, mahalliy ro'yxatga qo'shish.
  const refreshOrder = async (id) => {
    try {
      const fresh = await api.getOrder(id, customerRef.current?.token);
      setOrders((current) => current.map((o) => (o.id === id ? { ...o, ...fresh } : o)));
    } catch {
      /* jim o'tkazamiz — tarmoq vaqtinchalik bo'lmasligi mumkin */
    }
  };

  // Tugallanmagan buyurtmalarni muntazam so'rab, kuryer/admin tomonidan
  // o'zgargan holatni (jonli kuzatuv) mijoz ekranida ham yangilab turish.
  const ordersRef = useRef(orders);
  useEffect(() => { ordersRef.current = orders; }, [orders]);
  useEffect(() => {
    const tick = async () => {
      const pending = ordersRef.current.filter((o) => o.id && !isFinalStatus(o.status));
      if (!pending.length) return;
      const fresh = await Promise.all(pending.map((o) => api.getOrder(o.id, customerRef.current?.token).catch(() => null)));
      const byId = new Map(fresh.filter(Boolean).map((o) => [o.id, o]));
      if (!byId.size) return;
      setOrders((current) => current.map((o) => (byId.has(o.id) ? { ...o, ...byId.get(o.id) } : o)));
    };
    const interval = setInterval(tick, 4000);
    return () => clearInterval(interval);
  }, []);

  const value = {
    cart, orders, address, setAddress, customer, requestOtp, verifyOtp, logoutCustomer,
    toast, notify, addToCart, changeQuantity, removeFromCart, subtotal, cartCount, createOrder, refreshOrder,
  };
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
export const useApp = () => useContext(AppContext);
