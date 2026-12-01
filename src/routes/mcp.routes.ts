import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { Router, type Request, type Response } from "express";
import { createMcpServer } from "../mcp/mcp.server.js";
import { mcpAuthMiddleware } from "../middlewares/mcp-auth.middleware.js";
import { asyncHandler } from "../utils/async-handler.js";

const mcpRouter = Router();

async function handleMcpRequest(req: Request, res: Response): Promise<void> {
  const server = createMcpServer();
  const transport = new StreamableHTTPServerTransport({
    enableJsonResponse: true,
  });

  res.on("close", () => {
    void transport.close();
    void server.close();
  });

  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
}

mcpRouter.all("/", mcpAuthMiddleware, asyncHandler(handleMcpRequest));

export { mcpRouter };
