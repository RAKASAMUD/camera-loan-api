# Skenario Pengujian

Ganti `<EC2_IP>` dan `<RDS_ENDPOINT>`. Jalankan dari laptop kecuali ada keterangan "di EC2". Simpan screenshot sesuai nama di `CHECKLIST.md`.

## 0. Pasang service (di EC2)
```bash
sudo cp deploy/camera-loan.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now camera-loan
systemctl status camera-loan          # -> 10-service-status.png
```

## 1. Persistence test
```bash
# sebelum
curl -X POST http://<EC2_IP>:3000/loans -H "Content-Type: application/json" \
  -d '{"camera_name":"Sony A6000","borrower_name":"Sari","loan_date":"2026-12-01","due_date":"2026-12-05"}'
curl http://<EC2_IP>:3000/loans                       # -> 11-persistence-before.png

# di EC2: restart aplikasi, lalu reboot instance
sudo systemctl restart camera-loan
sudo reboot                                           # tunggu ~1 menit, SSH lagi

# sesudah
curl http://<EC2_IP>:3000/loans                       # -> 12-persistence-after.png
```
Hasil yang diharapkan: data identik, karena data ada di RDS, bukan di EC2. Service hidup sendiri setelah reboot (`enable`). Catatan: IP publik bisa berubah bila EC2 di-stop lalu start; reboot biasa tidak mengubahnya.

## 2. Uji keamanan
```bash
# RDS tidak bisa dijangkau dari internet
mysql -h <RDS_ENDPOINT> -u admin -p --connect-timeout=5   # -> timeout/ditolak; 13-...png
# PowerShell: Test-NetConnection <RDS_ENDPOINT> -Port 3306

# Hanya 22 dan 3000 terbuka
nmap -Pn -p 22,80,443,3000,3306 <EC2_IP>                  # -> 14-...png
```
Tambahan di screenshot: inbound rule `loan-db-sg` (sumber = `loan-app-sg`, bukan IP/0.0.0.0), RDS Public access = No, dan tidak ada IAM role di EC2.

## 3. Failure / recovery
**a. Aplikasi mati (di EC2)**
```bash
sudo pkill -f "node src/server.js"
sleep 5
systemctl status camera-loan          # active lagi, Restart=always  -> 15, 16
curl http://<EC2_IP>:3000/health
```
**b. Database mati (AWS Console)**
1. RDS -> `loan-db` -> Actions -> Stop temporarily.
2. `curl http://<EC2_IP>:3000/health` -> HTTP 500 `{"status":"error",...}` (17-failure-rds-stop.png).
3. Start database, tunggu status Available (beberapa menit).
4. `curl http://<EC2_IP>:3000/health` -> `{"status":"ok","db":"connected"}` tanpa restart aplikasi, karena pool mysql2 membuat koneksi baru (18-recovery-rds.png).

Catatan: RDS yang di-stop otomatis menyala lagi setelah 7 hari.

## 4. Validasi input
```bash
curl -i -X POST http://<EC2_IP>:3000/loans -H "Content-Type: application/json" -d '{}'                 # 400
curl -i -X PUT  http://<EC2_IP>:3000/loans/1 -H "Content-Type: application/json" -d '{"status":"X"}'   # 400
curl -i http://<EC2_IP>:3000/loans/99999                                                                # 404
```
Simpan sebagai `19-validation-errors.png`.
