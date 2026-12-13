use crate::Network;
use crate::structures::bitset::FixedBitset;

pub fn dfs(network: &Network, start: usize, visited: &mut FixedBitset) {
    let mut stack = vec![start];

    while let Some(current) = stack.pop() {
        if visited.get(current) {
            continue;
        }

        visited.set(current);

        if let Some(station) = network.stations.get(current) {
            for binding in station.get_bindings() {
                if !visited.get(binding) {
                    stack.push(binding);
                }
            }
        }
    }
}
