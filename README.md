# Stage 1 Social Graph Service

A lightweight implementation of the Stage 1 design for a social platform similar to Weibo or Twitter. It captures the essential social data flow: user relationships, post publishing, interactions, and basic analytics.

## Scenario & Scope
- **Includes:** account management, follow graph, post + topic publishing, threaded comments, post/comment likes, follower-based news feed, and trending analytics.
- **Excludes:** private messaging, push notifications, third-party login, payments/ads, or complex recommendation engines.

## Key Features
- Register, anonymize, or delete users with cascade-aware clean-up.
- Bidirectional follow graph with constraints to prevent self-following or duplicates.
- Post creation with optional media URLs and keyword-based topics.
- Hierarchical comments with unlimited nesting for reply chains.
- Scoped likes that target either posts or comments (never both in one record) with uniqueness enforcement.
- News feed endpoint that streams posts from every followee in reverse chronological order with interaction counts.
- Popular post analytics windowed by day ranges for lightweight insights.
- Sample data bootstrap script that demonstrates end-to-end usage of the service layer without HTTP calls.

## Architecture
- **Runtime:** Node.js 22, Express 5 for HTTP handling.
- **Persistence:** SQLite via `better-sqlite3` with foreign-key enforcement and transactional helpers.
- **Data Access:** Prepared statements encapsulated in `src/socialService.js` to keep endpoint handlers thin.
- **Schema Highlights:** `users`, `posts`, `topics`, `follows`, `comments`, and `likes` tables plus supporting indexes for feeds and trees.

### Entity Overview
| Entity   | Purpose |
|----------|---------|
| `users`  | Core identities with soft-delete (anonymize) metadata. |
| `follows`| Directed edges (`follower_id` -> `followee_id`) forming the social graph. |
| `posts`  | Text/media blobs tied to an author; topics are derived from keywords. |
| `topics` | Optional keywords per post for lightweight classification. |
| `comments` | Tree-structured replies via `parent_comment_id` (nullable). |
| `likes`  | Interactions on posts or comments enforced by check constraints. |

## API Surface
| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Service heartbeat. |
| `POST` | `/users` | Create a user. |
| `DELETE` | `/users/:id?mode=anonymize|delete` | Hard-delete or anonymize a user profile. |
| `POST` | `/follows` | Create a follow edge. |
| `DELETE` | `/follows` | Remove a follow edge. |
| `POST` | `/posts` | Publish a post with optional topics/media. |
| `GET` | `/posts/:id` | Retrieve a single post with topics. |
| `GET` | `/users/:id/feed?limit&offset` | Paginated news feed from followees. |
| `POST` | `/comments` | Add a comment or reply; returns the updated tree and inserted id. |
| `GET` | `/posts/:id/comments` | Read the nested comment tree for a post. |
| `POST` | `/likes` | Like a post or a comment. |
| `DELETE` | `/likes` | Remove a like. |
| `GET` | `/analytics/popular-posts?window&limit` | Top posts over a rolling time window. |

## Running the Service
1. Install dependencies: `npm install`.
2. Start the API: `npm run start` (defaults to port `4000`).
3. Exercise endpoints with any HTTP client (cURL, Postman, VS Code REST client, etc.).

### Sample Data Flow
Run `node src/sampleData.js` to wipe the SQLite database, seed three demo users, create follow relationships, publish posts, add nested comments, record likes, and print:
- Created users and posts (with topics).
- Alice's feed (followers-only timeline).
- Comment tree for Carol's post.
- Popular post analytics within the last 30 days.

The database file lives under `data/social_graph.db` and is ignored by git so each run is isolated.

## Session Summaries (cumulative)
### 2025-12-01
- **Purpose:** Implement the Stage 1 social graph backend per the provided ERD and rules.
- **Completed Tasks:** Initialized Node project, created SQLite schema/migrations, built service + Express REST API, added sample bootstrap script, and refreshed documentation.
- **Key Decisions & Stack:** Node.js + Express + better-sqlite3 for a simple deployable binary; enforced constraints (unique follows/likes, comment tree) inside the DB; exposed analytics/feed endpoints before adding any frontend; provided seed script for quick verification.
- **Files Modified:** `.gitignore`, `package.json`, `src/db.js`, `src/socialService.js`, `src/server.js`, `src/sampleData.js`, `README.md` (legacy Chrome extension assets left untouched for compatibility).
- **Ignored Directories/Files:** `node_modules/`, `dist/`, `build/`, `.git/`, `__pycache__/`, `venv/`, `.env`, `*.pyc`, files larger than 10 GB, `.DS_Store`.
