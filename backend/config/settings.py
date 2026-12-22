"""
QOZON backend sozlamalari.

Demo/portfolio loyihasi uchun soddalashtirilgan: SQLite, DEBUG=True (default),
barcha originlarga CORS ochiq. Maxfiy qiymatlar (SECRET_KEY va h.k.) `.env`
faylidan o'qiladi — `.env.example`ga qarang. Productionda DEBUG=False qiling,
ALLOWED_HOSTS'ni cheklang va CORS_ALLOW_ALL_ORIGINS'ni o'chiring.
"""
import os
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def env_bool(name, default):
    return os.environ.get(name, str(default)).strip().lower() in ("1", "true", "yes", "on")


# .env'da bo'lmasa ham loyiha localda ishlab turishi uchun demo qiymat — productionda
# .env orqali albatta o'zingizning maxfiy qiymatingizni bering.
SECRET_KEY = os.environ.get("SECRET_KEY", "django-insecure-qozon-demo-portfolio-secret-key")

DEBUG = env_bool("DEBUG", True)
ALLOWED_HOSTS = [h.strip() for h in os.environ.get("ALLOWED_HOSTS", "*").split(",") if h.strip()]

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "drf_spectacular",
    "corsheaders",
    "apps.accounts",
    "apps.orders",
    "apps.inventory",
    "apps.payments",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    # Render kabi joylarda static fayllarni (admin, DRF browsable API) alohida server
    # (nginx/CDN) sozlamasdan to'g'ridan-to'g'ri Django orqali xizmat qilish uchun.
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

import dj_database_url

# Localda DATABASE_URL berilmasa — SQLite (o'zgarishsiz). Production'da (Render va h.k.)
# DATABASE_URL env-o'zgaruvchisi orqali tashqi Postgres'ga (masalan, Neon) ulanadi —
# Render'ning bepul web-xizmatlarida doimiy disk yo'q, shuning uchun SQLite fayli har
# qayta ishga tushganda yo'qolib ketadi.
DATABASES = {
    "default": dj_database_url.config(
        default=f"sqlite:///{BASE_DIR / 'db.sqlite3'}",
        conn_max_age=600,
    )
}

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 8}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
]

LANGUAGE_CODE = "uz"
TIME_ZONE = "Asia/Tashkent"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Foydalanuvchi yuklagan rasmlar (menyu, banner, restoran logotipi) shu yerga tushadi.
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"
MAX_UPLOAD_SIZE_MB = 5

# SMS orqali OTP yuborish — haqiqiy provayder (masalan, Eskiz.uz) ulanmagan bo'lsa,
# tizim avtomatik demo rejimda ishlaydi (kod ekranda/javobda ko'rsatiladi, SMS ketmaydi).
# Productionda haqiqiy xabar yuborish uchun quyidagilarni `.env`ga qo'shing.
SMS_PROVIDER = os.environ.get("SMS_PROVIDER", "")  # bo'sh = demo rejim
ESKIZ_EMAIL = os.environ.get("ESKIZ_EMAIL", "")
ESKIZ_PASSWORD = os.environ.get("ESKIZ_PASSWORD", "")

# Click/Payme — kalitlar bo'sh bo'lsa, apps.payments.providers ulanmagan deb hisoblaydi
# va 501 qaytaradi (hech qachon soxta "to'landi" simulyatsiya qilinmaydi).
CLICK_MERCHANT_ID = os.environ.get("CLICK_MERCHANT_ID", "")
CLICK_SERVICE_ID = os.environ.get("CLICK_SERVICE_ID", "")
CLICK_SECRET_KEY = os.environ.get("CLICK_SECRET_KEY", "")
PAYME_MERCHANT_ID = os.environ.get("PAYME_MERCHANT_ID", "")
PAYME_KEY = os.environ.get("PAYME_KEY", "")

# Menyu rasmidan (foto/skrinshot) taom nomi va narxini AI yordamida o'qish uchun —
# bo'sh bo'lsa, /api/accounts/menu/analyze-image/ 503 qaytaradi. Google AI Studio'dan
# (aistudio.google.com) bepul kalit olib, shu yerga qo'ying.
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")

# ---- QOZON frontend ilovalari uchun CORS ----
# customerApp :5173, delivery :5174, kassa :5175, admin :5176, platform :5178
CORS_ALLOW_ALL_ORIGINS = env_bool("CORS_ALLOW_ALL_ORIGINS", True)  # demo — productionda False + CORS_ALLOWED_ORIGINS

# Standart ro'yxatga qo'shimcha: customerApp buyurtmani kuzatishda mijoz tokenini
# ?token= o'rniga shu sarlavhada yuboradi (server/proksi loglarida ochiq qolmasligi uchun).
from corsheaders.defaults import default_headers  # noqa: E402

CORS_ALLOW_HEADERS = list(default_headers) + ["x-customer-token"]

REST_FRAMEWORK = {
    # Standart: ochiq (mijozga qaratilgan ommaviy endpointlar uchun).
    # Xodimlarga tegishli endpointlar JWT talab qiladi (pastga qarang) — permission_classes
    # har bir view'da aniq ko'rsatilgan (IsRestaurantAdmin / IsCourier).
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.AllowAny"],
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ],
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    # Parol/OTP taxmin qilishdan himoya — faqat shu nomlangan scope'larga ega view'larga
    # qo'llanadi (throttle_classes orqali), barcha endpointlarga emas.
    "DEFAULT_THROTTLE_RATES": {
        "otp_request": "10/hour",
        "otp_verify": "10/min",
        "staff_login": "10/min",
    },
}

SPECTACULAR_SETTINGS = {
    "TITLE": "QOZON API",
    "DESCRIPTION": "Restoranlar uchun buyurtma, menyu, ombor va kuryer tizimi — backend API.",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(hours=int(os.environ.get("JWT_ACCESS_HOURS", 12))),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=int(os.environ.get("JWT_REFRESH_DAYS", 14))),
    "ROTATE_REFRESH_TOKENS": False,
}
