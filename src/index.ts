import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

const RENDER_API_KEY = process.env.RENDER_API_KEY;

if (!RENDER_API_KEY) {
  console.error("RENDER_API_KEY environment variable is required.");
  process.exit(1);
}

const renderClient = axios.create({
  baseURL: "https://api.render.com/v1",
  headers: {
    Authorization: `Bearer ${RENDER_API_KEY}`,
    Accept: "application/json",
  },
});

const server = new Server(
  {
    name: "mcp-render",
    version: "0.1.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Define tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "list_services",
        description: "List all Render services",
        inputSchema: {
          type: "object",
          properties: {
            limit: { type: "number", description: "Optional limit" },
          },
        },
      },
      {
        name: "get_service",
        description: "Get details for a specific Render service",
        inputSchema: {
          type: "object",
          properties: {
            serviceId: { type: "string", description: "The ID of the Render service" },
          },
          required: ["serviceId"],
        },
      },
      {
        name: "list_deploys",
        description: "List deploys for a specific Render service",
        inputSchema: {
          type: "object",
          properties: {
            serviceId: { type: "string", description: "The ID of the Render service" },
            limit: { type: "number", description: "Optional limit" },
          },
          required: ["serviceId"],
        },
      },
      {
        name: "trigger_deploy",
        description: "Trigger a new deploy for a Render service",
        inputSchema: {
          type: "object",
          properties: {
            serviceId: { type: "string", description: "The ID of the Render service" },
            clearCache: { type: "string", enum: ["do_not_clear", "clear"], description: "Whether to clear the build cache" }
          },
          required: ["serviceId"],
        },
      }
    ],
  };
});

// Handle tool execution
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "list_services": {
        const limit = typeof args?.limit === 'number' ? args.limit : 20;
        const response = await renderClient.get(`/services?limit=${limit}`);
        return {
          content: [{ type: "text", text: JSON.stringify(response.data, null, 2) }],
        };
      }
      
      case "get_service": {
        const serviceId = args?.serviceId as string;
        if (!serviceId) throw new Error("serviceId is required");
        const response = await renderClient.get(`/services/${serviceId}`);
        return {
          content: [{ type: "text", text: JSON.stringify(response.data, null, 2) }],
        };
      }

      case "list_deploys": {
        const serviceId = args?.serviceId as string;
        const limit = typeof args?.limit === 'number' ? args.limit : 20;
        if (!serviceId) throw new Error("serviceId is required");
        const response = await renderClient.get(`/services/${serviceId}/deploys?limit=${limit}`);
        return {
          content: [{ type: "text", text: JSON.stringify(response.data, null, 2) }],
        };
      }

      case "trigger_deploy": {
        const serviceId = args?.serviceId as string;
        const clearCache = typeof args?.clearCache === 'string' ? args.clearCache : "do_not_clear";
        if (!serviceId) throw new Error("serviceId is required");
        const response = await renderClient.post(`/services/${serviceId}/deploys`, {
          clearCache
        });
        return {
          content: [{ type: "text", text: JSON.stringify(response.data, null, 2) }],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error: any) {
    return {
      isError: true,
      content: [{ type: "text", text: `Error calling Render API: ${error.message} \n ${error.response?.data ? JSON.stringify(error.response.data) : ''}` }],
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("MCP Render Server running on stdio");
}

main().catch((error) => {
  console.error("Server error:", error);
  process.exit(1);
});
