import express from "express";
import { register, verifyOTP, login, logout, getProfile, forgotPassword, resetPassword} from "../controllers/userControllers.js";
import { isAuthenticated } from "../middleware/auth.js";


const router = express.Router();

router.post("/register", register);
router.post("/verify-otp", verifyOTP);
router.post("/login", login);
router.get("/logout", isAuthenticated, logout);
router.post("/profile", isAuthenticated, getProfile);
// router.put("/profile/update", isAuthenticated, updateProfile);
router.post("/forgot-password", forgotPassword);
router.put("/reset-password/:token", resetPassword);



// console.log(
//   router.stack
//     .filter(r => r.route)
//     .map(r => ({
//       path: r.route.path,
//       methods: r.route.methods
//     }))
// );

export default router;