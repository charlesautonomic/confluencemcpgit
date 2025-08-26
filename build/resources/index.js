export function registerResources(server, confluenceClient) {
    server.registerResource("confluence_page", "confluence://page/{pageId}", {
        title: "Confluence Page Content",
        description: "Access content of a specific Confluence page",
        mimeType: "text/html",
    }, async (uri) => {
        const urlParts = uri.pathname.split('/');
        const pageId = urlParts[urlParts.length - 1];
        if (!pageId) {
            throw new Error("Page ID is required");
        }
        try {
            const page = await confluenceClient.getPage(pageId);
            const content = page.body?.view?.value || page.body?.storage?.value || "No content available";
            return {
                contents: [
                    {
                        uri: uri.href,
                        mimeType: "text/html",
                        text: `<!DOCTYPE html>
<html>
<head>
    <title>${page.title}</title>
    <meta charset="UTF-8">
</head>
<body>
    <h1>${page.title}</h1>
    <p><strong>Space:</strong> ${page.space?.name} (${page.space?.key})</p>
    <p><strong>Status:</strong> ${page.status}</p>
    <p><strong>Version:</strong> ${page.version?.number}</p>
    <hr>
    ${content}
</body>
</html>`,
                    },
                ],
            };
        }
        catch (error) {
            throw new Error(`Failed to retrieve page: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    });
    server.registerResource("confluence_space_pages", "confluence://space/{spaceKey}/pages", {
        title: "Confluence Space Pages",
        description: "List of pages in a specific Confluence space",
        mimeType: "application/json",
    }, async (uri) => {
        const urlParts = uri.pathname.split('/');
        const spaceKeyIndex = urlParts.indexOf('space') + 1;
        const spaceKey = urlParts[spaceKeyIndex];
        if (!spaceKey) {
            throw new Error("Space key is required");
        }
        try {
            const result = await confluenceClient.getPagesInSpace(spaceKey, 100);
            const pages = result.results.map(page => ({
                id: page.id,
                title: page.title,
                type: page.type,
                status: page.status,
                url: `${confluenceClient.baseUrl}${page._links?.webui}`,
                space: {
                    key: page.space?.key,
                    name: page.space?.name,
                },
                version: page.version?.number,
            }));
            return {
                contents: [
                    {
                        uri: uri.href,
                        mimeType: "application/json",
                        text: JSON.stringify({
                            space: spaceKey,
                            totalPages: result.size,
                            pages,
                        }, null, 2),
                    },
                ],
            };
        }
        catch (error) {
            throw new Error(`Failed to retrieve space pages: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    });
    server.registerResource("confluence_search", "confluence://search", {
        title: "Confluence Search Results",
        description: "Search results from Confluence",
        mimeType: "application/json",
    }, async (uri) => {
        const params = new URLSearchParams(uri.search);
        const query = params.get('q');
        const spaceKey = params.get('space');
        if (!query) {
            throw new Error("Search query is required (use ?q=your-query)");
        }
        try {
            const result = await confluenceClient.textSearch(query, spaceKey || undefined);
            const searchResults = result.results.map(page => ({
                id: page.id,
                title: page.title,
                type: page.type,
                status: page.status,
                url: `${confluenceClient.baseUrl}${page._links?.webui}`,
                space: {
                    key: page.space?.key,
                    name: page.space?.name,
                },
                excerpt: page.body?.view?.value ?
                    page.body.view.value.replace(/<[^>]*>/g, '').substring(0, 200) + '...' :
                    'No preview available',
            }));
            return {
                contents: [
                    {
                        uri: uri.href,
                        mimeType: "application/json",
                        text: JSON.stringify({
                            query,
                            spaceKey,
                            totalResults: result.size,
                            results: searchResults,
                        }, null, 2),
                    },
                ],
            };
        }
        catch (error) {
            throw new Error(`Failed to search: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    });
    server.registerResource("confluence_spaces", "confluence://spaces", {
        title: "Confluence Spaces",
        description: "List of all available Confluence spaces",
        mimeType: "application/json",
    }, async () => {
        try {
            const result = await confluenceClient.getSpaces(100);
            const spaces = result.results.map(space => ({
                key: space.key,
                name: space.name,
                type: space.type,
                status: space.status,
                description: space.description?.plain?.value,
                url: `${confluenceClient.baseUrl}${space._links?.webui}`,
            }));
            return {
                contents: [
                    {
                        uri: "confluence://spaces",
                        mimeType: "application/json",
                        text: JSON.stringify({
                            totalSpaces: spaces.length,
                            spaces,
                        }, null, 2),
                    },
                ],
            };
        }
        catch (error) {
            throw new Error(`Failed to retrieve spaces: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    });
}
