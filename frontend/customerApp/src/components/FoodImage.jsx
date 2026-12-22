import { useState } from "react";
import { Utensils } from "lucide-react";

// Taom rasmi hali yuklanmagan (restoran rasm qo'yishni unutgan) yoki havola
// ishlamay qolgan hollarda ham ekranda bo'sh/"buzilgan rasm" ko'rinmasligi uchun
// yagona, barcha joyda bir xil ko'rinadigan o'rinbosar ko'rsatadi.
export default function FoodImage({ src, alt = "", size = 24, className = "" }) {
  const [broken, setBroken] = useState(false);
  const empty = !src || broken;
  const cls = `food-image${empty ? " food-image-empty" : ""}${className ? ` ${className}` : ""}`;
  if (empty) return <div className={cls}><Utensils size={size}/></div>;
  return <img className={cls} src={src} alt={alt} loading="lazy" onError={() => setBroken(true)}/>;
}
