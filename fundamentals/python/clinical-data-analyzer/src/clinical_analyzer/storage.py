from typing import TypedDict
from clinical_analyzer.domain import Observation

class ObservationStore:
    
    def __init__(self) -> None:
        self._observations: list[Observation] = []
        self._id_index: set[str] = set()
    
    def add(self, observation: Observation) -> tuple[bool, str | None]:
        obs_id = observation.get("id")
        if not obs_id:
            return False, "Missing observation ID"
        
        if obs_id in self._id_index:
            return False, f"Observation with id '{obs_id}' already exists"
        
        self._observations.append(observation)
        self._id_index.add(obs_id)
        return True, None
    
    def get_all(self) -> list[Observation]:
        return self._observations.copy()
    
    def get_by_patient(self, patient_id: str) -> list[Observation]:
        return [o for o in self._observations if o.get("patient_id") == patient_id]
    
    def get_by_metric(self, metric: str) -> list[Observation]:
        return [o for o in self._observations if o.get("metric") == metric]
    
    def __len__(self) -> int:
        return len(self._observations)
    
    def __contains__(self, obs_id: str) -> bool:
        return obs_id in self._id_index
