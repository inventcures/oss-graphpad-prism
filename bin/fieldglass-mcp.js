#!/usr/bin/env node
import { createMcpHandler, startStdioServer } from "../src/mcp/server.js";
startStdioServer(createMcpHandler());
