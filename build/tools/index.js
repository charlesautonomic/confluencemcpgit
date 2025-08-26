import { z } from "zod";
export function registerTools(server, confluenceClient) {
    server.registerTool("confluence_search_pages", {
        title: "Search Confluence Pages",
        description: "Search for pages in Confluence using text search or CQL (Confluence Query Language)",
        inputSchema: {
            query: z.string().describe("Search query or CQL expression"),
            spaceKey: z.string().optional().describe("Limit search to specific space (optional)"),
            limit: z.number().min(1).max(100).default(25).describe("Maximum number of results to return"),
            useCql: z.boolean().default(false).describe("Whether to interpret query as CQL"),
        },
    }, async ({ query, spaceKey, limit = 25, useCql = false }) => {
        try {
            let result;
            if (useCql) {
                result = await confluenceClient.searchPages(query, limit);
            }
            else {
                result = await confluenceClient.textSearch(query, spaceKey);
            }
            const pages = result.results.map(page => ({
                id: page.id,
                title: page.title,
                space: page.space?.key,
                url: `${confluenceClient.baseUrl}${page._links?.webui}`,
                type: page.type,
                status: page.status,
            }));
            return {
                content: [
                    {
                        type: "text",
                        text: `Found ${result.size} pages matching "${query}":\n\n${pages
                            .map(p => `• ${p.title} (${p.space}) - ${p.url}`)
                            .join('\n')}`,
                    },
                ],
            };
        }
        catch (error) {
            return {
                content: [
                    {
                        type: "text",
                        text: `Error searching pages: ${error instanceof Error ? error.message : 'Unknown error'}`,
                    },
                ],
                isError: true,
            };
        }
    });
    server.registerTool("confluence_get_page", {
        title: "Get Confluence Page Content",
        description: "Retrieve the content of a specific Confluence page by ID",
        inputSchema: {
            pageId: z.string().describe("The ID of the page to retrieve"),
            format: z.enum(["storage", "view"]).default("view").describe("Content format: 'storage' for raw content, 'view' for rendered HTML"),
        },
    }, async ({ pageId, format = "view" }) => {
        try {
            const page = await confluenceClient.getPage(pageId);
            const content = format === "storage"
                ? page.body?.storage?.value || "No content available"
                : page.body?.view?.value || "No content available";
            return {
                content: [
                    {
                        type: "text",
                        text: `# ${page.title}\n\n**Space:** ${page.space?.name} (${page.space?.key})\n**Status:** ${page.status}\n**Version:** ${page.version?.number}\n\n${content}`,
                    },
                ],
            };
        }
        catch (error) {
            return {
                content: [
                    {
                        type: "text",
                        text: `Error retrieving page: ${error instanceof Error ? error.message : 'Unknown error'}`,
                    },
                ],
                isError: true,
            };
        }
    });
    server.registerTool("confluence_create_page", {
        title: "Create Confluence Page",
        description: "Create a new page in Confluence",
        inputSchema: {
            title: z.string().describe("Title of the new page"),
            content: z.string().describe("Content of the page in Confluence storage format (HTML-like)"),
            spaceKey: z.string().describe("Key of the space to create the page in"),
            parentId: z.string().optional().describe("ID of the parent page (optional)"),
        },
    }, async ({ title, content, spaceKey, parentId }) => {
        try {
            const pageData = {
                type: "page",
                title,
                spaceKey,
                body: {
                    storage: {
                        value: content,
                        representation: "storage",
                    },
                },
                ...(parentId && { parentId }),
            };
            const newPage = await confluenceClient.createPage(pageData);
            return {
                content: [
                    {
                        type: "text",
                        text: `Successfully created page "${newPage.title}" with ID: ${newPage.id}\nURL: ${confluenceClient.baseUrl}${newPage._links?.webui}`,
                    },
                ],
            };
        }
        catch (error) {
            return {
                content: [
                    {
                        type: "text",
                        text: `Error creating page: ${error instanceof Error ? error.message : 'Unknown error'}`,
                    },
                ],
                isError: true,
            };
        }
    });
    server.registerTool("confluence_update_page", {
        title: "Update Confluence Page",
        description: "Update an existing Confluence page",
        inputSchema: {
            pageId: z.string().describe("ID of the page to update"),
            title: z.string().optional().describe("New title for the page (optional)"),
            content: z.string().describe("New content for the page in Confluence storage format"),
        },
    }, async ({ pageId, title, content }) => {
        try {
            const currentPage = await confluenceClient.getPage(pageId);
            const pageData = {
                version: {
                    number: (currentPage.version?.number || 0) + 1,
                },
                type: "page",
                title: title || currentPage.title,
                body: {
                    storage: {
                        value: content,
                        representation: "storage",
                    },
                },
            };
            const updatedPage = await confluenceClient.updatePage(pageId, pageData);
            return {
                content: [
                    {
                        type: "text",
                        text: `Successfully updated page "${updatedPage.title}" (Version: ${updatedPage.version?.number})\nURL: ${confluenceClient.baseUrl}${updatedPage._links?.webui}`,
                    },
                ],
            };
        }
        catch (error) {
            return {
                content: [
                    {
                        type: "text",
                        text: `Error updating page: ${error instanceof Error ? error.message : 'Unknown error'}`,
                    },
                ],
                isError: true,
            };
        }
    });
    server.registerTool("confluence_list_spaces", {
        title: "List Confluence Spaces",
        description: "Get a list of available Confluence spaces",
        inputSchema: {
            limit: z.number().min(1).max(100).default(25).describe("Maximum number of spaces to return"),
        },
    }, async ({ limit = 25 }) => {
        try {
            const result = await confluenceClient.getSpaces(limit);
            const spaces = result.results.map(space => ({
                key: space.key,
                name: space.name,
                type: space.type,
                status: space.status,
                url: `${confluenceClient.baseUrl}${space._links?.webui}`,
            }));
            return {
                content: [
                    {
                        type: "text",
                        text: `Available spaces:\n\n${spaces
                            .map(s => `• **${s.name}** (${s.key}) - ${s.type} - ${s.url}`)
                            .join('\n')}`,
                    },
                ],
            };
        }
        catch (error) {
            return {
                content: [
                    {
                        type: "text",
                        text: `Error listing spaces: ${error instanceof Error ? error.message : 'Unknown error'}`,
                    },
                ],
                isError: true,
            };
        }
    });
    server.registerTool("confluence_get_space_info", {
        title: "Get Confluence Space Information",
        description: "Get detailed information about a specific Confluence space",
        inputSchema: {
            spaceKey: z.string().describe("Key of the space to get information about"),
        },
    }, async ({ spaceKey }) => {
        try {
            const space = await confluenceClient.getSpace(spaceKey);
            return {
                content: [
                    {
                        type: "text",
                        text: `# ${space.name} (${space.key})\n\n**Type:** ${space.type}\n**Status:** ${space.status}\n**Description:** ${space.description?.plain?.value || 'No description'}\n**URL:** ${confluenceClient.baseUrl}${space._links?.webui}`,
                    },
                ],
            };
        }
        catch (error) {
            return {
                content: [
                    {
                        type: "text",
                        text: `Error getting space information: ${error instanceof Error ? error.message : 'Unknown error'}`,
                    },
                ],
                isError: true,
            };
        }
    });
    server.registerTool("confluence_get_child_pages", {
        title: "Get Child Pages",
        description: "Get all child pages of a parent page",
        inputSchema: {
            parentId: z.string().describe("ID of the parent page"),
        },
    }, async ({ parentId }) => {
        try {
            const result = await confluenceClient.getChildPages(parentId);
            const childPages = result.results.map(page => ({
                id: page.id,
                title: page.title,
                space: page.space?.key,
                url: `${confluenceClient.baseUrl}${page._links?.webui}`,
            }));
            if (childPages.length === 0) {
                return {
                    content: [
                        {
                            type: "text",
                            text: "No child pages found for this parent page.",
                        },
                    ],
                };
            }
            return {
                content: [
                    {
                        type: "text",
                        text: `Child pages:\n\n${childPages
                            .map(p => `• ${p.title} (ID: ${p.id}) - ${p.url}`)
                            .join('\n')}`,
                    },
                ],
            };
        }
        catch (error) {
            return {
                content: [
                    {
                        type: "text",
                        text: `Error getting child pages: ${error instanceof Error ? error.message : 'Unknown error'}`,
                    },
                ],
                isError: true,
            };
        }
    });
}
