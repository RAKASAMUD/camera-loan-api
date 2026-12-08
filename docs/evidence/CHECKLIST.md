# Checklist Bukti (Deliverable 4)

Simpan screenshot/log di folder ini. Skenario dan perintah lengkap: [`TESTING.md`](TESTING.md).

## A. Deployment (sudah ada)
- [x] `01-console-region.png` - AWS console + region
- [x] `02-vpc-resource-map.png` - VPC dengan subnet, route table, IGW
- [x] `03-sg-app-inbound.png` - inbound `loan-app-sg`
- [x] `04-sg-db-inbound.png` - inbound `loan-db-sg` (hanya dari `loan-app-sg`)
- [x] `05-rds-detail.png` - RDS Available, Public access = No
- [x] `06-ec2-running.png` - instance running + public IP
- [x] `07-check-db.png` - output `npm run check-db`
- [x] `08-health.png` - hasil `GET /health`
- [x] `09-crud-test.png` - output curl POST, GET, PUT, DELETE

## B. Pengujian lanjutan (belum)
- [ ] `10-service-status.png` - `systemctl status camera-loan` (active, enabled)
- [ ] `11-persistence-before.png` dan `12-persistence-after.png` - data sama sebelum dan sesudah restart service / reboot EC2
- [ ] `13-security-rds-from-laptop.png` - koneksi ke RDS dari laptop timeout/ditolak
- [ ] `14-security-port-scan.png` - port selain 22 dan 3000 tertutup
- [ ] `15-failure-app-kill.png` dan `16-recovery-app.png` - proses dimatikan, systemd menghidupkan lagi
- [ ] `17-failure-rds-stop.png` dan `18-recovery-rds.png` - `/health` 500 saat RDS mati, kembali ok saat RDS hidup
- [ ] `19-validation-errors.png` - 400 untuk input kosong/status salah, 404 untuk id tak ada

## C. Penyerahan
- [ ] Video demo 3-5 menit (link publik) ditaruh di README
- [ ] Repo GitHub public
- [ ] Tidak ada password/key di repo
- [ ] EC2 dan RDS di-stop/dihapus setelah semua bukti dan video selesai
- [ ] Zip `NIU_NamaLengkap_CC.zip`
