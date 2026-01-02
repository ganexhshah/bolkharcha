# 💰 Kharcha - AI-Powered Expense Tracking App

A modern, intelligent expense tracking application with conversational AI, voice input, and comprehensive financial management features. Built with React Native (Expo) and Node.js.

![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)

## 🌟 Key Features

### � AtI-Powered Chat Interface
- **Conversational AI** using Ollama for natural language understanding
- **3-Mode System**: Income tracking, Expense tracking, and Account setup
- **Smart Intent Detection** - Understands context (e.g., "got salary" vs "got phone")
- **Voice Input Support** - Speak your expenses naturally
- **Multi-language Support** - English, Nepali, and Hinglish

### 📊 Financial Management
- **Dashboard** with real-time balance across all accounts
- **Budget Manager** with 12 category budgets
- **Multiple Account Types**: Cash, Bank, eSewa, Khalti, IME Pay
- **Transaction Tracking** - Income, Expenses, Transfers, Loans
- **Smart Search** - Find transactions instantly
- **Comprehensive Reports** - Income/Expense, Party statements, Bank statements

### 🎨 Modern UI/UX
- **Beautiful Animations** - Wallet opening/closing, smooth transitions
- **Pull-to-Refresh** - Update data with a swipe
- **Dark Theme** - Easy on the eyes
- **Responsive Design** - Works on all screen sizes
- **Loading States** - Clear feedback for all actions

### 🔐 Authentication & Security
- **Multiple Auth Methods**: Email/Password, Phone OTP, Google OAuth
- **JWT Token Authentication**
- **Password Reset** via email
- **Secure API** with middleware protection

### 📱 Additional Features
- **Notifications** - Real-time alerts and updates
- **Categories Management** - Custom income/expense categories
- **Party Management** - Track loans and debts
- **Profile Settings** - Customize language, currency, theme
- **Help & Support** - In-app assistance

## 🏗️ Tech Stack

### Frontend
- **React Native** with Expo SDK 52
- **TypeScript** for type safety
- **Expo Router** for file-based navigation
- **React Native Reanimated** for smooth animations
- **Expo Linear Gradient** for beautiful gradients
- **Axios** for API communication

### Backend
- **Node.js** with Express.js
- **PostgreSQL** database
- **Sequelize ORM** for database management
- **Passport.js** for authentication
- **Ollama** for AI chat capabilities
- **Nodemailer** for email services
- **Winston** for logging
- **JWT** for secure tokens

## 📋 Prerequisites

