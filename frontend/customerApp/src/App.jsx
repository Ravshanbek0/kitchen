import { useEffect } from "react";
import { Navigate, Routes, Route, useParams } from "react-router-dom";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Menu from "./pages/Menu";
import ProductDetails from "./pages/ProductDetails";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import Tracking from "./pages/Tracking";
import Orders from "./pages/Orders";
import Profile from "./pages/Profile";
import Address from "./pages/Address";
import RestaurantPicker from "./pages/RestaurantPicker";
import { useApp } from "./context/AppContext";
import { useRestaurant } from "./context/RestaurantContext";

function Toast() {
  const { toast } = useApp();
  return toast ? <div className="toast">{toast}</div> : null;
}

// Restoranning o'ziga xos havolasi: /r/<slug> — shu yerga kirgan mijoz
// butun sessiya davomida (localStorage orqali) shu restoranga "qulflanadi",
// boshqa restoranlar hech qayerda ko'rinmaydi.
function RestaurantEntry() {
  const { slug } = useParams();
  const { setActiveSlug } = useRestaurant();
  useEffect(() => { setActiveSlug(slug); }, [slug]);
  return <Navigate to="/" replace />;
}

function AppShell() {
  const { restaurant, loading } = useRestaurant();

  if (loading) {
    return <div className="container inner-page empty-state"><p>Yuklanmoqda...</p></div>;
  }
  if (!restaurant) {
    return <RestaurantPicker />;
  }

  return <Layout><Routes>
    <Route path="/" element={<Home/>}/>
    <Route path="/menu" element={<Menu/>}/>
    <Route path="/product/:id" element={<ProductDetails/>}/>
    <Route path="/cart" element={<Cart/>}/>
    <Route path="/checkout" element={<Checkout/>}/>
    <Route path="/tracking/:id" element={<Tracking/>}/>
    <Route path="/orders" element={<Orders/>}/>
    <Route path="/profile" element={<Profile/>}/>
    <Route path="/address" element={<Address/>}/>
    <Route path="*" element={<div className="container empty-state inner-page"><h1>Sahifa topilmadi</h1><a className="button button-primary" href="/">Bosh sahifa</a></div>}/>
  </Routes><Toast/></Layout>;
}

export default function App() {
  return <Routes>
    <Route path="/r/:slug" element={<RestaurantEntry/>}/>
    <Route path="/*" element={<AppShell/>}/>
  </Routes>;
}
