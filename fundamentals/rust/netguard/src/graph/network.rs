use crate::Station;

pub struct Network {
    pub stations: Vec<Station>,
}

impl Network {
    pub fn new(stations: Vec<Station>) -> Self {
        Self { stations }
    }
    pub fn add(&mut self, station: Station) -> () {
        // verifier si la station n'est pas encore present dans ce reseau
        if let Some(_) = self.check_if_station_exist(&station.name) {
            return;
        }
        
        self.stations.push(station);
        println!("Station ajoutée avec success.");
    }
    pub fn bind(&mut self, s1_name: &str, s2_name: &str) -> () {
        let mut s1_index = None;
        let mut s2_index = None;

        for (index, station) in self.stations.iter().enumerate() {
            if station.name == s1_name {
                s1_index = Some(index);
            }
            if station.name == s2_name {
                s2_index = Some(index);
            }
            if s1_index.is_some() && s2_index.is_some() {
                break;
            }
        }

        if s1_index.is_none() || s2_index.is_none() {
            return;
        }

        let s1_idx = s1_index.unwrap();
        let s2_idx = s2_index.unwrap();

        if let Some(s1) = self.stations.get_mut(s1_idx) {
            s1.add_binding(s2_idx);
        }
        if let Some(s2) = self.stations.get_mut(s2_idx) {
            s2.add_binding(s1_idx);
        }

        println!(
            "Liaison entre {} (index {}) et {} (index {}) réussie.",
            s1_name, s1_idx, s2_name, s2_idx
        );
    }

    pub fn get_station_neighbor(&self, name: &str) -> Option<Vec<usize>> {
        self.stations
            .iter()
            .find(|s| s.name == name)
            .map(|s| s.bindings().collect())
    }

    pub fn check_if_station_exist(&self, name: &str) -> Option<usize> {
        self.stations.iter().position(|s| s.name == name)
    }
}
