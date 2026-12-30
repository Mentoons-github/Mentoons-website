import { api } from "@/api/axiosInstance/axiosInstance";
import { Message } from "@/types";
import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { AxiosError } from "axios";

interface Friend {
  _id: string;
  name: string;
  picture?: string;
  email?: string;
  bio?: string;
  isOnline?: boolean;
}

interface UserConversation {
  conversation_id: string;
  friend: Friend;
  lastMessage: string;
  messageType: string;
  updatedAt: string;
  createdAt: string;
  unreadCounts: { [userId: string]: number };
  isBlocked?: boolean;
}

interface MessageI {
  conversations: UserConversation[];
  data: Message[];
  error: string | null;
  status: "idle" | "loading" | "succeeded" | "failed " | "conversationLoading";
  conversationId: string;
  activeConversationId: string;
}

const initialState: MessageI = {
  conversations: [],
  data: [],
  error: null,
  status: "idle",
  conversationId: "",
  activeConversationId: "",
};

export const fetchConversationId = createAsyncThunk<
  { conversationId: string },
  { selectedUserId: string; token: string },
  { rejectValue: string }
>(
  "conversation/fetchConversationId",
  async ({ selectedUserId, token }, { rejectWithValue }) => {
    try {
      const response = await api.get(
        `/conversation/conversationId/${selectedUserId}`,
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        },
      );
      return { conversationId: response.data.data };
    } catch (err: unknown) {
      const error = err as AxiosError;
      return rejectWithValue(
        error.response?.data
          ? (error.response.data as { message?: string }).message ||
              "Failed to fetch conversation id"
          : "Failed to fetch conversation id",
      );
    }
  },
);

export const fetchConversation = createAsyncThunk<
  Message[],
  { conversationId: string; token: string },
  { rejectValue: string }
>(
  "conversation/fetchConversation",
  async ({ conversationId, token }, { rejectWithValue }) => {
    try {
      const response = await api.get(`/conversation/${conversationId}`, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      return response.data.data;
    } catch (err: unknown) {
      const error = err as AxiosError;
      return rejectWithValue(
        error.response?.data
          ? (error.response.data as { message?: string }).message ||
              "Failed to fetch conversation"
          : "Failed to fetch conversation",
      );
    }
  },
);

export const fetchAllConversations = createAsyncThunk<
  UserConversation[],
  { token: string },
  { rejectValue: string }
>("conversationList/fetchAll", async ({ token }, { rejectWithValue }) => {
  try {
    const res = await api.get("/conversation", {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
    return res.data.data;
  } catch (err: unknown) {
    const error = err as AxiosError;
    return rejectWithValue(
      error.response?.data
        ? (error.response.data as { message?: string }).message ||
            "Failed to fetch conversation"
        : "Failed to fetch conversation",
    );
  }
});

// Slice
const conversationSlice = createSlice({
  name: "conversation",
  initialState,
  reducers: {
    clearConversation: (state) => {
      state.data = [];
      state.activeConversationId = "";
      state.conversationId = "";
    },
    setActiveConversation: (state, action: PayloadAction<string>) => {
      state.activeConversationId = action.payload;
    },
    addNewMessage: (state, action) => {
      state.data.push(action.payload);
    },
    markMessagesAsRead: (state, action) => {
      const { conversationId, userId } = action.payload;

      state.data = state.data.map((msg) => {
        if (
          msg.conversationId === conversationId &&
          msg.receiverId === userId
        ) {
          return { ...msg, isRead: true };
        }
        return msg;
      });
    },
    updateLastMessage: (
      state,
      action: PayloadAction<{
        conversationId: string;
        message: string;
        fileType?: string;
        updatedAt: string;
      }>,
    ) => {
      const index = state.conversations.findIndex(
        (c) => c.conversation_id === action.payload.conversationId,
      );
      if (index !== -1) {
        state.conversations[index] = {
          ...state.conversations[index],
          lastMessage: action.payload.message,
          messageType: action.payload.fileType ?? "text",
          updatedAt: action.payload.updatedAt,
        };
      }
    },
    incrementUnreadCount: (
      state,
      action: PayloadAction<{ conversationId: string; userId: string }>,
    ) => {
      const convo = state.conversations.find(
        (c) => c.conversation_id === action.payload.conversationId,
      );
      if (convo) {
        const userId = action.payload.userId;
        convo.unreadCounts = convo.unreadCounts || {};
        convo.unreadCounts[userId] = (convo.unreadCounts[userId] || 0) + 1;
      }
    },
    resetUnreadCount: (
      state,
      action: PayloadAction<{ conversationId: string; userId: string }>,
    ) => {
      const convo = state.conversations.find(
        (c) => c.conversation_id === action.payload.conversationId,
      );
      if (convo) {
        const userId = action.payload.userId;
        if (convo.unreadCounts && convo.unreadCounts[userId]) {
          convo.unreadCounts[userId] = 0;
        }
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchConversation.pending, (state) => {
        state.status = "loading";
      })
      .addCase(fetchConversation.fulfilled, (state, action) => {
        // ignore a late response from a chat the user already left
        if (action.meta.arg.conversationId !== state.activeConversationId) {
          return;
        }
        state.data = action.payload.reverse();
        state.status = "succeeded";
        state.error = null;
      })
      .addCase(fetchConversation.rejected, (state, action) => {
        state.error = action.payload || "Failed to fetch conversation";
      })

      // fetch conversation id
      .addCase(fetchConversationId.pending, (state) => {
        state.status = "loading";
      })
      .addCase(fetchConversationId.fulfilled, (state, action) => {
        state.conversationId = action.payload.conversationId;
      })
      .addCase(fetchConversationId.rejected, (state, action) => {
        state.error = action.payload || "Failed to fetch conversation id";
      })

      .addCase(fetchAllConversations.pending, (state) => {
        state.status = "conversationLoading";
        state.error = null;
      })
      .addCase(fetchAllConversations.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.conversations = action.payload;
      })
      .addCase(fetchAllConversations.rejected, (state, action) => {
        state.error = action.payload || "Failed to load conversation list";
      });
  },
});

export default conversationSlice.reducer;

export const {
  addNewMessage,
  markMessagesAsRead,
  updateLastMessage,
  resetUnreadCount,
  incrementUnreadCount,
  clearConversation,
  setActiveConversation,
} = conversationSlice.actions;
