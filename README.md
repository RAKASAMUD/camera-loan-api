# Camera Loan API

> Aplikasi peminjaman kamera di AWS: Node.js di EC2, data di RDS MySQL privat, dan terbukti tetap hidup saat proses mati, server reboot, atau database dihentikan.

Lab Project AWS Cloud Computing (Week 12), Track A: Cloud VM (EC2 + RDS MySQL).

| | |
|---|---|
| Repo | https://github.com/RAKASAMUD/camera-loan-api |
| Video demo | [`docs/demo/camera-loan-demo.mp4`](docs/demo/camera-loan-demo.mp4) (4 menit 22 detik, tanpa suara, keterangan teks) |
| Aplikasi live | `http://13.222.169.140:3000/` hanya selama sesi lab aktif; IP berubah setiap Start Lab dan resource dihentikan setelah penilaian |
| Bukti pengujian | [`docs/evidence/TESTING.md`](docs/evidence/TESTING.md) |

## Apa ini
REST API dan halaman web untuk mencatat peminjaman kamera: kamera apa, siapa peminjamnya, tanggal pinjam, batas kembali, dan statusnya. Aplikasi berjalan di satu VM EC2 dan menyimpan data di RDS MySQL yang tidak bisa diakses dari internet. Proyek ini tidak memakai load balancer, auto scaling, atau Multi-AZ; yang diuji adalah dasar-dasar Track A: jaringan, keamanan, persistence, dan pemulihan.

