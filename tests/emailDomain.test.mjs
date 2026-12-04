import { test } from "node:test";
import assert from "node:assert/strict";
import { canReceiveMail } from "../src/lib/emailDomain.js";

function fail(code) {
  return () => Promise.reject(Object.assign(new Error(code), { code }));
}

function resolver({ mx, a, aaaa } = {}) {
  return {
    resolveMx: mx ?? fail("ENODATA"),
    resolve4: a ?? fail("ENODATA"),
    resolve6: aaaa ?? fail("ENODATA"),
  };
}

test("a domain with a mail server can receive mail", async () => {
  const dns = resolver({ mx: async () => [{ exchange: "mail.example.org", priority: 10 }] });

  assert.equal(await canReceiveMail("example.org", dns), true);
});

test("a domain that says it accepts no mail is rejected", async () => {
  const dns = resolver({ mx: async () => [{ exchange: "", priority: 0 }] });

  assert.equal(await canReceiveMail("example.com", dns), false);
});

test("a domain that does not exist is rejected", async () => {
  const dns = resolver({ mx: fail("ENOTFOUND") });

  assert.equal(await canReceiveMail("notarealdomain.xyz", dns), false);
});

test("a domain without mail servers but with an address can receive mail", async () => {
  const dns = resolver({ a: async () => ["203.0.113.5"] });

  assert.equal(await canReceiveMail("small-site.org", dns), true);
});

test("a domain without mail servers and without any address is rejected", async () => {
  assert.equal(await canReceiveMail("empty.org", resolver()), false);
});

test("a broken DNS lets the signup through", async () => {
  const dns = resolver({ mx: fail("ESERVFAIL") });

  assert.equal(await canReceiveMail("example.org", dns), true);
});

test("a DNS that never answers lets the signup through", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });

  const dns = resolver({ mx: () => new Promise(() => {}) });
  const result = canReceiveMail("slow.org", dns);

  t.mock.timers.tick(3000);

  assert.equal(await result, true);
});
