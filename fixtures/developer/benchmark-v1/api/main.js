import fs from "node:fs";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import http from "node:http";
import net from "node:net";
fs.readFileSync("file");
readFile("file");
spawn("example");
http.get("http://example.invalid");
net.connect(80);
window.alert("x");
document.createElement("p");
localStorage.getItem("key");
new XMLHttpRequest();
Buffer.from("text");
process.cwd();
const reader = [fs.readFileSync][0];
reader("file");
function local(window, document, fs) {
  window.alert("local");
  document.createElement("local");
  fs.readFileSync("local");
}
export { local };
