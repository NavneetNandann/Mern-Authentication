export const sendToken = (user, statusCode, message, res) => {
    // Create JWT token
    const token = user.generateToken();

    res.status(statusCode).cookie('token', token, {
        expires: new Date(Date.now() + process.env.COOKIE_EXPIRES_TIME * 24 * 60 * 60 * 1000), // 7 days
        httpOnly: true,
        
    }).json({
        success: true,
        message,
        token,
        user
    });

}