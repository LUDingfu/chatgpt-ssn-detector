const { db, runMigrations } = require('./db');

runMigrations();

const insertUser = db.prepare(`
  INSERT INTO users (username, email, display_name)
  VALUES (@username, @email, @displayName)
`);

const anonymizeUserStmt = db.prepare(`
  UPDATE users
  SET username = @username,
      email = @email,
      display_name = 'Former User',
      deleted_at = CURRENT_TIMESTAMP,
      anonymized = 1
  WHERE id = @id
`);

const deleteUserStmt = db.prepare(`
  DELETE FROM users WHERE id = @id
`);

const getUserStmt = db.prepare(`SELECT * FROM users WHERE id = ?`);

const followStmt = db.prepare(`
  INSERT INTO follows (follower_id, followee_id)
  VALUES (@followerId, @followeeId)
`);

const unfollowStmt = db.prepare(`
  DELETE FROM follows
  WHERE follower_id = @followerId AND followee_id = @followeeId
`);

const insertPostStmt = db.prepare(`
  INSERT INTO posts (user_id, content, media_url)
  VALUES (@userId, @content, @mediaUrl)
`);

const insertTopicStmt = db.prepare(`
  INSERT INTO topics (keywords, user_id, post_id)
  VALUES (@keywords, @userId, @postId)
`);

const insertCommentStmt = db.prepare(`
  INSERT INTO comments (post_id, user_id, parent_comment_id, content)
  VALUES (@postId, @userId, @parentCommentId, @content)
`);

const insertLikeStmt = db.prepare(`
  INSERT INTO likes (user_id, post_id, comment_id)
  VALUES (@userId, @postId, @commentId)
`);

const deleteLikeStmt = db.prepare(`
  DELETE FROM likes
  WHERE user_id = @userId
    AND IFNULL(post_id, -1) = IFNULL(@postId, -1)
    AND IFNULL(comment_id, -1) = IFNULL(@commentId, -1)
`);

const feedStmt = db.prepare(`
  SELECT
    p.id,
    p.content,
    p.media_url AS mediaUrl,
    p.created_at AS createdAt,
    u.id AS authorId,
    u.username,
    u.display_name AS displayName,
    (
      SELECT COUNT(*) FROM likes l
      WHERE l.post_id = p.id
    ) AS likeCount,
    (
      SELECT COUNT(*) FROM comments c
      WHERE c.post_id = p.id
    ) AS commentCount
  FROM posts p
  INNER JOIN follows flw
    ON flw.followee_id = p.user_id
  INNER JOIN users u
    ON u.id = p.user_id
  WHERE flw.follower_id = @userId
    AND p.is_deleted = 0
  ORDER BY p.created_at DESC
  LIMIT @limit OFFSET @offset
`);

const commentsByPostStmt = db.prepare(`
  SELECT
    c.id,
    c.post_id AS postId,
    c.user_id AS userId,
    c.parent_comment_id AS parentCommentId,
    c.content,
    c.created_at AS createdAt,
    u.username,
    u.display_name AS displayName
  FROM comments c
  INNER JOIN users u ON u.id = c.user_id
  WHERE c.post_id = ?
  ORDER BY c.created_at ASC
`);

const popularPostsStmt = db.prepare(`
  SELECT
    p.id,
    p.content,
    u.username,
    COUNT(l.id) AS likeCount
  FROM posts p
  INNER JOIN users u ON u.id = p.user_id
  LEFT JOIN likes l ON l.post_id = p.id
    AND l.created_at >= datetime('now', printf('-%s days', @window))
  WHERE p.is_deleted = 0
  GROUP BY p.id
  ORDER BY likeCount DESC, p.created_at DESC
  LIMIT @limit
`);

const postByIdStmt = db.prepare(`
  SELECT p.*, u.username, u.display_name AS displayName
  FROM posts p
  INNER JOIN users u ON u.id = p.user_id
  WHERE p.id = ?
`);

