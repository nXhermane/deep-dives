use crate::Network;
use crate::algorithms::dfs::dfs;
use crate::structures::bitset::FixedBitset;

pub fn connected_components(network: &Network, excluded: Option<usize>) -> usize {
    let mut visited = FixedBitset::new(network.stations.len());
    let mut counter = 0;
    for (index, _) in network.stations.iter().enumerate() {
        if visited.get(index) || Some(index) == excluded {
            continue;
        }

        counter += 1;
        dfs(network, index, &mut visited, excluded);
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

        assert_eq!(connected_components(&network, None), 0);
    }

    #[test]
    fn une_station_isolee_forme_une_composante() {
        let network = network_with_edges(1, &[]);

        assert_eq!(connected_components(&network, None), 1);
    }

    #[test]
    fn exclure_lunique_station_ne_laisse_aucune_composante() {
        let network = network_with_edges(1, &[]);

        assert_eq!(connected_components(&network, None), 1);
        assert_eq!(connected_components(&network, Some(0)), 0);
    }

    #[test]
    fn trois_stations_connectees_forment_une_composante() {
        let network = network_with_edges(3, &[(0, 1), (1, 2)]);

        assert_eq!(connected_components(&network, None), 1);
    }

    #[test]
    fn trois_stations_isolees_forment_trois_composantes() {
        let network = network_with_edges(3, &[]);

        assert_eq!(connected_components(&network, None), 3);
    }

    #[test]
    fn deux_groupes_independants_forment_deux_composantes() {
        let network = network_with_edges(4, &[(0, 1), (2, 3)]);

        assert_eq!(connected_components(&network, None), 2);
    }

    #[test]
    fn un_cycle_forme_une_seule_composante() {
        let network = network_with_edges(3, &[(0, 1), (1, 2), (2, 0)]);

        assert_eq!(connected_components(&network, None), 1);
    }

    #[test]
    fn exclure_une_station_pont_augmente_le_nombre_de_composantes_sans_modifier_le_reseau() {
        let network = network_with_edges(3, &[(0, 1), (1, 2)]);
        let station_names_before: Vec<_> = network
            .stations
            .iter()
            .map(|station| station.name.as_str())
            .collect();
        let mut bindings_before: Vec<Vec<_>> = network
            .stations
            .iter()
            .map(|station| station.bindings().collect())
            .collect();
        for bindings in &mut bindings_before {
            bindings.sort_unstable();
        }

        let normal_count = connected_components(&network, None);
        let excluded_count = connected_components(&network, Some(1));

        let station_names_after: Vec<_> = network
            .stations
            .iter()
            .map(|station| station.name.as_str())
            .collect();
        let mut bindings_after: Vec<Vec<_>> = network
            .stations
            .iter()
            .map(|station| station.bindings().collect())
            .collect();
        for bindings in &mut bindings_after {
            bindings.sort_unstable();
        }

        assert_eq!(normal_count, 1);
        assert_eq!(excluded_count, 2);
        assert!(excluded_count > normal_count);
        assert_eq!(station_names_after, station_names_before);
        assert_eq!(bindings_after, bindings_before);
    }

    #[test]
    fn exclure_une_feuille_preserve_la_composante_des_stations_restantes() {
        let network = network_with_edges(4, &[(0, 1), (0, 2), (0, 3)]);

        assert_eq!(connected_components(&network, None), 1);
        assert_eq!(connected_components(&network, Some(1)), 1);
    }

    #[test]
    fn exclure_une_station_dun_reseau_deja_deconnecte() {
        let network = network_with_edges(5, &[(0, 1), (1, 2), (3, 4)]);

        assert_eq!(connected_components(&network, None), 2);
        assert_eq!(connected_components(&network, Some(1)), 3);
    }
}
