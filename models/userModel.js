import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true,
        minLength: [3, 'Name must be at least 3 characters long'],
        maxLength: [50, 'Name cannot exceed 50 characters']
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        lowercase: true,
        trim: true,
        match: [/\S+@\S+\.\S+/, 'Please use a valid email address']
    },
    password: {
        type: String,
        minLength: [8, 'Password must be at least 8 characters long'],
        maxLength: [32, 'Password cannot exceed 32 characters'],
        select: false,
    },
    phone: {
        type: String,
        required: [true, 'Phone number is required'],
        unique: true,
        trim: true,
        // Fixed: Accepts 10 digits or international format
        match: [/^(\+?\d{1,3}[- ]?)?\d{10}$/, 'Please use a valid phone number']
    },
    accountVerified: { type: Boolean, default: false },
    verificationCode: Number,
    verificationCodeExpiry: Date,
    resetPasswordCode: String,
    resetPasswordCodeExpiry: Date,
    refreshToken: {  // Added if you're using refresh tokens
        type: String,
        select: false
    },
    createdAt: { 
        type: Date, 
        default: Date.now 
    },
});

// Hash password before saving
userSchema.pre('save', async function (next) {
    if (!this.isModified('password')) return next();
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

// Compare password method
userSchema.methods.comparePassword = async function(enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

// Generate verification code
userSchema.methods.generateVerificationCode = async function() {
    function generateRandomFiveDigitNumber() {
        const firstDigit = Math.floor(Math.random() * 9) + 1;
        const otherDigits = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        return parseInt(firstDigit + otherDigits);
    }
    const verificationCode = generateRandomFiveDigitNumber();
    this.verificationCode = verificationCode;
    this.verificationCodeExpiry = Date.now() + 5 * 60 * 1000; // 5 minutes
    return this.verificationCode;
};

// Generate JWT Token
userSchema.methods.getJWTToken = function() {
    return jwt.sign({ id: this._id }, process.env.ACCESS_TOKEN_SECRET || process.env.ACCESS_TOKEN, {
        expiresIn: process.env.ACCESS_TOKEN_EXPIRY || '7d',
    });
};

// Generate Refresh Token
userSchema.methods.generateRefreshToken = function() {
    return jwt.sign({ id: this._id }, process.env.REFRESH_TOKEN_SECRET || process.env.ACCESS_TOKEN, {
        expiresIn: process.env.REFRESH_TOKEN_EXPIRY || '30d',
    });
};

// Generate Reset Password Token
userSchema.methods.getResetPasswordToken = function() {
    const resetToken = crypto.randomBytes(20).toString('hex');
    this.resetPasswordCode = crypto
        .createHash('sha256')
        .update(resetToken)
        .digest('hex');
    this.resetPasswordCodeExpiry = Date.now() + 15 * 60 * 1000; // 15 minutes
    return resetToken;
};

export const User = mongoose.model('User', userSchema);