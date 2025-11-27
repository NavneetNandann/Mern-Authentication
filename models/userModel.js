import mogoose from 'mongoose';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';

const userSchema = new mogoose.Schema({
    name: String,
    email: String,
    password: {
        type: String,
        minLength: [8, 'Password must be at least 8 characters long'],
        maxLength: [32, 'Password cannot exceed 32 characters'],
        select: false,
    },
    phone: String,
    accountVerified: { type: Boolean, default: false },
    verificationCode: Number,
    verificationCodeExpiry: Date,
    resetPasswordCode: String,
    resetPasswordCodeExpiry: Date,
    createdAt: { 
        type: Date, 
        default: Date.now 
    },
});

userSchema.pre('save', async function (next) {
    if (!this.isModified('password')) return next();
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

userSchema.methods.comparePassword = async function(enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

userSchema.methods.generateVerificationCode = async function() {
    function generateRandomFiveDigitNumber() {
        const firstDigit = Math.floor(Math.random() * 9) + 1;
        const otherDigits = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        return parseInt(firstDigit + otherDigits);
    }
    const verificationCode = generateRandomFiveDigitNumber();
    this.verificationCode = verificationCode;
    this.verificationCodeExpiry = Date.now() + 5 * 60 * 1000;
    return this.verificationCode;
};

userSchema.methods.generateToken = function() {
    return jwt.sign({ id: this._id }, process.env.JWT_SECRET_KEY, {
        expiresIn: process.env.JWT_EXPIRES_TIME,

    });
}

userSchema.methods.generateResetPasswordToken = async function() {
    const resetToken = crypto.randomBytes(20).toString('hex');
    this.resetPasswordCode = crypto.createHash('sha256').update(resetToken).digest('hex');
    this.resetPasswordCodeExpiry = Date.now() + 15 * 60 * 1000;
    // await this.save({ validateBeforeSave: false });
    return resetToken;
}


export const User = mogoose.model('User', userSchema);