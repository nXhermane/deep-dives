mod algorithms;
mod graph;
mod structures;

use crate::algorithms::connected_components::connected_components;
use crate::graph::network::Network;
use crate::graph::station::Station;

fn main() {
    let mut network = Network::new(vec![
        Station::new_with_bindings("A", vec![1]),
        Station::new_with_bindings("B", vec![0, 2]),
        Station::new_with_bindings("C", vec![0, 1]),
    ]);
    println!(
        "Nombre de composant connexe avant l'ajout de D : {}",
        connected_components(&network)
    );
    network.add(Station::new("D"));
    println!(
        "Nombre de composant connexe après l'ajout de D : {}",
        connected_components(&network)
    );
    network.bind("B", "D");
    println!(
        "Nombre de composant connexe après liaison avec B: {}",
        connected_components(&network)
    );
    println!("Hello, NetGuard!");
}
