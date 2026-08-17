#![cfg(feature = "tpm")]
// optional TPM interface (requires --features tpm and tss-esapi crate + system TPM)
use tss_esapi::{Context, TctiNameConf};
pub fn read_pcr_sha256() -> Option<Vec<u8>> {
    let tcti = TctiNameConf::from_environment_variable().unwrap_or(TctiNameConf::Mssim(Default::default()));
    if let Ok(mut ctx) = Context::new(tcti) {
        // read PCR 0 as example
        if let Ok(pcrs) = ctx.pcr_read(&[0]) {
            return Some(format!("{:?}", pcrs).into_bytes());
        }
    }
    None
}
