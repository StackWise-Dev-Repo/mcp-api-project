import { app } from "./app.js";
import { env } from "./config/env.js";
import { productRepository } from "./repositories/product.repository.js";

async function bootstrap(): Promise<void> {
  // Preload and validate product dataset at startup
  const products = await productRepository.findAll();

  const server = app.listen(env.PORT, () => {
    console.log(
      `REST API listening at ${env.HOST}:${env.PORT} (${env.NODE_ENV}) with ${products.length} seeded products`,
    );
  });

  const shutdown = (signal: string): void => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close((err) => {
      if (err) {
        console.error("Error during server shutdown:", err);
        process.exit(1);
      }
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

bootstrap().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
