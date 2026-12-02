import { describe, expect, it } from "vitest";
import { isPrivateIp, SsrfError, validatePublicUrlSyntax } from "@/lib/ssrf";

describe("SSRF protection", () => {
  it("allows valid public http and https URLs", () => {
    const parsed = validatePublicUrlSyntax("https://pulseledger.io/pricing");
    expect(parsed.hostname).toBe("pulseledger.io");
  });

  it("blocks localhost and internal hostnames", () => {
    expect(() => validatePublicUrlSyntax("http://localhost:3000")).toThrow(SsrfError);
    expect(() => validatePublicUrlSyntax("http://sub.localhost/api")).toThrow(SsrfError);
    expect(() => validatePublicUrlSyntax("http://metadata.google.internal")).toThrow(SsrfError);
    expect(() => validatePublicUrlSyntax("http://printer.local")).toThrow(SsrfError);
  });

  it("blocks private IPv4 and loopback addresses", () => {
    expect(() => validatePublicUrlSyntax("http://127.0.0.1:8080")).toThrow(SsrfError);
    expect(() => validatePublicUrlSyntax("http://10.0.0.5")).toThrow(SsrfError);
    expect(() => validatePublicUrlSyntax("http://192.168.1.1")).toThrow(SsrfError);
    expect(() => validatePublicUrlSyntax("http://172.16.0.10")).toThrow(SsrfError);
    expect(() => validatePublicUrlSyntax("http://169.254.169.254/latest/meta-data")).toThrow(
      SsrfError
    );
  });

  it("blocks non-http(s) protocols and IPv6 loopback", () => {
    expect(() => validatePublicUrlSyntax("file:///etc/passwd")).toThrow(SsrfError);
    expect(() => validatePublicUrlSyntax("http://[::1]/admin")).toThrow(SsrfError);
    expect(isPrivateIp("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateIp("8.8.8.8")).toBe(false);
  });
});
