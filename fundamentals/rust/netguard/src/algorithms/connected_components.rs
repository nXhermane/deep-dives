use crate::Network;
use crate::algorithms::dfs::dfs;
use crate::structures::bitset::FixedBitset;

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
