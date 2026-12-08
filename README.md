# Camera Loan API

Aplikasi peminjaman kamera yang jalan di AWS: Node.js di EC2, data di RDS MySQL yang private. Dibuat untuk Lab Project AWS Cloud Computing (Week 12), Track A (EC2 + RDS MySQL).

|                 |                                                                                              |
| --------------- | -------------------------------------------------------------------------------------------- |
| Repo            | [https://github.com/RAKASAMUD/camera-loan-api](https://github.com/RAKASAMUD/camera-loan-api) |
| Video demo      | [`docs/demo/camera-loan-demo.mp4`](docs/demo/camera-loan-demo.mp4)                           |
| Aplikasi live   | `http://13.222.169.140:3000/` (hanya selama sesi lab aktif)                                  |
| Bukti pengujian | [`docs/evidence/TESTING.md`](docs/evidence/TESTING.md)                                       |

## Aplikasi apa ini?

Aplikasi untuk mencatat peminjaman kamera: kamera apa, siapa yang pinjam, kapan dipinjam, kapan harus kembali, dan statusnya. Ada REST API dan satu halaman web. Aplikasinya jalan di satu EC2, sedangkan datanya disimpan di RDS MySQL yang tidak bisa diakses dari internet.

Tidak ada load balancer, auto scaling, maupun Multi-AZ. Fokusnya ke dasar Track A: networking, security, persistence, dan recovery.

## Panduan pengecekan

1. Tonton [video demo](docs/demo/camera-loan-demo.mp4): UI, request ke REST API, arsitektur, trade-off, walkthrough Console, lalu test persistence, security, dan failure.
2. Lihat [Arsitektur](#arsitektur) dan [Layanan AWS dan trade-off](#layanan-aws-dan-trade-off).
3. Baca [As-built](#as-built). Izin IAM di lab dibatasi, jadi ada beberapa hal yang berbeda dari rancangan awal.
4. Buka [`TESTING.md`](docs/evidence/TESTING.md). Setiap hasil ada file buktinya di folder yang sama.
5. Kalau mau mencoba sendiri, ikuti [Menjalankan dan menguji](#menjalankan-dan-menguji).

## Masalah

Peminjaman kamera di studio atau kampus sering dicatat lewat chat atau buku. Jadi sulit dicek kamera mana yang masih keluar, dipegang siapa, dan harus kembali kapan. Di sini catatannya ada di satu database, dan tetap aman walau server aplikasinya mati atau diganti.

## Fitur

- CRUD peminjaman lewat REST API (`POST`, `GET`, `PUT`, `DELETE` di `/loans`).
- Validasi input: body kosong atau status yang tidak valid dibalas `400`, id yang tidak ada dibalas `404`.
- `/health` ikut mengecek koneksi ke database, jadi tidak sekadar menjawab "aplikasi hidup".
- UI web (React, komponen shadcn/Watermelon, icon Lucide, warna putih-biru-kuning) untuk tambah, lihat, kembalikan, dan hapus data. Di header ada indikator status database.
- Jalan sebagai service systemd dengan `Restart=always`, jadi hidup lagi sendiri setelah crash atau reboot.

Semuanya sudah dites di AWS sungguhan (akun AWS Academy, us-east-1) pada 8 Desember 2026, tanpa mock.

## Bukti

Detail skenario dan hasilnya ada di [`TESTING.md`](docs/evidence/TESTING.md). Tidak ada unit test otomatis. Semua dites manual pakai `curl`, SSH, dan Console, lalu output-nya disimpan sebagai bukti.

| Pemeriksaan                                           | Hasil                                                              | Bukti                                                                                           |
| ----------------------------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| EC2 terhubung ke RDS                                  | MySQL 8.4.11                                                       | [`07-check-db.txt`](docs/evidence/07-check-db.txt)                                              |
| CRUD dari laptop lewat internet                       | 201, 200, 200, 200, 204, lalu 404 setelah data dihapus             | [`09-crud-test.txt`](docs/evidence/09-crud-test.txt)                                            |
| Validasi input                                        | 400, 400, 404                                                      | [`19-validation-errors.txt`](docs/evidence/19-validation-errors.txt)                            |
| Data tetap ada setelah restart service dan reboot EC2 | Data sama persis                                                   | [`11`](docs/evidence/11-persistence-before.txt), [`12`](docs/evidence/12-persistence-after.txt) |
| RDS tidak bisa dijangkau dari internet                | Dari EC2, endpoint RDS ter-resolve ke IP private `10.16.40.179`    | [`13-security-network.txt`](docs/evidence/13-security-network.txt)                              |
| Proses aplikasi dimatikan (`kill -9`)                 | systemd menjalankannya lagi dalam beberapa detik, PID 410 jadi 937 | [`15-failure-app-kill.txt`](docs/evidence/15-failure-app-kill.txt)                              |
| RDS di-stop lalu di-start                             | `/health` normal lagi ±3 menit setelah Start, tanpa restart app    | [`17`](docs/evidence/17-failure-rds-stop.txt), [`18`](docs/evidence/18-recovery-rds.txt)        |

Satu temuan dari pengujian: waktu RDS benar-benar mati, `/health` malah hang tanpa response karena pool `mysql2` menunggu tanpa batas waktu. Sudah diperbaiki dengan `connectTimeout: 5000` di [`src/db.js`](src/db.js) dan di-commit, tapi belum dites ulang saat RDS mati.

## Arsitektur

Rancangan awal ada di [`docs/architecture.png`](docs/architecture.png). Ini kondisi as-built di lab:

```mermaid
flowchart LR
  C[Client: browser atau curl] -->|HTTP 3000| IGW[Internet Gateway]
  subgraph VPC[LabVPC 10.16.0.0/16, us-east-1]
    IGW --> EC2
    subgraph PUB[Public Subnet 1]
      EC2[EC2 MonolithicAppServer<br/>Node.js 18 + Express<br/>service systemd]
    end
    subgraph PRIV[Private Subnet 1 dan 2]
      RDS[(RDS MySQL 8.4<br/>loan-db, Public access: No)]
    end
    EC2 -->|MySQL 3306| RDS
  end
```

Soal security:

- Dari internet hanya EC2 yang kelihatan (port 22, 80, 3000). RDS tidak punya jalur masuk dari internet.
- `loan-db-sg` hanya menerima port 3306 dari security group lain, bukan dari alamat IP.
- EC2 tanpa IAM role dan tidak ada access key di kode. Password database hanya ada di `.env` di server (permission 600), tidak masuk repo.
- Kelemahan yang masih ada: SSH (22) terbuka ke 0.0.0.0/0 karena itu rule bawaan security group lab. Loginnya memakai key pair. Di production sebaiknya dibatasi ke IP tertentu.

## Layanan AWS dan trade-off

| Kebutuhan                                       | Layanan                                    | File terkait                                                       |
| ----------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------ |
| Network terisolasi, public dan private subnet   | VPC (LabVPC), Internet Gateway             | Diatur lewat Console                                               |
| Firewall per layanan                            | Security group aplikasi dan `loan-db-sg`   | [`deployment-plan.md`](docs/deployment-plan.md)                    |
| Server aplikasi                                 | EC2 (Ubuntu 20.04, t2.micro)               | [`deploy/camera-loan.service`](deploy/camera-loan.service)         |
| Database                                        | RDS MySQL 8.4 `db.t3.micro`                | [`sql/schema.sql`](sql/schema.sql), [`.env.example`](.env.example) |

Trade-off yang diambil:

- **Tanpa NAT Gateway dan Elastic IP**, supaya hemat biaya. Konsekuensinya private subnet tidak bisa keluar ke internet, dan IP publik EC2 berubah kalau instance di-stop lalu di-start.
- **RDS Single-AZ**, supaya murah. Konsekuensinya tidak ada failover otomatis.
- **EC2 tanpa IAM role**, karena aplikasi tidak memanggil API AWS lain. Kalau nanti butuh S3 atau Secrets Manager, role perlu ditambah.
- **Pakai EC2, bukan layanan managed**, karena Track A memang meminta VM. Konsekuensinya patching dan systemd diurus sendiri.

## As-built

Lab (AWS Academy sandbox) membatasi izin IAM, sehingga `ec2:CreateVpc`, `ec2:RunInstances`, `rds:CreateDBSubnetGroup`, dan `ec2:ModifyNetworkInterfaceAttribute` ditolak. Hasil akhirnya berbeda dari rencana awal:

| Rencana                                 | As-built                                                                                                                                                                                                                              |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VPC baru `loan-vpc`                     | **LabVPC** bawaan lab (`10.16.0.0/16`), 2 public + 2 private subnet di us-east-1a/1b                                                                                                                                                  |
| EC2 baru `loan-app` (Amazon Linux 2023) | **Instance bawaan lab** `MonolithicAppServer` (Ubuntu 20.04, t2.micro, Public Subnet1, tanpa IAM role). Aplikasi contoh lab tetap di port 80, aplikasi ini di port 3000. Node 18 dipasang di home user karena bawaannya Node 10.        |
| Security group `loan-app-sg`            | Security group milik lab ditambah rule **TCP 3000**. `loan-app-sg` sempat dibuat, tapi tidak bisa dipasang ke instance                                                                                                                |
| Security group `loan-db-sg`             | Sesuai rencana: 3306 hanya dari security group, bukan IP                                                                                                                                                                              |
| DB subnet group `loan-db-subnet`        | Subnet group bawaan LabVPC (Private Subnet 1 dan 2)                                                                                                                                                                                   |
| RDS MySQL, Public access No             | Sesuai rencana (`db.t3.micro`, MySQL 8.4, Single-AZ)                                                                                                                                                                                  |

Instance lab dibuat ulang setiap Start Lab, jadi kalau lab di-restart aplikasi harus dipasang lagi (langkahnya ada di [`deployment-plan.md`](docs/deployment-plan.md)). Di Ubuntu, unit systemd perlu `User=ubuntu`, path home `ubuntu`, dan Node 18.

## Entity `loans`

| Field         | Tipe           | Keterangan                 |
| ------------- | -------------- | -------------------------- |
| id            | INT (PK, auto) |                            |
| camera_name   | VARCHAR(100)   | nama kamera                |
| borrower_name | VARCHAR(100)   | nama peminjam              |
| loan_date     | DATE           | tanggal pinjam             |
| due_date      | DATE           | batas kembali              |
| status        | ENUM           | `BORROWED` atau `RETURNED` |

## Endpoint

| Method | Path         | Fungsi                      |
| ------ | ------------ | --------------------------- |
| POST   | `/loans`     | Buat peminjaman baru        |
| GET    | `/loans`     | Daftar semua peminjaman     |
| GET    | `/loans/:id` | Detail satu peminjaman      |
| PUT    | `/loans/:id` | Ubah data atau status       |
| DELETE | `/loans/:id` | Hapus peminjaman            |
| GET    | `/health`    | Cek aplikasi dan koneksi DB |
| GET    | `/`          | Halaman web (UI)            |

UI dilayani Express dari origin yang sama. Source ada di `web/`, hasil build ada di `public/` dan sudah di-commit, jadi server tidak perlu build. Kalau mau build ulang: `cd web && npm install && npm run build`.

## Menjalankan dan menguji

```bash
npm install
cp .env.example .env      # isi DB_HOST (endpoint RDS), DB_USER, DB_PASSWORD
mysql -h <DB_HOST> -u <DB_USER> -p < sql/schema.sql
npm run check-db          # tes koneksi
npm start
```

Supaya aplikasi tetap hidup setelah reboot atau crash, jalankan sebagai service systemd:

```bash
sudo cp deploy/camera-loan.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now camera-loan
```

Contoh request (ganti `<EC2_IP>`):

```bash
curl http://<EC2_IP>:3000/health
curl -X POST http://<EC2_IP>:3000/loans -H "Content-Type: application/json" \
  -d '{"camera_name":"Canon EOS 200D","borrower_name":"Budi","loan_date":"2026-12-08","due_date":"2026-12-11"}'
curl http://<EC2_IP>:3000/loans
curl -X PUT http://<EC2_IP>:3000/loans/1 -H "Content-Type: application/json" -d '{"status":"RETURNED"}'
curl -X DELETE http://<EC2_IP>:3000/loans/1
```

Langkah setup AWS lengkap ada di [`deployment-plan.md`](docs/deployment-plan.md). Cara mengulang semua pengujian ada di bagian 6 [`TESTING.md`](docs/evidence/TESTING.md).

## Kesesuaian dengan deliverable tugas

- **README dan arsitektur as-built**: dokumen ini, bagian Arsitektur dan As-built.
- **Aplikasi yang berfungsi dan walkthrough AWS Console**: video demo (UI, VPC, security group, RDS, EC2), plus screenshot di [`docs/evidence/`](docs/evidence/).
- **Desain arsitektur dan alasan pemilihan layanan (trade-off)**: bagian Layanan AWS dan trade-off di atas, dan slide trade-off di video.
- **Bukti pengujian (API, persistence, security, failure/recovery)**: [`docs/evidence/`](docs/evidence/).

## Yang belum dikerjakan

- Test dengan beban atau konkurensi tinggi.
- Failover Multi-AZ (RDS Single-AZ dipilih demi biaya).
- Test ulang `/health` setelah `connectTimeout`, saat RDS mati.
- Membatasi SSH ke IP tertentu.
- Autentikasi pada API dan UI. Saat ini siapa pun yang tahu alamatnya bisa mengakses.

## Cleanup

Setelah penilaian selesai, resource dihentikan supaya tidak memakai anggaran lab:

1. RDS: pilih `loan-db`, lalu Actions, Stop temporarily (RDS menyala lagi otomatis setelah 7 hari), atau Delete kalau tidak dipakai lagi.
2. EC2: Stop `MonolithicAppServer` (instance bawaan lab, jangan di-terminate), dan hentikan juga instance Cloud9 bawaan lab.
3. Hapus security group `loan-app-sg` yang tidak terpasang, kalau memang tidak diperlukan.

## Struktur

```
src/            kode API (server.js, db.js)
web/            source UI (React + Vite)
public/         hasil build UI, dilayani Express
sql/            schema database
scripts/        check-db.js (tes koneksi EC2 ke RDS)
deploy/         unit systemd (camera-loan.service)
docs/           diagram, design brief, deployment plan
docs/evidence/  screenshot, log pengujian, TESTING.md
docs/demo/      video demo
```

## Tim dan lisensi

Raka Bagus Samudra (NIU 543213). Lisensi MIT, sesuai `package.json`.
