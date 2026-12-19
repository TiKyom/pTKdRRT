export type NewsCategory = "Portada" | "Foro";

export type Rumor = {
  id: string;
  body: string;
  image_url: string | null;
  image_width: number | null;
  image_height: number | null;
  status: "visible" | "hidden" | "deleted";
  moderated_at: string | null;
  moderated_by: string | null;
  created_at: string;
};

export type ForumPost = {
  id: string;
  user_id: string;
  author_name: string;
  body: string;
  image_url: string | null;
  image_width: number | null;
  image_height: number | null;
  status: "visible" | "hidden" | "deleted";
  moderated_at: string | null;
  moderated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type ForumReply = {
  id: string;
  post_id: string;
  user_id: string;
  author_name: string;
  body: string;
  image_url: string | null;
  image_width: number | null;
  image_height: number | null;
  status: "visible" | "hidden" | "deleted";
  moderated_at: string | null;
  moderated_by: string | null;
  created_at: string;
};

export type ReaderProfile = {
  user_id: string;
  display_name: string | null;
  handle: string | null;
  bio: string | null;
  avatar_url: string | null;
  avatar_width: number | null;
  avatar_height: number | null;
  banner_url: string | null;
  banner_width: number | null;
  banner_height: number | null;
  created_at: string;
  updated_at: string;
};

export type Article = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  category: NewsCategory;
  author: string;
  featured: boolean;
  image_url: string | null;
  image_width: number | null;
  image_height: number | null;
  author_image_url: string | null;
  author_image_width: number | null;
  author_image_height: number | null;
  created_at: string;
  updated_at: string;
};

export type ArticleComment = {
  id: string;
  news_id: string;
  user_id: string | null;
  author_name: string;
  body: string;
  created_at: string;
  status: "visible" | "hidden" | "deleted";
  moderated_at: string | null;
  moderated_by: string | null;
  is_anonymous: boolean;
  image_url: string | null;
};

type CommentRow = ArticleComment;

type Table<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      news: Table<
        Article,
        Omit<Article, "id" | "created_at" | "updated_at"> & {
          id?: string;
          created_at?: string;
          updated_at?: string;
        },
        Partial<Omit<Article, "id" | "created_at" | "updated_at">>
      >;
      comments: Table<
        CommentRow,
        Omit<CommentRow, "id" | "created_at" | "status" | "moderated_at" | "moderated_by" | "is_anonymous"> & {
          id?: string;
          created_at?: string;
          status?: "visible" | "hidden" | "deleted";
          moderated_at?: string | null;
          moderated_by?: string | null;
          is_anonymous?: boolean;
          image_url?: string | null;
        },
        Partial<Pick<CommentRow, "status" | "moderated_at" | "moderated_by">>
      >;
      reader_profiles: Table<
        ReaderProfile,
        Omit<ReaderProfile, "created_at" | "updated_at"> & {
          created_at?: string;
          updated_at?: string;
        },
        Partial<Omit<ReaderProfile, "user_id" | "created_at">>
      >;
      rumors: Table<
        Rumor,
        Omit<Rumor, "id" | "created_at" | "status" | "moderated_at" | "moderated_by" | "image_width" | "image_height"> & {
          id?: string;
          created_at?: string;
          status?: "visible" | "hidden" | "deleted";
          moderated_at?: string | null;
          moderated_by?: string | null;
          image_width?: number | null;
          image_height?: number | null;
        },
        Partial<Pick<Rumor, "status" | "moderated_at" | "moderated_by">>
      >;
      forum_posts: Table<
        ForumPost,
        Omit<ForumPost, "id" | "created_at" | "updated_at" | "status" | "moderated_at" | "moderated_by"> & {
          id?: string;
          status?: "visible" | "hidden" | "deleted";
          moderated_at?: string | null;
          moderated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        },
        Partial<Pick<ForumPost, "status" | "moderated_at" | "moderated_by">>
      >;
      forum_replies: Table<
        ForumReply,
        Omit<ForumReply, "id" | "created_at" | "status" | "moderated_at" | "moderated_by"> & {
          id?: string;
          status?: "visible" | "hidden" | "deleted";
          moderated_at?: string | null;
          moderated_by?: string | null;
          created_at?: string;
        },
        Partial<Pick<ForumReply, "status" | "moderated_at" | "moderated_by">>
      >;
      user_follows: Table<
        { follower_id: string; following_id: string; created_at: string },
        { follower_id: string; following_id: string; created_at?: string },
        never
      >;
      forum_post_likes: Table<
        { post_id: string; user_id: string; created_at: string },
        { post_id: string; user_id: string; created_at?: string },
        never
      >;
      forum_post_reposts: Table<
        { post_id: string; user_id: string; created_at: string },
        { post_id: string; user_id: string; created_at?: string },
        never
      >;
      forum_post_saves: Table<
        { post_id: string; user_id: string; created_at: string },
        { post_id: string; user_id: string; created_at?: string },
        never
      >;
      forum_reply_likes: Table<
        { reply_id: string; user_id: string; created_at: string },
        { reply_id: string; user_id: string; created_at?: string },
        never
      >;
      forum_reply_reposts: Table<
        { reply_id: string; user_id: string; created_at: string },
        { reply_id: string; user_id: string; created_at?: string },
        never
      >;
      forum_reply_saves: Table<
        { reply_id: string; user_id: string; created_at: string },
        { reply_id: string; user_id: string; created_at?: string },
        never
      >;
    };
    Views: {
      news_comment_counts: {
        Row: { news_id: string; comment_count: number | null };
        Relationships: [];
      };
    };
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
