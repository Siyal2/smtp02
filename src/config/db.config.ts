import mongoose from "mongoose";

export const dbConnect = async () => {
  try {

    await mongoose.connect(process.env.MONGO_URI as string)

    console.log("Database Connected")

  } catch (error) {

    console.error("database connection failed", error)

    process.exit(1)
  }
}