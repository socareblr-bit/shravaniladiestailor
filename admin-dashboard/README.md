# Shravani Admin Dashboard (Owner Only)

A separate deployable app exclusively for **`spgangamma6@gmail.com`**.

## Sign-In
- The login form is pre-filled with **`spgangamma6@gmail.com`** — enter your own password (created in Firebase Authentication → Users) and click **Sign In to Admin Dashboard**, or tap **Or Continue with Google**.
- If you created the password account yourself, Firebase will ask to verify the email once before unlocking admin data. A one-click **Send verification email** button appears automatically if needed.

## Connect Your Own Firebase Console Project (`spgangamma6@gmail.com`)
1. Open [Firebase Console](https://console.firebase.google.com/) signed in as `spgangamma6@gmail.com`.
2. Enable **Firestore Database** and **Authentication** (**Google** + **Email/Password**).
3. In **Authentication → Users**, add `spgangamma6@gmail.com` with your chosen password.
4. Go to **Project Settings → General → Your apps → Web App** and copy the `firebaseConfig` values into Netlify (or `.env`):
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIRESTORE_DATABASE_ID` (`(default)` for a new database)
5. Deploy the root `firestore.rules` file to that project so `spgangamma6@gmail.com` has full owner access and customer data stays protected.

## Deploy to Netlify
1. Upload or connect the `admin-dashboard` folder as its own Netlify site.
2. Build command: `npm run build`
3. Publish directory: `dist`
4. Optional: set `VITE_API_BASE_URL` to your hosted main app URL to enable server file cleanup and balanced **Gemini AI + ChatGPT** auto-replies.
