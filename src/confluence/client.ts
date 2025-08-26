import fetch from "node-fetch";
import { ConfluenceConfig } from "../config/index.js";
import {
  ConfluencePage,
  ConfluenceSpace,
  ConfluenceSearchResult,
  CreatePageRequest,
  UpdatePageRequest,
} from "./types.js";

export class ConfluenceClient {
  public readonly baseUrl: string;
  private auth: string;

  constructor(config: ConfluenceConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, ""); // Remove trailing slash
    
    // For Confluence Cloud, use Basic auth with email:token
    // For Confluence Server, use Basic auth with username:password
    const credentials = Buffer.from(`${config.username}:${config.apiToken}`).toString("base64");
    this.auth = `Basic ${credentials}`;
  }

  private async request<T>(
    endpoint: string,
    options: {
      method?: string;
      body?: any;
      headers?: Record<string, string>;
    } = {}
  ): Promise<T> {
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
      throw new Error(
        `Confluence API error: ${response.status} ${response.statusText} - ${errorText}`
      );
    }

    return response.json() as T;
  }

  /**
   * Search for pages using CQL (Confluence Query Language)
   */
  async searchPages(cql: string, limit = 25, start = 0): Promise<ConfluenceSearchResult> {
    const params = new URLSearchParams({
      cql,
      limit: limit.toString(),
      start: start.toString(),
      expand: "body.storage,body.view,space,version,ancestors,metadata.labels",
    });

    return this.request<ConfluenceSearchResult>(`/content/search?${params}`);
  }

  /**
   * Get a page by ID
   */
  async getPage(pageId: string, expand?: string[]): Promise<ConfluencePage> {
    const expandParams = expand?.join(",") || "body.storage,body.view,space,version,ancestors,metadata.labels";
    const params = new URLSearchParams({ expand: expandParams });
    
    return this.request<ConfluencePage>(`/content/${pageId}?${params}`);
  }

  /**
   * Get pages in a space
   */
  async getPagesInSpace(spaceKey: string, limit = 25, start = 0): Promise<ConfluenceSearchResult> {
    const params = new URLSearchParams({
      spaceKey,
      limit: limit.toString(),
      start: start.toString(),
      expand: "body.storage,body.view,space,version,ancestors,metadata.labels",
    });

    return this.request<ConfluenceSearchResult>(`/content?${params}`);
  }

  /**
   * Get space information
   */
  async getSpace(spaceKey: string): Promise<ConfluenceSpace> {
    const params = new URLSearchParams({
      expand: "description.plain",
    });
    
    return this.request<ConfluenceSpace>(`/space/${spaceKey}?${params}`);
  }

  /**
   * List all spaces
   */
  async getSpaces(limit = 25, start = 0): Promise<{ results: ConfluenceSpace[] }> {
    const params = new URLSearchParams({
      limit: limit.toString(),
      start: start.toString(),
      expand: "description.plain",
    });

    return this.request<{ results: ConfluenceSpace[] }>(`/space?${params}`);
  }

  /**
   * Create a new page
   */
  async createPage(pageData: CreatePageRequest): Promise<ConfluencePage> {
    return this.request<ConfluencePage>("/content", {
      method: "POST",
      body: pageData,
    });
  }

  /**
   * Update an existing page
   */
  async updatePage(pageId: string, pageData: UpdatePageRequest): Promise<ConfluencePage> {
    return this.request<ConfluencePage>(`/content/${pageId}`, {
      method: "PUT",
      body: pageData,
    });
  }

  /**
   * Delete a page
   */
  async deletePage(pageId: string): Promise<void> {
    await this.request(`/content/${pageId}`, {
      method: "DELETE",
    });
  }

  /**
   * Search for content using text search
   */
  async textSearch(query: string, spaceKey?: string): Promise<ConfluenceSearchResult> {
    let cql = `text ~ "${query.replace(/"/g, '\\"')}"`;
    
    if (spaceKey) {
      cql += ` and space = "${spaceKey}"`;
    }

    return this.searchPages(cql);
  }

  /**
   * Get child pages of a parent page
   */
  async getChildPages(parentId: string): Promise<ConfluenceSearchResult> {
    const cql = `parent = ${parentId}`;
    return this.searchPages(cql);
  }
}
