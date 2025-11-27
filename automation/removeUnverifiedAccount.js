import cron from "node-cron";
import { User } from "../models/userModel.js";

export const removeUnverifiedAccounts = () => {
    // Run cron every 30 mins
    cron.schedule("*/30 * * * *", async () => {
        console.log("⏳ Cron running at:", new Date());

        try {
            const thirtyMinAgo = new Date(Date.now() - 30 * 60 * 1000);

            const result = await User.deleteMany({
                accountVerified: false,
                createdAt: { $lt: thirtyMinAgo },
            });

            console.log(`🗑 Deleted ${result.deletedCount} unverified accounts`);
        } catch (error) {
            console.error("❌ Error removing unverified accounts:", error);
        }
    });
};