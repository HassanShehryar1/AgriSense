from app.models import Farm


class InvalidFarmData(Exception):
    pass


def _clean(value: str | None) -> str | None:
    if value is None:
        return None
    value = value.strip()
    return value or None


def update_farm_profile(
    farm: Farm,
    *,
    name: str,
    district: str | None,
    tehsil: str | None,
    village: str | None,
    area_unit: str,
    milk_unit: str,
    weight_unit: str,
) -> Farm:
    name = name.strip()
    if not name:
        raise InvalidFarmData("Farm name is required")

    farm.name = name
    farm.district = _clean(district)
    farm.tehsil = _clean(tehsil)
    farm.village = _clean(village)
    farm.area_unit = area_unit
    farm.milk_unit = milk_unit
    farm.weight_unit = weight_unit
    return farm