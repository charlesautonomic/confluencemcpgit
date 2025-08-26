#!/usr/bin/env node
/**
 * Confluence Connection Diagnostic Tool
 */

import { config } from 'dotenv';
import https from 'https';
import { URL } from 'url';

// Load environment variables
config();

async function diagnoseConnection() {
  console.log('🔍 Diagnosing Confluence Connection...\n');
  
  const baseUrl = process.env.CONFLUENCE_BASE_URL;
  const username = process.env.CONFLUENCE_USERNAME;
  const token = process.env.CONFLUENCE_API_TOKEN;
  
  console.log('📋 Configuration:');
  console.log(`   Base URL: ${baseUrl}`);
  console.log(`   Username: ${username}`);
  console.log(`   Token: ${token ? '***' + token.slice(-8) : 'Not set'}\n`);
  
  if (!baseUrl || !username || !token) {
    console.log('❌ Missing required configuration');
    return;
  }
  
  try {
    const url = new URL(baseUrl);
    console.log(`🌐 Testing DNS resolution for: ${url.hostname}`);
    
    // Test basic connectivity
    const testUrl = `${baseUrl}/rest/api/content?limit=1`;
    console.log(`🔗 Testing API endpoint: ${testUrl}\n`);
    
    const auth = Buffer.from(`${username}:${token}`).toString('base64');
    
    const options = {
      method: 'GET',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      },
      timeout: 10000
    };
    
    console.log('🚀 Making request...');
    
    const req = https.request(testUrl, options, (res) => {
      console.log(`📊 Response Status: ${res.statusCode} ${res.statusMessage}`);
      console.log('📋 Response Headers:');
      Object.entries(res.headers).forEach(([key, value]) => {
        console.log(`   ${key}: ${value}`);
      });
      
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode === 200) {
          try {
            const parsed = JSON.parse(data);
            console.log('\n✅ Connection successful!');
            console.log(`📄 Found ${parsed.results?.length || 0} pages`);
            if (parsed.results?.length > 0) {
              console.log(`📃 Sample page: "${parsed.results[0].title}"`);
            }
          } catch (e) {
            console.log('\n⚠️ Response received but not valid JSON');
            console.log('Raw response:', data.substring(0, 200));
          }
        } else {
          console.log('\n❌ Authentication or access error');
          console.log('Response:', data);
        }
      });
    });
    
    req.on('error', (err) => {
      console.log(`\n❌ Connection failed: ${err.message}`);
      if (err.code === 'ENOTFOUND') {
        console.log('\n🔍 DNS Resolution failed. Possible causes:');
        console.log('   • Need VPN connection to access Ford network');
        console.log('   • Incorrect domain name');
        console.log('   • Network configuration issues');
        console.log('\n💡 Suggestions:');
        console.log('   1. Connect to Ford VPN if required');
        console.log('   2. Verify the correct Confluence URL');
        console.log('   3. Check network connectivity');
      } else if (err.code === 'ECONNREFUSED') {
        console.log('\n🔍 Connection refused. Server may be down or blocking requests.');
      } else if (err.code === 'TIMEOUT') {
        console.log('\n🔍 Request timed out. Network may be slow or server unresponsive.');
      }
    });
    
    req.on('timeout', () => {
      console.log('\n⏰ Request timed out');
      req.destroy();
    });
    
    req.end();
    
  } catch (error) {
    console.log(`❌ Configuration error: ${error.message}`);
  }
}

diagnoseConnection();
