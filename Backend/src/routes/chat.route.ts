import express from "express";
import {createConversation, getConversations, getConversation, createGroupConversation,
    getMessages, markMessagesAsRead, addMemberToConversation,
    getAvailableUsers
} from "../controller/chat.controller";
const router = express.Router();
router.post("/conversations", createConversation);
router.post("/conversations/group", createGroupConversation);
router.get("/conversations", getConversations);
router.get("/conversations/:id", getConversation);
router.get("/conversations/:id/messages", getMessages);
router.post("/conversations/:id/read", markMessagesAsRead);
router.post("/conversations/:id/members", addMemberToConversation);
router.get("/users",getAvailableUsers)
export default router;