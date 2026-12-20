"""Area unit conversion (AG-16 / FM-02, LA-02).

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
