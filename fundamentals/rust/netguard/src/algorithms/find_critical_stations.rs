use crate::algorithms::connected_components::connected_components;
use crate::Network;

pub fn find_critical_stations(network: &Network) -> Vec<usize> {
    let initial_count = connected_components(network, None);
    let mut critical_stations = Vec::new();

    for (index, _) in network.stations.iter().enumerate() {
        let component_count = connected_components(network, Some(index));
        if component_count > initial_count {
            critical_stations.push(index);
        }
    }
    critical_stations
}
    
#[cfg(test)]
mod tests {
    use super::find_critical_stations;
    use crate::{Network, Station};

    fn network_with_edges(station_count: usize, edges: &[(usize, usize)]) -> Network {
        let mut bindings = vec![Vec::new(); station_count];
        for &(left, right) in edges {
            bindings[left].push(right);
            bindings[right].push(left);
        }

        let stations = bindings
            .into_iter()
            .enumerate()
            .map(|(index, neighbors)| Station::new_with_bindings(&format!("S{index}"), neighbors))
            .collect();
        Network::new(stations)
    }

    #[test]
    fn trouve_les_stations_ponts_dune_chaine() {
        let network = network_with_edges(4, &[(0, 1), (1, 2), (2, 3)]);

        assert_eq!(find_critical_stations(&network), vec![1, 2]);
    }

    #[test]
    fn ne_trouve_aucune_station_critique_dans_un_cycle() {
        let network = network_with_edges(3, &[(0, 1), (1, 2), (2, 0)]);

        assert!(find_critical_stations(&network).is_empty());
    }

    #[test]
    fn detecte_une_station_critique_dans_un_reseau_deja_deconnecte() {
        let network = network_with_edges(5, &[(0, 1), (1, 2), (3, 4)]);

        assert_eq!(find_critical_stations(&network), vec![1]);
    }

    #[test]
    fn ne_trouve_aucune_station_critique_dans_un_reseau_vide() {
        let network = network_with_edges(0, &[]);

        assert!(find_critical_stations(&network).is_empty());
    }
}
