from django.db import migrations

# Keng tarqalgan xomashyo/mahsulotlar — admin/omborchi "Yangi xomashyo qo'shish" oynasida
# qidirib tanlashi uchun. Shtrix kod qasddan bo'sh: haqiqiy UPC/EAN bazasi emas, xodimlar
# real mahsulotni birinchi marta qo'shganda o'zi to'ladi.
CATALOG = [
    # (nomi, birligi, kategoriyasi)
    ("Kartoshka", "kg", "vegetable"),
    ("Piyoz", "kg", "vegetable"),
    ("Sabzi", "kg", "vegetable"),
    ("Pomidor", "kg", "vegetable"),
    ("Bodring", "kg", "vegetable"),
    ("Bulg'or qalampiri", "kg", "vegetable"),
    ("Baqlajon", "kg", "vegetable"),
    ("Karam", "kg", "vegetable"),
    ("Sarimsoq", "kg", "vegetable"),
    ("Ko'k piyoz", "kg", "vegetable"),
    ("Rayhon", "kg", "vegetable"),
    ("Укроp", "kg", "vegetable"),
    ("Petrushka", "kg", "vegetable"),
    ("Achchiq qalampir", "kg", "vegetable"),
    ("Limon", "kg", "vegetable"),
    ("Mol go'shti", "kg", "meat"),
    ("Qo'y go'shti", "kg", "meat"),
    ("Tovuq go'shti", "kg", "meat"),
    ("Tovuq filesi", "kg", "meat"),
    ("Qiyma (farsh)", "kg", "meat"),
    ("Jigar", "kg", "meat"),
    ("Baliq filesi", "kg", "meat"),
    ("Kolbasa", "kg", "meat"),
    ("Sosiska", "kg", "meat"),
    ("Sut", "l", "dairy"),
    ("Qaymoq", "kg", "dairy"),
    ("Tvorog", "kg", "dairy"),
    ("Pishloq", "kg", "dairy"),
    ("Sariyog'", "kg", "dairy"),
    ("Tuxum", "dona", "dairy"),
    ("Yogurt", "l", "dairy"),
    ("Qatiq", "l", "dairy"),
    ("Guruch", "kg", "grain"),
    ("Un (oliy nav)", "kg", "grain"),
    ("Makaron", "kg", "grain"),
    ("Lavash non", "dona", "grain"),
    ("Non", "dona", "grain"),
    ("Grechka", "kg", "grain"),
    ("Yasmiq (loviya)", "kg", "grain"),
    ("Mosh", "kg", "grain"),
    ("Tuz", "kg", "spice"),
    ("Shakar", "kg", "spice"),
    ("Qora qalampir", "kg", "spice"),
    ("Qizil qalampir (kukun)", "kg", "spice"),
    ("Zira", "kg", "spice"),
    ("Zafaron", "g", "spice"),
    ("Sarimsoq kukuni", "kg", "spice"),
    ("Lavr bargi", "g", "spice"),
    ("Tomat pastasi", "kg", "spice"),
    ("Sirka", "l", "spice"),
    ("Soya sousi", "l", "spice"),
    ("O'simlik yog'i", "l", "oil"),
    ("Zaytun yog'i", "l", "oil"),
    ("Kunjut yog'i", "l", "oil"),
    ("Dumba yog'i", "kg", "oil"),
    ("Koka-Kola 0.5L", "dona", "drink"),
    ("Fanta 0.5L", "dona", "drink"),
    ("Sprite 0.5L", "dona", "drink"),
    ("Mineral suv 0.5L", "dona", "drink"),
    ("Gazlashgan suv 1.5L", "dona", "drink"),
    ("Qora choy", "kg", "drink"),
    ("Ko'k choy", "kg", "drink"),
    ("Qahva (loviya)", "kg", "drink"),
    ("Tabiiy sharbat", "l", "drink"),
    ("Kompot", "l", "drink"),
]


def seed_catalog(apps, schema_editor):
    IngredientCatalog = apps.get_model("inventory", "IngredientCatalog")
    IngredientCatalog.objects.bulk_create(
        [IngredientCatalog(name=name, unit=unit, category=category) for name, unit, category in CATALOG],
        ignore_conflicts=True,
    )


def unseed_catalog(apps, schema_editor):
    IngredientCatalog = apps.get_model("inventory", "IngredientCatalog")
    IngredientCatalog.objects.filter(name__in=[name for name, _, _ in CATALOG]).delete()


class Migration(migrations.Migration):
    dependencies = [
        ("inventory", "0002_ingredient_barcode_ingredientcatalog"),
    ]

    operations = [
        migrations.RunPython(seed_catalog, unseed_catalog),
    ]
