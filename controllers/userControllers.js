import dotenv from "dotenv";
import ErrorHandler from "../middleware/error.js";
import { catchAsyncError } from "../middleware/catchAsyncError.js";
import { User } from "../models/userModel.js";
import { sendEmail } from "../utils/sendEmail.js";
import twilio from "twilio";
import { sendToken } from "../utils/sendToken.js";
import crypto from "crypto";
import jwt from 'jsonwebtoken';  // ADDED

dotenv.config({ path: 'config.env' });

const client = twilio(process.env.TWILIO_SID, process.env.TWILIO_AUTH_TOKEN);

// Register user
export const register = catchAsyncError(async (req, res, next) => {
    // Your existing register code...
    try {
        const {name, email, phone, password, verificationMethod } = req.body;
        if(!name || !email || !phone || !password || !verificationMethod) {
            return next(new ErrorHandler("All fields are required", 400));
        }

        function validatePhoneNumber(phone) {
            const phoneRegex = /^\+91[6-9]\d{9}$/;
            return phoneRegex.test(phone);
        }

        if(!validatePhoneNumber(phone)) {
            return next(new ErrorHandler("Invalid phone number.", 400));
        }

        const exitingUser = await User.findOne({
            $or: [
                {
                    email: email,
                    accountVerified: true
                },
                {
                    phone: phone,
                    accountVerified: true
                },
            ],
        });
        if(exitingUser) {
            return next(new ErrorHandler("User(phone or email) already exists", 400));
        }

        const registerationAttemptByUser = await User.find({
            $or: [
                {
                    phone,
                    accountVerified: false
                },
                {
                    email,
                    accountVerified: false  
                },
            ]
        });
        if(registerationAttemptByUser.length > 3) {
            return next (new ErrorHandler("Too many registration attempts. Please try again later.", 400));
        }

        const userData = {
            name,
            email,
            phone,
            password,
        };

        const user = await User.create(userData);
        const verificationCode = await user.generateVerificationCode();
        await user.save();
        sendVerificationCode(verificationMethod, verificationCode, name, email, phone, res);
        
    }catch (error) {
        next(error);
    }
});

// Send verification code (helper function)
async function sendVerificationCode(
    verificationMethod, 
    verificationCode,
    name,
    email, 
    phone,
    res
) {
    try {
        if(verificationMethod === "email") {
            const message =  generateEmailTemplate(verificationCode);
            sendEmail({email, subject:"Your Verification Code", message});
            res.status(200).json({
                success: true,
                message: `Verification email code sent to ${name} successfully`,
            });
        } else if (verificationMethod === "phone") {
            const verificationCodeWithSpaces = verificationCode.toString().split('').join(' ');
            await client.calls.create({
                twiml: `<Response>
                                <Say voice="alice">
                                    Hello.
                                </Say>

                                <Pause length="1" />

                                <Say voice="alice">
                                    Your verification code is:
                                </Say>

                                <Pause length="0.5" />

                                <Say voice="alice">
                                    ${verificationCodeWithSpaces}
                                </Say>

                                <Pause length="1" />

                                <Say voice="alice">
                                    I repeat.
                                    Your verification code is:
                                    ${verificationCodeWithSpaces}
                                </Say>

                                <Pause length="0.5" />

                                <Say voice="alice">
                                    This code will expire in five minutes.
                                    Thank you.
                                </Say>
                                </Response>`,
                
                from: process.env.TWILIO_PHONE_NUMBER,
                to: phone,
            })
            res.status(200).json({
                success: true,
                message: `Verification phone call sent to ${name} successfully`,
            });
        } else {
            throw new ErrorHandler("Invalid verification method", 400);
        }
    } catch (error) {
        throw new ErrorHandler("Failed to send verification code", 500);
    }
}

// Generate email template
function generateEmailTemplate(verificationCode) {
  return `<!DOCTYPE html>...`; // Your existing template
}

// Verify OTP
export const verifyOTP = catchAsyncError(async (req, res, next) => {
    const { email, otp, phone } = req.body;
    
    function validatePhoneNumber(phone) {
            const phoneRegex = /^\+91[6-9]\d{9}$/;
            return phoneRegex.test(phone);
    }

    if(!validatePhoneNumber(phone)) {
            return next(new ErrorHandler("Invalid phone number.", 400));
    } 

    if (typeof otp === "undefined" || otp === null) {
        return next(new ErrorHandler(400, "OTP is required."));
    }
    const otpNumber = parseInt(otp, 10);
    if (!Number.isInteger(otpNumber)) {
        return next(new ErrorHandler(400, "OTP must be a number."));
    }

    try {
        const userAllEntries = await User.find({
            $or: [
                {
                    email: email,
                    accountVerified: false
                },
                {
                    phone: phone,
                    accountVerified: false  
                },
            ]
        })
        .select("+verificationCode +verificationCodeExpiry") 
        .sort({ createdAt: -1 });

        if(!userAllEntries || userAllEntries.length === 0) {
            return res.status(400).json({
                success: false,
                message: "No registration attempt found for this email or phone number.",
            });
        }

        let user ;
        if(userAllEntries.length > 1) {
            user = userAllEntries[0];
            await User.deleteMany({
                _id: { $in: userAllEntries.slice(1).map(u => u._id) },
                $or: [
                    {
                        email: email,
                        accountVerified: false
                    },
                    {
                        phone: phone,
                        accountVerified: false  
                    },
                ]
            }); 
        } else {
            user = userAllEntries[0];
        }
        if(user.verificationCode !== parseInt(otp)) {
            return next(new ErrorHandler("Invalid verification code.", 400));
        }

        if(new Date(user.verificationCodeExpiry).getTime() < Date.now()) {
            return next(new ErrorHandler("Verification code has expired.", 400));
        }

        user.accountVerified = true;
        user.verificationCode = undefined;
        user.verificationCodeExpiry = undefined;
        await user.save({ validateModifiedOnly: true });
        
        sendToken(user, 200, "Account verified successfully", res);

    } catch (error) {
        return next(new ErrorHandler("Server error. Please try again later.", 500));
    }
});

