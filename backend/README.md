# Pallet-IQ Backend

Backend API for BuyWander Standard Analysis Tool.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Set up environment variables:
Create a `.env` file with:
```
DATABASE_URL="postgresql://user:password@localhost:5432/pallet_iq?schema=public"
PORT=3001
NODE_ENV=development
FRONTEND_URL=http://localhost:3000
```

3. Set up database:
```bash
# Generate Prisma client
npm run prisma:generate

# Run migrations
npm run prisma:migrate
```

4. Create uploads directory:
```bash
mkdir uploads
```

5. Run the server:
```bash
# Development
npm run dev

# Production
npm run build
npm start
```

## API Endpoints

### User
- `POST /api/user/register` - Register email
- `GET /api/user/verify/:email` - Verify email exists

### Analysis
- `POST /api/analysis/process` - Upload and process CSV file (requires X-User-Email header)

## Notes

- CSV files are temporarily stored in `uploads/` directory and cleaned up after processing
- Email is required in `X-User-Email` header for analysis requests

