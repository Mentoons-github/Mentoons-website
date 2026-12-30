import ReportAbuseModal from "@/components/common/modal/BlockAndReportModal";
import { useAuthModal } from "@/context/adda/authModalContext";
import { RewardEventType } from "@/types/rewards";
import { triggerReward } from "@/utils/rewardMiddleware";
import { useAuth, useUser } from "@clerk/clerk-react";
import axios from "axios";
import { animate, motion, useMotionValue } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { BiComment } from "react-icons/bi";
import { BsThreeDots } from "react-icons/bs";
import { FaBookmark, FaRegBookmark } from "react-icons/fa6";
import { MdBlock, MdPersonAdd, MdReport } from "react-icons/md";
import { RiDeleteBin6Line } from "react-icons/ri";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import Reactions from "./likes/reactions";
import ReactionsDisplay from "./likes/ReactionsDisplay";
import Share from "./share/share";
import PostContent from "./renderPostContent";
import axiosInstance from "@/api/axios";

export type PostType =
  "text" | "photo" | "video" | "article" | "event" | "mixed";

export interface PostData {
  _id: string;
  postType: PostType;
  postUrl?: string;
  user: {
    _id: string;
    name: string;
    email: string | "";
    picture: string;
  };
  content?: string;
  title?: string;
  media?: {
    url: string;
    type: "image" | "video";
    caption?: string;
  }[];
  article?: {
    body: string;
    coverImage: string;
  };
  event?: {
    startDate: string;
    endDate: string;
    venue: string;
    description: string;
    coverImage: string;
  };
  likes: string[];
  comments: Comment[];
  shares: string[];
  saves: number;
  tags?: string[];
  location?: string;
  visibility: "public" | "friends" | "private";
  createdAt: string;
  updatedAt?: string;
}

interface PostCardProps {
  post: PostData;
  onDelete?: (postId: string) => void;
  onUserBlocked?: (userId: string) => void;
}

interface CommentUser {
  _id: string;
  email: string;
  name: string;
  picture: string;
}

export interface Comment {
  _id: string;
  user: CommentUser;
  content: string;
  createdAt?: string;
  parentComment?: string | null;
  replies?: Comment[];
}

interface ReplyTarget {
  commentId: string; // the comment whose "Reply" was clicked (input shows under it)
  parentId: string; // the comment the new reply will be attached to
  name: string; // who we are replying to (shown in the placeholder)
}

// Levels of replies allowed under a top-level comment
// (comment -> reply -> reply -> reply). Keep in sync with the backend.
const MAX_REPLY_DEPTH = 3;

