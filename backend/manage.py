#!/usr/bin/env python
"""QOZON backend — Django boshqaruv skripti."""
import os
import sys


def main():
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
    try:
        from django.core.management import execute_from_command_line
    except ImportError as exc:
        raise ImportError(
            "Django o'rnatilmagan yoki virtual muhit faollashtirilmagan. "
            "backend/.venv ni faollashtiring va `pip install -r requirements.txt` ishga tushiring."
        ) from exc
    execute_from_command_line(sys.argv)


if __name__ == "__main__":
    main()
