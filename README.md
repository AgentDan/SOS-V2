# deskly

```bash
npm install
npm run dev
npm run build && npm start
```

All server files except `backend/server.js` are stubs for future blocks. Each stub exports a placeholder and contains no logic. `npm run dev` opens the 3D room at http://localhost:5173 (API on port 3000). After `npm run build && npm start`, the same room is served at http://localhost:3000 and `GET /api/health` returns `{"ok":true}`. Set `PORT` to change the API port.
