import { accessTokenCookieOptions, refreshTokenCookieOptions } from "../utils/cookieOption.js";
import { generateAccessToken, generateRefreshToken } from "../utils/tokenUtils.js";

export const sendToken = (user, statusCode, message, res) => {
    console.log("=== SEND TOKEN DEBUG ===");
    console.log("User:", user?.email);
    
    // Create JWT tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);
    
    console.log("Access Token generated:", accessToken ? accessToken.substring(0, 20) + '...' : 'null');
    console.log("Refresh Token generated:", refreshToken ? refreshToken.substring(0, 20) + '...' : 'null');
    
    // Log cookie options
    const accessOptions = {
        ...accessTokenCookieOptions,
        sameSite: 'lax',
        secure: false,
    };
    
    const refreshOptions = {
        ...refreshTokenCookieOptions,
        sameSite: 'lax',
        secure: false,
    };
    
    console.log("Access Cookie Options:", accessOptions);
    console.log("Refresh Cookie Options:", refreshOptions);
    
    // Set cookies
    res.status(statusCode)
        .cookie('accessToken', accessToken, accessOptions)
        .cookie('refreshToken', refreshToken, refreshOptions)
        .json({
            success: true,
            message,
            accessToken,
            refreshToken,
            user: {
                ...user._doc,
                password: undefined,
            },
        });
    
    console.log("=== SEND TOKEN COMPLETE ===");
};