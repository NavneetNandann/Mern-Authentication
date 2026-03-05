import jwt from 'jsonwebtoken';


export const generateAccessToken = (user) => {
    return jwt.sign(
        { id: user._id }, 
        process.env.ACCESS_TOKEN_SECRET || 'access-secret-key',
        { expiresIn: process.env.ACCESS_TOKEN_EXPIRY || '15m' }
    );
};

export const generateRefreshToken = (user) => {
    return jwt.sign(
        { id: user._id }, 
        process.env.REFRESH_TOKEN_SECRET || 'refresh-secret-key',
        { expiresIn: process.env.REFRESH_TOKEN_EXPIRY || '7d' }
    );
};


export const verifyAccessToken = (token) => {
    try {
        return jwt.verify(token, process.env.ACCESS_TOKEN_SECRET || 'access-secret-key');
    } catch (error) {
        return null;
    }
};

export const verifyRefreshToken = (token) => {
    try {
        return jwt.verify(token, process.env.REFRESH_TOKEN_SECRET || 'refresh-secret-key');
    } catch (error) {
        return null;
    }
};


export const generateToken = (user) => {
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);
    return {accessToken, refreshToken };

};