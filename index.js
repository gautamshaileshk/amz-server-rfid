import http from "http";
import { Server } from "socket.io";
import express from "express";
import dotenv from "dotenv";
import bodyParser from "body-parser";
import path from "path";
import cors from "cors";
import os from "os";
import { NFC } from "nfc-pcsc";
const env = process.env.NODE_ENV || "development";
dotenv.config({ path: `.env.${env}` });

const app = express();
const port = process.env.PORT || 3000;

// Middleware

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ["*"],
    methods: ["GET", "POST"],
  },
});

io.on("connection", (socket) => {
  console.log("A user connected");

  socket.on("disconnect", () => {
    console.log("User disconnected");
  });
});

app.use((req, res, next) => {
  req.io = io;
  next();
});
app.use(bodyParser.json({ limit: "50mb" }));
app.use(bodyParser.urlencoded({ extended: true, limit: "50mb" }));
app.use(cors({ origin: "*" }));

// Serve static files from the public directory
const __dirname = path.resolve();
app.use(express.static(path.join(__dirname, "public")));

// Get local network IP address
function getLocalNetworkIp() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === "IPv4" && !iface.internal) {
        return iface.address;
      }
    }
  }
  return null;
}

const nfc = new NFC();

const videoNameArray = [
  {
    video: "1",
    uid: "1d826042071080",
    name: "Headphones",
  },
  {
    video: "2",
    uid: "1df95f42071080",
    name: "Bag",
  },
  {
    video: "3",
    uid: "1d066042071080",
    name: "Toaster",
  },
   {
    video: "4",
    uid: "1d676142071080",
    name: "Full-size-mattress",
  },
  {
    video: "idle",
    uid: "",
    name: "idle",
  },
];

nfc.on("reader", (reader) => {
  console.log(`${reader.reader.name} device attached`);

  reader.on("card", (card) => {
    console.log(`${reader.reader.name} card detected`, card);
    const matchedVideo = videoNameArray.find((item) => item.uid === card.uid);
    if (matchedVideo) {
      console.log("Matched video:", matchedVideo);
      io.emit("play_video", matchedVideo);
    } else {
      console.log("No matching video found for uid:", card.uid);
      const idleVideo = videoNameArray.find(
        (item) => item.video === "idle.mp4",
      );
      console.log("Playing idle:", idleVideo);
      io.emit("play_video", idleVideo);
    }
  });

  reader.on("card.off", (card) => {
    console.log(`${reader.reader.name} card removed`, card);
    io.emit("card_removed");
  });

  reader.on("error", (err) => {
    console.log(`${reader.reader.name} an error occurred`, err);
  });

  reader.on("end", () => {
    console.log(`${reader.reader.name} device removed`);
  });
});

nfc.on("error", (err) => {
  console.log("an error occurred", err);
});

// Start server

server.listen(port, () => {
  const localIp = getLocalNetworkIp();
  console.log(`App is running on http://localhost:${port}`);
  if (localIp) {
    console.log(
      `App is also accessible on your local network at http://${localIp}:${port}`,
    );
  }
});
