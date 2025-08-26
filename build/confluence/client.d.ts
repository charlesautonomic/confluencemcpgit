import { ConfluenceConfig } from "../config/index.js";
import { ConfluencePage, ConfluenceSpace, ConfluenceSearchResult, CreatePageRequest, UpdatePageRequest } from "./types.js";
export declare class ConfluenceClient {
    readonly baseUrl: string;
    private auth;
    constructor(config: ConfluenceConfig);
    private request;
    searchPages(cql: string, limit?: number, start?: number): Promise<ConfluenceSearchResult>;
    getPage(pageId: string, expand?: string[]): Promise<ConfluencePage>;
    getPagesInSpace(spaceKey: string, limit?: number, start?: number): Promise<ConfluenceSearchResult>;
    getSpace(spaceKey: string): Promise<ConfluenceSpace>;
    getSpaces(limit?: number, start?: number): Promise<{
        results: ConfluenceSpace[];
    }>;
    createPage(pageData: CreatePageRequest): Promise<ConfluencePage>;
    updatePage(pageId: string, pageData: UpdatePageRequest): Promise<ConfluencePage>;
    deletePage(pageId: string): Promise<void>;
    textSearch(query: string, spaceKey?: string): Promise<ConfluenceSearchResult>;
    getChildPages(parentId: string): Promise<ConfluenceSearchResult>;
}
