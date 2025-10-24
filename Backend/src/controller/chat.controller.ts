import {Response} from "express";
import pool from "../config/db";
import {AuthRequest} from "../middleware/authMiddleware";

export const getAvailableUsers = async (req: AuthRequest, res: Response) => {
  try {
    const currentUserId = req.user?.id;
    const { search } = req.query;

    let query = `
      SELECT id, username, email, status, created_at
      FROM users 
      WHERE id != $1
    `;
    let queryParams: any[] = [currentUserId];

    // Add search functionality if search parameter is provided
    if (search && typeof search === 'string') {
      query += ` AND (username ILIKE $2 OR email ILIKE $2)`;
      queryParams.push(`%${search}%`);
    }

    query += ` ORDER BY username ASC`;

    const usersQuery = await pool.query(query, queryParams);

    res.json({
      users: usersQuery.rows,
      total: usersQuery.rows.length
    });
  } catch (error) {
    console.error("Error fetching users:", error);
    res.status(500).json({ message: "Server error" });
  }
}

export const createConversation = async (req:AuthRequest, res:Response)=>{
    try{
        const {userId} = req.body;
        const currentUserId = req.user?.id;
        if(!userId){
            return res.status(400).json({message: "userId is required"});
        }
        const existingConversation = await pool.query(
            `SELECT c.* FROM conversations c
            JOIN conversation_members cm1 ON c.id=cm1.conversation_id
            JOIN conversation_members cm2 ON c.id=cm2.conversation_id
            WHERE c.is_group=FALSE AND cm1.user_id=$1 AND cm2.user_id=$2`,
            [currentUserId, userId]
        );
        if(existingConversation.rows.length > 0){
            return res.json({conversation: existingConversation.rows[0]});
        }
        const conversationQuery = await pool.query(
            `INSERT INTO conversations (is_group) VALUES (FALSE) RETURNING *`
        );
        const conversation = conversationQuery.rows[0];
        await pool.query(
            `INSERT INTO conversation_members (conversation_id, user_id) VALUES ($1, $2), ($1, $3)`,
            [conversation.id, currentUserId, userId]
        );
        // Get full conversation data with members
        const membersQuery = await pool.query(
            `SELECT u.id, u.username, u.email, u.status FROM users u
            JOIN conversation_members cm ON u.id=cm.user_id
            WHERE cm.conversation_id=$1`,
            [conversation.id]
        );
        
        const fullConversation = {
            ...conversation,
            members: membersQuery.rows,
            member_count: membersQuery.rows.length
        };
        // Emit socket event for new conversation
        const io = req.app.get("io");
        io.emit("conversation_created", fullConversation);
        res.status(201).json({conversation: fullConversation});
    }catch(error){
        console.error("Error creating conversation:", error);
        res.status(500).json({message: "Server error"});
    }
}
export const createGroupConversation = async (req:AuthRequest, res:Response)=>{
    try{
        const {name, userIds} = req.body;
        const currentUserId = req.user?.id;
        if(!name || !userIds || !Array.isArray(userIds)){
            return res.status(400).json({message: "name and userIds array are required"});
        }
        const conversationQuery = await pool.query(
            `INSERT INTO conversations (name, is_group) VALUES ($1, TRUE) RETURNING *`,
            [name]
        );
        const conversation = conversationQuery.rows[0];
        const allUserIds = [currentUserId, ...userIds];
        const insertValues = allUserIds.map((_, index) => `($1, $${index + 2})`).join(", ");
        await pool.query(
            `INSERT INTO conversation_members (conversation_id, user_id) VALUES ${insertValues}`,
            [conversation.id, ...allUserIds]
        );
         // Get members data
        const membersQuery = await pool.query(
            `SELECT u.id, u.username, u.email, u.status FROM users u
            JOIN conversation_members cm ON u.id=cm.user_id
            WHERE cm.conversation_id=$1`,
            [conversation.id]
        );
        
        const fullConversation = {
            ...conversation,
            members: membersQuery.rows,
            member_count: membersQuery.rows.length
        };
        
        // Emit socket event for new group conversation
        const io = req.app.get("io");
        allUserIds.forEach(userId => {
            io.to(userId).emit("conversation_created", fullConversation);
        });
        
        res.status(201).json({conversation: fullConversation});
    }catch(error){
        console.error("Error creating group conversation:", error);
        res.status(500).json({message: "Server error"});
    }
}
export const getConversations = async (req:AuthRequest, res:Response)=>{
    try{
        const currentUserId = req.user?.id;
        const conversationsQuery = await pool.query(
            `SELECT DISTINCT c.*,
                    (SELECT content FROM messages m WHERE m.conversation_id=c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message,
                    (SELECT created_at FROM messages m WHERE m.conversation_id=c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message_at,
                    COUNT(DISTINCT cm.user_id) AS member_count
                FROM conversations c
                JOIN conversation_members cm ON c.id=cm.conversation_id
                WHERE cm.user_id=$1
                GROUP BY c.id
                ORDER BY last_message_at DESC NULLS LAST, c.created_at DESC`,
            [currentUserId]
        );
        const conversationsWithMembers = await Promise.all(
            conversationsQuery.rows.map(async (conversation)=>{
                const membersQuery = await pool.query(
                    `SELECT u.id, u.username, u.email, u.status FROM users u
                    JOIN conversation_members cm ON u.id=cm.user_id
                    WHERE cm.conversation_id=$1`,
                    [conversation.id]
                );
                return {...conversation, members: membersQuery.rows};
            })
        );
        res.json({conversations: conversationsWithMembers});
    }catch(error){
        console.error("Error fetching conversations:", error);
        res.status(500).json({message: "Server error"});
    }
}
export const getConversation= async (req:AuthRequest, res:Response)=>{
    try{
        const {id} = req.params;
        const userId= req.user?.id;
        const memberCheck = await pool.query(
            `SELECT * FROM conversation_members WHERE conversation_id=$1 AND user_id=$2`,
            [id, userId]
        );
        if(memberCheck.rows.length === 0){
            return res.status(403).json({message: "Access denied to this conversation"});
        }
        const conversationQuery = await pool.query(
            `SELECT c.*, COUNT(DISTINCT cm.user_id) AS member_count
            FROM conversations c
            LEFT JOIN conversation_members cm ON c.id=cm.conversation_id
            WHERE c.id=$1
            GROUP BY c.id`,
            [id]
        )
        if(conversationQuery.rows.length === 0){
            return res.status(404).json({message: "Conversation not found"});
        }
        const membersQuery = await pool.query(
            `SELECT u.id, u.username, u.email, u.status FROM users u
            JOIN conversation_members cm ON u.id=cm.user_id
            WHERE cm.conversation_id=$1`,
            [id]
        );
        res.json({conversation: {
            ...conversationQuery.rows[0],
            members: membersQuery.rows
        }});
    }catch(error){
        console.error("Error fetching conversation:", error);
        res.status(500).json({message: "Server error"});
    }
}
// chat.controller.ts - Fix getMessages method for proper pagination
export const getMessages = async (req: AuthRequest, res: Response) => {
  try {
    console.log("Fetching messages with query:", req.query);
    const { id } = req.params;
    const userId = req.user?.id;
    const { page = 1, limit = 20 } = req.query;
    const currentPage = Number(page);
    const currentLimit = Number(limit);
    const offset = (currentPage - 1) * currentLimit;

    const memberCheck = await pool.query(
      `SELECT * FROM conversation_members WHERE conversation_id=$1 AND user_id=$2`,
      [id, userId]
    );
    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ message: "Access denied to this conversation" });
    }

    // Get messages in DESCENDING order (newest first) for proper chat display
    const messagesQuery = await pool.query(
      `SELECT m.*, u.id AS sender_id, u.username AS sender_username, u.email AS sender_email
      FROM messages m
      JOIN users u ON m.sender_id=u.id
      WHERE m.conversation_id=$1
      ORDER BY m.created_at DESC
      LIMIT $2 OFFSET $3`,
      [id, currentLimit, offset]
    );

    // Get total count for pagination
    const totalQuery = await pool.query(
      `SELECT COUNT(*) FROM messages WHERE conversation_id=$1`,
      [id]
    );
    const totalMessages = parseInt(totalQuery.rows[0].count);
    const hasMore = (offset + messagesQuery.rows.length) < totalMessages;

    // Mark messages as read
    await pool.query(
      `INSERT INTO message_reads (message_id, user_id)
      SELECT m.id, $1
      FROM messages m
      WHERE m.conversation_id=$2 
      AND m.sender_id !=$1
      AND NOT EXISTS (
        SELECT 1 FROM message_reads mr
        WHERE mr.message_id=m.id AND mr.user_id=$1
      )`,
      [userId, id]
    );

    const io = req.app.get("io");
    io.to(id).emit("messages_read", { userId, conversationId: id });

    // Return messages in chronological order (oldest to newest) by reversing
    res.json({
      messages: messagesQuery.rows.reverse(), // Reverse to get chronological order
      pagination: {
        page: currentPage,
        limit: currentLimit,
        total: totalMessages,
        hasMore: hasMore
      }
    });

  } catch (error) {
    console.error("Error fetching messages:", error);
    res.status(500).json({ message: "Server error" });
  }
}
export const markMessagesAsRead = async (req:AuthRequest, res:Response)=>{
    try{
        const {id} = req.params;
        const userId= req.user?.id;
        await pool.query(
            `INSERT INTO message_reads (message_id, user_id)
            SELECT m.id, $1
            FROM messages m
            WHERE m.conversation_id=$2
            AND m.sender_id !=$1
            AND NOT EXISTS (
                SELECT 1 FROM message_reads mr
                WHERE mr.message_id=m.id AND mr.user_id=$1
            )`,
            [userId, id]
        );
        const io= req.app.get("io");
        io.to(id).emit("messages_read", {userId, conversationId: id});
        res.json({message: "Messages marked as read"});
    }catch(error){
        console.error("Error marking messages as read:", error);
        res.status(500).json({message: "Server error"});
    }
}
export const addMemberToConversation = async (req:AuthRequest, res:Response)=>{
    try{
        const {id} = req.params;
        const {userId} = req.body;
        if(!userId){
            return res.status(400).json({message: "userId is required"});
        }
        const conversationQuery = await pool.query(
            `SELECT is_group FROM conversations WHERE id=$1`,
            [id]
        );
        if(conversationQuery.rows.length === 0){
            return res.status(404).json({message: "Conversation not found"});
        }
        if(!conversationQuery.rows[0].is_group){
            return res.status(400).json({message: "Cannot add members to a private conversation"});
        }
        await pool.query(
            `INSERT INTO conversation_members (conversation_id, user_id) VALUES ($1, $2)`,
            [id, userId]
        );
        const userQuery = await pool.query(
            `SELECT id, username, email FROM users WHERE id=$1`,
            [userId]   
        );
        const io= req.app.get("io");
        io.to(id).emit("member_added", {
            conversationId: id,
            member: userQuery.rows[0]
        });
        res.json({message: "Member added successfully"});

    }catch(error){
        console.error("Error adding member to conversation: ", error);
        res.status(500).json({message: "Server error"});
    }
}