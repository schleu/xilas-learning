import { describe, expect, it } from "vitest";
import {
  getUserNickname,
  normalizeNickname,
  SYNTHETIC_EMAIL_DOMAIN,
  validateNickname,
} from "@/features/auth/nickname";

describe("normalizeNickname", () => {
  it("trims whitespace, removes leading @, and lowercases", () => {
    expect(normalizeNickname("  @Danilo_01  ")).toBe("danilo_01");
    expect(normalizeNickname("Xilas.User-9")).toBe("xilas.user-9");
  });
});

describe("validateNickname", () => {
  it("accepts valid nicknames", () => {
    expect(validateNickname("danilo")).toEqual({
      valid: true,
      normalized: "danilo",
    });
    expect(validateNickname("@User.Name_1-2")).toEqual({
      valid: true,
      normalized: "user.name_1-2",
    });
  });

  it("rejects emails", () => {
    const res = validateNickname("usuario@email.com");
    expect(res.valid).toBe(false);
    if (!res.valid) {
      expect(res.error.toLowerCase()).toContain("e-mail");
    }
  });

  it("rejects empty, too short, and too long values", () => {
    expect(validateNickname("   ").valid).toBe(false);
    expect(validateNickname("ab").valid).toBe(false);
    expect(validateNickname("a".repeat(31)).valid).toBe(false);
  });

  it("rejects invalid starting characters and spaces/symbols", () => {
    expect(validateNickname("_danilo").valid).toBe(false);
    expect(validateNickname(".danilo").valid).toBe(false);
    expect(validateNickname("danilo silva").valid).toBe(false);
    expect(validateNickname("daniló").valid).toBe(false);
  });
});

describe("getUserNickname", () => {
  it("prefers profileNickname, then user_metadata.nickname, then display_name, then email local part", () => {
    const user = {
      email: `maria@${SYNTHETIC_EMAIL_DOMAIN}`,
      user_metadata: {
        nickname: "maria_meta",
        display_name: "Maria Silva",
      },
    };

    expect(getUserNickname(user, "Maria_Profile")).toBe("maria_profile");
    expect(getUserNickname(user, null)).toBe("maria_meta");
    expect(
      getUserNickname({
        email: `maria@${SYNTHETIC_EMAIL_DOMAIN}`,
        user_metadata: { display_name: "Maria Silva" },
      }),
    ).toBe("Maria Silva");
    expect(
      getUserNickname({
        email: `maria@${SYNTHETIC_EMAIL_DOMAIN}`,
        user_metadata: {},
      }),
    ).toBe("maria");
    expect(getUserNickname(null)).toBeNull();
  });
});
