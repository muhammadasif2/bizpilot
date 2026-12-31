import { generateKeyPairSync, sign } from "node:crypto";
import { describe, expect, it } from "vitest";
import { isResetKey, readKey, statusOf, type License } from "./domain";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const pem = publicKey.export({ type: "spki", format: "pem" }).toString();

function issue(license: License & { reset?: string }) {
  const body = Buffer.from(JSON.stringify(license)).toString("base64url");
  return `${body}.${sign(null, Buffer.from(body), privateKey).toString("base64url")}`;
}

const start = new Date("2026-12-01T10:00:00Z");
const at = (date: string) => new Date(`${date}T10:00:00Z`);

describe("licence", () => {
  const license = { machine: "AAAA", shop: "New LHR City" };

  it("accepts only our own key on the computer it was made for", () => {
    const key = issue(license);
    expect(readKey(` ${key.slice(0, 20)}\n${key.slice(20)} `, "AAAA", pem)).toEqual(license);
    expect(readKey(key, "BBBB", pem)).toBeNull();
    const forged = Buffer.from(JSON.stringify({ ...license, machine: "BBBB" }));
    expect(readKey(`${forged.toString("base64url")}.${key.split(".")[1]}`, "BBBB", pem)).toBeNull();
    expect(readKey("nonsense", "AAAA", pem)).toBeNull();
  });

  it("keeps reset keys and activation keys apart", () => {
    const key = issue({ machine: "AAAA", shop: "", reset: "a@b.com", until: "2027-01-02" });
    const asked = { machine: "AAAA", email: "A@B.com", today: "2027-01-02" };
    expect(isResetKey(key, asked, pem)).toBe(true);
    expect(isResetKey(key, { ...asked, today: "2027-01-03" }, pem)).toBe(false);
    expect(isResetKey(key, { ...asked, email: "x@b.com" }, pem)).toBe(false);
    expect(isResetKey(key, { ...asked, machine: "BBBB" }, pem)).toBe(false);
    expect(isResetKey(issue(license), asked, pem)).toBe(false);
    expect(readKey(key, "AAAA", pem)).toBeNull();
  });

  it("gives a trial, then expires, and honours paid dates", () => {
    expect(statusOf(null, start, at("2026-12-02"))).toEqual({ state: "trial", daysLeft: 13 });
    expect(statusOf(null, start, at("2026-12-20")).state).toBe("expired");
    expect(statusOf(license, start, at("2030-01-01"))).toEqual({ state: "licensed" });
    const paid = { ...license, until: "2027-01-31" };
    expect(statusOf(paid, start, at("2027-01-31")).state).toBe("licensed");
    expect(statusOf(paid, start, at("2027-02-01")).state).toBe("expired");
  });
});