// Login
export const login = catchAsyncError(async (req, res, next) => {
    const { email, password } = req.body;

    if(!email || !password) {
        return next (new ErrorHandler("Please provide email and password", 400));
    }

    const user = await User.findOne({email, accountVerified: true,
    }).select("+password");

    if(!user) {
        return next (new ErrorHandler("Invalid email or password", 401));
    }

    const isPasswordMatched = await user.comparePassword(password);
    if(!isPasswordMatched) {
        return next (new ErrorHandler("Invalid email or password", 401));
    }

    sendToken(user, 200, "Logged in successfully", res);
});

// Logout
export const logout = catchAsyncError(async (req, res, next) => {
    res.cookie("token", null, {
        expires: new Date(Date.now()),
        httpOnly: true,
    });
    res.status(200).json({
        success: true,
        message: "Logged out successfully",
    });
});

// Get Profile
export const getProfile = catchAsyncError(async (req, res, next) => {
    const user = await User.findById(req.user._id);
    res.status(200).json({
        success: true,
        user,
    });
    console.log("profile handler hit", req.method, req.path, req.headers.authorization);
});

// Forgot Password
export const forgotPassword = catchAsyncError(async (req, res, next) => {
    const user = await User.findOne({ email: req.body.email, accountVerified: true });
    if (!user) {
        return next(new ErrorHandler("User not found with this email", 404));   

    }
    const resetToken = await user.generateResetPasswordToken();
    await user.save({ validateBeforeSave: false });

    const resetPasswordUrl = `${process.env.FRONTEND_URL}/reset-password/${resetToken}`;

    const message = `Your password reset token is as follow:\n\n${resetPasswordUrl}\n\nIf you have not requested this email, then ignore it.`;

    try {
        sendEmail ({ email: user.email, subject: " Authentication password recovery", message});
        res.status(200).json({
            success: true,
            message: `Email sent to ${user.email} successfully`,
        });
    } catch (error) {
        user.resetPasswordCode = undefined;
        user.resetPasswordCodeExpiry = undefined;
        await user.save({ validateBeforeSave: false });
        return next (new ErrorHandler(error.message || "Server error. Please try again later.", 500));
    }
});

// Reset Password
export const resetPassword = catchAsyncError(async (req, res, next ) => {
    const {token} = req.params;
    if(!token) {
        return next (new ErrorHandler("Invalid or missing password reset token", 400));
    }

    const resetPasswordCode = crypto.createHash('sha256').update(req.params.token).digest('hex');

    const user = await User.findOne({
        resetPasswordCode,
        resetPasswordCodeExpiry: { $gt: Date.now() },
    });

    if(!user) {
        return next (new ErrorHandler("Invalid or expired password reset token", 400));
    }

    const { password, confirmPassword } = req.body;

    if (!password) {
        return next(new ErrorHandler("Please provide a new password", 400));
    }

    if(password.length < 8) {
        return next(new ErrorHandler("Password must be at least 8 characters long", 400));
    }

    if (!confirmPassword) {
        return next(new ErrorHandler("Please confirm your password", 400));
    }

    if (password !== confirmPassword) {
        return next(
            new ErrorHandler("Password and confirm password do not match", 400)
        );
    }
    
    user.password = password;
    user.resetPasswordCode = undefined;
    user.resetPasswordCodeExpiry = undefined;

    await user.save();

    sendToken(user, 200, "Password reset successfully", res);
});

// REFRESH TOKEN FUNCTION - ADD THIS
export const refreshAccessToken = catchAsyncError(async (req, res, next) => {
    const { refreshToken } = req.body;

    if (!refreshToken) {
        return next(new ErrorHandler("Refresh token is required", 400));
    }

    try {
        // Verify the refresh token
        const decoded = jwt.verify(
            refreshToken, 
            process.env.REFRESH_TOKEN_SECRET || process.env.ACCESS_TOKEN
        );

        // Find user
        const user = await User.findById(decoded.id);
        
        if (!user) {
            return next(new ErrorHandler("User not found", 404));
        }

        // Generate new access token
        const accessToken = jwt.sign(
            { id: user._id },
            process.env.ACCESS_TOKEN_SECRET || process.env.ACCESS_TOKEN,
            { expiresIn: process.env.ACCESS_TOKEN_EXPIRY || '15m' }
        );

        res.status(200).json({
            success: true,
            accessToken
        });

    } catch (error) {
        if (error.name === 'JsonWebTokenError') {
            return next(new ErrorHandler("Invalid refresh token", 401));
        }
        if (error.name === 'TokenExpiredError') {
            return next(new ErrorHandler("Refresh token expired", 401));
        }
        return next(new ErrorHandler("Failed to refresh token", 500));
    }
});