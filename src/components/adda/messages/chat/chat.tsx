import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  BsDownload,
  BsX,
  BsThreeDotsVertical,
  BsFileEarmarkText,
  BsCameraVideo,
  BsImage,
  BsCheckLg,
} from "react-icons/bs";
import { AnimatePresence, motion } from "framer-motion";
import ChatFooter from "./chatFooter";
import { useAuth } from "@clerk/clerk-react";
import axiosInstance from "@/api/axios";
import { Message, User } from "@/types";
import useSocket from "@/hooks/adda/useSocket";
import MorphingBubbleIndicator from "./TypingIndicator";
import { FaArrowLeft, FaShare } from "react-icons/fa6";
import { uploadFile } from "@/redux/fileUploadSlice";
import { sendFileMessage, sendTextMessage } from "@/services/chatServices";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/redux/store";
import FilePreview from "./filePreview";
import ChatMenuModal from "@/components/modals/ChatMenuModal";
import {
  fetchConversation,
  fetchConversationId,
  addNewMessage,
  markMessagesAsRead,
  updateLastMessage,
  resetUnreadCount,
  incrementUnreadCount,
  clearConversation,
  setActiveConversation,
} from "@/redux/adda/conversationSlice";
import { getDateLabel } from "@/utils/formateDate";
import { SkeletonLoader } from "./skelton";
import { BiCheck, BiCheckDouble } from "react-icons/bi";
import { useNavigate } from "react-router-dom";
import { useVideoCall } from "@/context/videoCallProvider";

export interface ChatUser {
  id: number;
  name: string;
  recentChat: string;
  time: string;
  profilePicture: string;
  new: boolean;
  online: boolean;
}

export interface Messages {
  [key: number]: Message[];
}

interface ChatProps {
  selectedUser: string;
  openForward: (msg: Message) => void;
  conversationMessages: Message[];
}

interface GroupedMessages {
  [key: string]: Message[];
}

// Small original line drawings: bubble, star, heart, camera, note, plane, cup
const DOODLE = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" fill="none" stroke="#b9ac97" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.55">
    <path d="M16 18h30v20H28l-8 7v-7h-4z"/>
    <path d="M92 12l4 9 10 1-8 7 3 10-9-6-9 6 3-10-8-7 10-1z"/>
    <path d="M162 46c-22-14-12-30 0-19 12-11 22 5 0 19z"/>
    <path d="M22 88h9l4-6h12l4 6h9v26H22z"/><circle cx="41" cy="100" r="7"/>
    <path d="M108 104V74l18-4v30"/><circle cx="102" cy="104" r="6"/><circle cx="120" cy="100" r="6"/>
    <path d="M152 96l36-16-12 36-8-13zM168 103l20-23"/>
    <path d="M30 148h26v14a13 13 0 0 1-26 0zM56 152h5a6 6 0 0 1 0 12h-6M38 140v-7M48 140v-7"/>
    <circle cx="110" cy="160" r="15"/><path d="M103 164q7 7 14 0M105 155h.1M115 155h.1"/>
    <path d="M158 150l22 22M180 150l-22 22"/>
    <circle cx="70" cy="62" r="3"/><circle cx="140" cy="138" r="3"/><circle cx="78" cy="128" r="2"/>
  </svg>`,
)}")`;

