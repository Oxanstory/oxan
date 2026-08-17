use rand::rngs::OsRng;
use rand::RngCore;
use sysinfo::{System, SystemExt};
use std::time::{SystemTime, UNIX_EPOCH};

pub struct HardwareSnapshot {
    pub timestamp_ns: u128,
    pub cpu_load: Option<f32>,
    pub mem_used: Option<u64>,
    pub entropy: Vec<u8>,
}

impl HardwareSnapshot {
    pub fn take(entropy_bytes: usize) -> Self {
        let now = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
        let mut sys = System::new();
        sys.refresh_cpu();
        sys.refresh_memory();
        let cpu = sys.global_processor_info().cpu_usage();
        let mem = sys.used_memory();

        let mut buf = vec![0u8; entropy_bytes];
        OsRng.fill_bytes(&mut buf);

        Self {
            timestamp_ns: now,
            cpu_load: Some(cpu as f32),
            mem_used: Some(mem),
            entropy: buf,
        }
    }

    pub fn serialize(&self) -> Vec<u8> {
        let mut out = vec![];
        out.extend_from_slice(&self.timestamp_ns.to_be_bytes());
        out.extend_from_slice(&self.cpu_load.unwrap_or(0.0f32).to_be_bytes());
        out.extend_from_slice(&self.mem_used.unwrap_or(0u64).to_be_bytes());
        out.extend_from_slice(&self.entropy);
        out
    }
}
