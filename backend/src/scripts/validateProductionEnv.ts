import { assertProductionEnv, ProductionEnvError } from "../lib/productionEnv";

try {
  assertProductionEnv();
  console.log("Production environment validation passed.");
} catch (err) {
  if (err instanceof ProductionEnvError) {
    console.error(err.message);
  } else {
    console.error("Production environment validation failed.");
  }
  process.exit(1);
}
