import { Coffee, CupSoda, Salad, CakeSlice, IceCreamCone, Sandwich, Soup, Pizza, Beef, Droplets, Cookie, Drumstick, Fish, Croissant, Utensils } from "lucide-react";

// Kategoriya nomiga qarab mos taom ikonkasi (rus/o'zbek/ingliz kalit so'zlari)
const ICON_RULES = [
  [/кофе|coffee|qahva|чай|choy|tea/i, Coffee],
  [/напит|drink|ichimlik|сок|sok|лимонад|cola|кола/i, CupSoda],
  [/салат|salat|salad/i, Salad],
  [/десерт|desert|торт|tort|сладк|shirin|cake/i, CakeSlice],
  [/мороженое|морож|ice|muzqaymoq/i, IceCreamCone],
  [/шаурм|лаваш|бург|burger|sandwich|сэндвич|ролл|shaurma|lavash|hot.?dog|хот/i, Sandwich],
  [/суп|sho'rva|shorva|soup|лагман|lag'mon/i, Soup],
  [/пицц|pizza|pasta|паста/i, Pizza],
  [/мясо|kabob|kebab|шашлык|гриль|steak|go'sht/i, Beef],
  [/снек|snack|фри|fri|наггет|крылья|chicken|курин|tovuq/i, Drumstick],
  [/соус|sous|sauce|саб|sub/i, Droplets],
  [/рыб|fish|baliq|суши|sushi/i, Fish],
  [/выпеч|non|bread|хлеб|самса|samsa|pirog|пирог|круасс/i, Croissant],
  [/печен|cookie|тут|cookies/i, Cookie],
];
export const iconOf = (name) => (ICON_RULES.find(([re]) => re.test(name)) || [null, Utensils])[1];

export const hueOf = (str) => [...str].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 360, 17);

