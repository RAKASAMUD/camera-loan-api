# Skenario dan Hasil Pengujian

Pengujian dijalankan pada 8 Desember 2026 terhadap deployment as-built (lihat README, bagian "As-built"):

| Komponen | Nilai |
|---|---|
| Server aplikasi | EC2 `MonolithicAppServer` (Ubuntu 20.04, t2.micro), LabVPC / Public Subnet1, IP publik `13.222.169.140` |
| Database | RDS MySQL 8.4 `loan-db` (`db.t3.micro`, tidak publik), endpoint di `loan-db.chgqulapru9c.us-east-1.rds.amazonaws.com` |
| Aplikasi | Node.js 18 + Express, port 3000, service systemd `camera-loan` |
| Penguji | Laptop di jaringan publik (curl via internet) dan SSH ke EC2 |

Setiap hasil punya berkas bukti di folder ini. Log TXT memuat perintah, keluaran, dan waktu (UTC). Kolom "Hasil" adalah yang terjadi sebenarnya.

## 1. Fungsi API

| # | Skenario | Perintah ringkas | Hasil | Bukti |
|---|---|---|---|---|
| 1.1 | Koneksi EC2 ke RDS | `npm run check-db` (di EC2) | Terhubung, MySQL 8.4.11 | `07-check-db.txt` |
| 1.2 | Health check | `GET /health` | 200 `{"status":"ok","db":"connected"}` | `08-health.txt` |
| 1.3 | CRUD lengkap dari laptop | `POST`, `GET`, `GET/:id`, `PUT`, `DELETE`, `GET` ulang | 201, 200, 200, 200, 204, lalu 404 | `09-crud-test.txt` |
| 1.4 | Validasi input | `POST` body kosong; `PUT` status `X`; `GET /loans/99999` | 400, 400, 404 | `19-validation-errors.txt` |
| 1.5 | Service berjalan permanen | `systemctl status camera-loan` | `active (running)`, `enabled` | `10-service-status.txt` |

## 2. Persistence

Data disimpan di RDS, bukan di EC2.

| Langkah | Hasil |
|---|---|
| Baca `GET /loans` (ada 1 data, id 1) | Data tampil |
| `sudo systemctl restart camera-loan`, baca lagi | Data identik |
| `sudo reboot` EC2, tunggu ~25 detik, baca lagi | Data identik; service naik sendiri (`enabled`); `uptime: up 0 minutes` |

Bukti: `11-persistence-before.txt`, `12-persistence-after.txt`.

## 3. Keamanan

| # | Pemeriksaan | Hasil | Bukti |
|---|---|---|---|
| 3.1 | RDS tidak publik: dari luar tidak terjangkau; dari EC2, endpoint ter-resolve ke IP privat `10.16.40.179` dan terjangkau | Sesuai desain | `13-security-network.txt`, `05-rds-detail.png` |
| 3.2 | `loan-db-sg`: 3306 hanya dari security group (bukan IP atau 0.0.0.0/0) | Sesuai desain | `04-sg-db-inbound.png` |
| 3.3 | Port terbuka di EC2 dari internet | 22, 80, 3000 terbuka; 443, 3306, 8080 tertutup | `13-security-network.txt`, `03-sg-app-inbound.png` |
| 3.4 | EC2 tanpa IAM role; tidak ada access key di kode | Sesuai desain | `06-ec2-running.png` |
| 3.5 | Kredensial DB hanya di `.env` server (izin 600), tidak di repo | Sesuai; repo dipindai tanpa temuan | `.gitignore`, `.env.example` |

Catatan jujur: SSH (22) terbuka ke 0.0.0.0/0 karena itu aturan SG bawaan lab; autentikasi memakai key pair. Pada produksi dibatasi ke IP tertentu. Pembukaan 3000 ke publik sesuai rencana awal.

## 4. Failure dan recovery

### 4a. Proses aplikasi mati
`sudo kill -9 <PID>` pada proses Node. Segera setelah itu status `activating` dan `/health` tidak merespons; dalam beberapa detik systemd menghidupkan lagi (`Restart=always`): PID 410 menjadi 937, `NRestarts: 1`, `/health` kembali 200. Bukti: `15-failure-app-kill.txt`.

### 4b. Database mati
RDS dihentikan lewat Console (Actions, Stop temporarily) pada 04:06:12Z.
- Dalam ~10 detik `/health` menjawab HTTP 500 `connect ECONNREFUSED 10.16.40.179:3306`.
- Ketika RDS sudah tidak merespons sama sekali (Stopping, lalu Stopped), `/health` menggantung tanpa respons (curl timeout). Ini temuan: pool `mysql2` menunggu tanpa batas. Perbaikan: `connectTimeout: 5000` di `src/db.js` (sudah di-commit; belum diuji ulang dengan RDS mati). Bukti: `17-failure-rds-stop.txt`.

RDS dinyalakan lagi pada 04:11:17Z (Actions, Start). Sekitar tiga menit kemudian `/health` kembali 200 `ok` **tanpa me-restart aplikasi**, karena pool membuat koneksi baru. Bukti: `18-recovery-rds.txt`.

## 5. Yang tidak diuji
- Beban atau konkurensi tinggi.
- Failover Multi-AZ (RDS Single-AZ dipilih demi biaya).
- Perilaku `/health` setelah perbaikan `connectTimeout` saat RDS mati.
- Pembatasan SSH ke IP tertentu.

## 6. Mengulang pengujian
Dari laptop (ganti IP bila berubah). `B=http://<EC2_IP>:3000`:
```bash
curl $B/health
curl -X POST $B/loans -H "Content-Type: application/json" \
  -d '{"camera_name":"Sony A6000","borrower_name":"Sari","loan_date":"2026-12-08","due_date":"2026-12-12"}'
curl $B/loans
curl -X PUT $B/loans/<id> -H "Content-Type: application/json" -d '{"status":"RETURNED"}'
curl -X DELETE $B/loans/<id>
```
Di EC2 (SSH `ssh -i <key>.pem ubuntu@<EC2_IP>`):
```bash
sudo systemctl restart camera-loan && systemctl status camera-loan   # persistence, service
sudo kill -9 $(systemctl show -p MainPID --value camera-loan)         # crash, lalu cek status
```
Pasang service: `deploy/camera-loan.service` memakai path Amazon Linux; di Ubuntu sesuaikan `User=ubuntu`, `WorkingDirectory`, dan lokasi `node` (di deployment ini `/home/ubuntu/node18/bin/node`).
