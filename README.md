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
- **Admin**: `admin` / `admin123`
- **Operator**: `operator` / `operator123`
