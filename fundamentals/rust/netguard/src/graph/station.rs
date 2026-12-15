use std::collections::HashSet;

pub struct Station {
    pub name: String,
    pub bindings: HashSet<usize>,
}

impl Station {
    pub fn new(name: &str) -> Self {
        Self {
            name: name.into(),
            bindings: HashSet::new(),
        }
    }

    pub fn new_with_bindings(name: &str, bindings: Vec<usize>) -> Self {
        Self {
            name: name.into(),
            bindings: bindings.into_iter().collect(),
        }
    }

    pub fn add_binding(&mut self, index: usize) -> bool {
        self.bindings.insert(index)
    }

    pub fn has_binding(&self, index: usize) -> bool {
        self.bindings.contains(&index)
    }
    
    pub fn bindings(&self) -> impl Iterator<Item= usize> {
        self.bindings.iter().copied()
    }
}
