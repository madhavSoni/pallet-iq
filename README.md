# Pallet-IQ BuyWander Standard Analysis Tool

A manifest analysis tool that processes CSV files and generates BuyWander Standard Analysis reports.

## Project Structure

```
pallet-iq/
├── backend/          # Express.js API
├── frontend/         # Next.js React frontend
└── README.md         # This file
```

## Quick Start

### Backend

1. Navigate to backend directory:
```bash
cd backend
```

2. Install dependencies and set up:
```bash
npm install
# Create .env file with DATABASE_URL
npm run prisma:generate
npm run prisma:migrate
mkdir uploads
```

3. Start the server:
```bash
npm run dev
```

Server runs on `http://localhost:3001`

### Frontend

1. Navigate to frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

Frontend runs on `http://localhost:3000`

## Features

- **Email Gate**: Users must provide email before accessing the tool
- **CSV Upload**: Upload manifest CSV files for analysis
- **Analysis Reports**: 
  - Overview summary (average retail, total retail, total items, line items)
  - Retail value bands ($0-20, $20-40, $40+)
  - Category summary (Apparel, Automotive, Other)
  - Top 5/10 Deep SKUs with deduplication

## CSV Format

Expected CSV columns:
- `GLDesc` - Category
- `UPC` - Product UPC (used for deduplication)
- `ItemDesc` - Item description
- `Units` - Quantity
- `Price` - MSRP (unit retail price)

## Tech Stack

**Backend:**
- Node.js, Express, TypeScript
- Prisma, PostgreSQL
- Multer (file uploads)
- csv-parser (CSV parsing)

**Frontend:**
- Next.js, React, TypeScript
- Tailwind CSS

