# BA Connects - setup

1. Open a terminal inside the `server` folder.
2. Copy `.env.example` to `.env` and change JWT_SECRET to any long random text.
3. Install packages:
   npm install express cors dotenv bcryptjs jsonwebtoken better-sqlite3 multer
   npm install --save-dev nodemon
4. Start the server:
   npm run dev
5. Open http://localhost:3000 in your browser (do not double-click index.html).

Add these lines to your .gitignore:
   node_modules/
   .env
   server/data.db*
   server/uploads/

Demo accounts (created automatically on first run):
   Client        john.doe@acmecorp.com  / password123
   Professional  mrbean@baconnects.com  / password123
   Admin         admin@baconnects.com   / admin123
