# Pallet-IQ Frontend

Frontend for BuyWander Standard Analysis Tool.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Set up environment variables (optional):
Create a `.env.local` file with:
```
NEXT_PUBLIC_API_URL=http://localhost:3001
```

3. Run the development server:
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Features

- Email gate for tool access
- CSV file upload (drag and drop or file picker)
- Analysis results display with:
  - Overview summary
  - Retail value bands
  - Category summary
  - Top 5/10 Deep SKUs

