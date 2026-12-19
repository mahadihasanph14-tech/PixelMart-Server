import { app } from "./app";
import { connectDatabase } from "./config/db";
import { env } from "./config/env";

async function bootstrap() {
  await connectDatabase();
  app.listen(env.PORT, () => console.log(`PixelMart API running at http://localhost:${env.PORT}`));
}
bootstrap().catch(error => { console.error("Server startup failed", error); process.exit(1); });
