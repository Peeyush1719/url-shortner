import mongoose from "mongoose";
import dotenv from "dotenv";
import app from "./app.js";

import dns from "dns";
dns.setServers([ // writeen because i am getting error...
    '1.1.1.1',
    '8.8.8.8'
])

dotenv.config();

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("Connected to MongoDB");
    app.listen(process.env.PORT, () => {
      console.log(`Server running on port ${process.env.PORT}`);
    });
  })
  .catch((err) => {
    console.error("Error connecting to MongoDB:", err);
  });
