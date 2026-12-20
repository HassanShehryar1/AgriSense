"""Area and weight unit conversion (AG-16 / FM-02, AG-21, LA-02).

Rule: every area is SAVED in acres. It is converted to and from the farm's
preferred unit (farms.area_unit, set by the owner in FM-01) only at the API
edge. So if the owner changes the unit later, old fields still show the
right area.

Punjab land units: 1 acre = 8 kanal. 1 hectare = 2.4710538147 acres.
Keep these factors the same in the mobile/web unit helpers (AG-34).
"""
from decimal import ROUND_HALF_UP, Decimal

ACRES_PER_UNIT: dict[str, Decimal] = {
    "acre": Decimal("1"),
    "kanal": Decimal("0.125"),
    "hectare": Decimal("2.4710538147"),
}

STORE_PLACES = Decimal("0.0001")  # how precisely acres are saved
SHOW_PLACES = Decimal("0.01")  # how precisely an area is shown to users


class UnknownAreaUnit(ValueError):
    pass


def _factor(unit: str) -> Decimal:
    try:
        return ACRES_PER_UNIT[unit]
    except KeyError:
        raise UnknownAreaUnit(f"Unknown area unit: {unit}") from None


def to_acres(value: Decimal | int | float | str, unit: str) -> Decimal:
    """An area in `unit` -> acres, for saving."""
    acres = Decimal(str(value)) * _factor(unit)
    return acres.quantize(STORE_PLACES, rounding=ROUND_HALF_UP)


def from_acres(acres: Decimal | int | float | str, unit: str) -> Decimal:
    """Saved acres -> an area in `unit`, for showing."""
    value = Decimal(str(acres)) / _factor(unit)
    return value.quantize(SHOW_PLACES, rounding=ROUND_HALF_UP)


# ---------- Weight (AG-21) ----------
# Harvest quantities are SAVED in kg and shown in the farm's weight unit
# (farms.weight_unit). 1 maund = 40 kg (standard Pakistani maund).

KG_PER_WEIGHT_UNIT: dict[str, Decimal] = {
    "kg": Decimal("1"),
    "maund": Decimal("40"),
}


class UnknownWeightUnit(ValueError):
    pass


def _weight_factor(unit: str) -> Decimal:
    try:
        return KG_PER_WEIGHT_UNIT[unit]
    except KeyError:
        raise UnknownWeightUnit(f"Unknown weight unit: {unit}") from None


def to_kg(value: Decimal | int | float | str, unit: str) -> Decimal:
    """A weight in `unit` -> kg, for saving."""
    return (Decimal(str(value)) * _weight_factor(unit)).quantize(SHOW_PLACES, rounding=ROUND_HALF_UP)


def from_kg(kg: Decimal | int | float | str, unit: str) -> Decimal:
    """Saved kg -> a weight in `unit`, for showing."""
    return (Decimal(str(kg)) / _weight_factor(unit)).quantize(SHOW_PLACES, rounding=ROUND_HALF_UP)


# ---------- Per-area rates (AG-21) ----------

def rate_to_per_acre(rate: Decimal | int | float | str, area_unit: str) -> Decimal:
    """e.g. kg per kanal -> kg per acre (1 acre = 8 kanal, so x8)."""
    return (Decimal(str(rate)) / _factor(area_unit)).quantize(STORE_PLACES, rounding=ROUND_HALF_UP)


def rate_from_per_acre(rate: Decimal | int | float | str, area_unit: str) -> Decimal:
    """e.g. kg per acre -> kg per kanal (/8)."""
    return (Decimal(str(rate)) * _factor(area_unit)).quantize(SHOW_PLACES, rounding=ROUND_HALF_UP)
