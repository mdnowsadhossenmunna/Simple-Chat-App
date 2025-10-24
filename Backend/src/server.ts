import express from "express";
import type { Request, Response } from "express";
import dotenv from "dotenv";
import { initDB } from "./initTables";
import authRoter from "./routes/auth.route";
import chatRouter from "./routes/chat.route";
import { authenticateJWT } from "./middleware/authMiddleware";
import { authenticateSocket } from "./middleware/socketMiddleware";
import { Server as SocketServer } from "socket.io";
import { createServer } from "http";
import pool  from "./config/db";
import cors from "cors";
dotenv.config();
const app = express();
app.use(cors({ origin: "http://localhost:3000", credentials: true }));
const httpServer = createServer(app);
const io = new SocketServer(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    methods: ["GET", "POST"],
    credentials: true,
  },
});
const PORT = process.env.PORT || 5000;
app.use(express.json());

app.get("/", (req: Request, res: Response) => {
  res.send("Chat backend api is running...");
});
app.use("/api/auth", authRoter);

app.use("/api/chat", authenticateJWT, chatRouter);

io.use(authenticateSocket);

io.on("connection", (socket: any) => {
  console.log(`User connected: ${socket.user.email} (ID: ${socket.user.id})`);
  socket.join(socket.user.id);

  socket.on("join_conversation", (conversationId: string) => {
    socket.join(conversationId);
    console.log(`user ${socket.user.id} joined conversation ${conversationId}`);
  });
  socket.on("leave_conversation", (conversationId: string) => {
    socket.leave(conversationId);
    console.log(`user ${socket.user.id} left conversation ${conversationId}`);
  });
  socket.on(
    "send_message",
    async (data: {
      conversationId: string;
      content: string;
      attachments?: any[];
    }) => {
      try {
        const { conversationId, content, attachments = [] } = data;
        const messageQuery = await pool.query(
          `INSERT INTO messages (conversation_id, sender_id, content, attachments)
            VALUES ($1, $2, $3, $4) RETURNING *`,
          [conversationId, socket.user.id, content, JSON.stringify(attachments)]
        );
        const message = messageQuery.rows[0];
        const userQuery = await pool.query(
          `SELECT id, username, email FROM users WHERE id=$1`,
          [socket.user.id]
        );
        const sender = userQuery.rows[0];
        const messageData = {
          ...message,
          sender,
        };
        io.to(conversationId).emit("new_message", messageData);
        // Get conversation members to notify them
        const membersQuery = await pool.query(
          `SELECT user_id FROM conversation_members WHERE conversation_id=$1`,
          [conversationId]
        );
        
        // Emit conversation update to all members
        membersQuery.rows.forEach((member: any) => {
          io.to(member.user_id).emit("conversation_updated", {
            conversationId,
            type: "new_message",
            lastMessage: content,
            lastMessageAt: message.created_at
          });
        });
        await pool.query(
          `UPDATE conversations SET updated_at=NOW() WHERE id=$1`,
          [conversationId]
        );
      } catch (error) {
        console.error("Error sending message:", error);
        socket.emit("error", { message: "Failed to send message" });
      }
    }
  );
  socket.on("create_conversation", async (conversationData: any) => {
    try {
      // After creating conversation in your controller, emit to all members
      const membersQuery = await pool.query(
        `SELECT user_id FROM conversation_members WHERE conversation_id=$1`,
        [conversationData.id]
      );
      
      membersQuery.rows.forEach((member: any) => {
        io.to(member.user_id).emit("conversation_created", conversationData);
      });
    } catch (error) {
      console.error("Error emitting conversation creation:", error);
    }
  });
  socket.on("typing_start", (conversationId: string) => {
    socket.to(conversationId).emit("user_typing",{
        userId: socket.user.id,
        userEmail: socket.user.email,
    });
  });
  socket.on("typing_stop", (conversationId: string) => {
    socket.to(conversationId).emit("user_stop_typing",{
        userId: socket.user.id,
        userEmail: socket.user.email,
    });
  });
  socket.on("disconnect", ()=>{
    console.log(`User disconnected: ${socket.user.email} (ID: ${socket.user.id})`);
  })
});
app.set("io", io);
httpServer.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
  await initDB();
});
