pub struct FixedBitset {
    bits: Box<[u64]>,
    len: usize,
}

impl FixedBitset {
    pub fn new(len: usize) -> Self {
        let word_count = len.div_ceil(64);
        Self {
            bits: vec![0; word_count].into_boxed_slice(),
            len,
        }
    }

    pub fn set(&mut self, index: usize) {
        assert!(index < self.len);

        let word = index / 64; // index >> 6;
        let bit = index % 64; //index & 63;

        self.bits[word] |= 1u64 << bit;
    }

    pub fn get(&self, index: usize) -> bool {
        assert!(index < self.len);

        let word = index / 64; // index >> 6;
        let bit = index % 64; //index & 63;

        (self.bits[word] & (1u64 << bit)) != 0
    }
}
