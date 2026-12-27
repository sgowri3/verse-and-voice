"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const files = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/index.html": ["index.html", "text/html; charset=utf-8"],
  "/styles.css": ["styles.css", "text/css; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"]
};
const server = http.createServer((request, response) => {
  const file = files[new URL(request.url, "http://localhost").pathname];
  if (!file) { response.writeHead(404); response.end("Not found"); return; }
  fs.readFile(path.join(__dirname, file[0]), (error, content) => {
    if (error) { response.writeHead(500); response.end("Could not read the file"); return; }
    response.writeHead(200, { "Content-Type": file[1] });
    response.end(content);
  });
});
server.listen(18765, "127.0.0.1", () => console.log("Songbook: http://127.0.0.1:18765"));
