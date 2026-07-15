import { Options, Result, UserMetaFromWebApi, PostMetaFromWebApi, HistoryItem, UserStories, UserReelsFeed } from './types';
export declare const user: (input: string, options?: Options) => Promise<Result>;
export declare const hashtag: (input: string, options?: Options) => Promise<Result>;
export declare const location: (input: string, options?: Options) => Promise<Result>;
export declare const comments: (input: string, options?: Options) => Promise<Result>;
export declare const likers: (input: string, options?: Options) => Promise<Result>;
export declare const followers: (input: string, options?: Options) => Promise<Result>;
export declare const following: (input: string, options?: Options) => Promise<Result>;
export declare const getUserMeta: (input: string, options?: Options) => Promise<UserMetaFromWebApi>;
export declare const getPostMeta: (input: string, options?: Options) => Promise<PostMetaFromWebApi>;
export declare const getStories: (input: string, options?: Options) => Promise<UserStories>;
export declare const getUserReels: (input: string, options?: Options) => Promise<UserReelsFeed>;
export declare const history: (input: string, options?: Options) => Promise<{
    message: string;
    table?: undefined;
} | {
    message?: undefined;
    table: HistoryItem[];
}>;
export declare const fromfile: (input: string, options: Options) => Promise<{
    table: any[];
}>;
