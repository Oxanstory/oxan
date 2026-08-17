use sha3::{Digest, Sha3_512};
pub struct TemporalChain {
    prev: Vec<u8>,
}

impl TemporalChain {
    pub fn new(seed: Option<&[u8]>) -> Self {
        let base = seed.map(|s| s.to_vec()).unwrap_or_else(|| {
            let mut d = Sha3_512::new();
            d.update(b"hardware-time-seed");
            d.finalize().to_vec()
        });
        Self { prev: base }
    }

    pub fn extend(&mut self, blob: &[u8]) -> Vec<u8> {
        let mut d = Sha3_512::new();
        d.update(&self.prev);
        d.update(blob);
        let out = d.finalize().to_vec();
        self.prev = out.clone();
        out
    }
}
