# GovtPath AI — Full-Stack Application

A complete, self-contained **GovtPath AI** web application with **Node.js + Express** backend, **SQLite (`sql.js`)** database, and a responsive **HTML/Tailwind/Vanilla JS** frontend.

## Quick Start (Extract & Run)

1. **Extract** the ZIP archive into a folder and open a terminal inside it:
   ```bash
   cd govt-path-ai
   ```
2. **Install dependencies:**
   ```bash
   npm install
   ```
3. **Start the application** (automatically initializes & seeds `data/govtpath.db` with 141 examinations, 13 categories, syllabus topics, practice questions, and demo accounts):
   ```bash
   npm start
   ```
4. **Open in your browser:**
   ```
   http://localhost:3000
   ```

## Demo Credentials

- **Student Login:** `aspirant@gmail.com` / `student123` (or register any new student account)
- **Admin Portal:** `admin@govtpath.ai` / `admin123`

## Architecture

- `backend/server.js` — Express REST API server + static frontend host
- `backend/db.js` — SQLite (`sql.js`) persistence layer (`data/govtpath.db`)
- `backend/schema.sql` — Relational database schema (8 tables)
- `backend/seed.js` — Full 141-exam dataset across 13 categories, practice questions & demo users
- `public/index.html`, `public/styles.css`, `public/app.js` — Complete frontend SPA
