from .domain import Observation,MetricInfo, is_valid

observation_store: list[Observation] = []

def add_observation(observation: Observation)-> tuple[bool,str | None]:
    is_valid_observation,observation_validation_error = is_valid(observation)

    if not is_valid_observation:
        return False, observation_validation_error

    for obs in observation_store:
        if obs.get('id') == observation.get('id'):
            return False, f"Observation already exist in observation store"

    return True,None
