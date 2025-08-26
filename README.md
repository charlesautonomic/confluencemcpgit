# Confluence MCP Server

A Model Context Protocol (MCP) server for Confluence Wiki integration. This server provides tools for searching, reading, creating, and updating Confluence pages, along with resources for accessing page content and prompts for content creation assistance.

## Features

### Tools
- **confluence_search_pages** - Search for pages using text search or CQL (Confluence Query Language)
- **confluence_get_page** - Retrieve content of a specific page by ID
- **confluence_create_page** - Create new pages with structured content
- **confluence_update_page** - Update existing pages
- **confluence_list_spaces** - List available Confluence spaces
- **confluence_get_space_info** - Get detailed information about a specific space
- **confluence_get_child_pages** - Get all child pages of a parent page

### Resources
- **confluence://page/{pageId}** - Access content of a specific page
- **confluence://space/{spaceKey}/pages** - List pages in a space
- **confluence://search?q={query}&space={spaceKey}** - Search results
- **confluence://spaces** - List of all available spaces

### Prompts
- **confluence_create_page_prompt** - Template for creating structured pages
- **confluence_search_help** - Help with constructing effective searches
- **confluence_format_content** - Convert content to Confluence storage format

## Installation

1. Clone or download this server
2. Install dependencies:
   ```bash
   npm install
   ```
3. Build the server:
   ```bash
   npm run build
   ```

## Configuration

Create a `.env` file in the project root with your Confluence credentials:

```env
CONFLUENCE_BASE_URL=https://yourcompany.atlassian.net
CONFLUENCE_USERNAME=your.email@company.com
CONFLUENCE_API_TOKEN=your_api_token_here
CONFLUENCE_CLOUD_INSTANCE=true
```

### Getting API Credentials

#### For Confluence Cloud:
1. Go to [Atlassian API Tokens](https://id.atlassian.com/manage-profile/security/api-tokens)
2. Click "Create API token"
3. Give it a label and copy the token
4. Use your email address as the username

#### For Confluence Server:
1. Use your regular username and password
2. Or create an API token if your server supports it
3. Set `CONFLUENCE_CLOUD_INSTANCE=false`

## Usage

### With Claude Desktop (Recommended)

1. **Copy the configuration**: Use the provided `claude_desktop_config.json` file
2. **Update your Claude Desktop config**: Add the server configuration to your Claude Desktop config file:
   - **macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
   - **Windows**: `%APPDATA%\Claude\claude_desktop_config.json`
   - **Linux**: `~/.config/Claude/claude_desktop_config.json`

3. **Merge the configuration**:
   ```bash
   # If you already have a config file, merge the "mcpServers" section
   # Otherwise, copy the entire claude_desktop_config.json content
   ```

4. **Restart Claude Desktop**: The Confluence server will be available as a context source

### Configuration Example

Your `claude_desktop_config.json` should look like this:

```json
{
  "mcpServers": {
    "confluence": {
      "command": "node",
      "args": ["/absolute/path/to/confluence-mcp-server/build/index.js"],
      "env": {
        "CONFLUENCE_BASE_URL": "https://yourcompany.atlassian.net",
        "CONFLUENCE_USERNAME": "your.email@company.com",
        "CONFLUENCE_API_TOKEN": "your_api_token_here",
        "CONFLUENCE_CLOUD_INSTANCE": "true"
      }
    }
  }
}
```

**Important**: Update the absolute path in the `args` array to match your installation directory.

### With Other MCP Clients

Run the server directly:

```bash
npm start
```

Or use the built binary:

```bash
node build/index.js
```

## Example Usage

### Searching for Pages
Ask Claude: "Search for pages about API documentation in the DEV space"

### Creating a Page
Ask Claude: "Create a new page called 'API Guidelines' in the DEV space with documentation template"

### Getting Page Content
Ask Claude: "Show me the content of page ID 123456789"

### Using Resources
You can reference Confluence content directly:
- `confluence://page/123456789` - Access a specific page
- `confluence://search?q=API&space=DEV` - Search results

## CQL (Confluence Query Language) Examples

The server supports powerful CQL queries for advanced searching:

```cql
# Find pages in specific space
space = "DEV" and title ~ "API"

# Find recently modified pages
lastmodified >= now("-1w")

# Find pages by author
creator = "john.doe"

# Find child pages
parent = "123456789"

# Complex queries
space in ("DEV", "QA") and text ~ "configuration" and lastmodified >= "2024-01-01"
```

## Development

### Running in Development Mode

```bash
npm run dev
```

This starts the TypeScript compiler in watch mode.

### Project Structure

```
src/
├── index.ts              # Main server entry point
├── config/
│   └── index.ts          # Configuration management
├── confluence/
│   ├── client.ts         # Confluence API client
│   └── types.ts          # TypeScript types
├── tools/
│   └── index.ts          # MCP tools registration
├── resources/
│   └── index.ts          # MCP resources registration
└── prompts/
    └── index.ts          # MCP prompts registration
```

### Building

```bash
npm run build
```

### Testing

```bash
npm test
```

## Error Handling

The server includes comprehensive error handling:
- Invalid credentials will show authentication errors
- Missing pages will return appropriate error messages
- Network issues are handled gracefully
- All errors include descriptive messages

## Security Notes

- API tokens are transmitted using HTTPS Basic Authentication
- Store your `.env` file securely and never commit it to version control
- Use API tokens instead of passwords when possible
- Consider using environment-specific API tokens

## Troubleshooting

### Common Issues

1. **Authentication Failed**
   - Verify your base URL is correct
   - Check your username/email and API token
   - Ensure your API token has appropriate permissions

2. **Page Not Found**
   - Verify the page ID is correct
   - Check that you have permission to view the page
   - Ensure the page hasn't been deleted

3. **Space Access Issues**
   - Verify the space key is correct
   - Check that you have permission to access the space
   - Ensure the space exists and isn't archived

### Debug Mode

Set environment variable for more verbose logging:

```bash
DEBUG=confluence-mcp:* npm start
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For issues and questions:
1. Check the troubleshooting section
2. Review Confluence API documentation
3. Check MCP protocol documentation
4. Open an issue with detailed error messages and configuration (without credentials)
