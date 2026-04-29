import crypto from "crypto";
import jwt from "jsonwebtoken";
import userModel from "../models/userModel.js";

const orderEventClients = new Set();
const orderEventSockets = new Set();
const websocketGuid = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

const writeEvent = (response, eventName, payload) => {
  response.write(`event: ${eventName}\n`);
  response.write(`data: ${JSON.stringify(payload)}\n\n`);
};

const createWebSocketFrame = (payload, opcode = 1) => {
  const payloadBuffer = Buffer.from(payload);
  const payloadLength = payloadBuffer.length;
  let header;

  if (payloadLength < 126) {
    header = Buffer.from([0x80 | opcode, payloadLength]);
  } else if (payloadLength < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(payloadLength, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(payloadLength), 2);
  }

  return Buffer.concat([header, payloadBuffer]);
};

const writeSocketEvent = (socket, eventName, payload) => {
  if (!socket.writable) {
    return;
  }

  socket.write(
    createWebSocketFrame(
      JSON.stringify({
        event: eventName,
        data: payload,
      })
    )
  );
};

const removeClient = (client) => {
  clearInterval(client.keepAlive);
  orderEventClients.delete(client);
};

const removeSocket = (socket) => {
  orderEventSockets.delete(socket);
};

const handleSocketData = (socket, buffer) => {
  const opcode = buffer[0] & 0x0f;

  if (opcode === 0x08) {
    socket.end();
    return;
  }

  if (opcode === 0x09) {
    socket.write(createWebSocketFrame("", 0x0a));
  }
};

const addOrderEventClient = (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const client = {
    res,
    keepAlive: setInterval(() => {
      res.write(": keep-alive\n\n");
    }, 25000),
  };

  orderEventClients.add(client);
  writeEvent(res, "connected", { success: true });

  req.on("close", () => removeClient(client));
};

const broadcastOrderUpdate = (order) => {
  for (const client of orderEventClients) {
    writeEvent(client.res, "order-update", order);
  }

  for (const socket of orderEventSockets) {
    writeSocketEvent(socket, "order-update", order);
  }
};

const attachOrderWebSocketServer = (server) => {
  server.on("upgrade", async (req, socket) => {
    const requestUrl = new URL(req.url, "http://localhost");

    if (requestUrl.pathname !== "/api/orders/stream") {
      socket.destroy();
      return;
    }

    try {
      const token = requestUrl.searchParams.get("token");
      const websocketKey = req.headers["sec-websocket-key"];

      if (!token || !websocketKey || !process.env.JWT_SECRET) {
        socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
        socket.destroy();
        return;
      }

      const tokenDecode = jwt.verify(token, process.env.JWT_SECRET);
      const userData = await userModel.findById(tokenDecode.id);

      if (userData?.role !== "admin") {
        socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
        socket.destroy();
        return;
      }

      const acceptKey = crypto
        .createHash("sha1")
        .update(`${websocketKey}${websocketGuid}`)
        .digest("base64");

      socket.write(
        [
          "HTTP/1.1 101 Switching Protocols",
          "Upgrade: websocket",
          "Connection: Upgrade",
          `Sec-WebSocket-Accept: ${acceptKey}`,
          "\r\n",
        ].join("\r\n")
      );

      socket.setKeepAlive(true);
      orderEventSockets.add(socket);
      writeSocketEvent(socket, "connected", { success: true });

      socket.on("data", (buffer) => handleSocketData(socket, buffer));
      socket.on("close", () => removeSocket(socket));
      socket.on("error", () => removeSocket(socket));
    } catch (error) {
      socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
      socket.destroy();
    }
  });
};

export { addOrderEventClient, attachOrderWebSocketServer, broadcastOrderUpdate };
