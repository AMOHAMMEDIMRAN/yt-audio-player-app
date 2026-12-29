import { config } from "./config/settings";
import { orm } from "./database/db";
import { app } from "./app";

class Bootstrap {
  public static async startServer() {
    try {
      // Fails here, not on the first request, if the database is unreachable.
      await orm.Device.limit(1).all();
      console.log("Database connected");

      app.listen(config.get("PORT"), () => {
        console.log(`Server running on port ${config.get("PORT")}`);
      });
    } catch (error) {
      console.error("Failed to start server:", error);
      process.exit(1);
    }
  }
}

Bootstrap.startServer();
