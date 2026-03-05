import { catchAsyncError } from "./catchAsyncError.js";
import ErrorHandler from "./error.js";
import { verifyAccessToken } from "../utils/tokenUtils.js";
import { User } from "../models/userModel.js";

export const isAuthenticated = catchAsyncError(async(req, res, next) => {
    let token;

    if(req.cookies?.accessToken) {
        token = req.cookies.accessToken;

    }
    if(!token){
        return next(new ErrorHandler(
            'Not authorized - no token', 401
        ));
    }

    const decoded = verifyAccessToken(token);
    if(!decoded){
        return next(new ErrorHandler('Not authorised - Invalid token', 401));

    }

    const user = await User.findById(decoded.id).select('-password -refreshToken');
    if(!user){
        return next(new ErrorHandler('User not found', 401));

    }
    req.user = user;
    next();
});
