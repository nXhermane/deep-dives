use crate::algorithms::dfs::dfs;
use crate::structures::bitset::FixedBitset;
use crate::Network;

pub fn connected_components(network: &Network) -> usize {
    let mut visited = FixedBitset::new(network.stations.len());
    let mut counter = 0;
    for (index, _) in network.stations.iter().enumerate() {
        if visited.get(index) {
            continue;
        }
        counter += 1;
        dfs(&network, index, &mut visited);
    }
    counter
}

#[cfg(test)]
mod tests {
    use super::connected_components;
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
    fn graphe_vide_ne_contient_aucune_composante() {
        let network = network_with_edges(0, &[]);

        assert_eq!(connected_components(&network), 0);
    }

    #[test]
    fn une_station_isolee_forme_une_composante() {
        let network = network_with_edges(1, &[]);

        assert_eq!(connected_components(&network), 1);
    }

    #[test]
    fn trois_stations_connectees_forment_une_composante() {
        let network = network_with_edges(3, &[(0, 1), (1, 2)]);

        assert_eq!(connected_components(&network), 1);
    }

    #[test]
    fn trois_stations_isolees_forment_trois_composantes() {
        let network = network_with_edges(3, &[]);

        assert_eq!(connected_components(&network), 3);
    }

    #[test]
    fn deux_groupes_independants_forment_deux_composantes() {
        let network = network_with_edges(4, &[(0, 1), (2, 3)]);

        assert_eq!(connected_components(&network), 2);
    }

    #[test]
    fn un_cycle_forme_une_seule_composante() {
        let network = network_with_edges(3, &[(0, 1), (1, 2), (2, 0)]);

        assert_eq!(connected_components(&network), 1);
    }
}
