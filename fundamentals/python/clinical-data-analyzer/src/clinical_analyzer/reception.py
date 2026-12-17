from clinical_analyzer.domain import Observation, is_valid
from clinical_analyzer.storage import ObservationStore

class ObservationReceiver:
    
    def __init__(self, store: ObservationStore) -> None:
        self.store = store
        self.stats = {"received": 0, "accepted": 0, "rejected": 0}
    
    def receive(self, raw_obs: dict) -> tuple[bool, str | None]:
        self.stats["received"] += 1
        
        # 1. Validation domaine
        ok, err = is_valid(raw_obs)
        if not ok:
            self.stats["rejected"] += 1
            return False, err
        
        # 2. Stockage (délégation)
        ok, err = self.store.add(raw_obs)  # type: ignore[arg-type]
        if not ok:
            self.stats["rejected"] += 1
            return False, err
        
        self.stats["accepted"] += 1
        return True, None
    
    def receive_batch(self, observations: list[dict]) -> list[tuple[bool, str | None]]:
        return [self.receive(obs) for obs in observations]