## Lima menit untuk penilai
1. Tonton [video demo](docs/demo/camera-loan-demo.mp4): UI, bukti REST API, arsitektur, trade-off, walkthrough Console, lalu uji persistence, keamanan, dan failure.
2. Baca [Arsitektur](#arsitektur-dan-model-kepercayaan) dan [Layanan AWS](#layanan-aws-dan-trade-off) di bawah.
3. Cek [As-built](#as-built-perbedaan-dari-rencana-awal): lab membatasi izin IAM, jadi ada perbedaan dari rancangan, dan semuanya dicatat jujur.
4. Buka [`docs/evidence/TESTING.md`](docs/evidence/TESTING.md): setiap hasil punya berkas bukti di folder yang sama.
5. Jalankan sendiri dengan [langkah di bawah](#menjalankan-dan-menguji).

## Masalah
Peminjaman kamera di studio atau kampus biasanya dicatat di chat atau buku. Akibatnya status sulit dicek: kamera mana yang masih keluar, siapa yang memegang, dan kapan harus kembali. Aplikasi ini menyimpan catatan itu di database terpusat yang tetap ada walau server aplikasinya mati atau diganti.

## Fitur
- **CRUD peminjaman** lewat REST API: `POST`, `GET`, `PUT`, `DELETE` pada `/loans`.
- **Validasi input**: body kosong atau status tidak valid menghasilkan `400`; id yang tidak ada menghasilkan `404`.
- **Health check** `/health` yang benar-benar menguji koneksi ke database.
- **UI web** (React, komponen shadcn/Watermelon, ikon Lucide, palet putih-biru-kuning) untuk tambah, lihat, kembalikan, dan hapus data, dengan indikator status database.
- **Service systemd** (`Restart=always`): aplikasi hidup lagi sendiri setelah crash atau reboot.

Yang berfungsi hari ini: semuanya di atas, di akun AWS Academy (sandbox) region us-east-1, diuji pada 8 Desember 2026. Tidak ada bagian yang dimock atau disimulasikan.

## Bukti
Detail skenario dan hasil lengkap ada di [`TESTING.md`](docs/evidence/TESTING.md). Tidak ada unit test otomatis; pengujian dilakukan manual dengan `curl`, SSH, dan Console, lalu keluarannya disimpan.

| Pemeriksaan | Hasil | Bukti |
|---|---|---|
| EC2 terhubung ke RDS | MySQL 8.4.11 | [`07-check-db.txt`](docs/evidence/07-check-db.txt) |
| CRUD dari laptop lewat internet | 201, 200, 200, 200, 204, lalu 404 setelah dihapus | [`09-crud-test.txt`](docs/evidence/09-crud-test.txt) |
| Validasi input | 400, 400, 404 | [`19-validation-errors.txt`](docs/evidence/19-validation-errors.txt) |
| Data tetap ada setelah restart service dan reboot EC2 | Data identik | [`11`](docs/evidence/11-persistence-before.txt), [`12`](docs/evidence/12-persistence-after.txt) |
| RDS tidak terjangkau dari internet | Dari EC2 ter-resolve ke IP privat `10.16.40.179` | [`13-security-network.txt`](docs/evidence/13-security-network.txt) |
| Proses aplikasi dimatikan (`kill -9`) | systemd menghidupkan lagi dalam beberapa detik, PID 410 menjadi 937 | [`15-failure-app-kill.txt`](docs/evidence/15-failure-app-kill.txt) |
| RDS dihentikan lalu dinyalakan | `/health` pulih ±3 menit setelah Start, tanpa restart aplikasi | [`17`](docs/evidence/17-failure-rds-stop.txt), [`18`](docs/evidence/18-recovery-rds.txt) |

Temuan dari pengujian: saat RDS benar-benar mati, `/health` menggantung tanpa respons karena pool `mysql2` menunggu tanpa batas. Perbaikannya `connectTimeout: 5000` di [`src/db.js`](src/db.js). Perbaikan ini sudah di-commit tetapi belum diuji ulang dengan RDS mati.

## Arsitektur dan model kepercayaan
Rancangan awal ada di [`docs/architecture.png`](docs/architecture.png). Diagram di bawah adalah kondisi as-built di lab:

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

Siapa boleh apa:
- Dari internet hanya EC2 yang terlihat (port 22, 80, 3000). RDS tidak punya jalur masuk dari internet.
- `loan-db-sg` menerima port 3306 hanya dari security group, bukan dari alamat IP.
- EC2 tidak punya IAM role dan kode tidak berisi access key. Kredensial database hanya ada di `.env` server (izin 600), tidak di repo.
- Batasan yang diakui: SSH (22) terbuka ke 0.0.0.0/0 karena itu aturan bawaan security group lab; autentikasi memakai key pair. Di produksi akan dibatasi ke IP tertentu.

## Layanan AWS dan trade-off
| Kebutuhan | Layanan | Berkas terkait |
|---|---|---|
| Jaringan terisolasi, subnet publik dan privat | VPC (LabVPC), Internet Gateway | Dikonfigurasi di Console |
| Firewall per layanan | Security Group aplikasi dan `loan-db-sg` | [`deployment-plan.md`](docs/deployment-plan.md) |
| Server aplikasi | EC2 (Ubuntu 20.04, t2.micro) | [`deploy/camera-loan.service`](deploy/camera-loan.service) |
| Database terkelola | RDS MySQL 8.4 `db.t3.micro` | [`sql/schema.sql`](sql/schema.sql), [`.env.example`](.env.example) |

Trade-off yang diambil:
- **Tanpa NAT Gateway dan Elastic IP** untuk menekan biaya. Akibatnya subnet privat tidak bisa keluar ke internet dan IP publik EC2 berubah bila di-stop atau start.
- **RDS Single-AZ** agar murah. Akibatnya tidak ada failover otomatis.
- **EC2 tanpa IAM role** karena aplikasi tidak memanggil API AWS lain. Bila nanti perlu S3 atau Secrets Manager, role harus ditambah.
- **EC2, bukan layanan terkelola**, untuk kontrol penuh atas VM sesuai Track A. Harga yang dibayar: patching dan systemd dikelola sendiri.

## As-built: perbedaan dari rencana awal
Lab yang dipakai (AWS Academy, akun sandbox) membatasi izin IAM: `ec2:CreateVpc`, `ec2:RunInstances`, `rds:CreateDBSubnetGroup`, dan `ec2:ModifyNetworkInterfaceAttribute` ditolak. Maka implementasi sebenarnya:

| Rencana | Implementasi (as-built) |
|---|---|
| VPC baru `loan-vpc` | **LabVPC** bawaan lab (`10.16.0.0/16`), 2 public + 2 private subnet di us-east-1a/1b |
| EC2 baru `loan-app` (Amazon Linux 2023) | **Instance bawaan lab** `MonolithicAppServer` (Ubuntu 20.04, t2.micro, Public Subnet1, tanpa IAM role). Aplikasi contoh lab tetap di port 80, aplikasi kita di port 3000. Node 18 dipasang di home user karena bawaannya Node 10. |
| SG aplikasi `loan-app-sg` | SG milik lab ditambah aturan **TCP 3000**; `loan-app-sg` dibuat tetapi tidak bisa dipasang ke instance |
| SG database `loan-db-sg` | Sesuai rencana: 3306 hanya dari security group, bukan IP |
| DB subnet group `loan-db-subnet` | Subnet group bawaan LabVPC (Private Subnet 1 dan 2) |
| RDS MySQL, Public access No | Sesuai rencana (`db.t3.micro`, MySQL 8.4, Single-AZ) |

Instance lab dibuat ulang setiap Start Lab, sehingga pemasangan aplikasi harus diulang bila lab di-restart. Langkahnya ada di [`docs/deployment-plan.md`](docs/deployment-plan.md); di Ubuntu unit systemd perlu `User=ubuntu`, path home `ubuntu`, dan Node 18.

## Penelusuran kode
| Apa | Di mana | Kenapa penting |
|---|---|---|
| Endpoint CRUD, validasi, `/health` | [`src/server.js`](src/server.js) | Seluruh logika API dalam satu berkas |
| Pool koneksi dan `connectTimeout` | [`src/db.js`](src/db.js) | Perbaikan dari temuan uji RDS mati |
| Skema tabel `loans` | [`sql/schema.sql`](sql/schema.sql) | Entity dan ENUM status |
| Service systemd | [`deploy/camera-loan.service`](deploy/camera-loan.service) | `Restart=always`, aplikasi pulih setelah crash dan reboot |
| Tes koneksi EC2 ke RDS | [`scripts/check-db.js`](scripts/check-db.js) | Dasar bukti koneksi EC2 ke RDS |
| UI | [`web/src/App.tsx`](web/src/App.tsx) | Halaman web yang memanggil API |

## Entity `loans`
| Field | Tipe | Keterangan |
|---|---|---|
| id | INT (PK, auto) | |
| camera_name | VARCHAR(100) | nama kamera |
| borrower_name | VARCHAR(100) | nama peminjam |
| loan_date | DATE | tanggal pinjam |
| due_date | DATE | batas kembali |
| status | ENUM | `BORROWED` atau `RETURNED` |

## Endpoint
| Method | Path | Fungsi |
|---|---|---|
| POST | `/loans` | Buat peminjaman baru |
| GET | `/loans` | Daftar semua peminjaman |
| GET | `/loans/:id` | Detail satu peminjaman |
| PUT | `/loans/:id` | Ubah data atau status |
| DELETE | `/loans/:id` | Hapus peminjaman |
| GET | `/health` | Cek aplikasi dan koneksi DB |
| GET | `/` | Halaman web (UI) |

UI dilayani Express dari origin yang sama. Source ada di `web/`, hasil build di `public/` (sudah di-commit, jadi server tidak perlu build). Build ulang: `cd web && npm install && npm run build`.

## Menjalankan dan menguji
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

Contoh request (ganti `<EC2_IP>`):
```bash
curl http://<EC2_IP>:3000/health
curl -X POST http://<EC2_IP>:3000/loans -H "Content-Type: application/json" \
  -d '{"camera_name":"Canon EOS 200D","borrower_name":"Budi","loan_date":"2026-12-08","due_date":"2026-12-11"}'
curl http://<EC2_IP>:3000/loans
curl -X PUT http://<EC2_IP>:3000/loans/1 -H "Content-Type: application/json" -d '{"status":"RETURNED"}'
curl -X DELETE http://<EC2_IP>:3000/loans/1
```
Langkah AWS lengkap: [`docs/deployment-plan.md`](docs/deployment-plan.md). Cara mengulang semua pengujian: bagian 6 di [`TESTING.md`](docs/evidence/TESTING.md).

## Pemetaan ke deliverable tugas
| Deliverable | Di mana |
|---|---|
| Repo Git publik dengan README dan arsitektur as-built | Dokumen ini, bagian Arsitektur dan As-built |
| Aplikasi yang berfungsi | Video demo, dan UI/API di EC2 |
| Walkthrough AWS Console | Video demo (VPC, security group, RDS, EC2) dan screenshot di `docs/evidence/` |
| Desain arsitektur dan alasan pemilihan layanan (trade-off) | Bagian Layanan AWS dan trade-off, serta slide trade-off di video |
| Bukti pengujian: API, persistence, keamanan, failure/recovery | [`docs/evidence/`](docs/evidence/) |

## Batas dan langkah berikutnya
Belum dilakukan atau belum diuji:
- Beban atau konkurensi tinggi.
- Failover Multi-AZ (RDS Single-AZ dipilih demi biaya).
- Perilaku `/health` setelah `connectTimeout` saat RDS mati.
- Pembatasan SSH ke IP tertentu.
- Autentikasi pengguna pada API dan UI; endpoint saat ini terbuka untuk siapa pun yang tahu alamatnya.

Selesai bila: SSH dibatasi ke satu IP dan `/health` menjawab error dalam 5 detik saat RDS mati (diuji ulang dan dicatat di `TESTING.md`).

## Cleanup
Setelah penilaian selesai, hentikan resource agar tidak memakai anggaran lab:
1. RDS: pilih `loan-db`, lalu Actions, Stop temporarily (RDS menyala lagi otomatis setelah 7 hari) atau Delete bila tidak dipakai lagi.
2. EC2: Stop `MonolithicAppServer` (instance bawaan lab, tidak di-terminate), dan hentikan instance Cloud9 bawaan lab.
3. Hapus security group `loan-app-sg` yang tidak terpasang bila tidak diperlukan.

## Struktur
```
src/            kode API (server.js, db.js)
web/            source UI (React + Vite)
public/         UI hasil build, dilayani Express
sql/            schema database
scripts/        check-db.js (tes koneksi EC2 ke RDS)
deploy/         unit systemd (camera-loan.service)
docs/           diagram, design brief, deployment plan
docs/evidence/  screenshot, log pengujian, TESTING.md
docs/demo/      video demo
```

## Tim dan lisensi
| Nama | NIU |
|---|---|
| Raka Bagus Samudra | 543213 |

Lisensi: MIT (tertulis di `package.json`).
