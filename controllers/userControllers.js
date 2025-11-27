import dotenv from "dotenv";
import ErrorHandler from "../middleware/error.js";
import { catchAsyncError } from "../middleware/catchAsyncError.js";
import { User } from "../models/userModel.js";
import { sendEmail } from "../utils/sendEmail.js";
import twilio from "twilio";
import { sendToken } from "../utils/sendToken.js";
import crypto from "crypto";


dotenv.config({ path: 'config.env' });

const client = twilio(process.env.TWILIO_SID, process.env.TWILIO_AUTH_TOKEN);

export const register = catchAsyncError(async (req, res, next) => {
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
};

function generateEmailTemplate(verificationCode) {
  return `
  <!DOCTYPE html>
  <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <title>Your Verification Code</title>
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <style>
        /* Just for clients that support <style>, rest is inline anyway */
        body {
          margin: 0;
          padding: 0;
          background-color: #f4f4f7;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
            Helvetica, Arial, sans-serif;
        }
      </style>
    </head>
    <body style="margin:0; padding:0; background-color:#f4f4f7;">
      <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color:#f4f4f7; padding:24px 0;">
        <tr>
          <td align="center">
            <!-- Outer card -->
            <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width:480px; background-color:#ffffff; border-radius:12px; box-shadow:0 4px 12px rgba(15, 23, 42, 0.08); overflow:hidden;">
              <!-- Header -->
              <tr>
                <td align="center" style="padding:20px 24px; background:linear-gradient(135deg,#4f46e5,#6366f1);">
                  <h1 style="margin:0; font-size:20px; line-height:1.4; color:#ffffff; font-weight:600;">
                    Verification Code
                  </h1>
                  <p style="margin:4px 0 0; font-size:13px; color:#e5e7eb;">
                    Secure sign-in to your account
                  </p>
                </td>
              </tr>

              <!-- Content -->
              <tr>
                <td style="padding:24px 24px 8px;">
                  <p style="margin:0 0 12px; font-size:14px; color:#111827;">
                    Hi,
                  </p>
                  <p style="margin:0 0 16px; font-size:14px; color:#4b5563;">
                    Use the verification code below to complete your sign-in or verification process. 
                    For your security, please don’t share this code with anyone.
                  </p>

                  <!-- Code box -->
                  <div style="
                    margin:16px 0 12px;
                    padding:14px 18px;
                    border-radius:10px;
                    background-color:#f3f4ff;
                    border:1px solid #e0e7ff;
                    text-align:center;
                  ">
                    <span style="display:inline-block; font-size:24px; letter-spacing:0.35em; font-weight:700; color:#111827;">
                      ${verificationCode}
                    </span>
                  </div>

                  <p style="margin:8px 0 4px; font-size:13px; color:#6b7280;">
                    This code will expire in <strong style="color:#111827;">5 minutes</strong>.
                  </p>
                  <p style="margin:0 0 16px; font-size:12px; color:#9ca3af;">
                    If you didn’t request this code, you can safely ignore this email.
                  </p>
                </td>
              </tr>

              <!-- Footer -->
              <tr>
                <td style="padding:12px 24px 20px; border-top:1px solid #f3f4f6;">
                  <p style="margin:0 0 6px; font-size:12px; color:#9ca3af;">
                    Thank you for using our authentication system.
                  </p>
                  <p style="margin:0; font-size:11px; color:#d1d5db;">
                    Do not share this code with anyone, including our support team.
                  </p>
                </td>
              </tr>
            </table>
            <!-- /card -->
          </td>
        </tr>
      </table>
    </body>
  </html>
  `;
};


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

export const getProfile = catchAsyncError(async (req, res, next) => {
    const user = await User.findById(req.user._id);
    res.status(200).json({
        success: true,
        user,
    });
    console.log("profile handler hit", req.method, req.path, req.headers.authorization);
});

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