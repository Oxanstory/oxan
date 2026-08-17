# Hardware-Time Stateful Defense v3 — Rust (فارسی)

این پروژه یک پیاده‌سازی عملی (prototype) در Rust از معماری Hardware-Time Stateful Defense است.

ویژگی‌ها
- snapshot سخت‌افزار (timestamp, cpu, mem, entropy)
- زنجیرهٔ زمانی هش (SHA3-512)
- تولید جریان 0/1 پویا و آمار
- اندازه‌گیری ظرفیت محلی و تعیین difficulty به‌صورت adaptive
- رابط اختیاری به liboqs (feature "pqc") و TPM (feature "tpm")

پیش‌نیازها
- Rust (rustup + cargo)
- برای PQC (اختیاری): liboqs و فعال‌سازی feature pqc
- برای TPM (اختیاری): tss-esapi و TPM آماده

ساخت و اجرا
1. نصب Rust:
   curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

2. ساخت پایه:
   cargo build --release

3. اجرای نمونه:
   cargo run --release

با PQC (اگر liboqs نصب است):
   cargo run --release --features pqc

با TPM (اگر TPM و tss-esapi در سیستم است):
   cargo run --release --features tpm

نکات عملی
- این یک prototype است؛ برای محصول واقعی نیاز به طراحی verifier نامتقارن (trapdoor/VDF)، تحلیل هزینه مهاجم و بررسی امنیتی دارد.
- پارامترهای PoW در engine.rs قابل تنظیم‌اند (max trial، boundها، base_multiplier).
- اگر می‌خواهید، می‌توانم:
  - یک Makefile / CI ساده بسازم،
  - نمونه تست‌های واحد بنویسم،
  - یا برای شما repo را push کنم.
