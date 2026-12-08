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

## As-built: perbedaan dari rencana awal
Lab yang dipakai (AWS Academy, akun sandbox) membatasi izin IAM: `ec2:CreateVpc`, `ec2:RunInstances`, `rds:CreateDBSubnetGroup`, dan `ec2:ModifyNetworkInterfaceAttribute` ditolak. Maka implementasi sebenarnya:

| Rencana | Implementasi (as-built) |
|---|---|
| VPC baru `loan-vpc` | **LabVPC** bawaan lab (`10.16.0.0/16`), 2 public + 2 private subnet di us-east-1a/1b |
| EC2 baru `loan-app` (Amazon Linux 2023) | **Instance bawaan lab** `MonolithicAppServer` (Ubuntu 20.04, t2.micro, Public Subnet1, tanpa IAM role). Aplikasi ini dipasang di sana; aplikasi contoh lab tetap berjalan di port 80, aplikasi kita di port 3000. Node 18 dipasang di home user karena bawaannya Node 10. |
| SG aplikasi `loan-app-sg` | SG milik lab ditambah aturan **TCP 3000**; `loan-app-sg` dibuat tetapi tidak bisa dipasang ke instance |
| SG database `loan-db-sg` (3306 dari SG aplikasi) | Sesuai rencana: 3306 hanya dari security group (SG lab dan `loan-app-sg`), bukan IP |
| DB subnet group `loan-db-subnet` | Subnet group bawaan LabVPC (Private Subnet 1 dan 2) |
| RDS MySQL, Public access No | Sesuai rencana (`db.t3.micro`, MySQL 8.4, Single-AZ) |

Catatan: instance lab dibuat ulang setiap Start Lab, sehingga pemasangan aplikasi harus diulang bila lab di-restart (langkah ada di `docs/deployment-plan.md`; unit systemd perlu path `ubuntu` dan Node 18).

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
| GET | `/` | Halaman web (UI) untuk mengelola peminjaman |

UI web (React + Vite + komponen shadcn/Watermelon, ikon Lucide, palet putih-biru-kuning) memanggil endpoint di atas dari origin yang sama. Source ada di `web/`, hasil build di `public/` (sudah di-commit, jadi server tidak perlu Node build). Build ulang: `cd web && npm install && npm run build`.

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
Durasi 3 menit 5 detik, tanpa suara, dengan keterangan teks di layar. Isinya: demo UI (tambah, lihat, kembalikan, hapus data) yang direkam langsung dari aplikasi di EC2, bukti REST API (curl CRUD dan validasi), walkthrough AWS Console (VPC, security group, RDS, EC2), lalu hasil uji deployment, persistence, keamanan, dan failure/recovery. Output terminal pada video diambil dari berkas di `docs/evidence/` (header HTTP yang tidak penting diringkas; berkas lengkap ada di folder itu).

File: [`docs/demo/camera-loan-demo.mp4`](docs/demo/camera-loan-demo.mp4) (di GitHub: https://github.com/RAKASAMUD/camera-loan-api/blob/main/docs/demo/camera-loan-demo.mp4)

## Cleanup
Setelah bukti dan video selesai, hentikan resource agar tidak ada biaya:
1. EC2 -> `loan-app` -> Terminate instance.
2. RDS -> `loan-db` -> Delete (hapus final snapshot dan automated backup bila tidak perlu).
3. VPC -> hapus `loan-vpc` (otomatis membersihkan subnet, route table, IGW) setelah EC2 dan RDS hilang; hapus juga DB subnet group `loan-db-subnet` dan security group.
4. Hapus key pair `loan-key` bila tidak dipakai lagi.

## Struktur
```
src/        kode API (server.js, db.js)
web/        source UI (React + Vite); hasil build ada di public/
public/     UI hasil build, dilayani Express
sql/        schema database
scripts/    check-db.js (tes koneksi EC2 -> RDS)
deploy/     unit systemd (camera-loan.service)
docs/       diagram, design brief, deployment plan, panduan setup AWS
docs/evidence/  screenshot dan output test
```
