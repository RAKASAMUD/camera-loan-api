# Checklist Bukti

Perintah dan skenario: [`TESTING.md`](TESTING.md). Bukti konsol berupa screenshot (PNG), hasil perintah berupa log (TXT) lengkap dengan waktu (UTC).

## A. Deployment
- [x] `01-console-region.png` - AWS Console + region us-east-1
- [x] `02-vpc-resource-map.png` - LabVPC: 2 AZ, public dan private subnet, route table
- [x] `03-sg-app-inbound.png` - inbound SG server aplikasi (22, 80, 3000)
- [x] `04-sg-db-inbound.png` - inbound `loan-db-sg` (3306 hanya dari security group, bukan IP)
- [x] `05-rds-detail.png` - RDS `loan-db` Available, Internet access gateway Disabled (tidak publik)
- [x] `06-ec2-running.png` - EC2 running, IP publik, tanpa IAM role
- [x] `07-check-db.txt` - `npm run check-db` dari EC2 ke RDS
- [x] `08-health.txt` - `GET /health`
- [x] `09-crud-test.txt` - POST, GET, PUT, DELETE dari laptop lewat internet
- [x] `10-service-status.txt` - `systemctl status camera-loan` (active, enabled)

## B. Persistence, keamanan, failure/recovery
- [x] `11-persistence-before.txt` dan `12-persistence-after.txt` - data sama setelah restart service dan reboot EC2
- [x] `13-security-network.txt` - RDS tidak terjangkau dari internet (IP privat), port yang terbuka
- [x] `15-failure-app-kill.txt` - proses dimatikan paksa, systemd menghidupkan lagi
- [x] `17-failure-rds-stop.txt` dan `18-recovery-rds.txt` - RDS dihentikan lalu dinyalakan, `/health` pulih tanpa restart aplikasi
- [x] `19-validation-errors.txt` - 400 untuk input salah, 404 untuk id tidak ada

## C. Penyerahan (belum)
- [x] Video demo 4:14 (`docs/demo/camera-loan-demo.mp4`), linknya ada di README
- [ ] Repo GitHub public (sudah public; cek lagi sebelum submit)
- [ ] Tidak ada password/key di repo (sudah dipindai; cek lagi sebelum submit)
- [ ] Setelah video selesai: hentikan/hapus EC2 dan RDS yang berbiaya (lihat Cleanup di README)
- [ ] Zip `NIU_NamaLengkap_CC.zip`