// Wallpapers are drawn in code: no image files and nothing to license
const WALLPAPERS: {
  id: string;
  name: string;
  style: React.CSSProperties;
}[] = [
  {
    id: "plain",
    name: "Default",
    style: {
      backgroundColor: "#efeae2",
      backgroundImage: DOODLE,
      backgroundSize: "200px 200px",
    },
  },
  {
    id: "dots",
    name: "Dots",
    style: {
      backgroundColor: "#eef2ff",
      backgroundImage: "radial-gradient(#a5b4fc 1.5px, transparent 1.5px)",
      backgroundSize: "20px 20px",
    },
  },
  {
    id: "sunset",
    name: "Sunset",
    style: {
      backgroundImage: "linear-gradient(160deg, #fde68a, #fca5a5, #c4b5fd)",
    },
  },
  {
    id: "ocean",
    name: "Ocean",
    style: {
      backgroundImage: "linear-gradient(160deg, #a5f3fc, #60a5fa, #4338ca)",
    },
  },
  {
    id: "forest",
    name: "Forest",
    style: {
      backgroundImage: "linear-gradient(160deg, #d9f99d, #34d399, #065f46)",
    },
  },
  {
    id: "night",
    name: "Night sky",
    style: {
      backgroundColor: "#0f172a",
      backgroundImage:
        "radial-gradient(#e2e8f0 1px, transparent 1px), radial-gradient(#64748b 1px, transparent 1px)",
      backgroundSize: "70px 70px, 37px 37px",
      backgroundPosition: "0 0, 19px 23px",
    },
  },
];

const WALLPAPER_KEY = "chat-wallpaper";

const getSavedWallpaper = () => {
  try {
    return localStorage.getItem(WALLPAPER_KEY) || "plain";
  } catch {
    return "plain";
  }
};

