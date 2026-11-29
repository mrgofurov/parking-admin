# Smart Parking System — Admin Panel (`parking-admin`)

Stripe / Apple dizayn uslubidan ilhomlangan zamonaviy, tezkor va foydalanuvchiga juda qulay Smart Parking boshqaruv paneli.

## Asosiy sahifalar va imkoniyatlar
- **Boshqaruv Paneli (Dashboard)**: Ichkaridagi mashinalar, bo'sh joylar, bugungi tushum (UZS), o'rtacha to'xtash vaqti, daromad grafigi (Recharts).
- **Jonli Monitor & Shlagbaum (Live Monitor)**:
  - Yo'lak 1 (Kirish) va Yo'lak 2 (Chiqish) uchun real-vaqt kameralari va shlagbaum animatsiyasi (OPEN/CLOSED).
  - Operatorlar uchun majburiy ochish va "Mashina o'tdi" sensor signali tugmalari.
  - Bir klikda to'lov qabul qilish va shlagbaumni ochish.
  - **Virtual ANPR Simulyatori**: Haqiqiy kameralarsiz istalgan raqamni kiritib kirish/chiqishni tekshirish paneli.
- **Mashinalar & Sessiyalar (Parking Sessions)**:
  - Davlat raqami bo'yicha qidiruv, holat filtrlari (Faol, Tugatilgan).
  - Haqiqiy O'zbekiston davlat raqami formati (`01 | A 777 AA`).
  - Sessiyani qo'lda yopish va summani qayta hisoblash.
- **Doimiy Mijozlar & Chegirmalar (Clients & Discounts)**:
  - Avtomobil raqamiga biriktirilgan maxsus chegirmalar: 100% bepul (VIP/Rahbariyat), 1 soat bepul, 3 soat bepul, yoki % foizli chegirmalar.
- **To'lovlar & Termal Kvitansiya (Payments & POS Receipt)**:
  - Naqd, karta, QR to'lovlar jurnali.
  - 80mm POS termal printerga mos chek kvitansiyasi va chop etish (Print) tugmasi.
- **Tariflar (Tariffs)**: Bepul daqiqalar, soatlik narx UZS, kunlik maksimal chegara.
- **Qurilmalar (Devices)**: ANPR kameralari ping testi, shlagbaum kontrollerlari.
- **Hisobot & Tahlil (Reports)**: Kunlik daromad tahlili va CSV formatida yuklab olish.
- **Mavzular (Theme)**: Tizimga mos Dark va Light rejimlar.

---

## Ishga tushirish

```bash
cd parking-admin
npm install
npm run dev
```

Panel `http://localhost:5173` manzilida ochiladi.

### Boshlang'ich kirish:
Backend `.env` dagi `SUPERADMIN_USERNAME` / `SUPERADMIN_PASSWORD` bilan kiring. Qolgan foydalanuvchilar "Tizim Sozlamalari" bo'limida qo'shiladi:
- **Superadmin** — administrator va operator qo'shadi/tahrirlaydi (o'zi faqat `.env` orqali boshqariladi)
- **Administrator** — tizim sozlamalari, faqat operatorlarni boshqaradi
- **Operator** — kundalik ish, foydalanuvchilarni boshqarmaydi

## Yo'lak monitori (narx ekrani)

Darvoza oldidagi oddiy monitorda brauzer orqali ochiladi, login talab qilinmaydi:

```
http://<server>:5173/display?camera=cam-exit
```

`camera` — kameraning kodi (Qurilmalar sahifasidagi **Monitor ekrani** tugmasi shu havolani ochadi). Kod berilmasa, sahifa yo'lakni tanlashni so'raydi.

- Ekranga bir marta bosing yoki `F` tugmasini bosing — sahifa to'liq ekranga o'tadi. Sichqoncha 3 soniya qimirlamasa, kursor yashirinadi; ekran uxlab qolmasligi uchun Wake Lock ishlatiladi.
- Monitor kompyuter yoqilganda o'zi ochilishi uchun brauzerni kiosk rejimida ishga tushiring (bosish shart emas):

  ```bash
  chromium --kiosk --noerrdialogs --disable-infobars --incognito "http://<server>:5173/display?camera=cam-exit"
  ```

  Windows'da: `chrome.exe --kiosk "http://<server>:5173/display?camera=cam-exit"` buyrug'ini Startup papkasiga yorliq qilib qo'ying.
- Kompyuterning quvvat sozlamalarida ekranni o'chirish va uyqu rejimini o'chirib qo'ying.

## VPS'ga deploy

`master`ga push qilinganda `.github/workflows/deploy.yml` panelni yig'adi va serverda `docker-compose.prod.yml` bilan ishga tushiradi (`$DEPLOY_PATH/parking-admin`, standart port 3000). Nginx `/api`, `/ws` va device-agent WebSocket'ini `parking_backend` konteyneriga uzatadi. Serverni tayyorlash va secret'lar: parking-backend repozitoriysidagi `deploy/SERVER.md`.
