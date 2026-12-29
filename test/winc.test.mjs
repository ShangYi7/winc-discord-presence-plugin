import assert from "node:assert/strict";
import { test } from "node:test";
import { createFrameParser, encodeMessage, WincConnection } from "../plugins/discord-presence/lib/winc.mjs";

const encodeNotification = (method, params) => encodeMessage({ jsonrpc: "2.0", method, params });

test("parses single bytes and joined messages", () => {
  const stream = Buffer.concat([encodeNotification("a", { text: "中文😀" }), encodeNotification("b", {})]);
  for (const size of [1, 7, stream.length]) {
    const got = [];
    const parse = createFrameParser((message) => got.push(message));
    for (let i = 0; i < stream.length; i += size) parse(stream.subarray(i, i + size));
    assert.deepEqual(got.map((m) => m.method), ["a", "b"]);
    assert.equal(got[0].params.text, "中文😀");
  }
});

test("parses a large document in chunks", () => {
  const text = "x".repeat(8 * 1024 * 1024);
  const stream = encodeNotification("doc", { text });
  let got;
  const parse = createFrameParser((message) => (got = message));
  for (let i = 0; i < stream.length; i += 65536) parse(stream.subarray(i, i + 65536));
  assert.equal(got.params.text.length, text.length);
});

test("matches responses to requests by id and keeps error codes", async () => {
  const winc = new WincConnection(() => {});
  const first = winc.request("a", {});
  const second = winc.request("b", {});
  assert.equal(winc.settle({ method: "winc/exit", params: {} }), false);
  winc.settle({ id: 2, error: { code: -32010, message: "no" } });
  winc.settle({ id: 1, result: 5 });
  winc.settle({ id: 99, result: 0 });
  assert.equal(await first, 5);
  await assert.rejects(second, { code: -32010 });
});
