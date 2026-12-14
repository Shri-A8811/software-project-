from datetime import datetime, timezone
from enum import Enum
import re
from typing import Type, TypeVar
from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

E = TypeVar("E", bound=Enum)

UNIT_TO_KG_FACTOR = {
    "kg": 1.0,
    "kilogram": 1.0,
    "kilograms": 1.0,
    "quintal": 100.0,
    "quintals": 100.0,
    "qtl": 100.0,
    "tons": 1000.0,
    "ton": 1000.0,
    "tonnes": 1000.0,
    "tonne": 1000.0,
    "mt": 1000.0,
    "crates": 25.0,
    "crate": 25.0,
}


def normalize_enum_value(raw: str, enum_cls: Type[E]) -> str:
    """Case-insensitive exact enum matching (replaces fragile .capitalize() calls)."""
    if raw is None:
        allowed = ", ".join(e.value for e in enum_cls)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Value cannot be empty. Allowed: {allowed}",
        )
    cleaned = raw.strip().lower()
    for member in enum_cls:
        if member.value.lower() == cleaned:
            return member.value
    allowed = ", ".join(e.value for e in enum_cls)
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail=f"Invalid value '{raw}'. Allowed values: {allowed}",
    )


def generate_unique_code(db: Session, model, code_col_name: str, prefix: str) -> str:
    """Generates collision-free sequential business codes using MAX(id) + uniqueness check."""
    year = datetime.now(timezone.utc).year
    next_seq = (db.query(func.max(model.id)).scalar() or 0) + 1
    code_col = getattr(model, code_col_name)
    while True:
        candidate = f"{prefix}-{year}-{next_seq:04d}"
        exists = db.query(model.id).filter(code_col == candidate).first()
        if not exists:
            return candidate
        next_seq += 1


def as_naive_utc(dt: datetime) -> datetime:
    """Normalizes timezone-aware or naive datetimes to naive UTC for consistent SQLite arithmetic."""
    if dt.tzinfo is not None:
        return dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt


def normalize_quantity_to_kg(quantity: float, unit: str) -> float:
    """Converts harvest quantities from kg, quintals, tonnes, or crates into normalized kilograms."""
    factor = UNIT_TO_KG_FACTOR.get((unit or "kg").strip().lower(), 1.0)
    return round(float(quantity) * factor, 3)


def validate_hhmm_time(value: str, field_name: str = "time") -> str:
    """Validates HH:MM 24-hour clock format."""
    if not value or not re.match(r"^(?:[01]\d|2[0-3]):[0-5]\d$", value.strip()):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid {field_name} '{value}'. Expected 24-hour HH:MM format (e.g., 08:00).",
        )
    return value.strip()