const topicsByPostStmt = db.prepare(`
  SELECT keywords FROM topics WHERE post_id = ?
`);

const wrapTransaction = (fn) => db.transaction(fn);

const createUser = (payload) => {
  const result = insertUser.run(payload);
  return getUserStmt.get(result.lastInsertRowid);
};

const anonymizeUser = (id) => {
  const suffix = `${id}_${Date.now()}`;
  const username = `anon_${suffix}`;
  const email = `${username}@redacted.local`;
  anonymizeUserStmt.run({ id, username, email });
  return getUserStmt.get(id);
};

const deleteUser = (id) => deleteUserStmt.run({ id });

const followUser = ({ followerId, followeeId }) => {
  followStmt.run({ followerId, followeeId });
  return { followerId, followeeId };
};

const unfollowUser = ({ followerId, followeeId }) => {
  const info = unfollowStmt.run({ followerId, followeeId });
  return info.changes > 0;
};

const createPost = wrapTransaction(({ userId, content, mediaUrl, topics = [] }) => {
  const postResult = insertPostStmt.run({ userId, content, mediaUrl });
  const postId = postResult.lastInsertRowid;
  const normalizedTopics = Array.isArray(topics) ? topics : [];
  normalizedTopics
    .map((keyword) => keyword && keyword.trim())
    .filter(Boolean)
    .forEach((keyword) => {
      insertTopicStmt.run({
        keywords: keyword.toLowerCase(),
        userId,
        postId
      });
    });
  return getPost(postId);
});

const getPost = (postId) => {
  const post = postByIdStmt.get(postId);
  if (!post) {
    return null;
  }
  const topics = topicsByPostStmt.all(postId).map((row) => row.keywords);
  return {
    id: post.id,
    content: post.content,
    createdAt: post.created_at,
    mediaUrl: post.media_url,
    userId: post.user_id,
    username: post.username,
    displayName: post.displayName,
    topics
  };
};

const createComment = (payload) => {
  const { parentCommentId } = payload;
  const result = insertCommentStmt.run({
    ...payload,
    parentCommentId: parentCommentId ?? null
  });
  return {
    insertedId: result.lastInsertRowid,
    comments: listCommentsByPost(payload.postId)
  };
};

const listCommentsByPost = (postId) => {
  const rows = commentsByPostStmt.all(postId);
  const nodeMap = new Map();
  const roots = [];

  rows.forEach((row) => {
    nodeMap.set(row.id, {
      id: row.id,
      postId: row.postId,
      userId: row.userId,
      parentCommentId: row.parentCommentId,
      content: row.content,
      createdAt: row.createdAt,
      username: row.username,
      displayName: row.displayName,
      replies: []
    });
  });

  nodeMap.forEach((node) => {
    if (node.parentCommentId && nodeMap.has(node.parentCommentId)) {
      nodeMap.get(node.parentCommentId).replies.push(node);
    } else {
      roots.push(node);
    }
  });

  return roots;
};

const likeTarget = ({ userId, postId = null, commentId = null }) => {
  insertLikeStmt.run({ userId, postId, commentId });
  return { userId, postId, commentId };
};

const unlikeTarget = ({ userId, postId = null, commentId = null }) => {
  const info = deleteLikeStmt.run({ userId, postId, commentId });
  return info.changes > 0;
};

const getNewsFeed = ({ userId, limit = 20, offset = 0 }) => {
  const rows = feedStmt.all({ userId, limit, offset });
  return rows;
};

const getPopularPosts = ({ window = 7, limit = 10 }) =>
  popularPostsStmt.all({ window, limit });

module.exports = {
  createUser,
  anonymizeUser,
  deleteUser,
  followUser,
  unfollowUser,
  createPost,
  createComment,
  listCommentsByPost,
  likeTarget,
  unlikeTarget,
  getNewsFeed,
  getPost,
  getPopularPosts
};
