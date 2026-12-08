# Runbook untuk agy (eksekusi di AWS)

Koordinator: Claude Code (repo lokal). Eksekutor: agy, memakai browser Orca yang sudah login oleh pemilik akun. Semua langkah dilakukan di AWS Learner Lab, region `us-east-1`.

## Aturan
- Jangan menulis password, access key, atau isi `.pem` ke repo, chat, atau screenshot. Password DB ditanyakan ke pemilik akun saat dibutuhkan.
- Jangan membuat/menghapus resource di luar daftar di `docs/deployment-plan.md`.
- Jangan lanjut ke Cleanup sebelum pemilik akun menyatakan video dan semua bukti selesai.
- Setiap bukti disimpan dengan nama persis seperti di `docs/evidence/CHECKLIST.md`. Jika langkah gagal 2-3 kali, berhenti dan laporkan, jangan mengulang tanpa henti.
- Commit hanya atas nama pemilik repo (git config sudah diatur), tanpa trailer Co-Authored-By.

## Tahap
1. **Konfirmasi kondisi.** Semua resource lama sudah hilang. Anggaran Learner Lab tersisa sekitar $17,9 dari $40; pantau angka "Used" di halaman lab.
2. **Bangun dari nol** mengikuti `docs/deployment-plan.md` bagian 1-5, sambil mengambil bukti 01-09 sesuai `CHECKLIST.md`. Urutan: VPC -> SG -> RDS (mulai lebih dulu, butuh beberapa menit) -> EC2. Repo public, jadi `git clone https://github.com/RAKASAMUD/camera-loan-api.git` tanpa login. Laporkan IP/endpoint yang dibuat.
3. **Pasang service systemd** (`docs/evidence/TESTING.md` bagian 0) -> `10-service-status.png`.
4. **Persistence test** (bagian 1) -> `11`, `12`.
5. **Uji keamanan** (bagian 2) -> `13`, `14`.
6. **Failure/recovery** (bagian 3a lalu 3b) -> `15`-`18`.
7. **Validasi input** (bagian 4) -> `19`.
8. Laporkan ke koordinator: daftar file bukti, hasil tiap skenario (sesuai harapan atau tidak), dan IP/endpoint terakhir.

## Video demo (dilakukan pemilik akun)
Urutan 3-5 menit: (1) use case dan diagram, (2) walkthrough Console: VPC, SG, RDS, EC2, (3) demo CRUD, (4) satu skenario failure/recovery, (5) alasan layanan dan trade-off (lihat README).

## Cleanup (hanya setelah disetujui pemilik akun)
Ikuti bagian Cleanup di `README.md`. Foto konsol kosong sebagai bukti terakhir bila diminta.
