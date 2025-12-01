const express = require('express');
const { runMigrations } = require('./db');
const socialService = require('./socialService');

runMigrations();

const app = express();
app.use(express.json());

const parseIntOrNull = (value) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
};

const asyncHandler = (handler) => (req, res, next) => {
  try {
    const result = handler(req, res, next);
    return result;
  } catch (error) {
    return next(error);
  }
};

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.post('/users', asyncHandler((req, res) => {
  const { username, email, displayName } = req.body;
  if (!username || !email) {
    return res.status(400).json({ message: 'username and email are required' });
  }
  const user = socialService.createUser({ username, email, displayName });
  res.status(201).json(user);
}));

app.delete('/users/:id', asyncHandler((req, res) => {
  const userId = parseIntOrNull(req.params.id);
  if (!userId) {
    return res.status(400).json({ message: 'Invalid user id' });
  }
  const { mode = 'delete' } = req.query;
  if (mode === 'anonymize') {
    const updated = socialService.anonymizeUser(userId);
    return res.json({ message: 'User anonymized', user: updated });
  }
  socialService.deleteUser(userId);
  return res.json({ message: 'User and related objects deleted' });
}));

app.post('/follows', asyncHandler((req, res) => {
  const followerId = parseIntOrNull(req.body.followerId);
  const followeeId = parseIntOrNull(req.body.followeeId);
  if (!followerId || !followeeId) {
    return res.status(400).json({ message: 'followerId and followeeId are required' });
  }
  if (followerId === followeeId) {
    return res.status(400).json({ message: 'Users cannot follow themselves' });
  }
  const result = socialService.followUser({ followerId, followeeId });
  res.status(201).json(result);
}));

app.delete('/follows', asyncHandler((req, res) => {
  const followerId = parseIntOrNull(req.body.followerId);
  const followeeId = parseIntOrNull(req.body.followeeId);
  if (!followerId || !followeeId) {
    return res.status(400).json({ message: 'followerId and followeeId are required' });
  }
  const removed = socialService.unfollowUser({ followerId, followeeId });
  res.json({ removed });
}));

app.post('/posts', asyncHandler((req, res) => {
  const { userId, content, mediaUrl, topics } = req.body;
  if (!userId || !content) {
    return res.status(400).json({ message: 'userId and content are required' });
  }
  const post = socialService.createPost({
    userId,
    content,
    mediaUrl: mediaUrl ?? null,
    topics
  });
  res.status(201).json(post);
}));

app.get('/posts/:id', asyncHandler((req, res) => {
  const postId = parseIntOrNull(req.params.id);
  if (!postId) {
    return res.status(400).json({ message: 'Invalid post id' });
  }
  const post = socialService.getPost(postId);
  if (!post) {
    return res.status(404).json({ message: 'Post not found' });
  }
  return res.json(post);
}));

app.get('/users/:id/feed', asyncHandler((req, res) => {
  const userId = parseIntOrNull(req.params.id);
  if (!userId) {
    return res.status(400).json({ message: 'Invalid user id' });
  }
  const limit = parseIntOrNull(req.query.limit) || 20;
  const offset = parseIntOrNull(req.query.offset) || 0;
  const feed = socialService.getNewsFeed({ userId, limit, offset });
  res.json({ data: feed, page: { limit, offset } });
}));

app.post('/comments', asyncHandler((req, res) => {
  const { userId, postId, content, parentCommentId } = req.body;
  if (!userId || !postId || !content) {
    return res.status(400).json({ message: 'userId, postId, and content are required' });
  }
  const result = socialService.createComment({
    userId,
    postId,
    content,
    parentCommentId
  });
  res.status(201).json(result);
}));

app.get('/posts/:id/comments', asyncHandler((req, res) => {
  const postId = parseIntOrNull(req.params.id);
  if (!postId) {
    return res.status(400).json({ message: 'Invalid post id' });
  }
  const tree = socialService.listCommentsByPost(postId);
  res.json({ comments: tree });
}));

app.post('/likes', asyncHandler((req, res) => {
  const { userId, postId, commentId } = req.body;
  if (!userId || (!postId && !commentId)) {
    return res.status(400).json({ message: 'userId and postId or commentId are required' });
  }
  if (postId && commentId) {
    return res.status(400).json({ message: 'Provide either postId or commentId, not both' });
  }
  const payload = {
    userId,
    postId: postId ?? null,
    commentId: commentId ?? null
  };
  const result = socialService.likeTarget(payload);
  res.status(201).json(result);
}));

app.delete('/likes', asyncHandler((req, res) => {
  const { userId, postId, commentId } = req.body;
  if (!userId || (!postId && !commentId)) {
    return res.status(400).json({ message: 'userId and postId or commentId are required' });
  }
  const removed = socialService.unlikeTarget({
    userId,
    postId: postId ?? null,
    commentId: commentId ?? null
  });
  res.json({ removed });
}));

app.get('/analytics/popular-posts', asyncHandler((req, res) => {
  const limit = parseIntOrNull(req.query.limit) || 10;
  const window = parseIntOrNull(req.query.window) || 7;
  const data = socialService.getPopularPosts({ window, limit });
  res.json({ data, windowDays: window });
}));

// Error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err && err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    return res.status(409).json({ message: 'Resource already exists', details: err.message });
  }
  if (err && err.code === 'SQLITE_CONSTRAINT_CHECK') {
    return res.status(400).json({ message: 'Constraint violation', details: err.message });
  }
  console.error(err);
  return res.status(500).json({ message: 'Internal server error' });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Social data service running on port ${PORT}`);
});
