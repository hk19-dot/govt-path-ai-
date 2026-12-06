# GovtPath AI — Full-Stack App (Vercel + PostgreSQL / Local SQLite)

A complete **GovtPath AI** web application with **Node.js + Express** backend, **PostgreSQL (for Vercel)** + **SQLite fallback (for local runs)**, and a responsive **HTML/Tailwind/JS** frontend.

## Default Main Admin & Demo Credentials

- **Main Admin ID (#1, Protected):** `admin@govtpath.ai` / `admin123`
  - Can create or delete any user ID & password (`student` or `admin`)
  - Can toggle public registration on/off, set global announcements, publish practice questions, and delete exams
- **Demo Student ID (#2):** `aspirant@gmail.com` / `student123`

## Deploy to Vercel with a Cloud Database (Shareable Link)

1. **Create a Free Cloud PostgreSQL Database:**
   - Sign up at **Neon** (`https://neon.tech`) or **Supabase** (`https://supabase.com`), create a project, and copy your PostgreSQL connection string (`DATABASE_URL`).
2. **Push/Upload to GitHub or Deploy with Vercel CLI:**
   - Extract `govt-path-ai.zip`.
   - In **Vercel** (`https://vercel.com`), click **Add New → Project** and import your `govt-path-ai` repository (or run `npx vercel` inside the folder).
3. **Add Environment Variables in Vercel:**
   - Go to **Project Settings → Environment Variables** and add:
     - `DATABASE_URL` = your Neon/Supabase PostgreSQL connection string
     - `JWT_SECRET` = any long random string (e.g. `my-super-secret-jwt-key-2026`)
4. **Redeploy & Share:**
   - On the first API request, GovtPath AI automatically creates all 11 PostgreSQL tables, seeds the 141 exams across 13 categories, and creates Main Admin ID `#1` (`admin@govtpath.ai` / `admin123`).
   - Share your `https://your-app.vercel.app` link—anyone can register or log in, and all data persists in PostgreSQL!

## Run Locally (No Cloud DB Required)

```bash
cd govt-path-ai
npm install
npm start
```
Open `http://localhost:3000`. Without `DATABASE_URL`, it automatically uses `data/govtpath.db` (SQLite).
