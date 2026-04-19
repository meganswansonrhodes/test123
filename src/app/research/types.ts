export type PostFormat = "reel" | "carousel" | "static" | "story" | "other";

export type Post = {
  id: string;
  url?: string;
  format: PostFormat;
  hook: string;
  caption: string;
  themes: string[];
  likes?: number;
  comments?: number;
  saves?: number;
  shares?: number;
  views?: number;
  notes?: string;
};

export type Competitor = {
  id: string;
  handle: string;
  positioning: string;
  tags: string[];
  notes?: string;
  posts: Post[];
};

export type Workspace = {
  competitors: Competitor[];
  updatedAt: number;
};

export const EMPTY_WORKSPACE: Workspace = {
  competitors: [],
  updatedAt: 0,
};
