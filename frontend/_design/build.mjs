import { readFileSync, writeFileSync } from "node:fs";
const apps = ["admin", "delivery", "kassa", "kitchen", "platform", "waiter", "warehouse"];
const shared = readFileSync(new URL("./shared.css", import.meta.url), "utf8");
for (const app of apps) {
  const own = readFileSync(new URL(`./${app}.css`, import.meta.url), "utf8");
  writeFileSync(new URL(`../${app}/src/modern.css`, import.meta.url), `/* AVTO-YARATILGAN: frontend/_design/build.mjs — shu faylni emas, _design/*.css ni tahrirlang */\n${shared}\n${own}`);
}
console.log("built", apps.length);