const formatDate = (dateString: string | Date) => {
  const date = new Date(dateString);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const timeAgo = (dateString?: string) => {
  if (!dateString) return "";
  const seconds = Math.floor(
    (Date.now() - new Date(dateString).getTime()) / 1000,
  );
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
};

// total = top-level comments + every reply at every level
const countAllComments = (list: Comment[]): number =>
  (Array.isArray(list) ? list : []).reduce(
    (total, c) => total + 1 + countAllComments(c.replies || []),
    0,
  );

// add a reply under `parentId`, wherever that comment sits in the tree
const addReplyToTree = (
  list: Comment[],
  parentId: string,
  reply: Comment,
): Comment[] =>
  list.map((c) =>
    c._id === parentId
      ? { ...c, replies: [...(c.replies || []), reply] }
      : { ...c, replies: addReplyToTree(c.replies || [], parentId, reply) },
  );

// remove a comment (used to roll back an optimistic reply)
const removeFromTree = (list: Comment[], id: string): Comment[] =>
  list
    .filter((c) => c._id !== id)
    .map((c) => ({ ...c, replies: removeFromTree(c.replies || [], id) }));

const PostCard = ({ post, onDelete, onUserBlocked }: PostCardProps) => {
  const { isSignedIn } = useUser();
  const { openAuthModal } = useAuthModal();
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<Comment[]>(post.comments);
  const [commentCount, setCommentCount] = useState(post.comments.length);
  const [newComment, setNewComment] = useState("");
  const [isSavedPost, setIsSavedPost] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState<"report" | "block">("report");
  const [isUserBlocked, setIsUserBlocked] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [reactionUpdateKey, setReactionUpdateKey] = useState(0);
  const [userId, setUserId] = useState<string>("");

  /* ---------- replies state ---------- */
  const [replyTarget, setReplyTarget] = useState<ReplyTarget | null>(null);
  const [replyText, setReplyText] = useState("");
  const [expandedReplies, setExpandedReplies] = useState<
    Record<string, boolean>
  >({});
  const replyInputRef = useRef<HTMLInputElement>(null);

  /* ---------- comments scroll box (click & drag) ---------- */
  const commentsScrollRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({ active: false, startY: 0, startScrollTop: 0 });
  const [isDraggingComments, setIsDraggingComments] = useState(false);
  // elastic "give" (px) applied to the comments while dragging past an end
  const overscrollY = useMotionValue(0);
  const wheelResetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const springBack = () => {
    animate(overscrollY, 0, {
      type: "spring",
      stiffness: 400,
      damping: 28,
    });
  };

  const user = useUser();
  const { getToken } = useAuth();
  const navigate = useNavigate();

  const fetchUser = async () => {
    try {
      const token = await getToken();
      if (!token) {
        throw new Error("No token found");
      }
      const res = await axiosInstance.get("user/user", {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      setUserId(res.data.data._id);
    } catch (err) {
      console.error("Error fetching user:", err);
      console.error(
        err instanceof Error ? err.message : "Failed to load user data",
      );
    }
  };

  useEffect(() => {
    fetchUser();
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setShowDropdown(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  /* Click & drag to scroll inside the comments box (mouse) */
  const handleCommentsMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    // don't start dragging from interactive elements or the replies box
    // (the replies box has its own scroll)
    if (target.closest("button, a, input, textarea, .pc-replies-scroll"))
      return;
    const el = commentsScrollRef.current;
    if (!el) return;

    // stop text selection / native drag-and-drop, which can swallow "mouseup"
    e.preventDefault();
    window.getSelection()?.removeAllRanges();

    dragRef.current = {
      active: true,
      startY: e.clientY,
      startScrollTop: el.scrollTop,
    };
    setIsDraggingComments(true);
  };

  useEffect(() => {
    if (!isDraggingComments) return;

    const onMouseMove = (e: MouseEvent) => {
      const el = commentsScrollRef.current;
      if (!dragRef.current.active || !el) return;
      // button already released (mouseup was missed) -> finish and spring back
      if (e.buttons === 0) {
        stopDragging();
        return;
      }
      e.preventDefault();
      const delta = e.clientY - dragRef.current.startY;
      const desired = dragRef.current.startScrollTop - delta;
      // browser clamps scrollTop between 0 and max, so it stops at top/bottom
      el.scrollTop = desired;
      // whatever the browser could not scroll becomes a small elastic pull
      const extra = desired - el.scrollTop;
      const pull = Math.max(-70, Math.min(70, -extra * 0.4));
      overscrollY.set(pull);
    };

    function stopDragging() {
      dragRef.current.active = false;
      setIsDraggingComments(false);
      springBack(); // returns to its original position
    }

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", stopDragging);
    window.addEventListener("blur", stopDragging);
    document.addEventListener("mouseleave", stopDragging);
    document.addEventListener("dragstart", stopDragging);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", stopDragging);
      window.removeEventListener("blur", stopDragging);
      document.removeEventListener("mouseleave", stopDragging);
      document.removeEventListener("dragstart", stopDragging);
    };
  }, [isDraggingComments]);

  // never leave the comments offset when the box closes or the card unmounts
  useEffect(() => {
    if (!showComments) overscrollY.set(0);
    return () => overscrollY.set(0);
  }, [showComments]);

  /* Wheel: keep scrolling inside the box and give a little bounce at the ends */
  useEffect(() => {
    const el = commentsScrollRef.current;
    if (!showComments || !el) return;

    const onWheel = (e: WheelEvent) => {
      // the replies box scrolls on its own; let it handle the wheel
      const replyBox = (e.target as HTMLElement).closest(
        ".pc-replies-scroll",
      ) as HTMLElement | null;
      if (replyBox && replyBox.scrollHeight > replyBox.clientHeight + 1) {
        return;
      }

      const canScroll = el.scrollHeight > el.clientHeight + 1;
      if (!canScroll) return; // nothing to scroll: let the page scroll normally

      const atTop = el.scrollTop <= 0;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;

      if ((e.deltaY < 0 && atTop) || (e.deltaY > 0 && atBottom)) {
        e.preventDefault(); // don't move the page behind
        const next = overscrollY.get() - e.deltaY * 0.15;
        overscrollY.set(Math.max(-40, Math.min(40, next)));
        if (wheelResetTimer.current) clearTimeout(wheelResetTimer.current);
        wheelResetTimer.current = setTimeout(springBack, 120);
      }
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      if (wheelResetTimer.current) clearTimeout(wheelResetTimer.current);
    };
  }, [showComments]);

  const handleDeletePost = async () => {
    if (onDelete) {
      onDelete(post._id);
    }
    setShowDropdown(false);
  };

  const handleReportAbuse = () => {
    if (!isSignedIn) {
      openAuthModal("sign-in");
      return;
    }
    setModalType("report");
    setIsModalOpen(true);
    setShowDropdown(false);
  };

  const handleBlockUser = () => {
    if (!isSignedIn) {
      openAuthModal("sign-in");
      return;
    }
    setModalType("block");
    setIsModalOpen(true);
    setShowDropdown(false);
  };

  const handleUnblockUser = () => {
    console.log("first");
  };

  /* ---------- fetch comments (with nested replies) from the server ---------- */
  const refreshComments = async () => {
    const token = await getToken();
    const response = await axios.get(
      `${import.meta.env.VITE_PROD_URL}/comments/post/${post._id}?limit=100`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    const list: Comment[] = response.data.data || [];
    setComments(list);
    setCommentCount(countAllComments(list));
  };

  const buildLocalUser = (): CommentUser => ({
    _id: user?.user?.id || "",
    name: user?.user?.fullName || "",
    picture: user?.user?.imageUrl || "",
    email: user?.user?.emailAddresses[0]?.emailAddress || "",
  });

  const handleCommentSubmit = async () => {
    if (!isSignedIn) {
      openAuthModal("sign-in");
      return;
    }
    if (newComment.trim() === "") return;

    const tempId = `temp-${Date.now()}`;
    const newCommentObj: Comment = {
      _id: tempId,
      content: newComment,
      user: buildLocalUser(),
      parentComment: null,
      replies: [],
      createdAt: new Date().toISOString(),
    };

    try {
      setComments((prevComments) => [
        newCommentObj,
        ...(Array.isArray(prevComments) ? prevComments : []),
      ]);
      setCommentCount((prev) => prev + 1);
      setNewComment("");

      // bring the newest comment into view
      commentsScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });

      const token = await getToken();
      const response = await axios.post(
        `${import.meta.env.VITE_PROD_URL}/comments`,
        {
          postId: post._id,
          content: newCommentObj.content,
        },
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (response.data && response.data.data) {
        await refreshComments();
        triggerReward(RewardEventType.COMMENT_POST, post._id);
      }
    } catch (error) {
      console.error("Error adding comment:", error);
      toast.error("Failed to add comment. Please try again.");

      setComments((prevComments) => removeFromTree(prevComments, tempId));
      setCommentCount((prev) => prev - 1);
    }
  };

  /* ---------- replies ---------- */
  // depth: 0 = top-level comment, 1..MAX_REPLY_DEPTH = replies.
  // Below the max depth the reply nests under the clicked comment. At the max
  // depth it is attached to that comment's parent (same level) with an @mention.
  const openReplyBox = (
    comment: Comment,
    parentOfComment: string,
    depth: number,
  ) => {
    if (!isSignedIn) {
      openAuthModal("sign-in");
      return;
    }
    const name = comment.user?.name || "";
    const canNest = depth < MAX_REPLY_DEPTH;
    const parentId = canNest ? comment._id : parentOfComment;

    setReplyTarget({ commentId: comment._id, parentId, name });
    setReplyText(canNest ? "" : `@${name} `);
    setExpandedReplies((prev) => ({ ...prev, [parentId]: true }));
    setTimeout(() => replyInputRef.current?.focus(), 50);
  };

  const closeReplyBox = () => {
    setReplyTarget(null);
    setReplyText("");
  };

  const toggleReplies = (commentId: string) => {
    setExpandedReplies((prev) => ({ ...prev, [commentId]: !prev[commentId] }));
  };

  const handleReplySubmit = async () => {
    if (!isSignedIn) {
      openAuthModal("sign-in");
      return;
    }
    if (!replyTarget || replyText.trim() === "") return;

    const { parentId } = replyTarget;
    const content = replyText;
    const tempId = `temp-reply-${Date.now()}`;
    const tempReply: Comment = {
      _id: tempId,
      content,
      user: buildLocalUser(),
      parentComment: parentId,
      replies: [],
      createdAt: new Date().toISOString(),
    };

    // optimistic: show it under its parent right away
    setComments((prev) => addReplyToTree(prev, parentId, tempReply));
    setCommentCount((prev) => prev + 1);
    setExpandedReplies((prev) => ({ ...prev, [parentId]: true }));
    closeReplyBox();

    try {
      const token = await getToken();
      const response = await axios.post(
        `${import.meta.env.VITE_PROD_URL}/comments`,
        {
          postId: post._id,
          content,
          parentCommentId: parentId,
        },
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (response.data && response.data.data) {
        await refreshComments();
        triggerReward(RewardEventType.COMMENT_POST, post._id);
      }
    } catch (error) {
      console.error("Error adding reply:", error);
      toast.error("Failed to add reply. Please try again.");

      setComments((prev) => removeFromTree(prev, tempId));
      setCommentCount((prev) => prev - 1);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleCommentSubmit();
    }
  };

  const handleReplyKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleReplySubmit();
    } else if (e.key === "Escape") {
      closeReplyBox();
    }
  };

  const handleSavePost = async () => {
    if (!isSignedIn) {
      openAuthModal("sign-in");
      return;
    }
    const newSavedState = !isSavedPost;
    setIsSavedPost(newSavedState);

    try {
      const token = await getToken();
      const endpoint = newSavedState
        ? `${import.meta.env.VITE_PROD_URL}/feeds/posts/${post._id}/save`
        : `${import.meta.env.VITE_PROD_URL}/feeds/posts/${post._id}/unsave`;

      const response = await axios.post(
        endpoint,
        {},
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        },
      );
      console.log(response.data);

      if (newSavedState) {
        triggerReward(RewardEventType.SAVED_POST, post._id);
      }
    } catch (error) {
      console.error("Error saving/unsaving post:", error);
      setIsSavedPost(!newSavedState);
      toast.error("Failed to update saved status. Please try again.");
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isSignedIn) {
      openAuthModal("sign-in");
      return;
    } else if (userId === post.user._id) {
      navigate("/adda/user-profile");
    } else {
      navigate(`/adda/user/${post.user._id}`);
    }
  };

  const handlePostClick = () => {
    if (!isSignedIn) {
      openAuthModal("sign-in");
      return;
    } else {
      navigate(`/adda/post/${post._id}`);
    }
  };

  useEffect(() => {
    const checkSavedPost = async () => {
      try {
        const token = await getToken();
        const response = await axios.get(
          `${import.meta.env.VITE_PROD_URL}/feeds/posts/${post._id}/check-saved`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        setIsSavedPost(response.data.data);
      } catch (error) {
        console.error("Error checking saved post:", error);
      }
    };

    const getComments = async () => {
      try {
        await refreshComments();
      } catch (error) {
        console.error("Error fetching comments:", error);
      }
    };
    getComments();
    checkSavedPost();
  }, [post._id, user?.user?.id, getToken]);

  const handleReactionUpdate = (counts: Record<string, number>) => {
    setReactionUpdateKey((prev) => prev + 1);
    console.log("Reaction update counts:", counts);
  };

  /* ---------- one comment / reply bubble ---------- */
  const renderBubble = (comment: Comment, depth: number, parentId: string) => (
    <div
      className={`pc-bubble pc-slam flex items-start w-full gap-3 ${
        depth > 0 ? "p-2" : "p-3"
      }`}
    >
      <img
        src={comment.user?.picture}
        alt="profile-picture"
        draggable={false}
        className={`pc-bubble-img object-cover shrink-0 ${
          depth > 0 ? "w-8 h-8" : "w-10 h-10"
        }`}
      />
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <span className="pc-font text-black truncate">
          {comment.user?.name}
        </span>
        <p className="w-full text-gray-700 break-words text-sm">
          {comment.content}
        </p>
        <div className="flex items-center gap-3 mt-1">
          {comment.createdAt && (
            <span className="pc-chip-font text-[11px] text-gray-500">
              {timeAgo(comment.createdAt)}
            </span>
          )}
          <button
            type="button"
            className="pc-reply-btn pc-chip-font text-xs cursor-pointer"
            onClick={() => openReplyBox(comment, parentId, depth)}
          >
            Reply
          </button>
        </div>
      </div>
    </div>
  );

  /* ---------- a comment + its replies (recursive, up to MAX_REPLY_DEPTH) ---------- */
  const renderComment = (comment: Comment, depth: number, parentId: string) => {
    const replies = comment.replies || [];
    const isExpanded = !!expandedReplies[comment._id];
    const isReplyingHere = replyTarget?.commentId === comment._id;
    const showReplyList = isExpanded && replies.length > 0;

    const replyNodes = replies.map((reply) =>
      renderComment(reply, depth + 1, comment._id),
    );

    return (
      <div key={comment._id} className="flex flex-col gap-2">
        {/* the comment itself always stays visible */}
        {renderBubble(comment, depth, parentId)}

        {/* "View N replies" toggle */}
        {replies.length > 0 && (
          <button
            type="button"
            className={`pc-view-replies pc-chip-font self-start text-xs cursor-pointer ${
              depth === 0 ? "ml-7" : "ml-4"
            }`}
            onClick={() => toggleReplies(comment._id)}
          >
            {isExpanded
              ? "Hide replies"
              : `View ${replies.length} ${
                  replies.length === 1 ? "reply" : "replies"
                }`}
          </button>
        )}

        {/* replies + reply input live under their parent comment */}
        {(showReplyList || isReplyingHere) && (
          <div
            className={`flex flex-col gap-2 ${
              depth === 0 ? "pc-replies" : "pc-replies-nested"
            }`}
          >
            {showReplyList &&
              (depth === 0 ? (
                // only the first level is its own scroll box; deeper levels
                // expand inline inside it so scroll areas never stack
                <div className="pc-replies-scroll">
                  <div className="flex flex-col gap-2 w-full">{replyNodes}</div>
                </div>
              ) : (
                <div className="flex flex-col gap-2 w-full">{replyNodes}</div>
              ))}

            {isReplyingHere && (
              <div className="flex items-center w-full gap-2 pb-1">
                <input
                  ref={replyInputRef}
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={handleReplyKeyDown}
                  className="pc-input pc-font flex-1 min-w-0 px-3 py-1.5 text-sm"
                  placeholder={`Reply to ${replyTarget?.name}...`}
                />
                <button
                  type="button"
                  onClick={handleReplySubmit}
                  className="pc-cta pc-font px-3 py-1 text-sm uppercase shrink-0 cursor-pointer"
                >
                  Reply
                </button>
                <button
                  type="button"
                  onClick={closeReplyBox}
                  className="pc-reply-btn pc-chip-font text-xs shrink-0 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <style>{`
        @keyframes pc-pop {
          0%   { transform: scale(0) rotate(-20deg); opacity: 0; }
          70%  { transform: scale(1.15) rotate(4deg); opacity: 1; }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        @keyframes pc-slam {
          0%   { transform: scale(1.6) rotate(-3deg); opacity: 0; }
          60%  { transform: scale(0.97) rotate(0.5deg); opacity: 1; }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        .pc-pop  { animation: pc-pop 0.4s cubic-bezier(.2,.9,.3,1.4) both; }
        .pc-slam { animation: pc-slam 0.35s cubic-bezier(.2,.8,.3,1) both; }

        .pc-font {
          font-family: var(--font-comic) !important;
          font-weight: 400 !important;
          letter-spacing: 0.05em;
        }
        .pc-chip-font {
          font-family: var(--font-comic-chip, var(--font-comic)) !important;
          font-weight: 400 !important;
          letter-spacing: 0.04em;
        }

        .pc-card {
          background: #fff;
          border: 3px solid #000;
          box-shadow: 6px 6px 0 #000;
          border-radius: 14px;
        }

        .pc-avatar {
          background: #fff;
          border: 3px solid #000;
          box-shadow: 3px 3px 0 #000;
          border-radius: 999px;
          transition: transform 0.15s cubic-bezier(.34,1.56,.64,1);
        }
        .pc-user:hover .pc-avatar { transform: rotate(-6deg) scale(1.08); }

        .pc-date {
          background: #fde047;
          color: #000;
          border: 2px solid #000;
          box-shadow: 2px 2px 0 #000;
          border-radius: 6px;
          padding: 0 8px;
          font-size: 11px;
          line-height: 1.5;
          transform: rotate(-1.5deg) skewX(-6deg);
          display: inline-block;
        }

        .pc-round {
          background: #fff;
          border: 3px solid #000;
          box-shadow: 3px 3px 0 #000;
          border-radius: 999px;
          transition: transform 0.15s cubic-bezier(.34,1.56,.64,1), box-shadow 0.1s ease, background 0.1s ease;
        }
        .pc-round:hover { background: #fde047; transform: translate(-2px, -2px) rotate(-4deg); box-shadow: 5px 5px 0 #000; }
        .pc-round:active { transform: translate(2px, 2px); box-shadow: 0 0 0 #000; }
        .pc-round-on { background: #fde047; }

        .pc-count {
          background: #fff;
          color: #000;
          border: 2px solid #000;
          box-shadow: 2px 2px 0 #000;
          border-radius: 6px;
          min-width: 26px;
          padding: 0 6px;
          text-align: center;
          transform: rotate(2deg) skewX(-6deg);
          display: inline-block;
        }

        .pc-menu {
          background: #fff;
          border: 3px solid #000;
          box-shadow: 5px 5px 0 #000;
          border-radius: 10px;
        }
        .pc-menu-item { transition: background 0.1s ease; }
        .pc-menu-item:hover { background: #fde047; }
        .pc-menu-item + .pc-menu-item { border-top: 3px dashed #000; }

        .pc-divider { border: 0; border-top: 3px dashed #000; opacity: 0.85; }

        .pc-comments {
          background-color: #fffbeb;
          background-image: radial-gradient(rgba(249,115,22,0.18) 1.5px, transparent 2px);
          background-size: 14px 14px;
          border: 3px solid #000;
          box-shadow: 4px 4px 0 #000;
          border-radius: 12px;
        }

        /* ---- Facebook-style scrollable comments list ---- */
        .pc-scroll {
          max-height: 300px;
          overflow-y: auto;            /* scrolls only inside this box */
          overflow-x: hidden;          /* nothing spills outside */
          overscroll-behavior: contain;/* at top/bottom the page does NOT scroll */
          -webkit-overflow-scrolling: touch;
          touch-action: pan-y;
          scrollbar-width: thin;
          scrollbar-color: #f97316 transparent;
          cursor: grab;
        }
        .pc-scroll.pc-scroll-dragging {
          cursor: grabbing;
          user-select: none;
          -webkit-user-select: none;
        }
        .pc-scroll.pc-scroll-dragging * { cursor: grabbing; }
        .pc-scroll::-webkit-scrollbar { width: 8px; }
        .pc-scroll::-webkit-scrollbar-track { background: transparent; }
        .pc-scroll::-webkit-scrollbar-thumb {
          background: #f97316;
          border: 2px solid #000;
          border-radius: 999px;
        }

        /* ---- replies: sit under the main comment, scroll on their own ---- */
        .pc-replies {
          margin-left: 28px;
          padding-left: 12px;
          border-left: 3px dashed #000;
        }
        /* deeper levels: smaller indent so 3 levels still fit in the card */
        .pc-replies-nested {
          margin-left: 12px;
          padding-left: 8px;
          border-left: 3px dashed #000;
        }
        .pc-replies-scroll {
          max-height: 170px;
          overflow-y: auto;
          overflow-x: hidden;
          overscroll-behavior: contain;
          -webkit-overflow-scrolling: touch;
          touch-action: pan-y;
          scrollbar-width: thin;
          scrollbar-color: #f97316 transparent;
          cursor: default;
          padding: 2px 6px 6px 2px;
        }
        .pc-replies-scroll::-webkit-scrollbar { width: 6px; }
        .pc-replies-scroll::-webkit-scrollbar-track { background: transparent; }
        .pc-replies-scroll::-webkit-scrollbar-thumb {
          background: #f97316;
          border: 2px solid #000;
          border-radius: 999px;
        }
        .pc-reply-btn {
          color: #ea580c;
          background: transparent;
          border: 0;
          padding: 0;
          transition: transform 0.1s ease;
        }
        .pc-reply-btn:hover { text-decoration: underline; transform: scale(1.06); }
        .pc-view-replies {
          color: #000;
          background: #fde047;
          border: 2px solid #000;
          box-shadow: 2px 2px 0 #000;
          border-radius: 6px;
          padding: 0 8px;
          transform: rotate(-1deg) skewX(-6deg);
          transition: transform 0.1s ease, box-shadow 0.1s ease;
        }
        .pc-view-replies:hover { transform: rotate(-1deg) skewX(-6deg) translate(-1px, -1px); box-shadow: 3px 3px 0 #000; }

        .pc-title {
          background: #fde047;
          color: #000;
          border: 3px solid #000;
          box-shadow: 3px 3px 0 #000;
          border-radius: 8px;
          padding: 0 12px;
          transform: rotate(-2deg) skewX(-6deg);
          display: inline-block;
        }
        .pc-bubble {
          background: #fff;
          border: 3px solid #000;
          box-shadow: 3px 3px 0 #000;
          border-radius: 12px;
        }
        .pc-bubble-img {
          border: 3px solid #000;
          border-radius: 999px;
          box-shadow: 2px 2px 0 #000;
          pointer-events: none;
          -webkit-user-drag: none;
        }

        .pc-input {
          background: #fff;
          color: #000;
          border: 3px solid #000;
          box-shadow: 3px 3px 0 #000;
          border-radius: 10px;
          outline: none;
          transition: box-shadow 0.1s ease, transform 0.1s ease, background 0.1s ease;
        }
        .pc-input::placeholder { color: #6b7280; }
        .pc-input:focus {
          background: #fffef2;
          box-shadow: 5px 5px 0 #f97316, 5px 5px 0 1px #000;
          transform: translate(-2px, -2px);
        }

        .pc-cta {
          background: #f97316;
          color: #fff;
          border: 3px solid #000;
          box-shadow: 3px 3px 0 #000;
          border-radius: 10px;
          text-shadow: -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000;
          transform: rotate(-2deg);
          transition: box-shadow 0.1s ease, background 0.1s ease, transform 0.1s ease;
        }
        .pc-cta:hover { background: #fb923c; transform: rotate(-2deg) scale(1.06); }
        .pc-cta:active { box-shadow: 0 0 0 #000; transform: rotate(-2deg) translate(3px, 3px); }

        @media (prefers-reduced-motion: reduce) {
          .pc-pop, .pc-slam { animation: none; }
        }
      `}</style>

      <div className="pc-card flex flex-col items-center justify-start w-full gap-5 p-5 min-h-fit">
        <div className="flex items-center justify-between w-full">
          <div
            onClick={(e) => handleClick(e)}
            className="pc-user flex items-center justify-start gap-3 cursor-pointer"
          >
            <div className="pc-pop">
              <div className="pc-avatar overflow-hidden w-14 h-14">
                <img
                  src={post?.user?.picture}
                  alt={`${post?.user?.name}-profile`}
                  className="object-cover w-full h-full rounded-full"
                />
              </div>
            </div>
            <div className="flex flex-col items-start gap-1">
              <span className="pc-font text-lg leading-none">
                {post.user.name}
              </span>
              <span className="pc-chip-font pc-date">
                {formatDate(post.createdAt)}
              </span>
            </div>
          </div>

          <div className="relative" ref={dropdownRef}>
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              aria-label="Post options"
              className="pc-round flex items-center justify-center w-10 h-10 text-black cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                setShowDropdown((prev) => !prev);
              }}
            >
              <BsThreeDots className="w-5 h-5" />
            </motion.button>

            {showDropdown && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: -10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: -10 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="pc-menu absolute right-0 z-50 w-52 mt-2 overflow-hidden"
              >
                {userId === post.user._id ? (
                  <button
                    className="pc-menu-item pc-font flex items-center w-full px-4 py-3 text-left text-red-600 cursor-pointer"
                    onClick={handleDeletePost}
                  >
                    <RiDeleteBin6Line className="w-5 h-5 mr-2" />
                    Delete Post
                  </button>
                ) : (
                  <>
                    <button
                      className="pc-menu-item pc-font flex items-center w-full px-4 py-3 text-left text-orange-600 cursor-pointer"
                      onClick={handleReportAbuse}
                    >
                      <MdReport className="w-5 h-5 mr-2" />
                      Report Abuse
                    </button>
                    <button
                      className="pc-menu-item pc-font flex items-center w-full px-4 py-3 text-left text-red-600 cursor-pointer"
                      onClick={
                        isUserBlocked ? handleUnblockUser : handleBlockUser
                      }
                    >
                      {isUserBlocked ? (
                        <>
                          <MdPersonAdd className="w-5 h-5 mr-2" />
                          Unblock User
                        </>
                      ) : (
                        <>
                          <MdBlock className="w-5 h-5 mr-2" />
                          Block User
                        </>
                      )}
                    </button>
                  </>
                )}
              </motion.div>
            )}
          </div>
        </div>

        <PostContent post={post} handlePostClick={handlePostClick} />

        <hr className="pc-divider w-full" />

        <div className="flex items-center justify-between w-full">
          <div className="flex items-center justify-start gap-3 sm:gap-4">
            <Reactions
              type="post"
              id={post._id}
              likeCount={post.likes.length}
              showLikeCount={false}
              toggleReaction={true}
              toggleBorder={true}
              onReactionUpdate={handleReactionUpdate}
            />
            <ReactionsDisplay
              key={`reactions-${post._id}-${reactionUpdateKey}`}
              type="post"
              id={post._id}
              initialLikeCount={post.likes.length}
            />
            <div className="flex items-center gap-2 sm:gap-3">
              <motion.button
                whileTap={{ scale: 0.9 }}
                transition={{ duration: 0.2, ease: "easeInOut" }}
                aria-label="Toggle comments"
                className={`pc-round flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 shrink-0 cursor-pointer ${
                  showComments ? "pc-round-on" : ""
                }`}
                onClick={() => setShowComments(!showComments)}
              >
                <BiComment className="w-5 h-5 text-orange-500 sm:w-6 sm:h-6 shrink-0" />
              </motion.button>
              <span className="pc-count pc-chip-font text-sm sm:text-base">
                {commentCount}
              </span>
            </div>
            <Share
              type="post"
              postDetails={{
                ...post,
              }}
            />
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              aria-label={isSavedPost ? "Unsave post" : "Save post"}
              className={`pc-round flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 cursor-pointer ${
                isSavedPost ? "pc-round-on" : ""
              }`}
              onClick={handleSavePost}
            >
              {isSavedPost ? (
                <FaBookmark className="w-5 text-orange-500 sm:w-6 sm:h-6" />
              ) : (
                <FaRegBookmark className="w-5 text-orange-500 sm:w-6 sm:h-6" />
              )}
            </button>
          </div>
        </div>

        {showComments && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="pc-comments w-full p-4 overflow-hidden"
          >
            <h3 className="pc-title pc-font text-xl mb-2">Comments</h3>

            {/* Scrollable comments box: scroll with wheel / touch / click-and-drag */}
            <div
              ref={commentsScrollRef}
              onMouseDown={handleCommentsMouseDown}
              onDragStart={(e) => e.preventDefault()}
              className={`pc-scroll w-full p-2 ${
                isDraggingComments ? "pc-scroll-dragging" : ""
              }`}
            >
              <motion.div
                style={{ y: overscrollY }}
                className="flex flex-col gap-3 w-full"
              >
                {comments?.length > 0 ? (
                  comments.map((comment: Comment) =>
                    renderComment(comment, 0, ""),
                  )
                ) : (
                  <p className="pc-font text-center text-gray-600">
                    No comments yet. Be the first!
                  </p>
                )}
              </motion.div>
            </div>

            <div className="flex items-center w-full gap-3 pt-3">
              <input
                type="text"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                onKeyDown={handleKeyDown}
                className="pc-input pc-font flex-1 min-w-0 px-3 py-2 text-base"
                placeholder="Write a comment..."
              />
              <button
                onClick={handleCommentSubmit}
                className="pc-cta pc-font px-4 py-1.5 text-lg uppercase shrink-0 cursor-pointer"
              >
                Send
              </button>
            </div>
          </motion.div>
        )}
      </div>
      <ReportAbuseModal
        isOpen={isModalOpen}
        setIsOpen={setIsModalOpen}
        modalType={modalType}
        userId={post.user._id}
        contentId={post._id}
        reportType="post"
        onSuccess={() => {
          setIsUserBlocked(true);
          if (onUserBlocked) {
            onUserBlocked(post.user._id);
          }
        }}
      />
    </>
  );
};

export default PostCard;
