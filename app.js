import express from 'express';
import { config } from 'dotenv';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import ErrorHandler  from './middleware/error.js';
import { errorMiddleware } from './middleware/error.js';
import userRoutes from './routes/userRouter.js';
import { removeUnverifiedAccounts } from './automation/removeUnverifiedAccount.js';

export const app = express();

// Load environment variables
config({ path: './config.env' });

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());  // Only once!

// CORS configuration
app.use(cors({
    origin: 'http://localhost:5173', // Your frontend URL exactly
    credentials: true, // THIS IS CRITICAL
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));


// Routes
app.use('/api/v1/users', userRoutes);


app.get('/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Server is running',
        timestamp: new Date().toISOString()
    });
});

// Start automation job
removeUnverifiedAccounts();
// Simple 404 handler for testing
app.all('/*path', (req, res) => {
    res.status(404).json({
        success: false,
        message: `Route not found: ${req.originalUrl}`
    });
});


// Error middleware (always last)
app.use(errorMiddleware);

// Handle 404 routes

