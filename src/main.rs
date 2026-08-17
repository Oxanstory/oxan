use quantum_defense::engine::DefenseEngine;
use std::time::Duration;

fn main() {
    println!("Hardware-Time Stateful Defense v3 — Rust prototype");
    let mut engine = DefenseEngine::new();

    println!("Measured local capacity (ops/sec approx): {}", engine.capacity_ops_per_sec());
    println!("Starting adaptive defense (press Ctrl+C to stop)...");

    loop {
        let challenge = engine.generate_challenge();
        let bits = engine.compute_difficulty_bits(1.0);
        println!("Challenge #{}  difficulty_bits={}", engine.counter(), bits);
        println!("challenge (prefix): {}", &hex::encode(&challenge)[..48]);

        // demo-limited solver (bounded attempts for responsiveness)
        match engine.find_solution(&challenge, bits.min(20), Some(1_000_000)) {
            Some((nonce, attempts)) => {
                println!("Solved (demo bound) nonce={} attempts={}", nonce, attempts);
            }
            None => {
                println!("No solution found within demo trial limit");
            }
        }

        println!("Status: {}", engine.status());
        std::thread::sleep(Duration::from_millis(250));
    }
}
