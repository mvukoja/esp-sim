const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const ParkingController = require("./mqtt/parkingController");

const app = express();

const server = http.createServer(app);

const io = new Server(server);

app.use(express.static("public"));

let parking;

io.on("connection", (socket) => {
  console.log("connected");
});

app.get("/arrived", (_, res) => {
  parking.vehicleArrived();
  res.sendStatus(200);
});

app.get("/left", (_, res) => {
  parking.vehicleLeft();
  res.sendStatus(200);
});

app.get("/ramp-up", (_, res) => {
  parking.upRamp();
  res.sendStatus(200);
});

app.get("/ramp-down", (_, res) => {
  parking.downRamp();
  res.sendStatus(200);
});

app.get("/force-free", (_, res) => {
  parking.forceFree();
  res.sendStatus(200);
});

app.get("/change-config", (req, res) => {
  const { location, spot } = req.query;

  if (parking) parking.disconnect();

  parking = new ParkingController((state) => io.emit("state-update", state), {
    location,
    spotId: spot,
  });

  res.json({
    success: true,
    location,
    spot,
  });
});

const PORT = process.env.PORT || 6767;

server.listen(PORT, () => {
  console.log(`http://localhost:${PORT}`);
});
