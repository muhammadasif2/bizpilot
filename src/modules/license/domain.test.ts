import { generateKeyPairSync, sign } from "node:crypto";
import { describe, expect, it } from "vitest";
import { readKey, statusOf, type License } from "./domain";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const pem = publicKey.export({ type: "spki", format: "pem" }).toString();

function issue(license: License) {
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

  it("gives a trial, then expires, and honours paid dates", () => {
    expect(statusOf(null, start, at("2026-12-02"))).toEqual({ state: "trial", daysLeft: 13 });
    expect(statusOf(null, start, at("2026-12-20")).state).toBe("expired");
    expect(statusOf(license, start, at("2030-01-01"))).toEqual({ state: "licensed" });
    const paid = { ...license, until: "2027-01-31" };
    expect(statusOf(paid, start, at("2027-01-31")).state).toBe("licensed");
    expect(statusOf(paid, start, at("2027-02-01")).state).toBe("expired");
  });
});
