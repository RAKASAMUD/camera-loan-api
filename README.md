# Camera Loan API

REST API peminjaman kamera untuk **Lab Project AWS Cloud Computing (Week 12)**.
Track: **A - Cloud VM (EC2 + RDS MySQL)**.

## Use case
Mencatat peminjaman kamera: kamera apa, siapa yang meminjam, kapan dipinjam, batas kembali, dan statusnya.

## Arsitektur
![Architecture](docs/architecture.png)

- **EC2** (Amazon Linux 2023, tanpa IAM role) di public subnet menjalankan Node.js + Express.
- **RDS MySQL** di private subnet, hanya bisa diakses dari security group EC2 (`loan-app-sg`).
- Detail: lihat [`docs/design-brief.md`](docs/design-brief.md) dan [`docs/deployment-plan.md`](docs/deployment-plan.md).

## Layanan AWS yang dipakai
| Layanan | Peran | Alasan |
|---|---|---|
| VPC, subnet, route table, Internet Gateway | Jaringan terisolasi | Memisahkan public subnet (app) dan private subnet (DB) |
| Security Group (`loan-app-sg`, `loan-db-sg`) | Firewall | DB hanya menerima 3306 dari SG aplikasi |
| EC2 `t3.micro` | Server aplikasi Node.js | Kontrol penuh atas VM, cocok untuk Track A |
| RDS MySQL 8.4 `db.t3.micro` | Database terkelola | Backup dan patching dikelola AWS, data terpisah dari server |

Trade-off: tanpa NAT Gateway dan Elastic IP untuk menekan biaya (IP publik EC2 berubah bila di-stop/start); Single-AZ agar murah, dengan konsekuensi tidak ada failover otomatis; EC2 tanpa IAM role karena app tidak memanggil API AWS.

## Entity: `loans`
| Field | Tipe | Keterangan |
|---|---|---|
| id | INT (PK, auto) | |
| camera_name | VARCHAR(100) | nama kamera |
| borrower_name | VARCHAR(100) | nama peminjam |
| loan_date | DATE | tanggal pinjam |
| due_date | DATE | batas kembali |
| status | ENUM | `BORROWED` / `RETURNED` |

## Endpoint
| Method | Path | Fungsi |
|---|---|---|
| POST | `/loans` | Buat peminjaman baru |
| GET | `/loans` | Daftar semua peminjaman |
| GET | `/loans/:id` | Detail satu peminjaman |
| PUT | `/loans/:id` | Ubah data / status |
| DELETE | `/loans/:id` | Hapus peminjaman |
| GET | `/health` | Cek aplikasi + koneksi DB |

## Menjalankan
```bash
npm install
cp .env.example .env      # isi DB_HOST (endpoint RDS), DB_USER, DB_PASSWORD
mysql -h <DB_HOST> -u <DB_USER> -p < sql/schema.sql
npm run check-db          # tes koneksi
npm start
```

Agar aplikasi tetap hidup setelah reboot atau crash, jalankan sebagai service systemd:
```bash
sudo cp deploy/camera-loan.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now camera-loan
```
Langkah AWS lengkap: [`docs/deployment-plan.md`](docs/deployment-plan.md).

## Contoh request
```bash
curl -X POST http://<EC2_IP>:3000/loans -H "Content-Type: application/json" \
  -d '{"camera_name":"Canon EOS 200D","borrower_name":"Budi","loan_date":"2026-11-24","due_date":"2026-11-27"}'
curl http://<EC2_IP>:3000/loans
curl -X PUT http://<EC2_IP>:3000/loans/1 -H "Content-Type: application/json" \
  -d '{"status":"RETURNED"}'
curl -X DELETE http://<EC2_IP>:3000/loans/1
```

## Pengujian dan bukti
Skenario dan hasil ada di [`docs/evidence/TESTING.md`](docs/evidence/TESTING.md) dan [`docs/evidence/CHECKLIST.md`](docs/evidence/CHECKLIST.md): fungsi CRUD, persistence (restart + reboot), keamanan (RDS tidak bisa diakses dari internet, hanya port 22/3000 terbuka), serta failure/recovery (aplikasi dimatikan, RDS dimatikan).

## Video demo
<!-- TODO: isi link video (3-5 menit, akses publik) -->
Link: _belum diisi_

## Cleanup
Setelah bukti dan video selesai, hentikan resource agar tidak ada biaya:
1. EC2 -> `loan-app` -> Terminate instance.
2. RDS -> `loan-db` -> Delete (hapus final snapshot dan automated backup bila tidak perlu).
3. VPC -> hapus `loan-vpc` (otomatis membersihkan subnet, route table, IGW) setelah EC2 dan RDS hilang; hapus juga DB subnet group `loan-db-subnet` dan security group.
4. Hapus key pair `loan-key` bila tidak dipakai lagi.

## Struktur
```
src/        kode API (server.js, db.js)
sql/        schema database
scripts/    check-db.js (tes koneksi EC2 -> RDS)
deploy/     unit systemd (camera-loan.service)
docs/       diagram, design brief, deployment plan, panduan setup AWS
docs/evidence/  screenshot dan output test
```
