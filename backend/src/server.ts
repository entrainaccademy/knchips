import mongoose from "mongoose";
import { createApp } from "./app.js";
import { env } from "./config/env.js";

try {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
} catch (err) {
  console.error("Could not connect to MongoDB. Check MONGODB_URI in backend/.env");
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}

const server = createApp().listen(env.PORT, (err) => {
  if (err) {
    console.error(err.message);
    process.exit(1);
  }
  console.log(`API ready on http://localhost:${env.PORT}`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    server.close(() => void mongoose.disconnect().then(() => process.exit(0)));
  });
}
