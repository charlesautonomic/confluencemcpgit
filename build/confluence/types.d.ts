export interface ConfluencePage {
    id: string;
    title: string;
    type: string;
    status: string;
    body?: {
        storage?: {
            value: string;
            representation: string;
        };
        view?: {
            value: string;
            representation: string;
        };
    };
    space?: {
        key: string;
        name: string;
    };
    version?: {
        number: number;
    };
    ancestors?: Array<{
        id: string;
        title: string;
    }>;
    metadata?: {
        labels?: {
            results: Array<{
                name: string;
                prefix?: string;
            }>;
        };
    };
    _links?: {
        webui?: string;
        tinyui?: string;
        editui?: string;
    };
}
export interface ConfluenceSpace {
    id: string;
    key: string;
    name: string;
    description?: {
        plain?: {
            value: string;
        };
    };
    type: string;
    status: string;
    _links?: {
        webui?: string;
    };
}
export interface ConfluenceSearchResult {
    results: ConfluencePage[];
    start: number;
    limit: number;
    size: number;
    totalSize?: number;
    _links?: {
        base?: string;
        context?: string;
        next?: string;
        prev?: string;
    };
}
export interface CreatePageRequest {
    type: string;
    title: string;
    spaceKey: string;
    body: {
        storage: {
            value: string;
            representation: "storage";
        };
    };
    parentId?: string;
}
export interface UpdatePageRequest {
    version: {
        number: number;
    };
    type: string;
    title: string;
    body: {
        storage: {
            value: string;
            representation: "storage";
        };
    };
}
