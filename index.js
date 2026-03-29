import express from "express";
import http from "http";
import cors from "cors";
import { Server } from "socket.io";

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "http://localhost:4321",
    methods: ["GET", "POST"]
  }
});

const users = new Map();
const fallbackNames = [
  "Lince",
  "Nube",
  "Cometa",
  "Pixel",
  "Delta",
  "Nexo",
  "Marea",
  "Prisma",
  "Nova",
  "Volt"
];

function randomColor() {
  const hue = Math.floor(Math.random() * 360);
  return `hsl(${hue} 85% 62%)`;
}

function randomName() {
  const base = fallbackNames[Math.floor(Math.random() * fallbackNames.length)];
  const suffix = Math.floor(100 + Math.random() * 900);
  return `${base}-${suffix}`;
}

function serializeUsers() {
  return Array.from(users.entries()).map(([id, user]) => ({ id, ...user }));
}

io.on("connection", (socket) => {
  const newUser = {
    x: 0.5,
    y: 0.5,
    targetX: 0.5,
    targetY: 0.5,
    color: randomColor(),
    name: randomName()
  };

  users.set(socket.id, newUser);

  socket.emit("session:init", {
    selfId: socket.id,
    users: serializeUsers()
  });

  socket.broadcast.emit("user:joined", {
    id: socket.id,
    ...newUser
  });

  io.emit("users:count", users.size);

  socket.on("user:update", (payload = {}) => {
    const user = users.get(socket.id);
    if (!user) return;

    const nextName = typeof payload.name === "string" ? payload.name.trim().slice(0, 20) : "";
    if (nextName) {
      user.name = nextName;
    }

    io.emit("user:updated", {
      id: socket.id,
      ...user
    });
  });

  socket.on("cursor:move", (payload = {}) => {
    const user = users.get(socket.id);
    if (!user) return;

    const x = Number(payload.x);
    const y = Number(payload.y);

    if (!Number.isFinite(x) || !Number.isFinite(y)) return;

    user.x = Math.min(1, Math.max(0, x));
    user.y = Math.min(1, Math.max(0, y));
    user.targetX = user.x;
    user.targetY = user.y;

    socket.broadcast.emit("cursor:moved", {
      id: socket.id,
      x: user.x,
      y: user.y
    });
  });

  socket.on("disconnect", () => {
    users.delete(socket.id);
    socket.broadcast.emit("user:left", { id: socket.id });
    io.emit("users:count", users.size);
  });
});

app.get("/", (_req, res) => {
  res.send("Realtime cursors server running");
});

const PORT = 3001;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
