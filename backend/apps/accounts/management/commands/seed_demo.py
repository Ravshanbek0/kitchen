import json
from pathlib import Path

from django.contrib.auth.models import User
from django.core.management.base import BaseCommand

from apps.accounts.models import Banner, MenuCategory, Product, Profile, Restaurant, Table
from apps.inventory.models import Ingredient, RecipeItem


def make_staff(username, password, role, restaurant, display_name, phone):
    user, created = User.objects.get_or_create(username=username)
    user.set_password(password)
    user.is_staff = False
    user.save()
    Profile.objects.update_or_create(
        user=user,
        defaults={"role": role, "restaurant": restaurant, "display_name": display_name, "phone": phone},
    )
    return user


class Command(BaseCommand):
    help = (
        "QOZON restorani uchun to'liq real menyu, zallar (stollar), ombor (xomashyo+retseptlar) va "
        "xodim hisoblarini (admin/kassir/kuryer/afitsant) shakllantiradi; Bellissimo demo restorani ham qoladi."
    )

    def handle(self, *args, **options):
        self.seed_qozon()
        self.seed_bellissimo()
        self.seed_777()
        self.stdout.write(self.style.SUCCESS("Ma'lumotlar tayyor."))

    def seed_777(self):
        data = json.loads((Path(__file__).resolve().parents[2] / "seed_data" / "demo_777.json").read_text(encoding="utf-8"))
        restaurant, _ = Restaurant.objects.update_or_create(slug=data["restaurant"]["slug"], defaults=data["restaurant"])
        cats = {
            c["name"]: MenuCategory.objects.update_or_create(restaurant=restaurant, name=c["name"], defaults={"sort_order": c["sort_order"]})[0]
            for c in data["categories"]
        }
        for p in data["products"]:
            p = dict(p)
            name, category = p.pop("name"), cats.get(p.pop("category"))
            Product.objects.update_or_create(restaurant=restaurant, name=name, defaults={**p, "category": category})
        for b in data["banners"]:
            b = dict(b)
            Banner.objects.update_or_create(restaurant=restaurant, title=b.pop("title"), defaults=b)
        for t in data["tables"]:
            t = dict(t)
            Table.objects.update_or_create(restaurant=restaurant, number=t.pop("number"), defaults=t)
        for i in data["ingredients"]:
            i = dict(i)
            Ingredient.objects.update_or_create(restaurant=restaurant, name=i.pop("name"), defaults=i)

        R = Profile.Role
        make_staff("777_admin", "777admin_1234", R.RESTAURANT_ADMIN, restaurant, "Demo admin", "+998 90 777 00 01")
        make_staff("777_kassa1", "777kassa_1234", R.CASHIER, restaurant, "Demo kassir", "+998 90 777 00 02")
        make_staff("777_oshxona1", "777oshxona_1234", R.KITCHEN, restaurant, "Demo oshpaz", "+998 90 777 00 03")
        make_staff("777_afitsant", "777afitsant_1234", R.WAITER, restaurant, "Demo ofitsiant", "+998 90 777 00 04")
        make_staff("777_kuryer", "777kuryer_1234", R.COURIER, restaurant, "Demo kuryer", "+998 90 777 00 05")
        make_staff("777_omborchi", "777omborchi_1234", R.WAREHOUSE_KEEPER, restaurant, "Demo omborchi", "+998 90 777 00 06")

    # ------------------------------------------------------------------
    # QOZON — platformaning to'liq jihozlangan "haqiqiy" restorani
    # ------------------------------------------------------------------

    def seed_qozon(self):
        restaurant, _ = Restaurant.objects.update_or_create(
            slug="qozon-milliy",
            defaults={
                "name": "QOZON — Milliy taomlar",
                "accent_color": "#d85b36",
                "logo_url": "",
                "address": "Toshkent, Chilonzor tumani, 12-uy",
                "phone": "+998 71 200 00 00",
                "is_active": True,
            },
        )

        cats = {}
        for key, name, order in [
            ("palov", "Palov turlari", 1),
            ("kabob", "Kabob va grilya", 2),
            ("soup", "Sho'rvalar", 3),
            ("dough", "Xamirli taomlar", 4),
            ("hot", "Issiq taomlar", 5),
            ("salad", "Salatlar", 6),
            ("bread", "Non va lavash", 7),
            ("dessert", "Shirinliklar", 8),
            ("hot_drink", "Issiq ichimliklar", 9),
            ("drink", "Sovuq ichimliklar", 10),
        ]:
            cats[key], _ = MenuCategory.objects.update_or_create(
                restaurant=restaurant, name=name, defaults={"sort_order": order}
            )

        unsplash = lambda photo_id: f"https://images.unsplash.com/photo-{photo_id}?w=900&q=85"

        # (name, cat, price, old_price, weight, time, rating, popular, desc, photo_id, recipe)
        # recipe: {ingredient_key: quantity_per_serving}
        products = [
            ("Farg'ona palovi", "palov", 42000, 48000, "450 g", "25–30 daq.", 4.9, True,
             "An'anaviy Farg'ona usulida, lazzatli guruch, yumshoq mol go'shti, sabzi va ziravorlar bilan tayyorlangan haqiqiy palov.",
             "1512058564366-18510be2db19",
             {"guruch": "0.25", "mol_goshti": "0.15", "sabzi": "0.12", "piyoz": "0.05", "yog": "0.04"}),
            ("Toshkent palovi", "palov", 39000, None, "450 g", "25–30 daq.", 4.8, True,
             "Mayin guruch, no'xat, mayiz va sarxil masalliqlar uyg'unligidagi Toshkentcha palov.",
             "1565299624946-b28f40a0ae38",
             {"guruch": "0.25", "mol_goshti": "0.12", "sabzi": "0.10", "noxat": "0.03", "mayiz": "0.02", "yog": "0.04"}),
            ("To'yona palov", "palov", 46000, None, "550 g", "25–30 daq.", 4.9, False,
             "To'y dasturxonlariga xos — mayiz, qoq o'rik va qo'y go'shti bilan boy palov.",
             "1546069901-ba9599a7e63c",
             {"guruch": "0.28", "qoy_goshti": "0.18", "sabzi": "0.13", "mayiz": "0.03", "yog": "0.05"}),
            ("Qovurma palov", "palov", 44000, None, "480 g", "25–30 daq.", 4.7, False,
             "Bedana tuxumi va qovurilgan go'sht bo'laklari bilan to'yimli palov.",
             "1509440159596-0249088772ff",
             {"guruch": "0.25", "mol_goshti": "0.15", "sabzi": "0.10", "tuxum": "1", "yog": "0.04"}),

            ("Qozon kabob", "kabob", 52000, None, "400 g", "30–35 daq.", 4.9, True,
             "Qozonda sekin pishirilgan mol go'shti, tillarang kartoshka va maxsus ziravorlar.",
             "1544025162-d76694265947",
             {"mol_goshti": "0.25", "kartoshka": "0.15", "piyoz": "0.03", "yog": "0.02"}),
            ("Jigar kabob", "kabob", 36000, None, "300 g", "20–25 daq.", 4.6, False,
             "Yumshoq mol jigari, cho'g'da pishirilgan, piyoz halqalari bilan.",
             "1521305916504-4a1121188589",
             {"jigar": "0.22", "piyoz": "0.02", "yog": "0.02"}),
            ("Qiyma (lyulya) kabob", "kabob", 34000, None, "280 g", "20–25 daq.", 4.7, False,
             "Maydalangan mol go'shtidan tayyorlangan, cho'g'da qovurilgan qiyma kabob.",
             "1543339308-43e59d6b73a6",
             {"mol_goshti": "0.20", "piyoz": "0.04", "yog": "0.02"}),
            ("Tovuq kabob", "kabob", 32000, None, "320 g", "20–25 daq.", 4.6, False,
             "Marinadlangan tovuq go'shtidan, yengil va sersuv kabob.",
             "1578662996442-48f60103fc96",
             {"tovuq_goshti": "0.25", "piyoz": "0.03", "yog": "0.02"}),
            ("Qovurdoq", "kabob", 38000, None, "400 g", "25–30 daq.", 4.8, True,
             "Qovurilgan mol go'shti, kartoshka va piyoz bilan to'yimli qovurdoq.",
             "1596797038530-2c107229654b",
             {"mol_goshti": "0.20", "kartoshka": "0.20", "piyoz": "0.05", "yog": "0.03"}),

            ("Mastava", "soup", 26000, None, "400 ml", "15–20 daq.", 4.6, False,
             "Guruch, sabzavotlar va mol go'shti bilan tayyorlangan iliq milliy sho'rva.",
             "1547592180-85f173990554",
             {"guruch": "0.08", "mol_goshti": "0.08", "sabzi": "0.05", "kartoshka": "0.08", "piyoz": "0.03"}),
            ("Shurpa", "soup", 32000, None, "450 ml", "20–25 daq.", 4.7, False,
             "Qo'y go'shti va sabzavotlardan tayyorlangan quyuq, to'yimli sho'rva.",
             "1551782450-a2132b4ba21d",
             {"qoy_goshti": "0.15", "kartoshka": "0.15", "sabzi": "0.05", "piyoz": "0.04"}),
            ("Moshxo'rda", "soup", 24000, None, "400 ml", "15–20 daq.", 4.5, False,
             "Mosh, guruch va go'shtdan tayyorlangan yengil tuyuldirilgan sho'rva.",
             "1517433670267-08bbd4be890f",
             {"guruch": "0.06", "mol_goshti": "0.06", "kartoshka": "0.07", "sabzi": "0.04"}),
            ("Lag'mon sho'rva", "soup", 28000, None, "450 ml", "20–25 daq.", 4.6, False,
             "Qo'lda cho'zilgan lag'mon tolalari bilan sersuv sho'rva.",
             "1571091718767-18b5b1457add",
             {"un": "0.10", "mol_goshti": "0.08", "sabzi": "0.05", "pomidor": "0.06", "piyoz": "0.03"}),

            ("Mol go'shtli lag'mon", "dough", 36000, None, "500 g", "20–25 daq.", 4.7, False,
             "Qo'lda cho'zilgan lag'mon, sabzavotlar va mol go'shtidan tayyorlangan quyuq qayla.",
             "1569718212165-3a8278d5f624",
             {"un": "0.15", "mol_goshti": "0.12", "sabzi": "0.06", "pomidor": "0.08", "piyoz": "0.04"}),
            ("Uy mantisi", "dough", 32000, None, "5 dona", "25 daq.", 4.8, True,
             "Yupqa xamir ichida shirali go'shtli qiymali, bug'da pishirilgan uy mantisi.",
             "1563245372-f21724e3856d",
             {"un": "0.12", "mol_goshti": "0.15", "piyoz": "0.05"}),
            ("Go'shtli somsa", "dough", 14000, None, "1 dona", "10 daq.", 4.8, False,
             "Tandirda pishirilgan, qarsildoq xamirli va shirali go'shtli somsa.",
             "1601050690597-df0568f70950",
             {"un": "0.08", "mol_goshti": "0.07", "piyoz": "0.02"}),
            ("Chuchvara", "dough", 28000, None, "400 g", "20–25 daq.", 4.7, False,
             "Mayda go'shtli qiyma bilan to'ldirilgan, sho'rvada qaynatilgan chuchvara.",
             "1559847844-5315695dadae",
             {"un": "0.10", "mol_goshti": "0.09", "piyoz": "0.02"}),
            ("Dimlama", "dough", 40000, None, "500 g", "30–35 daq.", 4.7, False,
             "Go'sht va sabzavotlar qatlam-qatlam qilib sekin dimlab pishirilgan taom.",
             "1577805947697-89e18249d767",
             {"mol_goshti": "0.15", "kartoshka": "0.15", "sabzi": "0.08", "piyoz": "0.05", "pomidor": "0.06"}),
            ("Qovurma lag'mon", "dough", 37000, None, "450 g", "20–25 daq.", 4.6, False,
             "Lag'mon tolalari go'sht va sabzavotlar bilan qovurilgan quruq variant.",
             "1544787219-7f47ccb76574",
             {"un": "0.12", "mol_goshti": "0.10", "sabzi": "0.05", "piyoz": "0.03", "pomidor": "0.05"}),

            ("Norin", "hot", 30000, None, "350 g", "15–20 daq.", 4.5, False,
             "Qo'lda tilib tayyorlangan xamir va go'sht aralashmasidan sovuq taom.",
             "1586444248902-2f64eddc13df",
             {"un": "0.10", "mol_goshti": "0.12", "piyoz": "0.03"}),
            ("Jiz", "hot", 29000, None, "350 g", "20–25 daq.", 4.4, False,
             "Qovurilgan ichki a'zolar va piyozdan tayyorlangan an'anaviy taom.",
             "1587049352846-4a222e784d38",
             {"ichki_azo": "0.20", "piyoz": "0.04", "yog": "0.02"}),
            ("Hasip", "hot", 27000, None, "300 g", "20–25 daq.", 4.5, False,
             "Guruch va ichki a'zolar bilan to'ldirilgan, qovurilgan hasip.",
             "1515823064-d6e0c04616a7",
             {"ichki_azo": "0.15", "guruch": "0.04", "piyoz": "0.03"}),

            ("Achchiq-chuchuk", "salad", 14000, None, "180 g", "5 daq.", 4.7, False,
             "Yangi pomidor, piyoz va ko'katlardan tayyorlangan klassik salat.",
             "1512621776951-a57141f2eefd",
             {"pomidor": "0.10", "piyoz": "0.03", "kokat": "0.01"}),
            ("Vinegret salat", "salad", 13000, None, "200 g", "5 daq.", 4.5, False,
             "Qaynatilgan kartoshka va sabzidan tayyorlangan mayin salat.",
             "1517427294546-5aa121f68e8a",
             {"kartoshka": "0.08", "sabzi": "0.05", "piyoz": "0.02"}),
            ("Ko'k salat", "salad", 12000, None, "180 g", "5 daq.", 4.6, False,
             "Bodring, pomidor va ko'katlardan tayyorlangan yengil salat.",
             "1497034825429-c343d7c6a68f",
             {"bodring": "0.08", "pomidor": "0.08", "kokat": "0.02"}),

            ("Patir non", "bread", 9000, None, "1 dona", "1 daq.", 4.8, True,
             "Tandirda pishirilgan, issiq va xushbo'y an'anaviy non.",
             "1576092768241-dec231879fc3",
             {"un": "0.25", "yog": "0.01"}),
            ("Tandir lavash", "bread", 7000, None, "1 dona", "1 daq.", 4.5, False,
             "Yupqa, yumshoq lavash — har qanday taomga qo'shimcha.",
             "1576092768241-dec231879fc3",
             {"un": "0.15"}),

            ("Halva", "dessert", 11000, None, "150 g", "1 daq.", 4.6, False,
             "Un, shakar va yog'dan tayyorlangan an'anaviy shirinlik.",
             "1546069901-ba9599a7e63c",
             {"shakar": "0.08", "un": "0.05", "yog": "0.02"}),
            ("Pashmak", "dessert", 12000, None, "100 g", "1 daq.", 4.5, False,
             "Ipga o'xshash yengil va shirin an'anaviy tatlı.",
             "1509440159596-0249088772ff",
             {"shakar": "0.10"}),

            ("Ko'k choy", "hot_drink", 6000, None, "0.5 l choynak", "2 daq.", 4.7, True,
             "Dasturxon uchun klassik ko'k choy.",
             "1571934811356-5cc061b6821f",
             {"choy_barg": "0.01"}),
            ("Qora choy", "hot_drink", 6000, None, "0.5 l choynak", "2 daq.", 4.5, False,
             "Quyuq damlangan qora choy.",
             "1517487881594-2787fef5ebf7",
             {"choy_barg": "0.01"}),
            ("Qahva", "hot_drink", 14000, None, "150 ml", "3 daq.", 4.6, False,
             "Yangi tayyorlangan qora qahva (espresso).",
             "1577968897966-3d4325b36b61",
             {}),

            ("Qatiq", "drink", 8000, None, "250 ml", "1 daq.", 4.6, False,
             "Salqin va tabiiy qatiq.",
             "1488477181946-6428a0291777",
             {"qatiq_ing": "0.25"}),
            ("Kompot", "drink", 9000, None, "300 ml", "1 daq.", 4.5, False,
             "Mavsumiy mevalardan tayyorlangan uy kompoti.",
             "1544145945-f90425340c7e",
             {"shakar": "0.03"}),
            ("Ayron", "drink", 7000, None, "300 ml", "1 daq.", 4.6, False,
             "Qatiq asosida tayyorlangan sovutilgan ayron.",
             "1536256263959-770b48d82b0a",
             {"qatiq_ing": "0.30"}),
            ("Gazli ichimlik", "drink", 10000, None, "0.5 l", "1 daq.", 4.4, False,
             "Sovuq gazlangan ichimlik (shishada).",
             "1509042239860-f550ce710b93",
             {}),
            ("Tabiiy sharbat", "drink", 11000, None, "300 ml", "2 daq.", 4.6, False,
             "Yangi siqilgan tabiiy olma sharbati.",
             "1517959105821-eaf2591984ca",
             {"shakar": "0.02"}),
        ]

        product_objs = {}
        for name, cat, price, old, weight, time_est, rating, popular, desc, photo_id, recipe in products:
            product, _ = Product.objects.update_or_create(
                restaurant=restaurant, name=name,
                defaults={
                    "category": cats[cat], "price": price, "old_price": old, "weight": weight,
                    "time_estimate": time_est, "rating": rating, "popular": popular,
                    "description": desc, "image_url": unsplash(photo_id), "is_active": True,
                },
            )
            product_objs[name] = (product, recipe)

        Banner.objects.update_or_create(
            restaurant=restaurant, title="Haftaning aksiyasi",
            defaults={"subtitle": "Farg'ona palovi — 15% chegirma", "badge": "-15%", "sort_order": 1, "is_active": True},
        )
        Banner.objects.update_or_create(
            restaurant=restaurant, title="Yangi taom menyuda",
            defaults={"subtitle": "To'yona palov endi har kuni tayyorlanadi", "badge": "YANGI", "sort_order": 2, "is_active": True},
        )

        # ---- Zal / stollar ----
        tables = [
            ("1", "Asosiy zal"), ("2", "Asosiy zal"), ("3", "Asosiy zal"), ("4", "Asosiy zal"),
            ("5", "Asosiy zal"), ("6", "Asosiy zal"), ("7", "Asosiy zal"), ("8", "Asosiy zal"),
            ("9", "VIP xona"), ("10", "VIP xona"),
            ("11", "Tashqi hovli"), ("12", "Tashqi hovli"), ("13", "Tashqi hovli"), ("14", "Tashqi hovli"),
        ]
        for number, zone in tables:
            Table.objects.update_or_create(
                restaurant=restaurant, number=number, defaults={"zone": zone, "capacity": 4, "is_active": True}
            )

        # ---- Ombor: xomashyo (nomi, birlik, boshlang'ich zaxira, past zaxira chegarasi, narxi/birlik) ----
        ingredients_data = [
            ("guruch", "Guruch", "kg", "80", "15", 14000),
            ("mol_goshti", "Mol go'shti", "kg", "45", "10", 95000),
            ("qoy_goshti", "Qo'y go'shti", "kg", "30", "8", 110000),
            ("tovuq_goshti", "Tovuq go'shti", "kg", "25", "6", 38000),
            ("jigar", "Mol jigari", "kg", "10", "2", 60000),
            ("ichki_azo", "Ichki a'zolar", "kg", "10", "2", 40000),
            ("sabzi", "Sabzi", "kg", "40", "8", 4000),
            ("piyoz", "Piyoz", "kg", "35", "8", 3500),
            ("kartoshka", "Kartoshka", "kg", "50", "10", 3000),
            ("pomidor", "Pomidor", "kg", "20", "5", 6000),
            ("bodring", "Bodring", "kg", "15", "4", 5000),
            ("kokat", "Ko'katlar", "kg", "8", "2", 10000),
            ("un", "Un", "kg", "60", "12", 8000),
            ("yog", "O'simlik yog'i", "l", "25", "5", 18000),
            ("tuz", "Tuz", "kg", "10", "2", 2000),
            ("shakar", "Shakar", "kg", "15", "3", 9000),
            ("tuxum", "Tuxum", "dona", "200", "40", 1200),
            ("noxat", "No'xat", "kg", "10", "2", 16000),
            ("mayiz", "Mayiz", "kg", "6", "1", 35000),
            ("qatiq_ing", "Qatiq (xomashyo)", "l", "20", "5", 12000),
            ("choy_barg", "Choy barglari", "kg", "5", "1", 60000),
        ]
        ingredient_objs = {}
        for key, name, unit, stock, threshold, cost in ingredients_data:
            ingredient, _ = Ingredient.objects.update_or_create(
                restaurant=restaurant, name=name,
                defaults={"unit": unit, "stock_qty": stock, "low_stock_threshold": threshold, "cost_per_unit": cost, "is_active": True},
            )
            ingredient_objs[key] = ingredient

        for name, (product, recipe) in product_objs.items():
            for ing_key, qty in recipe.items():
                RecipeItem.objects.update_or_create(
                    product=product, ingredient=ingredient_objs[ing_key], defaults={"quantity_per_unit": qty}
                )

        make_staff("qozon_admin", "qozon12345", Profile.Role.RESTAURANT_ADMIN, restaurant, "Rustam Xolmatov", "+998 90 123 45 67")
        make_staff("qozon_kuryer", "kuryer12345", Profile.Role.COURIER, restaurant, "Akmal Karimov", "+998 90 111 11 11")
        make_staff("qozon_kassir", "kassir12345", Profile.Role.CASHIER, restaurant, "Shahnoza Rahimova", "+998 90 444 44 44")
        make_staff("qozon_afitsant", "afitsant12345", Profile.Role.WAITER, restaurant, "Dilnoza Yusupova", "+998 90 666 66 66")
        make_staff("qozon_oshxona", "oshxona12345", Profile.Role.KITCHEN, restaurant, "Jahongir Mirzayev", "+998 90 777 77 77")
        make_staff("qozon_omborchi", "omborchi12345", Profile.Role.WAREHOUSE_KEEPER, restaurant, "Gulnoza Saidova", "+998 90 888 88 88")

    # ------------------------------------------------------------------
    # Bellissimo — ikkinchi (ko'p-restoranlilikni ko'rsatish uchun) demo restoran, o'zgarishsiz
    # ------------------------------------------------------------------

    def seed_bellissimo(self):
        restaurant, _ = Restaurant.objects.update_or_create(
            slug="bellissimo",
            defaults={
                "name": "Bellissimo — Pizza & Pasta",
                "accent_color": "#b23a3a",
                "logo_url": "",
                "address": "Toshkent, Yunusobod tumani, 45-uy",
                "phone": "+998 71 233 00 00",
                "is_active": True,
            },
        )

        cats = {}
        for key, name, order in [
            ("pizza", "Pitsa", 1), ("pasta", "Pasta", 2), ("burger", "Burger", 3), ("drink", "Ichimliklar", 4),
        ]:
            cats[key], _ = MenuCategory.objects.update_or_create(
                restaurant=restaurant, name=name, defaults={"sort_order": order}
            )

        products = [
            ("Margherita pitsa", "pizza", 58000, 65000, "30 sm", "20–25 daq.", 4.8, True,
             "Pomidor sousi, mozzarella va rayhon bilan klassik italyan pitsasi.",
             "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=900&q=85"),
            ("Pepperoni pitsa", "pizza", 64000, None, "30 sm", "20–25 daq.", 4.9, True,
             "Achchiq pepperoni kolbasa va mol-qoq pishloq bilan sersuv pitsa.",
             "https://images.unsplash.com/photo-1628840042765-356cda07504e?w=900&q=85"),
            ("Carbonara pasta", "pasta", 46000, None, "350 g", "15–20 daq.", 4.7, True,
             "Qaymoqli sous, bekon va parmezan bilan italyan pastasi.",
             "https://images.unsplash.com/photo-1612874742237-6526221588e3?w=900&q=85"),
            ("Bolognese pasta", "pasta", 44000, None, "350 g", "15–20 daq.", 4.6, False,
             "Pomidor-go'sht sousi bilan klassik spagetti bolognese.",
             "https://images.unsplash.com/photo-1572441713132-51c75654db73?w=900&q=85"),
            ("Cheeseburger", "burger", 38000, None, "320 g", "10–15 daq.", 4.7, True,
             "Mol go'shti kotleti, erigan pishloq va maxsus sous bilan burger.",
             "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=900&q=85"),
            ("Doppio burger", "burger", 48000, None, "420 g", "12–15 daq.", 4.8, False,
             "Ikki qavat go'sht kotleti, bekon va pishloq bilan to'yimli burger.",
             "https://images.unsplash.com/photo-1553979459-d2229ba7433b?w=900&q=85"),
            ("Kola", "drink", 10000, None, "0.5 l", "1 daq.", 4.5, False,
             "Sovuq gazlangan ichimlik.", "https://images.unsplash.com/photo-1554866585-cd94860890b7?w=900&q=85"),
            ("Limonad", "drink", 12000, None, "0.4 l", "1 daq.", 4.6, False,
             "Uy sharbati asosida tayyorlangan limonad.",
             "https://images.unsplash.com/photo-1621263764928-df1444c5e859?w=900&q=85"),
        ]
        for name, cat, price, old, weight, time_est, rating, popular, desc, img in products:
            Product.objects.update_or_create(
                restaurant=restaurant, name=name,
                defaults={
                    "category": cats[cat], "price": price, "old_price": old, "weight": weight,
                    "time_estimate": time_est, "rating": rating, "popular": popular,
                    "description": desc, "image_url": img, "is_active": True,
                },
            )

        Banner.objects.update_or_create(
            restaurant=restaurant, title="2 ta pitssaga — 1 tasi bepul",
            defaults={"subtitle": "Har chorshanba kuni amal qiladi", "badge": "AKSIYA", "sort_order": 1, "is_active": True},
        )
        Banner.objects.update_or_create(
            restaurant=restaurant, title="Yangi: Doppio burger",
            defaults={"subtitle": "Ikki qavat go'sht bilan endi menyuda", "badge": "YANGI", "sort_order": 2, "is_active": True},
        )

        make_staff("bellissimo_admin", "bellissimo123", Profile.Role.RESTAURANT_ADMIN, restaurant, "Nodira Yusupova", "+998 90 222 22 22")
        make_staff("bellissimo_kuryer", "kuryer12345", Profile.Role.COURIER, restaurant, "Jasur Yo'ldoshev", "+998 90 333 33 33")
        make_staff("bellissimo_kassir", "kassir12345", Profile.Role.CASHIER, restaurant, "Malika Tosheva", "+998 90 555 55 55")
