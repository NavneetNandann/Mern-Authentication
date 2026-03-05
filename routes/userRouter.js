import express from "express";
import { 
    register, 
    verifyOTP, 
    login, 
    logout, 
    getProfile, 
    forgotPassword, 
    resetPassword,
    refreshAccessToken 
} from "../controllers/userControllers.js";
import { isAuthenticated } from "../middleware/auth.js";

const router = express.Router();

// Public routes
router.post("/register", register);
router.post("/verify-otp", verifyOTP);
router.post("/login", login);
router.post("/forgot-password", forgotPassword);
router.put("/reset-password/:token", resetPassword);
router.post("/refresh-token", refreshAccessToken); // Optional token refresh endpoint

// Protected routes
router.get("/logout", isAuthenticated, logout);
router.get("/profile", isAuthenticated, getProfile);

export default router;