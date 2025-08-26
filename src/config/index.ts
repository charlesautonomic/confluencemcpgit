import { z } from "zod";
import dotenv from "dotenv";

// Load environment variables from .env file
dotenv.config();

export const ConfluenceConfigSchema = z.object({
  baseUrl: z.string().url().describe("Confluence instance base URL"),
  username: z.string().describe("Confluence username or email"),
  apiToken: z.string().describe("Confluence API token or password"),
  cloudInstance: z.boolean().default(true).describe("Whether this is a Confluence Cloud instance"),
});

export const ConfigSchema = z.object({
  confluence: ConfluenceConfigSchema,
});

export type ConfluenceConfig = z.infer<typeof ConfluenceConfigSchema>;
export type Config = z.infer<typeof ConfigSchema>;

export function loadConfig(): Config {
  const config: Config = {
    confluence: {
      baseUrl: process.env.CONFLUENCE_BASE_URL || "",
      username: process.env.CONFLUENCE_USERNAME || "",
      apiToken: process.env.CONFLUENCE_API_TOKEN || "",
      cloudInstance: process.env.CONFLUENCE_CLOUD_INSTANCE !== "false",
    },
  };

  try {
    return ConfigSchema.parse(config);
  } catch (error) {
    console.error("Configuration validation failed:");
    if (error instanceof z.ZodError) {
      error.errors.forEach((err) => {
        console.error(`  ${err.path.join(".")}: ${err.message}`);
      });
    }
    console.error("\nRequired environment variables:");
    console.error("  CONFLUENCE_BASE_URL: Your Confluence instance URL");
    console.error("  CONFLUENCE_USERNAME: Your Confluence username or email");
    console.error("  CONFLUENCE_API_TOKEN: Your Confluence API token");
    console.error("  CONFLUENCE_CLOUD_INSTANCE: 'true' for Cloud, 'false' for Server (optional, default: true)");
    process.exit(1);
  }
}
