import { z } from "zod";
export declare const ConfluenceConfigSchema: z.ZodObject<{
    baseUrl: z.ZodString;
    username: z.ZodString;
    apiToken: z.ZodString;
    cloudInstance: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    baseUrl: string;
    username: string;
    apiToken: string;
    cloudInstance: boolean;
}, {
    baseUrl: string;
    username: string;
    apiToken: string;
    cloudInstance?: boolean | undefined;
}>;
export declare const ConfigSchema: z.ZodObject<{
    confluence: z.ZodObject<{
        baseUrl: z.ZodString;
        username: z.ZodString;
        apiToken: z.ZodString;
        cloudInstance: z.ZodDefault<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
        baseUrl: string;
        username: string;
        apiToken: string;
        cloudInstance: boolean;
    }, {
        baseUrl: string;
        username: string;
        apiToken: string;
        cloudInstance?: boolean | undefined;
    }>;
}, "strip", z.ZodTypeAny, {
    confluence: {
        baseUrl: string;
        username: string;
        apiToken: string;
        cloudInstance: boolean;
    };
}, {
    confluence: {
        baseUrl: string;
        username: string;
        apiToken: string;
        cloudInstance?: boolean | undefined;
    };
}>;
export type ConfluenceConfig = z.infer<typeof ConfluenceConfigSchema>;
export type Config = z.infer<typeof ConfigSchema>;
export declare function loadConfig(): Config;
