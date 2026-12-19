export const POST_VISIBILITIES = ["PUBLIC", "FOLLOWERS_ONLY", "PRIVATE"] as const;

export type PostVisibility = (typeof POST_VISIBILITIES)[number];
