import fetch from "node-fetch";
export class ConfluenceClient {
    baseUrl;
    auth;
    constructor(config) {
        this.baseUrl = config.baseUrl.replace(/\/$/, "");
        const credentials = Buffer.from(`${config.username}:${config.apiToken}`).toString("base64");
        this.auth = `Basic ${credentials}`;
    }
    async request(endpoint, options = {}) {
        const url = `${this.baseUrl}/rest/api${endpoint}`;
        const { method = "GET", body, headers = {} } = options;
        const requestHeaders = {
            Authorization: this.auth,
            "Content-Type": "application/json",
            Accept: "application/json",
            ...headers,
        };
        const response = await fetch(url, {
            method,
            headers: requestHeaders,
            body: body ? JSON.stringify(body) : undefined,
        });
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Confluence API error: ${response.status} ${response.statusText} - ${errorText}`);
        }
        return response.json();
    }
    async searchPages(cql, limit = 25, start = 0) {
        const params = new URLSearchParams({
            cql,
            limit: limit.toString(),
            start: start.toString(),
            expand: "body.storage,body.view,space,version,ancestors,metadata.labels",
        });
        return this.request(`/content/search?${params}`);
    }
    async getPage(pageId, expand) {
        const expandParams = expand?.join(",") || "body.storage,body.view,space,version,ancestors,metadata.labels";
        const params = new URLSearchParams({ expand: expandParams });
        return this.request(`/content/${pageId}?${params}`);
    }
    async getPagesInSpace(spaceKey, limit = 25, start = 0) {
        const params = new URLSearchParams({
            spaceKey,
            limit: limit.toString(),
            start: start.toString(),
            expand: "body.storage,body.view,space,version,ancestors,metadata.labels",
        });
        return this.request(`/content?${params}`);
    }
    async getSpace(spaceKey) {
        const params = new URLSearchParams({
            expand: "description.plain",
        });
        return this.request(`/space/${spaceKey}?${params}`);
    }
    async getSpaces(limit = 25, start = 0) {
        const params = new URLSearchParams({
            limit: limit.toString(),
            start: start.toString(),
            expand: "description.plain",
        });
        return this.request(`/space?${params}`);
    }
    async createPage(pageData) {
        return this.request("/content", {
            method: "POST",
            body: pageData,
        });
    }
    async updatePage(pageId, pageData) {
        return this.request(`/content/${pageId}`, {
            method: "PUT",
            body: pageData,
        });
    }
    async deletePage(pageId) {
        await this.request(`/content/${pageId}`, {
            method: "DELETE",
        });
    }
    async textSearch(query, spaceKey) {
        let cql = `text ~ "${query.replace(/"/g, '\\"')}"`;
        if (spaceKey) {
            cql += ` and space = "${spaceKey}"`;
        }
        return this.searchPages(cql);
    }
    async getChildPages(parentId) {
        const cql = `parent = ${parentId}`;
        return this.searchPages(cql);
    }
}
