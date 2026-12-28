use crate::Network;
use crate::structures::bitset::FixedBitset;

pub fn dfs(network: &Network, start: usize, visited: &mut FixedBitset, excluded: Option<usize>) {
    let mut stack = vec![start];

    while let Some(current) = stack.pop() {
        if Some(current) == excluded || visited.get(current) {
            continue;
        }

        visited.set(current);

        if let Some(station) = network.stations.get(current) {
            for binding in station.bindings() {
                if Some(binding) != excluded && !visited.get(binding) {
                    stack.push(binding);
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::dfs;
    use crate::structures::bitset::FixedBitset;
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
    fn dfs_marque_les_stations_accessibles_sans_visiter_les_autres_groupes() {
        let network = network_with_edges(4, &[(0, 1), (1, 2)]);
        let mut visited = FixedBitset::new(4);

        dfs(&network, 1, &mut visited, None);

        assert!(visited.get(0));
        assert!(visited.get(1));
        assert!(visited.get(2));
        assert!(!visited.get(3));
    }

    #[test]
    fn dfs_marque_une_station_isolee() {
        let network = network_with_edges(1, &[]);
        let mut visited = FixedBitset::new(1);

        dfs(&network, 0, &mut visited, None);

        assert!(visited.get(0));
    }

    #[test]
    fn dfs_visite_toutes_les_stations_dun_cycle() {
        let network = network_with_edges(3, &[(0, 1), (1, 2), (2, 0)]);
        let mut visited = FixedBitset::new(3);

        dfs(&network, 0, &mut visited, None);

        assert!(visited.get(0));
        assert!(visited.get(1));
        assert!(visited.get(2));
    }
}
