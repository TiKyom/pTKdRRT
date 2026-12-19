"use client";

import Link from "next/link";
import { toggleForumLike, toggleForumRepost, toggleForumSave, toggleForumReplyLike, toggleForumReplyRepost, toggleForumReplySave } from "@/app/actions/forum";

type ForumActionCounts = {
  replies: number;
  likes: number;
  reposts: number;
  saves: number;
};

export function ForumActions({
  postId,
  replyId,
  targetType = "post",
  returnTo,
  counts,
  liked,
  reposted,
  saved,
  signedIn,
}: {
  postId: string;
  replyId?: string;
  targetType?: "post" | "reply";
  returnTo: string;
  counts: ForumActionCounts;
  liked: boolean;
  reposted: boolean;
  saved: boolean;
  signedIn: boolean;
}) {
  const loginTarget = signedIn ? "" : `/login?next=${encodeURIComponent(returnTo)}`;
  const likeAction = targetType === "reply" ? toggleForumReplyLike : toggleForumLike;
  const repostAction = targetType === "reply" ? toggleForumReplyRepost : toggleForumRepost;
  const saveAction = targetType === "reply" ? toggleForumReplySave : toggleForumSave;
  const targetFields = targetType === "reply"
    ? <><input name="reply_id" type="hidden" value={replyId ?? ""} /><input name="post_id" type="hidden" value={postId} /></>
    : <input name="post_id" type="hidden" value={postId} />;

  return (
    <div className="forum-engagement-actions" aria-label="Interacciones con la publicación">
      <Link className="forum-action" href={`/foro/${postId}`} aria-label={`${counts.replies} respuestas`}>
        <span aria-hidden="true">○</span>
        <b>{counts.replies}</b>
      </Link>
      {signedIn ? (
        <form action={likeAction}>
          {targetFields}
          <input name="return_to" type="hidden" value={returnTo} />
          <button className={liked ? "forum-action active like" : "forum-action like"} type="submit" aria-label={liked ? "Quitar me gusta" : "Me gusta"}>
            <span aria-hidden="true">{liked ? "♥" : "♡"}</span><b>{counts.likes}</b>
          </button>
        </form>
      ) : (
        <Link className="forum-action like" href={loginTarget} aria-label="Me gusta">
          <span aria-hidden="true">♡</span><b>{counts.likes}</b>
        </Link>
      )}
      {signedIn ? (
        <form action={repostAction}>
          {targetFields}
          <input name="return_to" type="hidden" value={returnTo} />
          <button className={reposted ? "forum-action active repost" : "forum-action repost"} type="submit" aria-label={reposted ? "Quitar repost" : "Repostear"}>
            <span aria-hidden="true">↻</span><b>{counts.reposts}</b>
          </button>
        </form>
      ) : (
        <Link className="forum-action repost" href={loginTarget} aria-label="Repostear">
          <span aria-hidden="true">↻</span><b>{counts.reposts}</b>
        </Link>
      )}
      {signedIn ? (
        <form action={saveAction}>
          {targetFields}
          <input name="return_to" type="hidden" value={returnTo} />
          <button className={saved ? "forum-action active save" : "forum-action save"} type="submit" aria-label={saved ? "Quitar guardado" : "Guardar"}>
            <span aria-hidden="true">{saved ? "▰" : "▱"}</span><b>{counts.saves}</b>
          </button>
        </form>
      ) : (
        <Link className="forum-action save" href={loginTarget} aria-label="Guardar">
          <span aria-hidden="true">▱</span><b>{counts.saves}</b>
        </Link>
      )}
    </div>
  );
}
