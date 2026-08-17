pub struct Aggregator {
    pub window_bits: String,
    pub max_bits: usize,
}

impl Aggregator {
    pub fn new(max_bits: usize) -> Self {
        Self { window_bits: String::new(), max_bits }
    }

    fn bytes_to_bits(bytes: &[u8]) -> String {
        bytes.iter().map(|b| format!("{:08b}", b)).collect::<Vec<_>>().join("")
    }

    pub fn absorb(&mut self, digest: &[u8]) {
        let bits = Self::bytes_to_bits(digest);
        self.window_bits.push_str(&bits);
        if self.window_bits.len() > self.max_bits {
            let start = self.window_bits.len() - self.max_bits;
            self.window_bits = self.window_bits.split_off(start);
        }
    }

    pub fn stats(&self) -> (usize, usize, usize) {
        let ones = self.window_bits.matches('1').count();
        let zeros = self.window_bits.matches('0').count();
        let total = ones + zeros;
        (ones, zeros, total)
    }
}
