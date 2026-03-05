// cookieOption.js
export const accessTokenCookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production', // false in development
    sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax', // Use 'lax' in development
    maxAge: 15 * 60 * 1000, // 15 minutes
    path: '/',
};

export const refreshTokenCookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production', // false in development
    sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax', // Use 'lax' in development
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/',
};