#!/usr/bin/env node
/**
 * Simple test script to verify MCP server connectivity
 */

import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function testMCPServer() {
  console.log('🚀 Testing Confluence MCP Server...');
  
  try {
    // Start the MCP server process
    const serverProcess = spawn('node', [join(__dirname, 'build/index.js')], {
      env: process.env,
      stdio: ['pipe', 'pipe', 'pipe']
    });

    // Test initialize request
    const initRequest = {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: {
          name: "test-client",
          version: "1.0.0"
        }
      }
    };

    console.log('📤 Sending initialize request...');
    serverProcess.stdin.write(JSON.stringify(initRequest) + '\n');

    // Listen for responses
    serverProcess.stdout.on('data', (data) => {
      const response = data.toString().trim();
      if (response) {
        try {
          const parsed = JSON.parse(response);
          console.log('📥 Server response:', JSON.stringify(parsed, null, 2));
          
          if (parsed.id === 1) {
            console.log('✅ Server initialized successfully!');
            console.log('Available tools:', parsed.result?.capabilities?.tools?.length || 0);
            console.log('Available resources:', parsed.result?.capabilities?.resources?.length || 0);
            console.log('Available prompts:', parsed.result?.capabilities?.prompts?.length || 0);
            
            // Clean up
            serverProcess.kill();
          }
        } catch (e) {
          console.log('📥 Raw response:', response);
        }
      }
    });

    serverProcess.stderr.on('data', (data) => {
      console.log('⚠️ Server stderr:', data.toString());
    });

    serverProcess.on('close', (code) => {
      console.log(`🔄 Server process exited with code ${code}`);
    });

    // Timeout after 10 seconds
    setTimeout(() => {
      console.log('⏰ Test timeout');
      serverProcess.kill();
    }, 10000);

  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

testMCPServer();
