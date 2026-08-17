#![cfg(feature = "pqc")]
// optional PQC interface (requires --features pqc and liboqs installed)
use oqs::kem;
pub fn demo_kem() {
    // example with Kyber768 (if liboqs present)
    let alg = kem::Algorithm::Kyber768;
    let (pk, sk) = kem::keypair(alg).expect("KEM keypair");
    let (ct, ss) = kem::encapsulate(&pk).expect("encaps");
    let ss2 = kem::decapsulate(&ct, &sk).expect("decaps");
    assert_eq!(ss, ss2);
    println!("PQC KEM demo OK ({:?}), ss[0..8]={:02x?}", alg, &ss[..8]);
}