const Chat: React.FC<ChatProps> = ({
  selectedUser,
  openForward,
  conversationMessages,
}) => {
  const { getToken } = useAuth();
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();

  const fileUpload = useSelector((state: RootState) => state.fileUpload);

  const [enlargedImage, setEnlargedImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [otherUserTyping, setOtherUserTyping] = useState(false);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [message, setMessage] = useState<string>("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedFileURL, setSelectedFileURL] = useState<string | null>(null);
  const [currentConversation, setCurrentConversation] = useState<string>("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const buttonRef = useRef(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [wallpaperId, setWallpaperId] = useState(getSavedWallpaper);
  const [isWallpaperOpen, setIsWallpaperOpen] = useState(false);

  const wallpaper =
    WALLPAPERS.find((w) => w.id === wallpaperId) || WALLPAPERS[0];

  const chooseWallpaper = (id: string) => {
    setWallpaperId(id);
    setIsWallpaperOpen(false);
    try {
      localStorage.setItem(WALLPAPER_KEY, id);
    } catch (err) {
      console.warn("Could not save wallpaper:", err);
    }
  };

  const { socket, mongoUserId } = useSocket();
  const { startCall } = useVideoCall();

  // 1. Reset everything that belongs to the previous chat
  useEffect(() => {
    dispatch(clearConversation());
    setCurrentConversation("");
    setUser(null);
    setError(null);
    setMessage("");
    setSelectedFile(null);
    setSelectedFileURL(null);
    setOtherUserTyping(false);
    setTyping(false);
    setEnlargedImage(null);
    setIsWallpaperOpen(false);
    setIsLoading(true);
  }, [selectedUser, dispatch]);

  // 2. Load the conversation for the selected user
  useEffect(() => {
    let cancelled = false;

    const fetchConversationData = async () => {
      const token = await getToken();
      if (!token || !selectedUser || cancelled) return;

      const result = await dispatch(
        fetchConversationId({ selectedUserId: selectedUser, token }),
      );
      if (cancelled) return;

      if (fetchConversationId.fulfilled.match(result)) {
        const conversationId = result.payload.conversationId;
        setCurrentConversation(conversationId);
        dispatch(setActiveConversation(conversationId));
        dispatch(fetchConversation({ conversationId, token }));

        if (socket) {
          socket.emit("mark_as_read", { conversationId });
        }
        dispatch(resetUnreadCount({ conversationId, userId: mongoUserId }));
      }
    };

    fetchConversationData();
    return () => {
      cancelled = true;
    };
  }, [dispatch, getToken, selectedUser, socket, mongoUserId]);

  // 3. Load the user you are chatting with (re-runs on every chat switch)
  useEffect(() => {
    let cancelled = false;

    const fetchUserData = async () => {
      try {
        setIsLoading(true);
        const token = await getToken();
        if (!token) throw new Error("No token found");

        const response = await axiosInstance.get(
          `/user/friend/${selectedUser}`,
          {
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          },
        );
        if (!cancelled) setUser(response.data.data.user);
      } catch (err) {
        console.error("Error fetching user:", err);
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load user data",
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    fetchUserData();
    return () => {
      cancelled = true;
    };
  }, [selectedUser, getToken]);

  // 4. Load the logged-in user (once)
  useEffect(() => {
    const fetchCurrentUser = async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("No token found");
        const response = await axiosInstance.get(`/user/user`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setCurrentUser(response.data.data);
      } catch (err) {
        console.error("Error fetching current user:", err);
      }
    };
    fetchCurrentUser();
  }, []);

  useEffect(() => {
    if (!socket) return;

    socket.on(
      "messages_read",
      ({
        conversationId,
        userId,
      }: {
        conversationId: string;
        userId: string;
      }) => {
        dispatch(markMessagesAsRead({ conversationId, userId }));
      },
    );

    return () => {
      socket.off("messages_read");
    };
  }, [socket, dispatch]);

  useEffect(() => {
    if (!socket) return;

    socket.on("receive_message", (data: any) => {
      if (data.conversationId !== currentConversation) return;

      dispatch(addNewMessage(data));

      dispatch(
        updateLastMessage({
          conversationId: data.conversationId,
          message: data.message,
          fileType: data.fileType,
          updatedAt: data.createdAt,
        }),
      );

      if (currentConversation === data.conversationId) {
        socket.emit("mark_as_read", { conversationId: data.conversationId });

        dispatch(
          resetUnreadCount({
            conversationId: data.conversationId,
            userId: mongoUserId,
          }),
        );
      } else {
        dispatch(
          incrementUnreadCount({
            conversationId: data.conversationId,
            userId: mongoUserId,
          }),
        );
      }
    });

    return () => {
      socket.off("receive_message");
    };
  }, [socket, selectedUser, user, dispatch, currentConversation, mongoUserId]);

  const handleSendMessage = async () => {
    if (selectedFile) {
      let fileType: "image" | "video" | "file" = "file";

      if (selectedFile.type.startsWith("image/")) {
        fileType = "image";
      } else if (selectedFile.type.startsWith("video/")) {
        fileType = "video";
      } else {
        fileType = "file";
      }

      const resultAction = await dispatch(
        uploadFile({ file: selectedFile, getToken }),
      );

      if (uploadFile.fulfilled.match(resultAction)) {
        const uploadedUrl = resultAction.payload.data.fileDetails?.url;
        sendFileMessage(
          socket!,
          selectedUser,
          uploadedUrl,
          selectedFile.name,
          fileType,
        );
      } else {
        console.error("File upload failed:", resultAction.payload);
      }

      setSelectedFile(null);
      setSelectedFileURL(null);
      return;
    }

    if (message.trim() && selectedUser && socket && user) {
      sendTextMessage(socket, selectedUser, message);
      setMessage("");
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setSelectedFileURL(URL.createObjectURL(file));
  };

  useEffect(() => {
    if (!socket) return;

    socket.on("typing", ({ userId }: { userId: string }) => {
      if (userId === selectedUser) {
        setOtherUserTyping(true);
      }
    });

    socket.on("stopped_typing", ({ userId }: { userId: string }) => {
      if (userId === selectedUser) {
        setOtherUserTyping(false);
      }
    });

    return () => {
      socket.off("typing");
      socket.off("stopped_typing");
    };
  }, [socket, selectedUser, user]);

  const handleMessageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMessage(e.target.value);

    if (!socket || !user) return;

    if (!typing) {
      socket.emit("typing", {
        receiverId: selectedUser,
      });
      setTyping(true);
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("stopped_typing", {
        receiverId: selectedUser,
      });
      setTyping(false);
    }, 1000);
  };

  const downloadFile = async (url: string, fileName: string) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error("Error downloading file:", error);
    }
  };

  const handleSendFile = async () => {
    if (!selectedFile || !socket || !user) return;

    const resultAction = await dispatch(
      uploadFile({ file: selectedFile, getToken }),
    );

    if (uploadFile.fulfilled.match(resultAction)) {
      const uploadedUrl = resultAction.payload.data.fileDetails?.url;

      let fileType: "image" | "audio" | "video" | "file" = "file";
      if (selectedFile.type.startsWith("image/")) fileType = "image";
      else if (selectedFile.type.startsWith("audio/")) fileType = "audio";
      else if (selectedFile.type.startsWith("video/")) fileType = "video";

      sendFileMessage(
        socket,
        selectedUser,
        uploadedUrl,
        selectedFile.name,
        fileType,
      );

      setSelectedFile(null);
      setSelectedFileURL(null);
    } else {
      console.error("File upload failed:", resultAction.payload);
    }
  };

  const groupedMessages = useMemo(() => {
    const groups: GroupedMessages = {};

    conversationMessages
      .filter(
        (msg) =>
          !currentConversation || msg.conversationId === currentConversation,
      )
      .forEach((msg) => {
        const label = getDateLabel(msg.createdAt);
        if (!groups[label]) groups[label] = [];
        groups[label].push(msg);
      });

    return groups;
  }, [conversationMessages, currentConversation]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 0);
    return () => clearTimeout(timeout);
  }, [groupedMessages]);

  const currentUserBlocked = currentUser?.blockedUsers?.includes(
    user?._id as string,
  ) as boolean;
  const chattingUserBlocked = user?.blockedUsers?.includes(
    currentUser?._id as string,
  ) as boolean;

  const handleBlockSuccess = () => {
    setCurrentUser((prev) => {
      if (!prev || !user?._id) return prev;

      if (prev.blockedUsers?.includes(user._id)) return prev;

      return {
        ...prev,
        blockedUsers: [...(prev.blockedUsers || []), user._id],
      };
    });
  };

  const handleUnblockSuccess = () => {
    setCurrentUser((prev) => {
      if (!prev || !user?._id) return prev;

      return {
        ...prev,
        blockedUsers: prev.blockedUsers?.filter((id) => id !== user._id) || [],
      };
    });
  };

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={selectedUser}
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -20 }}
        transition={{ duration: 0.3, ease: "easeInOut" }}
        className="flex flex-col h-full"
      >
        {isLoading || error ? (
          <SkeletonLoader />
        ) : (
          <>
            <div className="flex justify-between items-center  border-b border-gray-100">
              <div className="flex items-center p-2">
                <div className="lg:hidden flex items-center border-b ">
                  <button
                    onClick={() => navigate("/chat")}
                    className="p-2 pl-0 text-gray-600 hover:text-indigo-500 transition-colors "
                  >
                    <FaArrowLeft size={18} />
                  </button>
                </div>
                <div className="relative px-2">
                  <img
                    src={user?.picture}
                    alt={user?.name}
                    className="w-12 h-12 rounded-full object-cover border-2 border-gray-100"
                  />
                </div>
                <div className="flex flex-col ml-4">
                  <h1 className="text-lg font-semibold text-gray-800">
                    {user?.name}
                  </h1>
                </div>
              </div>
              <div className="flex items-center gap-4 relative px-2">
                {!currentUserBlocked && !chattingUserBlocked && (
                  <button
                    type="button"
                    aria-label="Video call"
                    title="Video call"
                    onClick={() =>
                      startCall({
                        _id: selectedUser,
                        name: user?.name,
                        picture: user?.picture,
                      })
                    }
                  >
                    <BsCameraVideo className="text-2xl text-gray-500 hover:text-indigo-500 transition-colors" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Change wallpaper"
                  aria-expanded={isWallpaperOpen}
                  title="Change wallpaper"
                  onClick={() => setIsWallpaperOpen((open) => !open)}
                >
                  <BsImage className="text-xl text-gray-500 hover:text-indigo-500 transition-colors" />
                </button>
                {isWallpaperOpen && (
                  <div className="absolute right-2 top-full mt-3 z-30 w-64 grid grid-cols-3 gap-3 rounded-xl border border-gray-200 bg-white p-3 shadow-xl">
                    {WALLPAPERS.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => chooseWallpaper(w.id)}
                        aria-pressed={w.id === wallpaper.id}
                        className="flex flex-col items-center gap-1"
                      >
                        <span
                          style={w.style}
                          className={`flex h-16 w-full items-center justify-center rounded-lg border-2 ${
                            w.id === wallpaper.id
                              ? "border-indigo-500"
                              : "border-gray-200"
                          }`}
                        >
                          {w.id === wallpaper.id && (
                            <span className="rounded-full bg-indigo-500 p-1 text-white">
                              <BsCheckLg size={12} />
                            </span>
                          )}
                        </span>
                        <span className="text-xs text-gray-600">{w.name}</span>
                      </button>
                    ))}
                  </div>
                )}
                <BsThreeDotsVertical
                  className="text-xl cursor-pointer text-gray-500 hover:text-indigo-500 transition-colors"
                  onClick={() => setIsModalOpen(true)}
                />
                <ChatMenuModal
                  buttonRef={buttonRef}
                  isModalOpen={isModalOpen}
                  setIsModalOpen={setIsModalOpen}
                  conversationId={currentConversation}
                  userId={selectedUser}
                  currentUserBlocked={currentUserBlocked}
                  handleUnblockSuccess={handleUnblockSuccess}
                  handleBlockSuccess={handleBlockSuccess}
                />
              </div>
            </div>
            <div
              style={wallpaper.style}
              onClick={() => setIsWallpaperOpen(false)}
              className="flex-1 overflow-y-auto px-2 py-4 space-y-4"
            >
              {Object.entries(groupedMessages).map(([dateLabel, messages]) => (
                <div key={dateLabel}>
                  <div className="flex justify-center my-6">
                    <span className="text-sm bg-gray-800 text-gray-200 px-3 py-1 rounded-full">
                      {dateLabel}
                    </span>
                  </div>

                  {messages.map((msg, index) => (
                    <motion.div
                      key={msg._id ?? index}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3 }}
                      className={`flex ${
                        msg.senderId === mongoUserId
                          ? "justify-end"
                          : "justify-start"
                      } mb-4 items-end`}
                    >
                      <div
                        className={`flex flex-col max-w-xs lg:max-w-md px-4 py-2 rounded-2xl shadow-md ${
                          msg.senderId === mongoUserId
                            ? "bg-gradient-to-r from-orange-500 to-red-600 text-white"
                            : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {msg.fileType === "image" && (
                          <img
                            src={msg.message}
                            alt="Image"
                            className="rounded-md mb-2 max-w-[300px] max-h-[250px] object-cover"
                            onClick={() => setEnlargedImage(msg.message)}
                          />
                        )}
                        {msg.fileType === "audio" && (
                          <audio
                            src={msg.message}
                            controls
                            className="w-full rounded-md mb-2"
                          />
                        )}
                        {msg.fileType === "video" && (
                          <video
                            src={msg.message}
                            controls
                            className="w-full max-w-[300px] max-h-[250px] object-cover rounded-md mb-2"
                          />
                        )}
                        {msg.fileType === "file" && (
                          <a
                            href={msg.message}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex flex-col items-center justify-center mb-2 p-3 bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow"
                          >
                            <div className="flex items-center mb-2">
                              <div className="bg-blue-100 p-3 rounded-full">
                                <BsFileEarmarkText
                                  size={40}
                                  className="text-blue-500"
                                />
                              </div>
                              <div className="ml-3">
                                <p className="text-sm text-gray-800 font-medium truncate max-w-[180px]">
                                  {msg.fileName}
                                </p>
                              </div>
                            </div>
                            <p className="text-xs text-blue-500">Tap to open</p>
                          </a>
                        )}

                        {(!msg.fileType || msg.fileType === "text") && (
                          <p className="text-sm break-words whitespace-pre-wrap max-w-full">
                            {msg.message}
                          </p>
                        )}
                        <div className="flex items-center justify-between mt-1">
                          <p
                            className={`text-xs ${
                              msg.senderId !== selectedUser
                                ? "text-white/70"
                                : "text-gray-500"
                            }`}
                          >
                            {new Date(msg.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>

                          {msg.isForwarded && (
                            <p
                              className={`text-xs italic ${
                                msg.senderId !== selectedUser
                                  ? "text-white/70"
                                  : "text-gray-500"
                              }`}
                            >
                              Forwarded
                            </p>
                          )}

                          {msg.senderId !== selectedUser && (
                            <div className="ml-2 flex items-center">
                              {msg.isRead ? (
                                <span className="text-blue-500">
                                  <BiCheckDouble />
                                </span>
                              ) : msg.isDelivered ? (
                                <span className="text-gray-400">
                                  <BiCheckDouble />
                                </span>
                              ) : (
                                <span className="text-gray-400">
                                  <BiCheck />
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      {(msg.fileType === "image" ||
                        msg.fileType === "audio" ||
                        msg.fileType === "file" ||
                        msg.fileType === "video") && (
                        <button
                          onClick={() => openForward(msg)}
                          className={`ml-2 p-2 rounded-full transition-colors ${
                            msg.senderId !== selectedUser
                              ? "text-white bg-green-600"
                              : "text-gray-500 hover:bg-gray-200"
                          }`}
                          title="Forward"
                        >
                          <FaShare size={20} />
                        </button>
                      )}
                    </motion.div>
                  ))}
                </div>
              ))}

              <div ref={messagesEndRef} />
              {otherUserTyping && <MorphingBubbleIndicator />}
            </div>

            <FilePreview
              selectedFile={selectedFile}
              selectedFileURL={selectedFileURL}
              isUpload={fileUpload.loading}
              onCancel={() => {
                setSelectedFile(null);
                setSelectedFileURL(null);
              }}
              onSend={handleSendFile}
            />
            <ChatFooter
              fileInputRef={fileInputRef}
              message={message}
              handleMessageChange={handleMessageChange}
              handleFileUpload={handleFileUpload}
              handleSendMessage={handleSendMessage}
              selectedFile={selectedFile}
              isUpload={fileUpload.loading}
              currentUserBlocked={currentUserBlocked}
              chattingUserBlocked={chattingUserBlocked}
            />

            <AnimatePresence>
              {enlargedImage && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 p-4"
                  onClick={() => setEnlargedImage(null)}
                >
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.8, opacity: 0 }}
                    className="relative max-w-2xl max-h-[80vh]"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <img
                      src={enlargedImage}
                      alt="Enlarged view"
                      className="w-96 h-full object-contain rounded-lg"
                    />
                    <div className="absolute top-4 right-4 flex gap-2">
                      <button
                        onClick={() =>
                          downloadFile(enlargedImage, "enlarged-image.jpg")
                        }
                        className="p-3 bg-black bg-opacity-50 text-white rounded-full hover:bg-opacity-70 transition-all"
                      >
                        <BsDownload size={20} />
                      </button>
                      <button
                        onClick={() => setEnlargedImage(null)}
                        className="p-3 bg-black bg-opacity-50 text-white rounded-full hover:bg-opacity-70 transition-all"
                      >
                        <BsX size={20} />
                      </button>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </motion.div>
    </AnimatePresence>
  );
};

export default Chat;
