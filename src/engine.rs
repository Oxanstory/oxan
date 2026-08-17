use crate::hw::HardwareSnapshot;
use crate::temporal::TemporalChain;
use crate::aggregator::Aggregator;
use sha3::{Digest, Sha3_512};
use sha2::Sha256;
use hmac::{Hmac, Mac};
use rand::RngCore;
use std::time::Instant;
type HmacSha256 = Hmac<Sha256>;

pub struct DefenseEngine {
    pub chain: TemporalChain,
    pub agg: Aggregator,
    pub secret: Vec<u8>,
    pub counter: u64,
    pub capacity_ops_per_sec: usize,
    pub base_multiplier: f64,
}

impl DefenseEngine {
    pub fn new() -> Self {
        let seed = None;
        let mut rng = rand::rngs::OsRng;
        let mut secret = vec![0u8; 32];
        rng.fill_bytes(&mut secret);

        let capacity = Self::measure_capacity(0.2);

        Self {
            chain: TemporalChain::new(seed),
            agg: Aggregator::new(8_192),
            secret,
            counter: 0,
            capacity_ops_per_sec: capacity,
            base_multiplier: 1.0,
        }
    }

    pub fn measure_capacity(duration_secs: f64) -> usize {
        let mut data = [0u8; 64];
        rand::rngs::OsRng.fill_bytes(&mut data);
        let start = Instant::now();
        let mut count = 0usize;
        while (start.elapsed().as_secs_f64()) < duration_secs {
            let mut hasher = Sha256::new();
            hasher.update(&data);
            let _ = hasher.finalize();
            count += 1;
        }
        let elapsed = start.elapsed().as_secs_f64().max(1e-9);
        ((count as f64) / elapsed) as usize
    }

    pub fn capacity_ops_per_sec(&self) -> usize { self.capacity_ops_per_sec }

    pub fn generate_challenge(&mut self) -> Vec<u8> {
        let hw = HardwareSnapshot::take(32);
        let blob = hw.serialize();
        let digest = self.chain.extend(&blob);
        self.agg.absorb(&digest);
        self.counter = self.counter.wrapping_add(1);

        // small tag = HMAC(secret, counter)
        let mut mac = HmacSha256::new_from_slice(&self.secret).expect("HMAC init");
        mac.update(&self.counter.to_be_bytes());
        let tag = mac.finalize().into_bytes();
        let mut chall = Vec::with_capacity(8 + digest.len() + 16);
        chall.extend_from_slice(&self.counter.to_be_bytes());
        chall.extend_from_slice(&digest);
        chall.extend_from_slice(&tag[..16]);
        chall
    }

    pub fn compute_difficulty_bits(&mut self, attacker_factor: f64) -> u32 {
        // effective = capacity * base_multiplier * attacker_factor
        self.capacity_ops_per_sec = Self::measure_capacity(0.15);
        let effective = (self.capacity_ops_per_sec as f64) * self.base_multiplier * attacker_factor;
        let bits = (effective.log2().max(8.0)).min(64.0) as u32;
        bits
    }

    pub fn counter(&self) -> u64 { self.counter }

    // find solution (PoW): find nonce s.t. sha3_512(challenge || nonce) has leading required_bits zeros.
    pub fn find_solution(&self, challenge: &[u8], required_bits: u32, max_trials: Option<usize>) -> Option<(u128, usize)> {
        let mut nonce: u128 = 0;
        let mut attempts: usize = 0;
        loop {
            let mut hasher = Sha3_512::new();
            let mut payload = Vec::with_capacity(challenge.len() + 16);
            payload.extend_from_slice(challenge);
            payload.extend_from_slice(&nonce.to_be_bytes());
            hasher.update(&payload);
            let digest = hasher.finalize();
            if Self::leading_zero_bits(&digest) >= required_bits {
                return Some((nonce, attempts));
            }
            nonce = nonce.wrapping_add(1);
            attempts += 1;
            if let Some(max) = max_trials {
                if attempts >= max { return None; }
            }
        }
    }

    pub fn verify(&self, challenge: &[u8], nonce: u128, required_bits: u32) -> bool {
        let mut hasher = Sha3_512::new();
        let mut payload = Vec::with_capacity(challenge.len() + 16);
        payload.extend_from_slice(challenge);
        payload.extend_from_slice(&nonce.to_be_bytes());
        hasher.update(&payload);
        let digest = hasher.finalize();
        Self::leading_zero_bits(&digest) >= required_bits
    }

    fn leading_zero_bits(digest: &[u8]) -> u32 {
        let mut count = 0u32;
        for &b in digest {
            if b == 0 {
                count += 8;
            } else {
                count += b.leading_zeros();
                break;
            }
        }
        count
    }

    pub fn status(&self) -> serde_json::Value {
        let (ones, zeros, total) = self.agg.stats();
        serde_json::json!({
            "counter": self.counter,
            "capacity_ops_per_sec": self.capacity_ops_per_sec,
            "aggregator": { "ones": ones, "zeros": zeros, "total": total }
        })
    }
}