- Node.js (v16 or higher)
- PostgreSQL (v12 or higher)
- Expo CLI (`npm install -g expo-cli`)
- Ollama (for AI features) - [Install Ollama](https://ollama.ai)

## 🚀 Installation & Setup

### 1. Clone the Repository
```bash
git clone <repository-url>
cd kharcha
```

### 2. Backend Setup

```bash
cd backend
npm install
```

**Configure Environment Variables:**
```bash
cp .env.example .env
```

Edit `.env` with your settings:
```env
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=kharcha_db
DB_USER=postgres
DB_PASSWORD=your_password

# Server
PORT=3000
NODE_ENV=development

# JWT
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRES_IN=7d

# Email (Gmail)
EMAIL_USER=your_email@gmail.com
EMAIL_PASSWORD=your_app_password

# Google OAuth
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_CALLBACK_URL=http://localhost:3000/api/auth/google/callback

# Ollama AI
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama2
```

**Setup Database:**
```bash
# Create database
createdb kharcha_db

# Run migrations
npm run migrate

# Seed initial data
npm run seed
```

**Start Backend Server:**
```bash
npm start
# Server runs on http://localhost:3000
```

### 3. Frontend Setup

```bash
cd ../app
npm install
```

**Configure API Endpoint:**

Edit `app/config/api.ts`:
```typescript
export const API_BASE_URL = 'http://localhost:3000/api';
```

**Start Frontend App:**
```bash
npx expo start
```

Then:
- Press `a` for Android emulator
- Press `i` for iOS simulator
- Scan QR code with Expo Go app on your phone

## 📁 Project Structure

```
kharcha/
├── app/                          # React Native Frontend
│   ├── app/                      # App screens (file-based routing)
│   │   ├── (auth)/              # Authentication screens
│   │   ├── (onboarding)/        # Onboarding flow
│   │   ├── dashboard.tsx        # Main dashboard
│   │   ├── chat.tsx             # AI chat interface
│   │   ├── budget.tsx           # Budget manager
│   │   ├── notifications.tsx    # Notifications
│   │   ├── search.tsx           # Search transactions
│   │   └── ...                  # Other screens
│   ├── components/              # Reusable components
│   │   ├── Header.tsx
│   │   ├── BottomNav.tsx
│   │   └── LoadingAnimation.tsx
│   ├── services/                # API services
│   │   ├── api.ts
│   │   ├── auth.service.ts
│   │   ├── transaction.service.ts
│   │   ├── account.service.ts
│   │   ├── chat.service.ts
│   │   └── ...
│   ├── context/                 # React Context
│   │   └── AppContext.tsx
│   ├── hooks/                   # Custom hooks
│   ├── constants/               # Constants & colors
│   └── config/                  # Configuration
│
├── backend/                      # Node.js Backend
│   ├── src/
│   │   ├── controllers/         # Request handlers
│   │   │   ├── auth.controller.js
│   │   │   ├── transaction.controller.js
│   │   │   ├── chat.controller.js
│   │   │   ├── account.controller.js
│   │   │   └── ...
│   │   ├── models/              # Database models
│   │   │   ├── User.js
│   │   │   ├── Transaction.js
│   │   │   ├── Account.js
│   │   │   ├── Category.js
│   │   │   └── ...
│   │   ├── routes/              # API routes
│   │   │   ├── auth.routes.js
│   │   │   ├── transaction.routes.js
│   │   │   └── ...
│   │   ├── services/            # Business logic
│   │   │   ├── ai-intent.service.js
│   │   │   ├── ollama.service.js
│   │   │   ├── email.service.js
│   │   │   └── ...
│   │   ├── middleware/          # Express middleware
│   │   ├── config/              # Configuration
│   │   ├── utils/               # Utilities
│   │   └── server.js            # Entry point
│   ├── logs/                    # Application logs
│   └── setup-database.sql       # Database schema
│
└── README.md                     # This file
```

## 🔌 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login with email/password
- `POST /api/auth/send-otp` - Send OTP to phone
- `POST /api/auth/verify-otp` - Verify OTP
- `GET /api/auth/google` - Google OAuth login
- `POST /api/auth/forgot-password` - Request password reset
- `POST /api/auth/reset-password` - Reset password

### Transactions
- `GET /api/transactions` - Get all transactions
- `POST /api/transactions` - Create transaction
- `GET /api/transactions/:id` - Get transaction by ID
- `PUT /api/transactions/:id` - Update transaction
- `DELETE /api/transactions/:id` - Delete transaction

### Accounts
- `GET /api/accounts` - Get all accounts
- `POST /api/accounts` - Create account
- `GET /api/accounts/:id` - Get account by ID
- `PUT /api/accounts/:id` - Update account
- `DELETE /api/accounts/:id` - Delete account

### Chat (AI)
- `POST /api/chat` - Send message to AI assistant
- `POST /api/chat/voice` - Process voice input

### Reports
- `GET /api/reports/summary` - Get financial summary
- `GET /api/reports/income-expense` - Income vs Expense report
- `GET /api/reports/cash` - Cash in hand report
- `GET /api/reports/parties` - Party statement

### Search
- `GET /api/search/transactions` - Search transactions

### Notifications
- `GET /api/notifications` - Get all notifications
- `PUT /api/notifications/:id/read` - Mark as read
- `PUT /api/notifications/read-all` - Mark all as read

## 🤖 AI Chat Features

The AI assistant understands natural language in multiple languages:

**Examples:**
```
"मैले 500 को चिया खाएँ" → Expense: रू 500, Category: Food
"I got my salary 50000" → Income: रू 50000
"मेरो eSewa add गरिदेऊ" → Setup eSewa account
"साथीलाई 1000 दिएँ" → Lend: रू 1000 to friend
```

**3 Operating Modes:**
1. **Income Mode** - Track money received
2. **Expense Mode** - Track money spent
3. **Setup Mode** - Add accounts (Bank, eSewa, Khalti, etc.)

## 💾 Database Schema

**Main Tables:**
- `users` - User accounts
- `accounts` - Cash, Bank, E-wallet accounts
- `transactions` - All financial transactions
- `categories` - Income/Expense categories
- `parties` - People/entities for loans
- `notifications` - User notifications
- `budgets` - Category budgets (coming soon)

## 🎨 Budget Categories

1. Food & Beverage
2. Utility & Bills
3. General Household
4. Education
5. Health & Medicine
6. Financial Services
7. Government Services
8. Online Shopping
9. Lifestyle & Entertainment
10. Transportation
11. Insurance
12. Maintenance & Service

## 🔧 Development

### Run Backend in Development Mode
```bash
cd backend
npm run dev  # Uses nodemon for auto-restart
```

### Run Frontend in Development Mode
```bash
cd app
npx expo start --clear  # Clear cache
```

### Database Migrations
```bash
cd backend
npm run migrate        # Run migrations
npm run migrate:undo   # Rollback last migration
```

## 📱 Building for Production

### Android APK
```bash
cd app
eas build --platform android --profile preview
```

### iOS IPA
```bash
cd app
eas build --platform ios --profile preview
```

## 🐛 Troubleshooting

**Backend won't start:**
- Check PostgreSQL is running
- Verify database credentials in `.env`
- Run `npm run migrate` to setup database

**Frontend can't connect to backend:**
- Update `API_BASE_URL` in `app/config/api.ts`
- Use your computer's IP address, not `localhost`
- Check firewall settings

**AI chat not working:**
- Install Ollama: `https://ollama.ai`
- Pull model: `ollama pull llama2`
- Verify `OLLAMA_BASE_URL` in `.env`

## 📄 License

MIT License - feel free to use this project for personal or commercial purposes.

## 👨‍💻 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📞 Support

For issues and questions, please open an issue on GitHub.

---

**Made with ❤️ for better financial management**
