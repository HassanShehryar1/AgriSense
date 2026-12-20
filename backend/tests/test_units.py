"""AG-16: area unit conversion (no database needed)."""
from decimal import Decimal

import pytest

from app.units import UnknownAreaUnit, from_acres, to_acres


@pytest.mark.parametrize(
    "value, unit, acres",
    [
        ("12", "acre", Decimal("12.0000")),
        ("8", "kanal", Decimal("1.0000")),
        ("5", "kanal", Decimal("0.6250")),
        ("1", "hectare", Decimal("2.4711")),
    ],
)
def test_to_acres(value, unit, acres):
    assert to_acres(value, unit) == acres


@pytest.mark.parametrize(
    "acres, unit, shown",
    [
        ("12", "acre", Decimal("12.00")),
        ("1", "kanal", Decimal("8.00")),
        ("2.4711", "hectare", Decimal("1.00")),
    ],
)
def test_from_acres(acres, unit, shown):
    assert from_acres(acres, unit) == shown


@pytest.mark.parametrize("value, unit", [("40", "kanal"), ("3", "hectare"), ("7.5", "acre")])
def test_round_trip_keeps_the_area(value, unit):
    assert from_acres(to_acres(value, unit), unit) == Decimal(value).quantize(Decimal("0.01"))


def test_unknown_unit_is_rejected():
    with pytest.raises(UnknownAreaUnit):
        to_acres("1", "bigha")


# ---------- AG-21: weight and per-area rates ----------

from app.units import UnknownWeightUnit, from_kg, rate_from_per_acre, rate_to_per_acre, to_kg  # noqa: E402


def test_maund_is_40_kg():
    assert to_kg("12", "maund") == Decimal("480.00")
    assert from_kg("480", "maund") == Decimal("12.00")
    assert from_kg("480", "kg") == Decimal("480.00")


def test_rate_per_kanal_and_per_acre():
    assert rate_to_per_acre("6.25", "kanal") == Decimal("50.0000")
    assert rate_from_per_acre("50", "kanal") == Decimal("6.25")
    assert rate_from_per_acre("50", "acre") == Decimal("50.00")


def test_unknown_weight_unit_is_rejected():
    with pytest.raises(UnknownWeightUnit):
        to_kg("1", "ton")
