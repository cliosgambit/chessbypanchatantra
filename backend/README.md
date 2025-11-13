# Chess App Backend

Backend API server for the chess application with JWT authentication and Prisma ORM.

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   - Create a `.env` file with the following variables:
     - `DATABASE_URL`: SQLite database file path (e.g., `"file:./dev.db"`)
     - `JWT_ACCESS_SECRET`: A secure random string for access token signing
     - `JWT_REFRESH_SECRET`: A secure random string for refresh token signing
     - `ACCESS_TOKEN_EXPIRES_IN`: Access token expiration (e.g., `"15m"`)
     - `REFRESH_TOKEN_EXPIRES_IN_DAYS`: Refresh token expiration in days (e.g., `"30"`)
     - `PORT`: Server port (default: 4000)

3. **Set up the database:**
   ```bash
   # Generate Prisma client
   npm run prisma:generate

   # Run migrations
   npm run prisma:migrate
   ```

4. **Start the server:**
   ```bash
   # Development mode (with auto-reload)
   npm run dev

   # Production mode
   npm start
   ```

## API Endpoints

### Authentication Routes (`/api/auth`)

- `POST /api/auth/register` - Register a new user
  - Body: `{ email, password }`
  - Returns: `{ user, token, refreshToken }`

- `POST /api/auth/login` - Login
  - Body: `{ email, password }`
  - Returns: `{ user, token, refreshToken }`

- `POST /api/auth/refresh` - Refresh access token
  - Body: `{ refreshToken }`
  - Returns: `{ token }`

- `POST /api/auth/logout` - Logout (requires auth)
  - Body: `{ refreshToken }` (optional)
  - Returns: `{ message }`

- `GET /api/auth/me` - Get current user (requires auth)
  - Returns: `{ user }`

### Protected Routes (`/api/protected`)

All routes require authentication via Bearer token in Authorization header.

- `GET /api/protected/example` - Example protected route
- `GET /api/protected/profile` - Get user profile

## Authentication

Include the JWT token in the Authorization header:
```
Authorization: Bearer <your-access-token>
```

## Database Schema

- **User**: Stores user accounts with email and hashed password
- **RefreshToken**: Stores refresh tokens for token rotation

## Development

- Prisma Studio: `npm run prisma:studio` (opens database GUI)
- Server runs on `http://localhost:4000` by default

