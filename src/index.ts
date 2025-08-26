#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { ConfluenceClient } from "./confluence/client.js";
import { registerTools } from "./tools/index.js";
import { registerResources } from "./resources/index.js";
import { registerPrompts } from "./prompts/index.js";
import { loadConfig } from "./config/index.js";
import { z } from "zod";

async function main() {
  console.error("Starting Confluence MCP Server...");

  // Load configuration
  const config = loadConfig();

  // Create Confluence client
  const confluenceClient = new ConfluenceClient(config.confluence);

  // Create MCP server
  const server = new McpServer({
    name: "confluence-mcp-server",
    version: "1.0.0"
  });

  // Register tools, resources, and prompts
  registerTools(server, confluenceClient);
  registerResources(server, confluenceClient);
  registerPrompts(server, confluenceClient);

  // Connect to transport
  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error("Confluence MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error in main():", error);
  process.exit(1);
});
