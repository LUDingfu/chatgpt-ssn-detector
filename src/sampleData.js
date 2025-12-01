const { db, runMigrations } = require('./db');
const service = require('./socialService');

runMigrations();

const resetTables = () => {
  db.exec(`
    DELETE FROM likes;
    DELETE FROM comments;
    DELETE FROM topics;
    DELETE FROM posts;
    DELETE FROM follows;
    DELETE FROM users;
    VACUUM;
  `);
};

const bootstrap = () => {
  resetTables();
  const alice = service.createUser({ username: 'alice', email: 'alice@demo.dev', displayName: 'Alice' });
  const bob = service.createUser({ username: 'bob', email: 'bob@demo.dev', displayName: 'Bob' });
  const carol = service.createUser({ username: 'carol', email: 'carol@demo.dev', displayName: 'Carol' });

  service.followUser({ followerId: alice.id, followeeId: bob.id });
  service.followUser({ followerId: alice.id, followeeId: carol.id });
  service.followUser({ followerId: bob.id, followeeId: carol.id });

  const carolPost = service.createPost({
    userId: carol.id,
    content: 'Excited about the new project launch!',
    topics: ['launch', 'project']
  });
  const bobPost = service.createPost({
    userId: bob.id,
    content: 'We just shipped Stage 1 of the social graph.',
    topics: ['stage1', 'social']
  });

  service.createComment({
    userId: alice.id,
    postId: carolPost.id,
    content: 'Congrats Carol!'
  });
  const bobComment = service.createComment({
    userId: bob.id,
    postId: carolPost.id,
    content: 'Big fan of this news'
  });
  service.createComment({
    userId: carol.id,
    postId: carolPost.id,
    parentCommentId: bobComment.insertedId,
    content: 'Thanks Bob!'
  });

  service.likeTarget({ userId: alice.id, postId: carolPost.id });
  service.likeTarget({ userId: bob.id, postId: carolPost.id });
  service.likeTarget({ userId: carol.id, postId: bobPost.id });

  const feed = service.getNewsFeed({ userId: alice.id, limit: 10, offset: 0 });
  const comments = service.listCommentsByPost(carolPost.id);
  const analytics = service.getPopularPosts({ window: 30, limit: 5 });

  return {
    users: { alice, bob, carol },
    posts: { carolPost, bobPost },
    feed,
    comments,
    analytics
  };
};

const report = bootstrap();
console.log(JSON.stringify(report, null, 2));
