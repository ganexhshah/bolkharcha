# BolKharcha Backend API

Backend API for BolKharcha expense tracking application built with Node.js, Express, and PostgreSQL.

## 🚀 Quick Start

### Prerequisites
- Node.js >= 18.0.0
- PostgreSQL >= 14
- npm >= 9.0.0

### Installation

1. **Clone the repository**
```bash
cd backend
```

2. **Install dependencies**
```bash
npm install
```

3. **Setup environment variables**
```bash
cp .env.example .env
```

Edit `.env` file with your configuration:
```env
NODE_ENV=development
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=bolkharcha
DB_USER=postgres
DB_PASSWORD=your_password
JWT_SECRET=your_secret_key
```

4. **Setup PostgreSQL database**
```bash
# Login to PostgreSQL
psql -U postgres

# Create database
CREATE DATABASE bolkharcha;

# Exit
\q
```

5. **Run database migrations**
```bash
npm run migrate
```

6. **Seed default data (optional)**
```bash
npm run seed
```

7. **Start the server**
```bash
# Development mode with auto-reload
npm run dev

# Production mode
npm start
```

Server will run on `http://localhost:3000`

## 📁 Project Structure

```
backend/
├── src/
│   ├── config/
│   │   └── database.js          # Database configuration
│   ├── controllers/
│   │   ├── auth.controller.js   # Authentication logic
│   │   ├── user.controller.js   # User management
│   │   ├── transaction.controller.js
│   │   ├── category.controller.js
│   │   ├── account.controller.js
│   │   ├── report.controller.js
│   │   ├── notification.controller.js
│   │   └── search.controller.js
│   ├── middleware/
│   │   ├── auth.js              # JWT authentication
│   │   ├── errorHandler.js      # Global error handler
│   │   ├── validate.js          # Request validation
│   │   └── rateLimiter.js       # Rate limiting
│   ├── models/
│   │   ├── index.js             # Model associations
│   │   ├── User.js
│   │   ├── OTP.js
│   │   ├── Transaction.js
│   │   ├── Category.js
│   │   ├── Account.js
│   │   ├── Notification.js
│   │   └── Party.js
│   ├── routes/
│   │   ├── index.js             # Route aggregator
│   │   ├── auth.routes.js
│   │   ├── user.routes.js
│   │   ├── transaction.routes.js
│   │   ├── category.routes.js
│   │   ├── account.routes.js
│   │   ├── report.routes.js
│   │   ├── notification.routes.js
│   │   └── search.routes.js
│   ├── services/
│   │   ├── sms.service.js       # SMS sending (Twilio)
│   │   ├── email.service.js     # Email sending
│   │   └── voice.service.js     # Voice processing
│   ├── utils/
│   │   ├── logger.js            # Winston logger
│   │   ├── jwt.js               # JWT utilities
│   │   └── otp.js               # OTP generation
│   ├── database/
│   │   ├── migrate.js           # Migration runner
│   │   └── seed.js              # Seed data
│   └── server.js                # Express app entry
├── logs/                        # Log files
├── uploads/                     # File uploads
├── tests/                       # Test files
├── .env.example                 # Environment template
├── .gitignore
├── package.json
└── README.md
```

## 🔌 API Endpoints

### Authentication
- `POST /api/v1/auth/send-otp` - Send OTP
- `POST /api/v1/auth/verify-otp` - Verify OTP
- `POST /api/v1/auth/resend-otp` - Resend OTP

### User
- `GET /api/v1/user/profile` - Get user profile
- `PUT /api/v1/user/profile` - Update profile
- `POST /api/v1/user/onboarding` - Complete onboarding

### Transactions
- `GET /api/v1/transactions` - List transactions
- `POST /api/v1/transactions` - Create transaction
- `GET /api/v1/transactions/:id` - Get transaction
- `PUT /api/v1/transactions/:id` - Update transaction
- `DELETE /api/v1/transactions/:id` - Delete transaction
- `POST /api/v1/transactions/voice` - Voice input
- `POST /api/v1/transactions/text` - Text input

### Categories
- `GET /api/v1/categories` - List categories
- `POST /api/v1/categories` - Create category
- `PUT /api/v1/categories/:id` - Update category
- `DELETE /api/v1/categories/:id` - Delete category

### Accounts
- `GET /api/v1/accounts` - List accounts
- `POST /api/v1/accounts` - Create account
- `GET /api/v1/accounts/:id` - Get account
- `PUT /api/v1/accounts/:id` - Update account
- `DELETE /api/v1/accounts/:id` - Delete account
- `GET /api/v1/accounts/:id/transactions` - Account transactions

### Reports
- `GET /api/v1/reports/summary` - Financial summary
- `GET /api/v1/reports/income-expense` - Income vs Expense
- `GET /api/v1/reports/cash-in-hand` - Cash balance
- `GET /api/v1/reports/parties` - Party list
- `GET /api/v1/reports/party-statement/:id` - Party statement

### Notifications
- `GET /api/v1/notifications` - List notifications
- `PUT /api/v1/notifications/:id/read` - Mark as read
- `DELETE /api/v1/notifications/:id` - Delete notification

### Search
- `GET /api/v1/search/transactions` - Search transactions

## 🔐 Authentication

All protected routes require JWT token in header:
```
Authorization: Bearer <token>
```

## 🧪 Testing

```bash
# Run all tests
npm test

# Run with coverage
npm test -- --coverage
```

## 📝 Environment Variables

See `.env.example` for all available configuration options.

## 🚢 Deployment

### Using PM2
```bash
npm install -g pm2
pm2 start src/server.js --name bolkharcha-api
pm2 save
pm2 startup
```

### Using Docker
```bash
docker build -t bolkharcha-api .
docker run -p 3000:3000 bolkharcha-api
```

## 📊 Database Schema

See `FRONTEND_SUMMARY.md` for complete data models.

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## 📄 License

MIT License - see LICENSE file for details

## 📧 Support

For issues and questions:
- GitHub Issues: [Repository Issues]
- Email: support@bolkharcha.com
