import mongoose from "mongoose";

export const connection = async () => {
  console.log("🔍 MONGO_URI from env =>", process.env.MONGO_URI);
  if(!process.env.MONGO_URI) {
    console.error("MONGO_URI is not defined in environment variables");
    throw new Error("MONGO_URI is required to connect to the database");
  }
  try{
    await mongoose.connect(process.env.MONGO_URI, {
      dbName: "MERN-Auth",
    });
    console.log("database connected successfully");
  } catch(err){
      console.log("Database connection failed", err);
      throw err;
  }
}
