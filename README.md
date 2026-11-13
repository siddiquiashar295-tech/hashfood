# HashFood - The House Of Shapater

React + Firebase (Firestore + Authentication) + Vercel.

- Customer website: `/` (menu, cart, delivery / takeaway / dine-in, order tracking)
- Order tracking: `/#track-<orderId>`
- Admin panel: `/#admin` (orders, menu, sales, settings)

## 1. Computer par chalana

```bash
npm install
npm run dev          # Firebase keys na hon to demo mode (data sirf browser mein)
```

## 2. Firebase setup (aap ko ye chahiye)

1. https://console.firebase.google.com par **Add project** (naam: hashfood).
2. **Build > Firestore Database > Create database**. Production mode, location apne nazdeek (e.g. `asia-south1`).
3. **Build > Authentication > Get started > Email/Password** enable karein.
   Phir **Users > Add user**: apna admin email aur password banayen. Yehi admin panel ka login hai.
4. **Project settings (gear icon) > Your apps > Web (`</>`)**: app register karein. Wahan `firebaseConfig` milega.
5. `.env.example` ko `.env.local` naam se copy karein aur 6 values bhar dein.
6. **Firestore > Rules** mein `firestore.rules` ka poora text paste karein.
   `ADMIN_EMAIL@example.com` ko step 3 wale admin email se badal dein. **Publish** dabayen.
7. `npm run dev` chalayen, `/#admin` par login karein, **Menu** tab mein **Sample menu daalein** dabayen.
8. **Authentication > Settings > Authorized domains** mein apna Vercel domain add karein (deploy ke baad).

## 3. Vercel par deploy

1. Project ko GitHub par push karein.
2. https://vercel.com > **Add New > Project** > repo chunein. Framework: Vite (khud pehchan leta hai).
3. **Environment Variables** mein wohi 6 `VITE_FIREBASE_*` values daalein.
4. **Deploy**. Domain Vercel dega, apna domain bhi jorh sakte hain.

## Security

- Firebase web keys public hoti hain, ye normal hai. Asal hifazat `firestore.rules` hain.
- Rules: menu aur settings sab parh sakte hain, sirf admin badal sakta hai. Customer naya order bana sakta hai
  aur apna order id se dekh sakta hai. Orders ki list, status badalna aur delete sirf admin kar sakta hai.
- Order id lamba random hota hai, is liye koi doosre ka order guess nahi kar sakta.
- Order mein total customer ke browser se aata hai. Pehle version mein admin ko order dekh kar confirm karna chahiye.
  Agar baad mein online payment jorein to total server (Cloud Function) par dobara hisab karna zaroori hai.

## Mobile notification setup

Ab website ke browser mein order status ke liye browser notification ka support add ho gaya hai.

- Customer ya admin site khol kar browser se "Allow notifications" enable karna hoga.
- Agar website band ho ya background mein ho, to actual closed-page mobile alert ke liye Firebase Cloud Messaging (FCM) plus service worker backend setup zaroori hai.
- `public/firebase-messaging-sw.js` file ready hai, aur production mein Firebase project ke messaging sender ID / config ke sath verify karna hai.
- Cloud Function ya backend se push message bhej kar `new` / `ready` / `completed` order ka notification trigger kiya ja sakta hai.

## Is version mein kya nahi hai

- Online payment (sirf cash).
- SMS / WhatsApp notification.
- Menu items ki tasveer upload (abhi sirf link). Upload ke liye Firebase Storage jorni hogi.
