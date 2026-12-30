import { describe, expect, it } from "vitest";
import { photoEcran } from "./photoEcran";

describe("photoEcran", () => {
  it("demande une version réduite des photos hébergées", () => {
    expect(photoEcran("https://x.test/storage/v1/object/public/room-photos/a.jpg")).toBe(
      "https://x.test/storage/v1/render/image/public/room-photos/a.jpg?width=1920&height=1920&resize=contain&quality=80",
    );
  });
  it("laisse les autres images telles quelles", () => {
    expect(photoEcran("/illustrations/yoga.webp")).toBe("/illustrations/yoga.webp");
  });
});
