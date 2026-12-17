# domain.py
from typing import TypedDict


class MetricInfo(TypedDict):
    unit: str
    validation: tuple[int, int]


METRICS: dict[str, MetricInfo] = {
    "temperature": {"unit": "°C", "validation": (30, 45)},
    "weight": {"unit": "kg", "validation": (2, 300)},
    "heart_rate": {"unit": "bpm", "validation": (30, 220)},
    "glucose": {"unit": "mmol/L", "validation": (1, 30)},
    "systolic_pressure": {"unit": "mmHg", "validation": (60, 250)},
    "diastolic_pressure": {"unit": "mmHg", "validation": (30, 150)},
}


def get_unit(metric: str) -> str:
    return METRICS[metric]["unit"]


def validate(metric: str, value: int) -> bool:
    min_v, max_v = METRICS[metric]["validation"]
    return min_v <= value <= max_v


def get_range(metric: str) -> tuple[int, int]:
    return METRICS[metric]["validation"]


def is_blank(s: str | None) -> bool:
    """True si None, vide, ou seulement espaces."""
    return s is None or s.strip() == ""


# Observation models

class Observation(TypedDict):
    id: str
    patient_id: str
    metric: str
    value: float
    unit: str
    timestamp: int
    source: str


def is_valid(observation: Observation) -> tuple[bool, str | None]:
    if is_blank(observation.get("id")):
        return False, "Identifier not provided or is invalid"
    
    if is_blank(observation.get("patient_id")):
        return False, "Patient identifier not provided or is invalid"

    metric = observation.get("metric")
    if is_blank(metric) or metric not in METRICS:
        return False, "Metric is not provided or is unknown"

    expected_unit = get_unit(metric)
    actual_unit = observation.get("unit")
    if is_blank(actual_unit) or actual_unit != expected_unit:
        return False, f"Invalid unit: expected '{expected_unit}', got '{actual_unit}'"

    value = observation.get("value")
    if value is not None and not validate(metric, int(value)):
        min_v, max_v = get_range(metric)
        return False, f"Value {value} out of range [{min_v}-{max_v}]"

    return True, None
