import { describe, expect, it, vi } from "vitest";

vi.mock("../../controllers/auth.controller.js", () => ({
  registerController: vi.fn(),
  loginController: vi.fn(),
  meController: vi.fn(),
}));

vi.mock("../../middleware/auth.middleware.js", () => ({
  authenticate: vi.fn(),
}));

import { authRoutes } from "../auth.routes.js";

describe("auth routes", () => {
  it("rate limits registration and login", async () => {
    const post = vi.fn();
    const get = vi.fn();

    await authRoutes({
      post,
      get,
    });

    expect(post).toHaveBeenCalledTimes(2);

    for (const call of post.mock.calls) {
      expect(call[1]).toEqual({
        config: {
          rateLimit: {
            max: 10,
            timeWindow: "1 minute",
          },
        },
      });
    }
  });
});
