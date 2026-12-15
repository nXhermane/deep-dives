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

#[cfg(test)]
mod tests {
    use super::FixedBitset;

    #[test]
    fn les_bits_sont_faux_apres_creation() {
        let bitset = FixedBitset::new(130);

        for index in 0..130 {
            assert!(!bitset.get(index));
        }
    }

    #[test]
    fn set_marque_uniquement_le_bit_demande() {
        let mut bitset = FixedBitset::new(3);

        bitset.set(1);

        assert!(!bitset.get(0));
        assert!(bitset.get(1));
        assert!(!bitset.get(2));
    }

    #[test]
    fn set_plusieurs_fois_conserve_le_bit_a_vrai() {
        let mut bitset = FixedBitset::new(1);

        bitset.set(0);
        bitset.set(0);

        assert!(bitset.get(0));
    }

    #[test]
    fn set_fonctionne_aux_frontieres_des_mots_de_64_bits() {
        let mut bitset = FixedBitset::new(130);

        bitset.set(63);
        bitset.set(64);
        bitset.set(65);
        bitset.set(129);

        assert!(bitset.get(63));
        assert!(bitset.get(64));
        assert!(bitset.get(65));
        assert!(bitset.get(129));
        assert!(!bitset.get(62));
        assert!(!bitset.get(66));
        assert!(!bitset.get(128));
    }

    #[test]
    #[should_panic]
    fn get_panique_pour_un_indice_hors_limites() {
        let bitset = FixedBitset::new(1);

        bitset.get(1);
    }

    #[test]
    #[should_panic]
    fn set_panique_pour_un_indice_hors_limites() {
        let mut bitset = FixedBitset::new(1);

        bitset.set(1);
    }
}
