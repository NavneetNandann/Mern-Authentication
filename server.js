import { app } from "./app.js";
import { connection } from "./database/dbConnection.js";

const PORT = process.env.PORT || 4000;
let server;

process.on("uncaughtException", (error) => {
    console.error("Uncaught Exception! Shutting down...");
    console.error(error.name, error.message);
    console.error(error.stack);
    if(server) {
        server.close(() => {
            process.exit(1);
        });
    } else {
        process.exit(1);
    }
});

// ✅ FIXED: Correct spelling: "unhandledRejection" (not "unhandledRegection")
process.on("unhandledRejection", (reason, promise) => {
    console.error("Unhandled Rejection! Shutting down...");
    console.error("Reason:", reason);
    console.error("Promise:", promise);
    if(server) {
        server.close(() => {
            process.exit(1);
        });
    } else {
        process.exit(1);
    }
});

process.on("SIGINT", () => {
    console.log("SIGINT received. Shutting down gracefully...");
    if(server) {
        server.close(() => {
            console.log("Server closed. Exiting process.");
            process.exit(0);
        });
    } else {
        process.exit(0);
    }
});

process.on("SIGTERM", () => {
    console.log("SIGTERM received. Shutting down gracefully...");
    if(server) {
        server.close(() => {
            console.log("Server closed. Exiting process.");
            process.exit(0);
        });
    } else {
        process.exit(0);
    }
});

export const startServer = async () => {
    try {
        // Connect to database first
        await connection();
        console.log('📦 Database connected successfully');
        
        // Start the server
        server = app.listen(PORT, () => {
            console.log(`🚀 Server ready at http://localhost:${PORT}`);
            console.log(`📝 Environment: ${process.env.NODE_ENV || 'development'}`);
        });
        
        // Handle server-specific errors
        server.on('error', (error) => {
            console.error('❌ Server error:', error);
            process.exit(1);
        });
        
    } catch (error) {
        console.error('❌ Failed to start server:', error);
        console.error(error.stack);
        process.exit(1);
    }
};

startServer();